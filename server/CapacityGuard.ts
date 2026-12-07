import { monitorEventLoopDelay } from 'node:perf_hooks';

export interface CapacityGuardOptions {
  maxConcurrentSockets?: number;
  maxInflightAuth?: number;
  degradedEventLoopLagMs?: number;
}

export interface ServerHealthMetrics {
  status: 'ok' | 'degraded' | 'maintenance';
  uptimeSec: number;
  timestamp: number;
  activeSockets: number;
  maxConcurrentSockets: number;
  socketUtilizationPct: number;
  inflightAuth: number;
  maxInflightAuth: number;
  eventLoopLagP95Ms: number;
  memoryRssMb: number;
  heapUsedMb: number;
  rejectedConnections: number;
  rejectedAuthStorms: number;
  architectureMode: 'single_node_json_dev' | 'clustered_production';
  scaleReadinessNote: string;
}

/**
 * Pure, deterministic admission decision helper (unit-testable).
 */
export function evaluateSocketAdmission(
  activeSockets: number,
  maxConcurrentSockets: number,
  eventLoopLagP95Ms: number,
  degradedEventLoopLagMs: number
): { allowed: boolean; reason?: 'CAPACITY_REACHED' | 'EVENT_LOOP_OVERLOAD'; retryAfterSec?: number } {
  if (activeSockets >= maxConcurrentSockets) {
    return { allowed: false, reason: 'CAPACITY_REACHED', retryAfterSec: 3 };
  }
  if (eventLoopLagP95Ms > degradedEventLoopLagMs * 2.5) {
    return { allowed: false, reason: 'EVENT_LOOP_OVERLOAD', retryAfterSec: 2 };
  }
  return { allowed: true };
}

/**
 * Pure, deterministic auth storm guard helper (unit-testable).
 */
export function evaluateAuthAdmission(
  inflightAuth: number,
  maxInflightAuth: number
): { allowed: boolean; retryAfterSec?: number } {
  if (inflightAuth >= maxInflightAuth) {
    return { allowed: false, retryAfterSec: 2 };
  }
  return { allowed: true };
}

/**
 * Lightweight, non-blocking server capacity & overload guard.
 * Protects single-node dev and clustered worker nodes against OOM crashes,
 * event-loop starvation, and unthrottled login/reconnect storms.
 */
export class ServerCapacityGuard {
  public readonly maxConcurrentSockets: number;
  public readonly maxInflightAuth: number;
  public readonly degradedEventLoopLagMs: number;

  private activeSockets = 0;
  private inflightAuth = 0;
  private rejectedConnections = 0;
  private rejectedAuthStorms = 0;
  private lagMonitor: ReturnType<typeof monitorEventLoopDelay> | null = null;

  constructor(options: CapacityGuardOptions = {}) {
    this.maxConcurrentSockets = Math.max(
      50,
      Number(options.maxConcurrentSockets ?? process.env.MAX_CONCURRENT_SOCKETS) || 2000
    );
    this.maxInflightAuth = Math.max(
      10,
      Number(options.maxInflightAuth ?? process.env.MAX_INFLIGHT_AUTH) || 250
    );
    this.degradedEventLoopLagMs = Math.max(
      20,
      Number(options.degradedEventLoopLagMs ?? process.env.DEGRADED_EVENT_LOOP_LAG_MS) || 85
    );

    try {
      this.lagMonitor = monitorEventLoopDelay({ resolution: 20 });
      this.lagMonitor.enable();
    } catch {
      this.lagMonitor = null;
    }
  }

  public getEventLoopLagP95Ms(): number {
    if (!this.lagMonitor) return 0;
    const p95Ns = this.lagMonitor.percentile(95);
    if (!Number.isFinite(p95Ns) || p95Ns <= 0) return 0;
    return Number((p95Ns / 1e6).toFixed(2));
  }

  public tryAcquireSocket(): {
    allowed: boolean;
    reason?: 'CAPACITY_REACHED' | 'EVENT_LOOP_OVERLOAD';
    retryAfterSec?: number;
  } {
    const decision = evaluateSocketAdmission(
      this.activeSockets,
      this.maxConcurrentSockets,
      this.getEventLoopLagP95Ms(),
      this.degradedEventLoopLagMs
    );
    if (!decision.allowed) {
      this.rejectedConnections += 1;
      return decision;
    }
    this.activeSockets += 1;
    return decision;
  }

  public releaseSocket(): void {
    this.activeSockets = Math.max(0, this.activeSockets - 1);
  }

  public tryAcquireAuthSlot(): { allowed: boolean; retryAfterSec?: number } {
    const decision = evaluateAuthAdmission(this.inflightAuth, this.maxInflightAuth);
    if (!decision.allowed) {
      this.rejectedAuthStorms += 1;
      return decision;
    }
    this.inflightAuth += 1;
    return decision;
  }

  public releaseAuthSlot(): void {
    this.inflightAuth = Math.max(0, this.inflightAuth - 1);
  }

  public getHealthMetrics(maintenanceMode = false): ServerHealthMetrics {
    const mem = process.memoryUsage();
    const lagMs = this.getEventLoopLagP95Ms();
    const utilPct = Math.round((this.activeSockets / this.maxConcurrentSockets) * 100);
    const status: ServerHealthMetrics['status'] = maintenanceMode
      ? 'maintenance'
      : lagMs > this.degradedEventLoopLagMs || utilPct >= 90
      ? 'degraded'
      : 'ok';

    const isClustered = Boolean(process.env.DATABASE_URL && process.env.REDIS_URL);

    return {
      status,
      uptimeSec: Math.round(process.uptime()),
      timestamp: Date.now(),
      activeSockets: this.activeSockets,
      maxConcurrentSockets: this.maxConcurrentSockets,
      socketUtilizationPct: utilPct,
      inflightAuth: this.inflightAuth,
      maxInflightAuth: this.maxInflightAuth,
      eventLoopLagP95Ms: lagMs,
      memoryRssMb: Number((mem.rss / (1024 * 1024)).toFixed(1)),
      heapUsedMb: Number((mem.heapUsed / (1024 * 1024)).toFixed(1)),
      rejectedConnections: this.rejectedConnections,
      rejectedAuthStorms: this.rejectedAuthStorms,
      architectureMode: isClustered ? 'clustered_production' : 'single_node_json_dev',
      scaleReadinessNote: isClustered
        ? 'Clustered mode configured with external DB & Redis.'
        : 'Single-node local JSON mode: suitable for local/small testing only. 100K CCU requires PostgreSQL + PgBouncer, Redis Cluster + Socket.IO adapter, and horizontally scaled worker nodes.',
    };
  }
}
