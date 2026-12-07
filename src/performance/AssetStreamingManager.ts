import { PerformanceProfileId } from './QualityProfiles';

export type AssetCategory =
  | 'map_arena'
  | 'weapon_viewmodel'
  | 'weapon_preview'
  | 'operator_rig'
  | 'remote_actor'
  | 'texture_procedural'
  | 'geometry_cache'
  | 'audio_buffer'
  | 'ui_cinematic'
  | 'effects_pool';

export type AssetLoadPriority = 'high' | 'normal' | 'low';

export type AssetUsageState = 'idle' | 'loading' | 'loaded' | 'active' | 'evicted' | 'disposed';

export type AssetDisposalPolicy = 'manual' | 'lru_unreferenced' | 'immediate_on_release';

export interface ManagedAssetRecord {
  id: string;
  category: AssetCategory;
  sourcePath: string;
  variant: 'low' | 'medium' | 'high' | 'ultra';
  estimatedBytes: number;
  priority: AssetLoadPriority;
  state: AssetUsageState;
  refCount: number;
  cached: boolean;
  disposalPolicy: AssetDisposalPolicy;
  lastUsedAtMs: number;
  loadDurationMs: number;
  disposeFn?: () => void;
}

export interface AssetBudgetSnapshot {
  budgetBytes: number;
  estimatedUsedBytes: number;
  usageRatio: number;
  totalTrackedAssets: number;
  activeAssets: number;
  cachedUnreferencedAssets: number;
  evictionCount: number;
  disposalCount: number;
  pendingBackgroundTasks: number;
  isActivelyStreaming: boolean;
  activeSceneScope: 'lobby' | 'gameplay' | 'armory' | 'marketplace' | 'gunsmith';
  byCategory: Record<string, { count: number; estimatedBytes: number }>;
}

interface BackgroundTask {
  id: string;
  priority: AssetLoadPriority;
  run: () => void;
}

const PRIORITY_WEIGHT: Record<AssetLoadPriority, number> = {
  high: 0,
  normal: 1,
  low: 2,
};

/**
 * Pure memory budget resolver scaled by device performance tier and approximate RAM.
 * Keeps 4GB Android phones strictly bounded while allowing 12GB+ desktops generous caching.
 */
export function computeAssetCacheBudgetBytes(
  profileId: PerformanceProfileId,
  effectiveMemoryGb: number
): number {
  const memGb = Math.max(2, Math.min(32, Number.isFinite(effectiveMemoryGb) ? effectiveMemoryGb : 4));
  const MB = 1024 * 1024;
  switch (profileId) {
    case 'safe_mobile':
      return Math.round(Math.min(72, Math.max(40, memGb * 14)) * MB);
    case 'balanced_mobile':
      return Math.round(Math.min(128, Math.max(64, memGb * 18)) * MB);
    case 'high_mobile':
      return Math.round(Math.min(192, Math.max(96, memGb * 22)) * MB);
    case 'desktop_high':
      return Math.round(Math.min(384, Math.max(192, memGb * 28)) * MB);
    case 'desktop_ultra':
      return Math.round(Math.min(512, Math.max(256, memGb * 36)) * MB);
    default:
      return 96 * MB;
  }
}

/**
 * Central Asset Manifest, Streaming Scheduler, Reference-Counted LRU Cache & Scene Lifecycle Manager.
 *
 * Prevents loading the entire game simultaneously:
 * - Gameplay loads only the active map, active operator, equipped weapon, and nearby combat assets.
 * - Armory/Marketplace/Gunsmith load only the selected preview asset and release prior unused resources.
 * - Low-priority background tasks execute across multiple frames within a strict main-thread budget.
 */
export class AssetStreamingManagerImpl {
  private readonly records = new Map<string, ManagedAssetRecord>();
  private readonly taskQueue: BackgroundTask[] = [];
  private readonly customPruners = new Map<string, (aggressive: boolean) => number>();

  private budgetBytes = 96 * 1024 * 1024;
  private activeScope: AssetBudgetSnapshot['activeSceneScope'] = 'lobby';
  private evictionCount = 0;
  private disposalCount = 0;
  private backgroundTimerId: ReturnType<typeof setTimeout> | null = null;
  private isDrainingQueue = false;
  private streamingBurstUntilMs = 0;

  public setDeviceBudget(profileId: PerformanceProfileId, effectiveMemoryGb: number): void {
    this.budgetBytes = computeAssetCacheBudgetBytes(profileId, effectiveMemoryGb);
    this.enforceBudget(false);
  }

  public getBudgetBytes(): number {
    return this.budgetBytes;
  }

  public registerExternalPruner(name: string, pruner: (aggressive: boolean) => number): void {
    this.customPruners.set(name, pruner);
  }

  public setSceneScope(scope: AssetBudgetSnapshot['activeSceneScope']): void {
    if (this.activeScope === scope) return;
    this.activeScope = scope;
    // Cancel stale low-priority tasks from previous screen when changing scenes
    for (let i = this.taskQueue.length - 1; i >= 0; i--) {
      if (this.taskQueue[i].priority === 'low') {
        this.taskQueue.splice(i, 1);
      }
    }
    this.enforceBudget(scope === 'gameplay');
  }

  public getSceneScope(): AssetBudgetSnapshot['activeSceneScope'] {
    return this.activeScope;
  }

  public acquireAsset(input: {
    id: string;
    category: AssetCategory;
    sourcePath?: string;
    variant?: ManagedAssetRecord['variant'];
    estimatedBytes: number;
    priority?: AssetLoadPriority;
    disposalPolicy?: AssetDisposalPolicy;
    loadDurationMs?: number;
    disposeFn?: () => void;
  }): ManagedAssetRecord {
    const now = Date.now();
    const existing = this.records.get(input.id);
    if (existing) {
      existing.refCount += 1;
      existing.state = 'active';
      existing.cached = true;
      existing.lastUsedAtMs = now;
      if (input.estimatedBytes > 0) existing.estimatedBytes = input.estimatedBytes;
      if (input.disposeFn) existing.disposeFn = input.disposeFn;
      return existing;
    }

    const record: ManagedAssetRecord = {
      id: input.id,
      category: input.category,
      sourcePath: input.sourcePath || `procedural://${input.category}/${input.id}`,
      variant: input.variant || 'medium',
      estimatedBytes: Math.max(0, Math.round(input.estimatedBytes)),
      priority: input.priority || 'normal',
      state: 'active',
      refCount: 1,
      cached: true,
      disposalPolicy: input.disposalPolicy || 'lru_unreferenced',
      lastUsedAtMs: now,
      loadDurationMs: Math.max(0, Number((input.loadDurationMs ?? 0).toFixed(2))),
      disposeFn: input.disposeFn,
    };
    this.records.set(record.id, record);
    if (record.loadDurationMs >= 12) {
      this.streamingBurstUntilMs = Math.max(this.streamingBurstUntilMs, now + 1200);
    }
    this.enforceBudget(false);
    return record;
  }

  public releaseAsset(id: string, forceDispose = false): boolean {
    const rec = this.records.get(id);
    if (!rec) return false;

    rec.refCount = Math.max(0, rec.refCount - 1);
    rec.lastUsedAtMs = Date.now();

    if (rec.refCount === 0) {
      if (forceDispose || rec.disposalPolicy === 'immediate_on_release') {
        this.disposeRecord(rec);
        return true;
      }
      rec.state = 'loaded';
      this.enforceBudget(false);
    }
    return false;
  }

  public markAssetDisposed(id: string): void {
    const rec = this.records.get(id);
    if (!rec) return;
    rec.refCount = 0;
    rec.state = 'disposed';
    rec.cached = false;
    this.records.delete(id);
    this.disposalCount += 1;
  }

  public notifyStreamingActivity(durationMs = 800): void {
    this.streamingBurstUntilMs = Math.max(this.streamingBurstUntilMs, Date.now() + durationMs);
  }

  public isActivelyStreaming(): boolean {
    return this.taskQueue.length > 0 || Date.now() < this.streamingBurstUntilMs;
  }

  /**
   * Releases all unreferenced assets in a given category (e.g. leaving Armory or Map).
   */
  public releaseCategory(category: AssetCategory, forceDisposeUnreferenced = true): number {
    let freed = 0;
    for (const rec of Array.from(this.records.values())) {
      if (rec.category !== category) continue;
      if (rec.refCount <= 0 && forceDisposeUnreferenced) {
        this.disposeRecord(rec);
        freed++;
      }
    }
    return freed;
  }

  /**
   * Enforces LRU memory budget without ever disposing shared assets with refCount > 0.
   */
  public enforceBudget(aggressive: boolean): number {
    let used = this.getEstimatedUsedBytes();
    const targetBytes = aggressive ? Math.round(this.budgetBytes * 0.72) : this.budgetBytes;
    let evicted = 0;

    if (used > targetBytes) {
      const candidates = Array.from(this.records.values())
        .filter((r) => r.refCount <= 0 && r.disposalPolicy !== 'manual')
        .sort((a, b) => {
          // Evict low-priority first, then least-recently-used
          const pDiff = PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority];
          if (pDiff !== 0) return pDiff;
          return a.lastUsedAtMs - b.lastUsedAtMs;
        });

      for (const rec of candidates) {
        if (used <= targetBytes) break;
        used -= rec.estimatedBytes;
        this.disposeRecord(rec);
        this.evictionCount += 1;
        evicted += 1;
      }
    }

    if (aggressive || used > targetBytes) {
      for (const pruner of this.customPruners.values()) {
        try {
          evicted += pruner(aggressive);
        } catch {
          // Ignore pruner errors
        }
      }
    }

    return evicted;
  }

  /**
   * Schedules background loading work spread across frames (max 4ms work slice per tick)
   * so secondary weapons or previews never cause a frame hitch during gameplay.
   */
  public scheduleBackgroundTask(
    id: string,
    priority: AssetLoadPriority,
    run: () => void
  ): void {
    // Deduplicate pending task by id
    const existingIdx = this.taskQueue.findIndex((t) => t.id === id);
    if (existingIdx >= 0) {
      this.taskQueue[existingIdx] = { id, priority, run };
    } else {
      this.taskQueue.push({ id, priority, run });
    }
    this.taskQueue.sort((a, b) => PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]);
    this.kickQueueDrain();
  }

  public cancelBackgroundTask(id: string): void {
    const idx = this.taskQueue.findIndex((t) => t.id === id);
    if (idx >= 0) this.taskQueue.splice(idx, 1);
  }

  public clearBackgroundQueue(): void {
    this.taskQueue.length = 0;
    if (this.backgroundTimerId !== null) {
      clearTimeout(this.backgroundTimerId);
      this.backgroundTimerId = null;
    }
    this.isDrainingQueue = false;
  }

  /**
   * Executes up to `maxWorkMs` of queued tasks synchronously (used by scheduler & unit tests).
   */
  public drainTasksWithinBudget(maxWorkMs = 4.0): number {
    if (this.taskQueue.length === 0) return 0;
    const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let executed = 0;

    while (this.taskQueue.length > 0) {
      const task = this.taskQueue.shift()!;
      try {
        task.run();
      } catch {
        // Never allow a low-priority asset task to break the scheduler
      }
      executed += 1;
      const elapsed =
        (typeof performance !== 'undefined' ? performance.now() : Date.now()) - start;
      if (elapsed >= maxWorkMs) break;
    }
    return executed;
  }

  private kickQueueDrain(): void {
    if (this.isDrainingQueue || this.taskQueue.length === 0) return;
    this.isDrainingQueue = true;

    const step = () => {
      this.backgroundTimerId = null;
      this.drainTasksWithinBudget(3.5);
      if (this.taskQueue.length > 0) {
        this.backgroundTimerId = setTimeout(step, 32);
      } else {
        this.isDrainingQueue = false;
      }
    };

    if (typeof window !== 'undefined' && typeof (window as unknown as { requestIdleCallback?: unknown }).requestIdleCallback === 'function') {
      const ric = (
        window as unknown as {
          requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => void;
        }
      ).requestIdleCallback;
      ric(step, { timeout: 120 });
    } else {
      this.backgroundTimerId = setTimeout(step, 24);
    }
  }

  private disposeRecord(rec: ManagedAssetRecord): void {
    try {
      rec.disposeFn?.();
    } catch {
      // Ignore WebGL disposal errors
    }
    rec.state = 'disposed';
    rec.cached = false;
    this.records.delete(rec.id);
    this.disposalCount += 1;
  }

  public getEstimatedUsedBytes(): number {
    let total = 0;
    for (const rec of this.records.values()) {
      total += rec.estimatedBytes;
    }
    return total;
  }

  public getRecord(id: string): ManagedAssetRecord | undefined {
    return this.records.get(id);
  }

  public getSnapshot(): AssetBudgetSnapshot {
    const byCategory: Record<string, { count: number; estimatedBytes: number }> = {};
    let activeAssets = 0;
    let cachedUnreferencedAssets = 0;
    let used = 0;

    for (const rec of this.records.values()) {
      used += rec.estimatedBytes;
      if (rec.refCount > 0) activeAssets += 1;
      else cachedUnreferencedAssets += 1;
      const entry = byCategory[rec.category] || { count: 0, estimatedBytes: 0 };
      entry.count += 1;
      entry.estimatedBytes += rec.estimatedBytes;
      byCategory[rec.category] = entry;
    }

    return {
      budgetBytes: this.budgetBytes,
      estimatedUsedBytes: used,
      usageRatio: this.budgetBytes > 0 ? Number((used / this.budgetBytes).toFixed(3)) : 0,
      totalTrackedAssets: this.records.size,
      activeAssets,
      cachedUnreferencedAssets,
      evictionCount: this.evictionCount,
      disposalCount: this.disposalCount,
      pendingBackgroundTasks: this.taskQueue.length,
      isActivelyStreaming: this.isActivelyStreaming(),
      activeSceneScope: this.activeScope,
      byCategory,
    };
  }

  /** Test helper to reset singleton cleanly in isolated test runs. */
  public resetForTests(): void {
    this.clearBackgroundQueue();
    this.records.clear();
    this.evictionCount = 0;
    this.disposalCount = 0;
    this.activeScope = 'lobby';
    this.streamingBurstUntilMs = 0;
  }
}

export const AssetStreamingManager = new AssetStreamingManagerImpl();
