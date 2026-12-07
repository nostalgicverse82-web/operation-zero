import {
  PerformanceProfileId,
  QualityProfileConfig,
  getQualityProfile,
  stepProfileDown,
  stepProfileUp,
} from './QualityProfiles';

export type BottleneckDiagnosis =
  | 'CPU-LIMITED'
  | 'GPU-LIMITED'
  | 'ASSET-LOADING'
  | 'FRAME-TIME INSTABILITY'
  | 'NETWORK-LATENCY'
  | 'PERFORMANCE STABLE'
  | 'INSUFFICIENT DIAGNOSTICS';

export interface PerformanceMetricsSnapshot {
  avgFps: number;
  avgFrameMs: number;
  medianFrameMs: number;
  p95FrameMs: number;
  worstFrameMs: number;
  avgCpuMs: number;
  p95CpuMs: number;
  gpuFrameMs: number | null;
  gpuTimingAvailable: boolean;
  measuredRefreshHz: number;
  effectiveTargetFps: number;
  fpsStepDownActive: boolean;
  networkRttMs: number;
  networkJitterMs: number;
  packetLossPct: number;
  bottleneckDiagnosis: BottleneckDiagnosis;
  bottleneckDetail: string;
  emergencyStabilityActive: boolean;
  spikeCount: number;
  longFrameCount: number;
  sampleCount: number;
  jsHeapUsedMb: number | null;
  jsHeapLimitMb: number | null;
  heapPressureRatio: number | null;
  thermalThrottleDetected: boolean;
  dynamicRenderScale: number;
  dynamicParticleScale: number;
  activeProfileId: PerformanceProfileId;
  adjustmentCount: number;
  lastAdjustmentReason: string;
}

export interface PerformanceMonitorOptions {
  allowProfileStep: boolean; // true only in AUTO mode
  allowDynamicResolution: boolean;
  ceilingProfileId: PerformanceProfileId; // never auto-upgrade above detected capability ceiling
  targetFpsOverride?: number;
  allowFpsStepDown?: boolean; // enables graceful 120 -> 90 -> 60 step-down on flagship high-Hz modes
  measuredRefreshHz?: number;
  isSoftwareRenderer?: boolean;
  cpuMs?: number;
  gpuMs?: number | null;
  gpuTimingAvailable?: boolean;
  isAssetLoading?: boolean;
  networkRttMs?: number;
  networkJitterMs?: number;
  packetLossPct?: number;
}

export interface AdaptiveTickOutcome {
  renderScaleChanged: boolean;
  particleScaleChanged: boolean;
  profileChanged: boolean;
  targetFpsChanged: boolean;
  newProfileId: PerformanceProfileId;
  newRenderScale: number;
  newParticleScale: number;
  newStepDownTargetFps: number | null;
  reason: string | null;
}

const STANDARD_REFRESH_TIERS = [60, 90, 120, 144, 165, 240] as const;

/**
 * Zero-allocation display refresh-rate estimator driven by raw requestAnimationFrame deltas.
 * Never invents 120Hz support: defaults honestly to 60Hz until >= 16 clean rAF intervals
 * confirm a higher physical refresh cadence (90 / 120 / 144 / 165 / 240 Hz).
 */
export class DisplayRefreshRateEstimator {
  private readonly deltas = new Float32Array(32);
  private readonly sorted = new Float32Array(32);
  private writeIdx = 0;
  private count = 0;
  private estimatedHz = 60;
  private confirmed = false;

  public reset(): void {
    this.writeIdx = 0;
    this.count = 0;
    this.estimatedHz = 60;
    this.confirmed = false;
  }

  public recordRafDelta(deltaMs: number): number {
    // Ignore tab-switch stalls or sub-3ms duplicate ticks
    if (!Number.isFinite(deltaMs) || deltaMs < 3.2 || deltaMs > 24.0) {
      return this.estimatedHz;
    }
    this.deltas[this.writeIdx] = deltaMs;
    this.writeIdx = (this.writeIdx + 1) % 32;
    if (this.count < 32) {
      this.count++;
    }
    if (this.count >= 16) {
      for (let i = 0; i < this.count; i++) {
        this.sorted[i] = this.deltas[i];
      }
      for (let i = 1; i < this.count; i++) {
        const key = this.sorted[i];
        let j = i - 1;
        while (j >= 0 && this.sorted[j] > key) {
          this.sorted[j + 1] = this.sorted[j];
          j--;
        }
        this.sorted[j + 1] = key;
      }
      // Use the 25th-percentile interval (faster clean cadence even if occasional frames miss vblank)
      const q25Ms = this.sorted[Math.floor(this.count * 0.25)];
      const rawHz = q25Ms > 0 ? 1000 / q25Ms : 60;
      let snapped = 60;
      for (let i = 0; i < STANDARD_REFRESH_TIERS.length; i++) {
        const tier = STANDARD_REFRESH_TIERS[i];
        if (rawHz >= tier - 8) {
          snapped = tier;
        }
      }
      this.estimatedHz = snapped;
      this.confirmed = true;
    }
    return this.estimatedHz;
  }

  public getEstimatedHz(): number {
    return this.estimatedHz;
  }

  public isConfirmed(): boolean {
    return this.confirmed;
  }
}

/**
 * Pure, honest bottleneck classifier.
 * Never guesses GPU-limited vs CPU-limited from FPS alone.
 * Explicitly separates network latency, asset streaming, CPU JS time, GPU timing, and frame-time spikes.
 */
export function diagnosePerformanceBottleneck(input: {
  sampleCount: number;
  targetFps: number;
  avgFrameMs: number;
  p95FrameMs: number;
  avgCpuMs: number;
  p95CpuMs: number;
  gpuFrameMs: number | null;
  gpuTimingAvailable: boolean;
  isAssetLoading: boolean;
  networkRttMs: number;
  networkJitterMs: number;
  packetLossPct: number;
}): { diagnosis: BottleneckDiagnosis; detail: string } {
  if (input.sampleCount < 15) {
    return {
      diagnosis: 'INSUFFICIENT DIAGNOSTICS',
      detail: 'Collecting frame-time calibration samples...',
    };
  }

  const targetBudgetMs = 1000 / Math.max(24, input.targetFps || 60);

  if (input.isAssetLoading && input.p95FrameMs > targetBudgetMs * 1.35) {
    return {
      diagnosis: 'ASSET-LOADING',
      detail: `Streaming assets active (P95 ${input.p95FrameMs.toFixed(1)} ms).`,
    };
  }

  const renderHealthy =
    input.avgFrameMs <= targetBudgetMs * 1.15 && input.p95FrameMs <= targetBudgetMs * 1.45;
  if (
    renderHealthy &&
    (input.networkRttMs >= 135 || input.networkJitterMs >= 35 || input.packetLossPct >= 3)
  ) {
    return {
      diagnosis: 'NETWORK-LATENCY',
      detail: `Rendering is stable (${input.avgFrameMs.toFixed(1)} ms), but network latency is elevated (RTT ${Math.round(input.networkRttMs)} ms, jitter ${Math.round(input.networkJitterMs)} ms).`,
    };
  }

  if (renderHealthy) {
    return {
      diagnosis: 'PERFORMANCE STABLE',
      detail: input.gpuTimingAvailable
        ? `Steady frame pacing (${input.avgFrameMs.toFixed(1)} ms avg, CPU ${input.avgCpuMs.toFixed(1)} ms, GPU ${input.gpuFrameMs?.toFixed(1) ?? '--'} ms).`
        : `Steady frame pacing (${input.avgFrameMs.toFixed(1)} ms avg, CPU ${input.avgCpuMs.toFixed(1)} ms · Hardware GPU timer unavailable).`,
    };
  }

  // Confirmed CPU main-thread bottleneck (JS simulation + animation + render submission exceeds 70% of target budget)
  if (input.avgCpuMs >= targetBudgetMs * 0.72 || input.p95CpuMs >= targetBudgetMs * 1.15) {
    return {
      diagnosis: 'CPU-LIMITED',
      detail: `Main-thread CPU work (${input.avgCpuMs.toFixed(1)} ms avg / ${input.p95CpuMs.toFixed(1)} ms P95) is saturating the ${targetBudgetMs.toFixed(1)} ms frame budget.`,
    };
  }

  // Confirmed GPU bottleneck ONLY when hardware GPU timer confirms it OR frame time is consistently high while CPU work is genuinely light
  if (
    input.gpuTimingAvailable &&
    input.gpuFrameMs !== null &&
    input.gpuFrameMs >= targetBudgetMs * 0.85
  ) {
    return {
      diagnosis: 'GPU-LIMITED',
      detail: `Measured GPU pass (${input.gpuFrameMs.toFixed(1)} ms) exceeds target frame budget (${targetBudgetMs.toFixed(1)} ms).`,
    };
  }

  // High P95 spike relative to average -> frame-time instability / GC / shader hitch
  if (input.p95FrameMs > input.avgFrameMs * 1.55 && input.p95FrameMs > targetBudgetMs * 1.35) {
    return {
      diagnosis: 'FRAME-TIME INSTABILITY',
      detail: `Inconsistent frame pacing (avg ${input.avgFrameMs.toFixed(1)} ms vs P95 ${input.p95FrameMs.toFixed(1)} ms).`,
    };
  }

  if (!input.gpuTimingAvailable && input.avgFrameMs > targetBudgetMs * 1.25 && input.avgCpuMs < targetBudgetMs * 0.45) {
    return {
      diagnosis: 'GPU-LIMITED',
      detail: `Likely GPU/fill-rate bound (frame ${input.avgFrameMs.toFixed(1)} ms while CPU work is ${input.avgCpuMs.toFixed(1)} ms; hardware GPU timer unavailable in this browser).`,
    };
  }

  return {
    diagnosis: 'INSUFFICIENT DIAGNOSTICS',
    detail: `Elevated frame time (${input.avgFrameMs.toFixed(1)} ms); hardware GPU timer unavailable to isolate exact cause.`,
  };
}

const WINDOW_SIZE = 60;

/**
 * Zero-allocation rolling frame-time monitor with hysteresis-protected
 * dynamic resolution scaling, emergency stability fallback, and honest bottleneck diagnosis.
 */
export class PerformanceMonitor {
  private readonly samples = new Float32Array(WINDOW_SIZE);
  private readonly scratchSorted = new Float32Array(WINDOW_SIZE);
  private readonly cpuSamples = new Float32Array(WINDOW_SIZE);
  private readonly cpuScratchSorted = new Float32Array(WINDOW_SIZE);
  private writeIndex = 0;
  private sampleCount = 0;

  private activeProfileId: PerformanceProfileId;
  private dynamicRenderScale: number;
  private dynamicParticleScale: number;

  private warmupRemainingSec = 2.5;
  private cooldownRemainingSec = 0;
  private degradeAccumSec = 0;
  private recoverAccumSec = 0;
  private sustainedPressureSec = 0;
  private consecutiveDowngrades = 0;

  private spikeCount = 0;
  private longFrameCount = 0;
  private adjustmentCount = 0;
  private lastAdjustmentReason = 'Initial profile calibrated';
  private thermalThrottleDetected = false;
  private emergencyStabilityActive = false;

  // Cached metrics refreshed periodically (no allocations)
  private avgFrameMs = 16.67;
  private medianFrameMs = 16.67;
  private p95FrameMs = 16.67;
  private worstFrameMs = 16.67;
  private avgCpuMs = 4.0;
  private p95CpuMs = 5.0;
  private gpuFrameMs: number | null = null;
  private gpuTimingAvailable = false;
  private measuredRefreshHz = 60;
  private lastEffectiveTargetFps = 60;
  private stepDownTargetFps: number | null = null;
  private lastAssetLoading = false;
  private lastNetworkRttMs = 0;
  private lastNetworkJitterMs = 0;
  private lastPacketLossPct = 0;

  constructor(initialProfileId: PerformanceProfileId) {
    this.activeProfileId = initialProfileId;
    const profile = getQualityProfile(initialProfileId);
    this.dynamicRenderScale = profile.renderScaleDefault;
    this.dynamicParticleScale = profile.particleBudgetScale;
  }

  public resetForProfile(
    profileId: PerformanceProfileId,
    explicitRenderScale?: number,
    warmupSec = 2.0
  ): void {
    const profile = getQualityProfile(profileId);
    this.activeProfileId = profileId;
    this.dynamicRenderScale =
      typeof explicitRenderScale === 'number' && Number.isFinite(explicitRenderScale)
        ? Math.max(
            profile.emergencyRenderScaleFloor,
            Math.min(profile.renderScaleMax, explicitRenderScale)
          )
        : profile.renderScaleDefault;
    this.dynamicParticleScale = profile.particleBudgetScale;
    this.writeIndex = 0;
    this.sampleCount = 0;
    this.warmupRemainingSec = Math.max(0, warmupSec);
    this.cooldownRemainingSec = 0;
    this.degradeAccumSec = 0;
    this.recoverAccumSec = 0;
    this.sustainedPressureSec = 0;
    this.consecutiveDowngrades = 0;
    this.thermalThrottleDetected = false;
    this.emergencyStabilityActive = false;
    this.stepDownTargetFps = null;
    this.lastEffectiveTargetFps = profile.targetFps;
  }

  public getStepDownTargetFps(): number | null {
    return this.stepDownTargetFps;
  }

  public notifySceneTransition(warmupSec = 2.2): void {
    this.warmupRemainingSec = Math.max(this.warmupRemainingSec, warmupSec);
    this.degradeAccumSec = 0;
    this.recoverAccumSec = 0;
  }

  public setManualRenderScale(scale: number): void {
    const profile = getQualityProfile(this.activeProfileId);
    this.dynamicRenderScale = Math.max(
      profile.emergencyRenderScaleFloor,
      Math.min(profile.renderScaleMax, Number(scale.toFixed(2)))
    );
  }

  public getActiveProfileId(): PerformanceProfileId {
    return this.activeProfileId;
  }

  public getDynamicRenderScale(): number {
    return this.dynamicRenderScale;
  }

  public getDynamicParticleScale(): number {
    return this.dynamicParticleScale;
  }

  /**
   * Feeds one measured frame into the rolling window and evaluates hysteresis-guarded
   * scaling adjustments. Uses strictly bounded `dtSec` (never raw timestamps!).
   */
  public recordFrame(
    frameMs: number,
    dtSec: number,
    options: PerformanceMonitorOptions
  ): AdaptiveTickOutcome {
    const clampedFrameMs = Math.max(1, Math.min(250, Number.isFinite(frameMs) ? frameMs : 16.67));
    const clampedDt = Math.max(0.001, Math.min(0.25, Number.isFinite(dtSec) ? dtSec : 0.016));
    const clampedCpuMs =
      typeof options.cpuMs === 'number' && Number.isFinite(options.cpuMs)
        ? Math.max(0.1, Math.min(250, options.cpuMs))
        : Math.min(clampedFrameMs, 4.0);

    this.samples[this.writeIndex] = clampedFrameMs;
    this.cpuSamples[this.writeIndex] = clampedCpuMs;
    this.writeIndex = (this.writeIndex + 1) % WINDOW_SIZE;
    if (this.sampleCount < WINDOW_SIZE) {
      this.sampleCount++;
    }

    if (typeof options.gpuTimingAvailable === 'boolean') {
      this.gpuTimingAvailable = options.gpuTimingAvailable;
    }
    if (options.gpuMs !== undefined) {
      this.gpuFrameMs =
        typeof options.gpuMs === 'number' && Number.isFinite(options.gpuMs) ? options.gpuMs : null;
    }
    if (typeof options.isAssetLoading === 'boolean') {
      this.lastAssetLoading = options.isAssetLoading;
    }
    if (typeof options.networkRttMs === 'number') this.lastNetworkRttMs = options.networkRttMs;
    if (typeof options.networkJitterMs === 'number') this.lastNetworkJitterMs = options.networkJitterMs;
    if (typeof options.packetLossPct === 'number') this.lastPacketLossPct = options.packetLossPct;

    if (clampedFrameMs > 45) this.spikeCount++;
    if (clampedFrameMs > 65) this.longFrameCount++;

    if (typeof options.measuredRefreshHz === 'number' && options.measuredRefreshHz >= 30) {
      this.measuredRefreshHz = Math.round(options.measuredRefreshHz);
    }

    const profile: QualityProfileConfig = getQualityProfile(this.activeProfileId);
    const requestedTargetFps =
      typeof options.targetFpsOverride === 'number' && options.targetFpsOverride >= 24
        ? options.targetFpsOverride
        : profile.targetFps;
    const activeTargetFps =
      options.allowFpsStepDown && this.stepDownTargetFps !== null
        ? Math.min(requestedTargetFps, this.stepDownTargetFps)
        : requestedTargetFps;
    this.lastEffectiveTargetFps = activeTargetFps;

    // Recompute summary metrics every frame using fixed scratch buffer (N<=60, ultra fast)
    this.recomputeWindowMetrics();

    const noChange: AdaptiveTickOutcome = {
      renderScaleChanged: false,
      particleScaleChanged: false,
      profileChanged: false,
      targetFpsChanged: false,
      newProfileId: this.activeProfileId,
      newRenderScale: this.dynamicRenderScale,
      newParticleScale: this.dynamicParticleScale,
      newStepDownTargetFps: this.stepDownTargetFps,
      reason: null,
    };

    // During warm-up (shader compile / map load) or software GL, collect metrics only
    if (this.warmupRemainingSec > 0) {
      this.warmupRemainingSec = Math.max(0, this.warmupRemainingSec - clampedDt);
      return noChange;
    }

    if (options.isSoftwareRenderer) {
      return noChange;
    }

    if (this.cooldownRemainingSec > 0) {
      this.cooldownRemainingSec = Math.max(0, this.cooldownRemainingSec - clampedDt);
      return noChange;
    }

    // Require enough samples before deciding (prevents reacting to single-frame spikes)
    if (this.sampleCount < 18) {
      return noChange;
    }

    // Guardrail: NEVER reduce resolution because of network lag or active asset streaming!
    const liveDiagnosis = diagnosePerformanceBottleneck({
      sampleCount: this.sampleCount,
      targetFps: activeTargetFps,
      avgFrameMs: this.avgFrameMs,
      p95FrameMs: this.p95FrameMs,
      avgCpuMs: this.avgCpuMs,
      p95CpuMs: this.p95CpuMs,
      gpuFrameMs: this.gpuFrameMs,
      gpuTimingAvailable: this.gpuTimingAvailable,
      isAssetLoading: this.lastAssetLoading,
      networkRttMs: this.lastNetworkRttMs,
      networkJitterMs: this.lastNetworkJitterMs,
      packetLossPct: this.lastPacketLossPct,
    }).diagnosis;

    if (
      this.lastAssetLoading ||
      liveDiagnosis === 'ASSET-LOADING' ||
      liveDiagnosis === 'NETWORK-LATENCY'
    ) {
      this.degradeAccumSec = Math.max(0, this.degradeAccumSec - clampedDt);
      return noChange;
    }

    const targetFrameMs = 1000 / Math.max(24, activeTargetFps);
    // Hysteresis thresholds: degrade only when sustained well above target frame budget;
    // recover only when comfortably below target frame budget.
    const degradeTriggerMs =
      activeTargetFps >= 90
        ? Math.max(targetFrameMs * 1.18, 9.8)
        : Math.max(targetFrameMs * 1.24, 21.5);
    const severeDegradeMs =
      activeTargetFps >= 90
        ? Math.max(targetFrameMs * 1.5, 13.5)
        : Math.max(targetFrameMs * 1.6, 33.0);
    const recoverTriggerMs = targetFrameMs * 0.78;
    const recoverP95CeilingMs = targetFrameMs * 1.08;

    // Track sustained thermal / memory pressure on long runs
    if (this.avgFrameMs > severeDegradeMs) {
      this.sustainedPressureSec += clampedDt;
      if (this.sustainedPressureSec >= 8.0 || this.consecutiveDowngrades >= 2) {
        this.thermalThrottleDetected = true;
      }
    } else if (this.avgFrameMs < recoverTriggerMs) {
      this.sustainedPressureSec = Math.max(0, this.sustainedPressureSec - clampedDt * 0.5);
      if (this.sustainedPressureSec <= 0.5) {
        this.thermalThrottleDetected = false;
      }
    }

    // Check pressure -> accumulate degrade timer
    if (this.avgFrameMs > degradeTriggerMs && this.p95FrameMs >= degradeTriggerMs) {
      this.degradeAccumSec += clampedDt;
      this.recoverAccumSec = Math.max(0, this.recoverAccumSec - clampedDt * 2);

      const requiredHoldSec = this.avgFrameMs > severeDegradeMs ? 1.6 : 2.4;
      if (this.degradeAccumSec >= requiredHoldSec) {
        this.degradeAccumSec = 0;
        return this.applyStepDown(profile, options, liveDiagnosis, activeTargetFps);
      }
      return noChange;
    }

    // Check ample headroom -> accumulate recover timer
    if (this.avgFrameMs <= recoverTriggerMs && this.p95FrameMs <= recoverP95CeilingMs) {
      this.recoverAccumSec += clampedDt;
      this.degradeAccumSec = Math.max(0, this.degradeAccumSec - clampedDt * 2);

      if (this.recoverAccumSec >= 6.0) {
        this.recoverAccumSec = 0;
        return this.applyStepUp(profile, options, requestedTargetFps);
      }
      return noChange;
    }

    // Neutral band (hysteresis deadzone): gently decay both accumulators so noise never flips state
    this.degradeAccumSec = Math.max(0, this.degradeAccumSec - clampedDt * 0.6);
    this.recoverAccumSec = Math.max(0, this.recoverAccumSec - clampedDt * 0.6);
    return noChange;
  }

  private applyStepDown(
    profile: QualityProfileConfig,
    options: PerformanceMonitorOptions,
    diagnosis: BottleneckDiagnosis,
    activeTargetFps: number
  ): AdaptiveTickOutcome {
    // 0. For ULTRA SMOOTH 120 / HIGH PERFORMANCE 90 modes, gracefully step target FPS (120 -> 90 -> 60)
    //    before lowering sharpness, keeping frame pacing rock-steady without blurry rendering.
    if (options.allowFpsStepDown && activeTargetFps > 60) {
      const nextTarget = activeTargetFps >= 110 ? 90 : 60;
      this.stepDownTargetFps = nextTarget;
      this.lastEffectiveTargetFps = nextTarget;
      this.cooldownRemainingSec = 4.5;
      this.consecutiveDowngrades++;
      this.adjustmentCount++;
      this.lastAdjustmentReason = `Frame-rate target stepped cleanly from ${activeTargetFps} to ${nextTarget} FPS (avg ${this.avgFrameMs.toFixed(1)}ms)`;
      return {
        renderScaleChanged: false,
        particleScaleChanged: false,
        profileChanged: false,
        targetFpsChanged: true,
        newProfileId: this.activeProfileId,
        newRenderScale: this.dynamicRenderScale,
        newParticleScale: this.dynamicParticleScale,
        newStepDownTargetFps: nextTarget,
        reason: this.lastAdjustmentReason,
      };
    }

    // Guardrail: Dynamic resolution scaling ONLY triggers for genuine GPU/fill-rate or unisolated rendering pressure —
    // NEVER for pure main-thread CPU-LIMITED bottlenecks where lowering resolution would just blur the image without helping CPU!
    const allowResScaleForBottleneck = diagnosis !== 'CPU-LIMITED';

    // 1. First smoothly step down dynamic resolution (preserves geometry/materials, cuts GPU fill-rate)
    if (
      options.allowDynamicResolution &&
      allowResScaleForBottleneck &&
      this.dynamicRenderScale > profile.renderScaleMin + 0.01
    ) {
      const nextScale = Math.max(
        profile.renderScaleMin,
        Number((this.dynamicRenderScale - 0.08).toFixed(2))
      );
      const nextParticles = Math.max(
        0.35,
        Number((this.dynamicParticleScale * 0.85).toFixed(2))
      );
      const particleChanged = Math.abs(nextParticles - this.dynamicParticleScale) >= 0.02;
      this.dynamicRenderScale = nextScale;
      this.dynamicParticleScale = nextParticles;
      this.cooldownRemainingSec = 3.5;
      this.consecutiveDowngrades++;
      this.adjustmentCount++;
      this.lastAdjustmentReason = `Dynamic resolution lowered to ${Math.round(nextScale * 100)}% (avg ${this.avgFrameMs.toFixed(1)}ms)`;
      return {
        renderScaleChanged: true,
        particleScaleChanged: particleChanged,
        profileChanged: false,
        targetFpsChanged: false,
        newProfileId: this.activeProfileId,
        newRenderScale: this.dynamicRenderScale,
        newParticleScale: this.dynamicParticleScale,
        newStepDownTargetFps: this.stepDownTargetFps,
        reason: this.lastAdjustmentReason,
      };
    }

    // 2. If already at minimum render scale (or CPU-limited) and AUTO profile stepping is allowed, step down one tier
    if (options.allowProfileStep) {
      const lowerId = stepProfileDown(this.activeProfileId);
      if (lowerId !== this.activeProfileId) {
        const lowerProfile = getQualityProfile(lowerId);
        this.activeProfileId = lowerId;
        this.dynamicRenderScale = lowerProfile.renderScaleDefault;
        this.dynamicParticleScale = lowerProfile.particleBudgetScale;
        this.cooldownRemainingSec = 5.5;
        this.consecutiveDowngrades++;
        if (this.consecutiveDowngrades >= 2) {
          this.thermalThrottleDetected = true;
        }
        this.adjustmentCount++;
        this.lastAdjustmentReason = `Auto profile stepped down to ${lowerProfile.label} (avg ${this.avgFrameMs.toFixed(1)}ms)`;
        return {
          renderScaleChanged: true,
          particleScaleChanged: true,
          profileChanged: true,
          targetFpsChanged: false,
          newProfileId: this.activeProfileId,
          newRenderScale: this.dynamicRenderScale,
          newParticleScale: this.dynamicParticleScale,
          newStepDownTargetFps: this.stepDownTargetFps,
          reason: this.lastAdjustmentReason,
        };
      }
    }

    // 3. Emergency Stability Fallback: if already at the lowest tier or renderScaleMin under sustained GPU pressure,
    //    protect playability by lowering below 720p down to emergencyRenderScaleFloor with an explicit honest note.
    if (
      options.allowDynamicResolution &&
      allowResScaleForBottleneck &&
      this.dynamicRenderScale > profile.emergencyRenderScaleFloor + 0.01
    ) {
      const nextScale = Math.max(
        profile.emergencyRenderScaleFloor,
        Number((this.dynamicRenderScale - 0.08).toFixed(2))
      );
      this.dynamicRenderScale = nextScale;
      this.emergencyStabilityActive = true;
      this.cooldownRemainingSec = 4.0;
      this.consecutiveDowngrades++;
      this.adjustmentCount++;
      this.lastAdjustmentReason = `Emergency Stability Fallback: render scale lowered to ${Math.round(nextScale * 100)}% (avg ${this.avgFrameMs.toFixed(1)}ms)`;
      return {
        renderScaleChanged: true,
        particleScaleChanged: false,
        profileChanged: false,
        targetFpsChanged: false,
        newProfileId: this.activeProfileId,
        newRenderScale: this.dynamicRenderScale,
        newParticleScale: this.dynamicParticleScale,
        newStepDownTargetFps: this.stepDownTargetFps,
        reason: this.lastAdjustmentReason,
      };
    }

    // 4. Final fallback: trim particle budget slightly (helps both CPU and GPU) if not already at floor
    if (this.dynamicParticleScale > 0.35) {
      this.dynamicParticleScale = Math.max(
        0.35,
        Number((this.dynamicParticleScale - 0.1).toFixed(2))
      );
      this.cooldownRemainingSec = 4.0;
      this.adjustmentCount++;
      this.lastAdjustmentReason = `Particle budget reduced to ${Math.round(this.dynamicParticleScale * 100)}%`;
      return {
        renderScaleChanged: false,
        particleScaleChanged: true,
        profileChanged: false,
        targetFpsChanged: false,
        newProfileId: this.activeProfileId,
        newRenderScale: this.dynamicRenderScale,
        newParticleScale: this.dynamicParticleScale,
        newStepDownTargetFps: this.stepDownTargetFps,
        reason: this.lastAdjustmentReason,
      };
    }

    this.cooldownRemainingSec = 4.0;
    return {
      renderScaleChanged: false,
      particleScaleChanged: false,
      profileChanged: false,
      targetFpsChanged: false,
      newProfileId: this.activeProfileId,
      newRenderScale: this.dynamicRenderScale,
      newParticleScale: this.dynamicParticleScale,
      newStepDownTargetFps: this.stepDownTargetFps,
      reason: null,
    };
  }

  private applyStepUp(
    profile: QualityProfileConfig,
    options: PerformanceMonitorOptions,
    requestedTargetFps: number
  ): AdaptiveTickOutcome {
    // 1. First recover dynamic render scale up toward profile default
    if (
      options.allowDynamicResolution &&
      this.dynamicRenderScale < profile.renderScaleDefault - 0.01
    ) {
      const nextScale = Math.min(
        profile.renderScaleDefault,
        Number((this.dynamicRenderScale + 0.06).toFixed(2))
      );
      const nextParticles = Math.min(
        profile.particleBudgetScale,
        Number((this.dynamicParticleScale + 0.08).toFixed(2))
      );
      const particleChanged = Math.abs(nextParticles - this.dynamicParticleScale) >= 0.02;
      this.dynamicRenderScale = nextScale;
      this.dynamicParticleScale = nextParticles;
      if (nextScale >= profile.renderScaleMin - 0.005) {
        this.emergencyStabilityActive = false;
      }
      this.cooldownRemainingSec = 5.0;
      this.consecutiveDowngrades = Math.max(0, this.consecutiveDowngrades - 1);
      this.adjustmentCount++;
      this.lastAdjustmentReason = `Dynamic resolution recovered to ${Math.round(nextScale * 100)}%`;
      return {
        renderScaleChanged: true,
        particleScaleChanged: particleChanged,
        profileChanged: false,
        targetFpsChanged: false,
        newProfileId: this.activeProfileId,
        newRenderScale: this.dynamicRenderScale,
        newParticleScale: this.dynamicParticleScale,
        newStepDownTargetFps: this.stepDownTargetFps,
        reason: this.lastAdjustmentReason,
      };
    }

    // 2. Recover stepped-down FPS tier (60 -> 90 -> 120) when thermal pressure is clear
    if (
      options.allowFpsStepDown &&
      !this.thermalThrottleDetected &&
      this.stepDownTargetFps !== null &&
      this.stepDownTargetFps < requestedTargetFps
    ) {
      const nextTarget =
        this.stepDownTargetFps < 90 && requestedTargetFps >= 90
          ? 90
          : requestedTargetFps;
      this.stepDownTargetFps = nextTarget >= requestedTargetFps ? null : nextTarget;
      this.lastEffectiveTargetFps = nextTarget;
      this.cooldownRemainingSec = 7.0;
      this.consecutiveDowngrades = Math.max(0, this.consecutiveDowngrades - 1);
      this.adjustmentCount++;
      this.lastAdjustmentReason = `Frame-rate target recovered to ${nextTarget} FPS`;
      return {
        renderScaleChanged: false,
        particleScaleChanged: false,
        profileChanged: false,
        targetFpsChanged: true,
        newProfileId: this.activeProfileId,
        newRenderScale: this.dynamicRenderScale,
        newParticleScale: this.dynamicParticleScale,
        newStepDownTargetFps: this.stepDownTargetFps,
        reason: this.lastAdjustmentReason,
      };
    }

    // 3. If in AUTO mode and previously stepped below ceiling, recover one tier carefully
    if (options.allowProfileStep && !this.thermalThrottleDetected) {
      const ceilingProfile = getQualityProfile(options.ceilingProfileId);
      if (profile.rank < ceilingProfile.rank) {
        const higherId = stepProfileUp(this.activeProfileId);
        const higherProfile = getQualityProfile(higherId);
        if (higherProfile.rank <= ceilingProfile.rank) {
          this.activeProfileId = higherId;
          this.dynamicRenderScale = higherProfile.renderScaleDefault;
          this.dynamicParticleScale = higherProfile.particleBudgetScale;
          this.emergencyStabilityActive = false;
          this.cooldownRemainingSec = 7.0;
          this.consecutiveDowngrades = 0;
          this.adjustmentCount++;
          this.lastAdjustmentReason = `Auto profile recovered to ${higherProfile.label}`;
          return {
            renderScaleChanged: true,
            particleScaleChanged: true,
            profileChanged: true,
            targetFpsChanged: false,
            newProfileId: this.activeProfileId,
            newRenderScale: this.dynamicRenderScale,
            newParticleScale: this.dynamicParticleScale,
            newStepDownTargetFps: this.stepDownTargetFps,
            reason: this.lastAdjustmentReason,
          };
        }
      }
    }

    this.cooldownRemainingSec = 5.0;
    return {
      renderScaleChanged: false,
      particleScaleChanged: false,
      profileChanged: false,
      targetFpsChanged: false,
      newProfileId: this.activeProfileId,
      newRenderScale: this.dynamicRenderScale,
      newParticleScale: this.dynamicParticleScale,
      newStepDownTargetFps: this.stepDownTargetFps,
      reason: null,
    };
  }

  private recomputeWindowMetrics(): void {
    const n = this.sampleCount;
    if (n === 0) return;

    let sum = 0;
    let cpuSum = 0;
    let worst = 0;
    for (let i = 0; i < n; i++) {
      const v = this.samples[i];
      const c = this.cpuSamples[i];
      sum += v;
      cpuSum += c;
      if (v > worst) worst = v;
      this.scratchSorted[i] = v;
      this.cpuScratchSorted[i] = c;
    }

    // Insertion sort on small fixed scratch arrays (n <= 60) -> zero allocations
    for (let i = 1; i < n; i++) {
      const key = this.scratchSorted[i];
      let j = i - 1;
      while (j >= 0 && this.scratchSorted[j] > key) {
        this.scratchSorted[j + 1] = this.scratchSorted[j];
        j--;
      }
      this.scratchSorted[j + 1] = key;

      const cpuKey = this.cpuScratchSorted[i];
      let k = i - 1;
      while (k >= 0 && this.cpuScratchSorted[k] > cpuKey) {
        this.cpuScratchSorted[k + 1] = this.cpuScratchSorted[k];
        k--;
      }
      this.cpuScratchSorted[k + 1] = cpuKey;
    }

    const p95Idx = Math.min(n - 1, Math.floor(n * 0.95));
    const medIdx = Math.floor(n / 2);
    this.avgFrameMs = sum / n;
    this.medianFrameMs = this.scratchSorted[medIdx];
    this.p95FrameMs = this.scratchSorted[p95Idx];
    this.worstFrameMs = worst;
    this.avgCpuMs = cpuSum / n;
    this.p95CpuMs = this.cpuScratchSorted[p95Idx];
  }

  public getSnapshot(): PerformanceMetricsSnapshot {
    let jsHeapUsedMb: number | null = null;
    let jsHeapLimitMb: number | null = null;
    let heapPressureRatio: number | null = null;

    if (typeof performance !== 'undefined') {
      const perfMem = (
        performance as Performance & {
          memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
        }
      ).memory;
      if (perfMem && perfMem.jsHeapSizeLimit > 0) {
        jsHeapUsedMb = Number((perfMem.usedJSHeapSize / (1024 * 1024)).toFixed(1));
        jsHeapLimitMb = Number((perfMem.jsHeapSizeLimit / (1024 * 1024)).toFixed(1));
        heapPressureRatio = Number(
          (perfMem.usedJSHeapSize / perfMem.jsHeapSizeLimit).toFixed(3)
        );
      }
    }

    const activeProfile = getQualityProfile(this.activeProfileId);
    const targetFps = this.lastEffectiveTargetFps || activeProfile.targetFps;
    const bottleneck = diagnosePerformanceBottleneck({
      sampleCount: this.sampleCount,
      targetFps,
      avgFrameMs: this.avgFrameMs,
      p95FrameMs: this.p95FrameMs,
      avgCpuMs: this.avgCpuMs,
      p95CpuMs: this.p95CpuMs,
      gpuFrameMs: this.gpuFrameMs,
      gpuTimingAvailable: this.gpuTimingAvailable,
      isAssetLoading: this.lastAssetLoading,
      networkRttMs: this.lastNetworkRttMs,
      networkJitterMs: this.lastNetworkJitterMs,
      packetLossPct: this.lastPacketLossPct,
    });

    return {
      avgFps: this.avgFrameMs > 0 ? Math.round(1000 / this.avgFrameMs) : 60,
      avgFrameMs: Number(this.avgFrameMs.toFixed(1)),
      medianFrameMs: Number(this.medianFrameMs.toFixed(1)),
      p95FrameMs: Number(this.p95FrameMs.toFixed(1)),
      worstFrameMs: Number(this.worstFrameMs.toFixed(1)),
      avgCpuMs: Number(this.avgCpuMs.toFixed(1)),
      p95CpuMs: Number(this.p95CpuMs.toFixed(1)),
      gpuFrameMs: this.gpuFrameMs !== null ? Number(this.gpuFrameMs.toFixed(1)) : null,
      gpuTimingAvailable: this.gpuTimingAvailable,
      measuredRefreshHz: this.measuredRefreshHz,
      effectiveTargetFps: targetFps,
      fpsStepDownActive: this.stepDownTargetFps !== null,
      networkRttMs: Math.round(this.lastNetworkRttMs),
      networkJitterMs: Math.round(this.lastNetworkJitterMs),
      packetLossPct: Number(this.lastPacketLossPct.toFixed(1)),
      bottleneckDiagnosis: bottleneck.diagnosis,
      bottleneckDetail: bottleneck.detail,
      emergencyStabilityActive: this.emergencyStabilityActive,
      spikeCount: this.spikeCount,
      longFrameCount: this.longFrameCount,
      sampleCount: this.sampleCount,
      jsHeapUsedMb,
      jsHeapLimitMb,
      heapPressureRatio,
      thermalThrottleDetected: this.thermalThrottleDetected,
      dynamicRenderScale: this.dynamicRenderScale,
      dynamicParticleScale: this.dynamicParticleScale,
      activeProfileId: this.activeProfileId,
      adjustmentCount: this.adjustmentCount,
      lastAdjustmentReason: this.lastAdjustmentReason,
    };
  }
}
