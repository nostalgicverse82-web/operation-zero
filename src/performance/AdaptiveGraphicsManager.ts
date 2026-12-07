import * as THREE from 'three';
import {
  DeviceCapabilities,
  DeviceProfileResult,
  HardwarePerformanceCategory,
  classifyDeviceProfile,
  formatHonestDeviceModel,
  formatHonestGpuRenderer,
  formatHonestProcessorModel,
  probeDeviceCapabilities,
  probeExtendedHardwareSignals,
  resolveManualProcessorHint,
} from './DeviceProfiler';
import {
  DeviceConsentManager,
  DeviceDiagnosticsConsentStatus,
  evaluateSecureContextCapabilities,
} from './DeviceConsentManager';
import {
  AdaptiveTickOutcome,
  DisplayRefreshRateEstimator,
  PerformanceMetricsSnapshot,
  PerformanceMonitor,
} from './PerformanceMonitor';
import {
  GraphicsPresetMode,
  PerformanceProfileId,
  QualityProfileConfig,
  ResolutionTargetMode,
  TargetFpsPolicy,
  getPresetBadgeForMode,
  getQualityProfile,
  resolveProfileForMode,
  resolveResolutionTargetPixelCap,
  resolveTargetFpsForMode,
} from './QualityProfiles';
import { AssetBudgetSnapshot, AssetStreamingManager } from './AssetStreamingManager';
import { setProceduralTextureResolution } from '../world/ultraMaterialsAndTextures';

export interface AdaptiveGraphicsSettingsInput {
  graphicsQuality: GraphicsPresetMode;
  resolutionTarget?: ResolutionTargetMode;
  adaptiveDynamicResolution?: boolean;
  renderScale?: number;
  shadowResolution?: number;
  shadowsEnabled?: boolean;
  fpsCap?: number;
  textureQuality?: 'low' | 'medium' | 'high' | 'ultra';
  effectsQuality?: 'low' | 'medium' | 'high' | 'ultra';
  animationQuality?: 'low' | 'medium' | 'high';
  environmentLod?: 'low' | 'medium' | 'high' | 'ultra';
  particleDensity?: number;
  manualProcessorProfile?: string;
  customDeviceModelNote?: string;
}

export interface FrameTelemetryInput {
  cpuMs?: number;
  gpuMs?: number | null;
  gpuTimingAvailable?: boolean;
  isAssetLoading?: boolean;
  networkRttMs?: number;
  networkJitterMs?: number;
  packetLossPct?: number;
}

export interface AdaptiveDiagnosticsSnapshot {
  initialized: boolean;
  userMode: GraphicsPresetMode;
  badge: string;
  detectedProfileId: PerformanceProfileId;
  activeProfileId: PerformanceProfileId;
  activeProfileLabel: string;
  targetResolutionLabel: string;
  hardwareCategory: HardwarePerformanceCategory;
  hardwareCategoryLabel: string;
  deviceCategoryLabel: string;
  detectionConfidence: 'high' | 'medium' | 'fallback';
  detectionReasons: string[];
  dynamicResolutionEnabled: boolean;
  effectivePixelRatio: number;
  shadowMapSizeApplied: number;
  shadowsEnabled: boolean;
  maxTextureSize: number;
  webglVersion: 0 | 1 | 2;
  gpuClass: DeviceCapabilities['gpuClass'];
  gpuRenderer: string;
  gpuVendor: string;
  isSoftwareRenderer: boolean;
  isLikelyIntegratedOnDesktop: boolean;
  viewportWidth: number;
  viewportHeight: number;
  internalBufferWidth: number;
  internalBufferHeight: number;
  internalWidth: number;
  internalHeight: number;
  resolutionTarget: ResolutionTargetMode;
  isNative1080pOrHigher: boolean;
  measuredRefreshHz: number;
  effectiveFpsTarget: number;
  effectiveFpsCap: number;
  refreshRateGated: boolean;
  refreshRateNote: string;
  thermalStateLabel: string;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
  isMobile: boolean;
  hasTouch: boolean;
  /** Raw navigator.deviceMemory if exposed by browser, else null (never fabricated). */
  deviceMemoryGb: number | null;
  effectiveMemoryGb: number;
  hardwareConcurrency: number;
  devicePixelRatio: number;
  screenWidth: number;
  screenHeight: number;
  maxAnisotropy: number;
  compressedTextureFormats: string[];
  gpuExposed: boolean;
  gpuDisplayLabel: string;
  processorExposed: boolean;
  processorDisplayLabel: string;
  deviceManufacturer: string | null;
  deviceModel: string | null;
  deviceModelExposed: boolean;
  deviceModelDisplayLabel: string;
  platformVersion: string | null;
  browserFullVersion: string | null;
  cpuArchitecture: string | null;
  webgpuSupported: boolean;
  webgpuAdapterDescription: string | null;
  gpuTimerQuerySupported: boolean;
  consentStatus: DeviceDiagnosticsConsentStatus;
  consentDecidedAtIso: string | null;
  isSecureContext: boolean;
  secureContextNote: string;
  secureContextUnavailableApis: string[];
  manualProcessorProfile: string;
  manualProcessorLabel: string;
  customDeviceModelNote: string;
  manualHintOverriddenByRuntime: boolean;
  textureQuality: 'low' | 'medium' | 'high' | 'ultra';
  effectsQuality: 'low' | 'medium' | 'high' | 'ultra';
  animationQuality: 'low' | 'medium' | 'high';
  environmentLod: 'low' | 'medium' | 'high' | 'ultra';
  particleDensity: number;
  osLabel: string;
  browserLabel: string;
  platformLabel: string;
  assetBudget: AssetBudgetSnapshot;
  metrics: PerformanceMetricsSnapshot;
}

export type RemoteActorLodTier = 'full' | 'throttled' | 'minimal';

export interface RemoteActorLodDecision {
  tier: RemoteActorLodTier;
  shouldUpdateAnimation: boolean;
  shouldUpdateCosmetics: boolean;
}

/**
 * Pure pixel-ratio calculator enforcing DPR cap, dynamic render scale, AND
 * a hard total pixel budget (`maxCanvasPixels`) so high-DPI mobile screens
 * (e.g. 1080x2400 @ 3x DPR) target crisp 720p-1080p budgets without blowing GPU fill-rate.
 */
export function computeBoundedPixelRatio(
  viewportWidth: number,
  viewportHeight: number,
  devicePixelRatio: number,
  maxDpr: number,
  renderScale: number,
  maxCanvasPixels: number
): number {
  const safeW = Math.max(1, viewportWidth);
  const safeH = Math.max(1, viewportHeight);
  const safeDpr = Math.max(1, Math.min(4, devicePixelRatio || 1));
  const scaledDpr = Math.min(safeDpr, maxDpr) * Math.max(0.5, Math.min(1.5, renderScale));

  // Clamp against total pixel budget: (w * ratio) * (h * ratio) <= maxCanvasPixels
  const basePixels = safeW * safeH;
  const maxRatioFromPixels =
    maxCanvasPixels > 0 ? Math.sqrt(maxCanvasPixels / basePixels) : scaledDpr;

  const finalRatio = Math.min(scaledDpr, maxRatioFromPixels);
  return Number(Math.max(0.5, Math.min(2.0, finalRatio)).toFixed(3));
}

/**
 * Pure remote-actor LOD decision helper. Staggers distant animation ticks by
 * `actorIndex` so distant combatants never spike CPU on the same frame.
 */
export function evaluateRemoteActorLod(
  distanceSq: number,
  profile: QualityProfileConfig,
  frameCounter: number,
  actorIndex: number,
  animationQuality: 'low' | 'medium' | 'high' = 'high'
): RemoteActorLodDecision {
  const animMult = animationQuality === 'low' ? 0.68 : animationQuality === 'medium' ? 0.85 : 1.0;
  const nearDist = profile.remoteAnimLodNearDist * animMult;
  const farDist = profile.remoteAnimLodFarDist * animMult;
  const nearSq = nearDist * nearDist;
  const farSq = farDist * farDist;
  const extraSkip = animationQuality === 'low' ? 1 : 0;

  if (distanceSq <= nearSq) {
    return {
      tier: 'full',
      shouldUpdateAnimation: true,
      shouldUpdateCosmetics: animationQuality !== 'low',
    };
  }

  if (distanceSq <= farSq) {
    const stride = Math.max(1, Math.min(3, profile.distantAnimSkipFrames + extraSkip));
    const shouldRun = stride <= 1 || (frameCounter + actorIndex) % stride === 0;
    return {
      tier: 'throttled',
      shouldUpdateAnimation: shouldRun,
      shouldUpdateCosmetics: profile.rank >= 2 && animationQuality === 'high' && shouldRun,
    };
  }

  const farStride = Math.max(1, profile.distantAnimSkipFrames + extraSkip);
  const shouldRun = farStride <= 1 || (frameCounter + actorIndex) % farStride === 0;
  return {
    tier: 'minimal',
    shouldUpdateAnimation: shouldRun,
    shouldUpdateCosmetics: false,
  };
}

class AdaptiveGraphicsManagerImpl {
  private initialized = false;
  private extendedProbeStarted = false;
  private capabilities: DeviceCapabilities;
  private detectionResult: DeviceProfileResult;
  private monitor: PerformanceMonitor;
  private readonly refreshEstimator = new DisplayRefreshRateEstimator();

  private userMode: GraphicsPresetMode = 'auto';
  private resolutionTarget: ResolutionTargetMode = 'auto';
  private userFpsCap = 0;
  private dynamicResolutionEnabled = true;
  private customRenderScale: number | null = null;
  private customShadowResolution: number | null = null;
  private userShadowsEnabled: boolean | null = null;

  private textureQuality: 'low' | 'medium' | 'high' | 'ultra' = 'high';
  private effectsQuality: 'low' | 'medium' | 'high' | 'ultra' = 'high';
  private animationQuality: 'low' | 'medium' | 'high' = 'high';
  private environmentLod: 'low' | 'medium' | 'high' | 'ultra' = 'high';
  private particleDensity = 1.0;
  private manualProcessorProfile = 'auto';
  private manualProcessorLabel = 'Auto-Detected';
  private customDeviceModelNote = '';
  private manualHintProfile: PerformanceProfileId | null = null;

  private lastAppliedPixelRatio = 1;
  private lastAppliedShadowSize = 0;
  private lastAppliedShadowsEnabled = false;
  private lastViewportWidth = 1280;
  private lastViewportHeight = 720;
  private lastInternalBufferWidth = 1280;
  private lastInternalBufferHeight = 720;
  private lastDrawCalls = 0;
  private lastTriangles = 0;
  private lastGeometries = 0;
  private lastTextures = 0;

  private readonly listeners = new Set<() => void>();

  constructor() {
    this.capabilities = probeDeviceCapabilities(null);
    this.detectionResult = classifyDeviceProfile(this.capabilities);
    this.monitor = new PerformanceMonitor(this.detectionResult.recommendedProfile);
    this.dynamicResolutionEnabled =
      getQualityProfile(this.detectionResult.recommendedProfile).dynamicResolutionDefault;
    this.syncSubsystemBudgets();
  }

  /**
   * Re-probes using an actual created WebGL context (for guaranteed accurate GPU/texture
   * parameters) and locks in the recommended profile. Also kicks off the local-only async
   * extended hardware probe (Client Hints / WebGPU / native Android bridge).
   */
  public initializeWithContext(
    gl?: WebGLRenderingContext | WebGL2RenderingContext | null,
    initialSettings?: AdaptiveGraphicsSettingsInput
  ): DeviceProfileResult {
    this.capabilities = probeDeviceCapabilities(gl);
    this.detectionResult = classifyDeviceProfile(this.capabilities);
    this.initialized = true;

    if (initialSettings) {
      this.syncFromSettings(initialSettings);
    } else {
      const rec = this.detectionResult.recommendedProfile;
      this.monitor.resetForProfile(rec);
      this.dynamicResolutionEnabled = getQualityProfile(rec).dynamicResolutionDefault;
      this.syncSubsystemBudgets();
    }

    // Only query high-entropy Client Hints / WebGPU adapter info if user has explicitly granted consent.
    if (DeviceConsentManager.isDiagnosticsAllowed()) {
      this.hydrateFromSavedOrProbeExtended();
    }

    this.emitChange();
    return this.detectionResult;
  }

  private hydrateFromSavedOrProbeExtended(forceFreshProbe = false): void {
    if (typeof window === 'undefined') return;
    const saved = DeviceConsentManager.getRecord().savedDiagnostics;
    if (saved && !forceFreshProbe) {
      this.capabilities = {
        ...this.capabilities,
        deviceManufacturer: saved.deviceManufacturer,
        deviceModel: saved.deviceModel,
        platformVersion: saved.platformVersion,
        browserFullVersion: saved.browserFullVersion,
        processorModelReported: saved.processorModelReported,
        cpuArchitecture: saved.cpuArchitecture,
        webgpuSupported: saved.webgpuSupported,
        webgpuAdapterDescription: saved.webgpuAdapterDescription,
      };
      return;
    }

    if (this.extendedProbeStarted && !forceFreshProbe) return;
    this.extendedProbeStarted = true;
    void probeExtendedHardwareSignals().then((ext) => {
      if (!DeviceConsentManager.isDiagnosticsAllowed()) return;
      this.capabilities = {
        ...this.capabilities,
        deviceManufacturer: ext.deviceManufacturer,
        deviceModel: ext.deviceModel,
        platformVersion: ext.platformVersion,
        browserFullVersion: ext.browserFullVersion,
        processorModelReported: ext.processorModelReported,
        cpuArchitecture: ext.cpuArchitecture,
        webgpuSupported: ext.webgpuSupported,
        webgpuAdapterDescription: ext.webgpuAdapterDescription,
      };
      DeviceConsentManager.saveExtendedDiagnostics({
        ...ext,
        capturedAtIso: new Date().toISOString(),
      });
      this.emitChange();
    });
  }

  /**
   * Applies the user's explicit one-time or Settings consent choice.
   * Granting triggers a single local-only extended probe; declining clears extended fields
   * while preserving safe baseline auto-optimization so gameplay is never blocked.
   */
  public applyConsentDecision(decision: 'granted' | 'declined'): void {
    if (decision === 'granted') {
      DeviceConsentManager.grantConsent();
      this.hydrateFromSavedOrProbeExtended(true);
    } else {
      DeviceConsentManager.declineConsent();
      this.extendedProbeStarted = false;
      this.capabilities = {
        ...this.capabilities,
        deviceManufacturer: null,
        deviceModel: null,
        platformVersion: null,
        browserFullVersion: null,
        processorModelReported: null,
        cpuArchitecture: null,
        webgpuSupported: false,
        webgpuAdapterDescription: null,
      };
    }
    this.emitChange();
  }

  /**
   * Deletes saved extended hardware diagnostics from local storage and memory.
   */
  public clearSavedDiagnostics(): void {
    DeviceConsentManager.deleteSavedDiagnostics();
    this.extendedProbeStarted = false;
    this.capabilities = {
      ...this.capabilities,
      deviceManufacturer: null,
      deviceModel: null,
      platformVersion: null,
      browserFullVersion: null,
      processorModelReported: null,
      cpuArchitecture: null,
      webgpuSupported: false,
      webgpuAdapterDescription: null,
    };
    this.emitChange();
  }

  private resolveEffectiveAutoCeiling(): PerformanceProfileId {
    if (this.capabilities.isSoftwareRenderer) {
      return this.detectionResult.recommendedProfile;
    }
    if (this.manualHintProfile) {
      return this.manualHintProfile;
    }
    return this.detectionResult.recommendedProfile;
  }

  private syncSubsystemBudgets(): void {
    const activeProfile = this.getActiveProfile();
    AssetStreamingManager.setDeviceBudget(
      activeProfile.id,
      this.capabilities.effectiveMemoryGb
    );
    const desiredTexRes: 64 | 128 =
      activeProfile.id === 'safe_mobile' ||
      this.textureQuality === 'low' ||
      this.userMode === 'ultra_performance'
        ? 64
        : 128;
    setProceduralTextureResolution(desiredTexRes);
  }

  public syncFromSettings(settings: AdaptiveGraphicsSettingsInput): QualityProfileConfig {
    const prevMode = this.userMode;
    const prevActive = this.monitor.getActiveProfileId();
    const prevManualProcessor = this.manualProcessorProfile;
    const prevResolutionTarget = this.resolutionTarget;
    const prevFpsCap = this.userFpsCap;

    this.userMode = settings.graphicsQuality || 'auto';
    this.resolutionTarget = settings.resolutionTarget || 'auto';
    this.userFpsCap =
      typeof settings.fpsCap === 'number' && Number.isFinite(settings.fpsCap) && settings.fpsCap > 0
        ? Math.round(settings.fpsCap)
        : 0;
    this.manualProcessorProfile = settings.manualProcessorProfile || 'auto';
    this.customDeviceModelNote = (settings.customDeviceModelNote || '').trim().slice(0, 48);

    const manualHint = resolveManualProcessorHint(this.manualProcessorProfile);
    this.manualHintProfile = manualHint.profileHint;
    this.manualProcessorLabel = manualHint.label;

    const autoTarget = this.resolveEffectiveAutoCeiling();
    const resolvedId = resolveProfileForMode(this.userMode, autoTarget);
    const resolvedProfile = getQualityProfile(resolvedId);

    this.textureQuality = settings.textureQuality || (resolvedProfile.rank <= 1 ? 'medium' : 'high');
    this.effectsQuality = settings.effectsQuality || (resolvedProfile.rank <= 1 ? 'medium' : 'high');
    this.animationQuality =
      settings.animationQuality || (resolvedProfile.rank === 0 ? 'low' : resolvedProfile.rank === 1 ? 'medium' : 'high');
    this.environmentLod =
      settings.environmentLod || (resolvedProfile.rank <= 1 ? 'medium' : 'high');
    this.particleDensity =
      typeof settings.particleDensity === 'number' && Number.isFinite(settings.particleDensity)
        ? Math.max(0.25, Math.min(1.5, settings.particleDensity))
        : 1.0;
    this.userShadowsEnabled =
      typeof settings.shadowsEnabled === 'boolean' ? settings.shadowsEnabled : null;

    this.dynamicResolutionEnabled =
      typeof settings.adaptiveDynamicResolution === 'boolean'
        ? settings.adaptiveDynamicResolution
        : this.userMode === 'auto' ||
            this.userMode === 'ultra_performance' ||
            this.userMode === 'ultra_smooth_120' ||
            this.userMode === 'high_perf_90' ||
            this.userMode === 'stable_60' ||
            this.userMode === 'low_end_stability'
          ? resolvedProfile.dynamicResolutionDefault
          : false;

    const allowManualScale =
      this.userMode === 'custom' || (!this.dynamicResolutionEnabled && typeof settings.renderScale === 'number');
    this.customRenderScale =
      allowManualScale && typeof settings.renderScale === 'number'
        ? Math.max(0.5, Math.min(1.5, settings.renderScale))
        : this.userMode === 'ultra_performance'
          ? 0.64
          : null;

    this.customShadowResolution =
      typeof settings.shadowResolution === 'number' ? settings.shadowResolution : null;

    if (
      prevMode !== this.userMode ||
      prevActive !== resolvedId ||
      prevManualProcessor !== this.manualProcessorProfile
    ) {
      this.monitor.resetForProfile(
        resolvedId,
        this.customRenderScale ?? resolvedProfile.renderScaleDefault,
        1.8
      );
      this.syncSubsystemBudgets();
      this.emitChange();
    } else if (this.customRenderScale !== null && !this.dynamicResolutionEnabled) {
      this.monitor.setManualRenderScale(this.customRenderScale);
      this.syncSubsystemBudgets();
      if (prevResolutionTarget !== this.resolutionTarget || prevFpsCap !== this.userFpsCap) {
        this.emitChange();
      }
    } else {
      this.syncSubsystemBudgets();
      if (prevResolutionTarget !== this.resolutionTarget || prevFpsCap !== this.userFpsCap) {
        this.emitChange();
      }
    }

    return this.getActiveProfile();
  }

  public getCapabilities(): DeviceCapabilities {
    return this.capabilities;
  }

  public getDetectionResult(): DeviceProfileResult {
    return this.detectionResult;
  }

  public getDetectedProfileId(): PerformanceProfileId {
    return this.detectionResult.recommendedProfile;
  }

  public getActiveProfileId(): PerformanceProfileId {
    return this.monitor.getActiveProfileId();
  }

  public getActiveProfile(): QualityProfileConfig {
    return getQualityProfile(this.monitor.getActiveProfileId());
  }

  public getUserMode(): GraphicsPresetMode {
    return this.userMode;
  }

  public isDynamicResolutionEnabled(): boolean {
    return this.dynamicResolutionEnabled;
  }

  public getRenderScale(): number {
    if (!this.dynamicResolutionEnabled && this.customRenderScale !== null) {
      return this.customRenderScale;
    }
    return this.monitor.getDynamicRenderScale();
  }

  public getParticleBudgetScale(): number {
    const effectsMult =
      this.effectsQuality === 'low'
        ? 0.55
        : this.effectsQuality === 'medium'
          ? 0.8
          : this.effectsQuality === 'ultra'
            ? 1.15
            : 1.0;
    return Math.max(0.2, Math.min(1.5, this.monitor.getDynamicParticleScale() * effectsMult * this.particleDensity));
  }

  public getEnvironmentLod(): 'low' | 'medium' | 'high' | 'ultra' {
    return this.environmentLod;
  }

  public notifySceneTransition(): void {
    this.monitor.notifySceneTransition(2.2);
  }

  public recordRafDelta(rawDeltaMs: number): number {
    return this.refreshEstimator.recordRafDelta(rawDeltaMs);
  }

  public getMeasuredRefreshHz(): number {
    return this.refreshEstimator.getEstimatedHz();
  }

  public getEffectiveFpsPolicy(): TargetFpsPolicy {
    return resolveTargetFpsForMode({
      mode: this.userMode,
      profile: this.getActiveProfile(),
      userFpsCap: this.userFpsCap,
      measuredRefreshHz: this.refreshEstimator.getEstimatedHz(),
      stepDownTargetFps: this.monitor.getStepDownTargetFps(),
    });
  }

  public recordFrame(
    frameMs: number,
    dtSec: number,
    telemetry?: FrameTelemetryInput
  ): AdaptiveTickOutcome {
    const fpsPolicy = this.getEffectiveFpsPolicy();
    const allowFpsStepDown =
      this.userMode === 'ultra_smooth_120' || this.userMode === 'high_perf_90';
    const outcome = this.monitor.recordFrame(frameMs, dtSec, {
      allowProfileStep: this.userMode === 'auto',
      allowDynamicResolution: this.dynamicResolutionEnabled,
      ceilingProfileId: this.resolveEffectiveAutoCeiling(),
      targetFpsOverride: fpsPolicy.targetFps,
      allowFpsStepDown,
      measuredRefreshHz: this.refreshEstimator.getEstimatedHz(),
      isSoftwareRenderer: this.capabilities.isSoftwareRenderer,
      cpuMs: telemetry?.cpuMs,
      gpuMs: telemetry?.gpuMs ?? null,
      gpuTimingAvailable:
        typeof telemetry?.gpuTimingAvailable === 'boolean'
          ? telemetry.gpuTimingAvailable
          : Boolean(this.capabilities.gpuTimerQuerySupported),
      isAssetLoading:
        typeof telemetry?.isAssetLoading === 'boolean'
          ? telemetry.isAssetLoading
          : AssetStreamingManager.isActivelyStreaming(),
      networkRttMs: telemetry?.networkRttMs,
      networkJitterMs: telemetry?.networkJitterMs,
      packetLossPct: telemetry?.packetLossPct,
    });

    if (outcome.profileChanged) {
      this.syncSubsystemBudgets();
    }
    if (outcome.profileChanged || outcome.renderScaleChanged || outcome.targetFpsChanged) {
      this.emitChange();
    }

    return outcome;
  }

  public computeEffectivePixelRatio(
    viewportWidth: number,
    viewportHeight: number,
    isPreview = false
  ): number {
    const profile = this.getActiveProfile();
    const nativeDpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : this.capabilities.devicePixelRatio;
    const renderScale = isPreview
      ? Math.max(0.7, Math.min(1.0, this.getRenderScale()))
      : this.getRenderScale();

    if (this.capabilities.isSoftwareRenderer) {
      return isPreview ? 1.0 : Math.min(1.0, renderScale);
    }

    let baseMaxCanvasPixels =
      this.userMode === 'ultra_performance'
        ? Math.min(profile.maxCanvasPixels, 780_000)
        : this.userMode === 'stable_60' || this.userMode === 'low_end_stability'
          ? Math.min(profile.maxCanvasPixels, 921_600)
          : this.userMode === 'ultra_smooth_120'
            ? Math.min(profile.maxCanvasPixels, 2_073_600)
            : profile.maxCanvasPixels;

    baseMaxCanvasPixels = resolveResolutionTargetPixelCap(
      this.resolutionTarget,
      baseMaxCanvasPixels
    );

    const maxDprForTarget =
      this.resolutionTarget === 'native' || this.resolutionTarget === '1440p'
        ? Math.max(profile.maxDpr, Math.min(2.0, nativeDpr))
        : profile.maxDpr;

    return computeBoundedPixelRatio(
      viewportWidth,
      viewportHeight,
      nativeDpr,
      isPreview ? profile.previewMaxDpr : maxDprForTarget,
      renderScale,
      isPreview ? profile.previewMaxCanvasPixels : baseMaxCanvasPixels
    );
  }

  public getEffectiveShadowMapSize(isPreview = false): number {
    if (this.capabilities.isSoftwareRenderer) return 0;
    if (!isPreview && (this.userMode === 'ultra_performance' || this.userShadowsEnabled === false)) {
      return 0;
    }
    const profile = this.getActiveProfile();
    const enabled = isPreview
      ? profile.previewShadowsEnabled
      : this.userShadowsEnabled !== null
        ? this.userShadowsEnabled && profile.shadowsEnabled
        : profile.shadowsEnabled;
    if (!enabled) return 0;

    const requested =
      !isPreview && this.customShadowResolution !== null
        ? Math.min(this.customShadowResolution, profile.shadowMapSize * 2)
        : isPreview
          ? profile.previewShadowMapSize
          : profile.shadowMapSize;

    // Never request a shadow map larger than hardware MAX_TEXTURE_SIZE / 2
    const hardwareCap = Math.max(512, Math.floor(this.capabilities.maxTextureSize / 2));
    return Math.min(requested, hardwareCap);
  }

  public getEffectiveAnisotropy(renderer?: THREE.WebGLRenderer | null): number {
    const profile = this.getActiveProfile();
    const texCap =
      this.textureQuality === 'low'
        ? 1
        : this.textureQuality === 'medium'
          ? 2
          : this.textureQuality === 'high'
            ? 8
            : 16;
    const hwMax = renderer
      ? renderer.capabilities.getMaxAnisotropy()
      : this.capabilities.maxAnisotropy;
    return Math.max(1, Math.min(profile.anisotropy, texCap, hwMax || 1));
  }

  /**
   * Applies active quality profile + dynamic render scale cleanly to the main Three.js
   * renderer and primary directional shadow light. Avoids redundant resize/disposal work.
   */
  public applyToMainRenderer(
    renderer: THREE.WebGLRenderer,
    keyLight: THREE.DirectionalLight | null,
    viewportWidth: number,
    viewportHeight: number,
    isSoftwareGl: boolean
  ): { pixelRatio: number; shadowMapSize: number; shadowsEnabled: boolean } {
    const profile = this.getActiveProfile();
    const safeW = Math.max(1, Math.round(viewportWidth));
    const safeH = Math.max(1, Math.round(viewportHeight));
    const pixelRatio = this.computeEffectivePixelRatio(safeW, safeH, false);

    const expectedBufW = Math.max(1, Math.round(safeW * pixelRatio));
    const expectedBufH = Math.max(1, Math.round(safeH * pixelRatio));
    const pixelRatioChanged = Math.abs(renderer.getPixelRatio() - pixelRatio) > 0.015;
    const bufferMismatch =
      Math.abs(renderer.domElement.width - expectedBufW) > 1 ||
      Math.abs(renderer.domElement.height - expectedBufH) > 1;

    if (pixelRatioChanged) {
      renderer.setPixelRatio(pixelRatio);
    }
    if (pixelRatioChanged || bufferMismatch) {
      renderer.setSize(safeW, safeH, false);
    }
    this.lastAppliedPixelRatio = pixelRatio;
    this.lastViewportWidth = safeW;
    this.lastViewportHeight = safeH;
    this.lastInternalBufferWidth = renderer.domElement.width || expectedBufW;
    this.lastInternalBufferHeight = renderer.domElement.height || expectedBufH;

    renderer.toneMappingExposure = profile.toneMappingExposure;

    const allowShadows =
      !isSoftwareGl &&
      this.userMode !== 'ultra_performance' &&
      (this.userShadowsEnabled === null ? profile.shadowsEnabled : this.userShadowsEnabled && profile.shadowsEnabled);
    const targetShadowSize = allowShadows ? this.getEffectiveShadowMapSize(false) : 0;
    const shadowsEnabled = allowShadows && targetShadowSize > 0;

    renderer.shadowMap.enabled = shadowsEnabled;
    if (shadowsEnabled) {
      const targetType =
        profile.shadowType === 'basic'
          ? THREE.BasicShadowMap
          : profile.shadowType === 'pcf'
            ? THREE.PCFShadowMap
            : THREE.PCFSoftShadowMap;
      if (renderer.shadowMap.type !== targetType) {
        renderer.shadowMap.type = targetType;
      }
      // If shadow cadence > 1 frame, manage shadow updates manually to save mobile GPU cost
      renderer.shadowMap.autoUpdate = profile.shadowUpdateIntervalFrames <= 1;
    } else {
      renderer.shadowMap.autoUpdate = false;
    }

    if (keyLight) {
      keyLight.castShadow = shadowsEnabled;
      if (shadowsEnabled && targetShadowSize > 0) {
        if (
          keyLight.shadow.mapSize.width !== targetShadowSize ||
          keyLight.shadow.mapSize.height !== targetShadowSize
        ) {
          keyLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
          if (keyLight.shadow.map) {
            keyLight.shadow.map.dispose();
            keyLight.shadow.map = null;
          }
          renderer.shadowMap.needsUpdate = true;
        }
      } else if (!shadowsEnabled && keyLight.shadow.map) {
        keyLight.shadow.map.dispose();
        keyLight.shadow.map = null;
      }
    }

    this.lastAppliedShadowSize = targetShadowSize;
    this.lastAppliedShadowsEnabled = shadowsEnabled;
    return { pixelRatio, shadowMapSize: targetShadowSize, shadowsEnabled };
  }

  public shouldUpdateShadowMap(frameCounter: number): boolean {
    const profile = this.getActiveProfile();
    if (!this.lastAppliedShadowsEnabled || this.capabilities.isSoftwareRenderer) return false;
    if (profile.shadowUpdateIntervalFrames <= 1) return true;
    return frameCounter % profile.shadowUpdateIntervalFrames === 0;
  }

  public getRemoteActorLod(
    distanceSq: number,
    frameCounter: number,
    actorIndex: number
  ): RemoteActorLodDecision {
    return evaluateRemoteActorLod(
      distanceSq,
      this.getActiveProfile(),
      frameCounter,
      actorIndex,
      this.animationQuality
    );
  }

  /**
   * Lightweight O(1) snapshot of Three.js renderer draw calls, triangles, GPU memory counts,
   * and live internal drawing buffer dimensions. Intended to be called every ~500ms.
   */
  public recordRendererInfo(
    renderer: THREE.WebGLRenderer,
    viewportWidth: number,
    viewportHeight: number
  ): void {
    this.lastViewportWidth = Math.max(1, Math.round(viewportWidth));
    this.lastViewportHeight = Math.max(1, Math.round(viewportHeight));
    this.lastInternalBufferWidth =
      renderer.domElement.width || Math.round(this.lastViewportWidth * this.lastAppliedPixelRatio);
    this.lastInternalBufferHeight =
      renderer.domElement.height || Math.round(this.lastViewportHeight * this.lastAppliedPixelRatio);
    this.lastDrawCalls = renderer.info?.render?.calls ?? 0;
    this.lastTriangles = renderer.info?.render?.triangles ?? 0;
    this.lastGeometries = renderer.info?.memory?.geometries ?? 0;
    this.lastTextures = renderer.info?.memory?.textures ?? 0;
  }

  public getDiagnosticsSnapshot(): AdaptiveDiagnosticsSnapshot {
    const profile = this.getActiveProfile();
    const isLikelyIntegratedOnDesktop =
      !this.capabilities.isMobile &&
      (this.capabilities.gpuClass === 'integrated_desktop' ||
        this.capabilities.isSoftwareRenderer);
    const gpuHonest = formatHonestGpuRenderer(this.capabilities.gpuRendererLocal);
    const procHonest = formatHonestProcessorModel(this.capabilities.processorModelReported);
    const modelHonest = formatHonestDeviceModel(this.capabilities.deviceModel);
    const consentRec = DeviceConsentManager.getRecord();
    const secureReport = evaluateSecureContextCapabilities({
      isSecureContext: this.capabilities.isSecureContext,
      hasDeviceMemory: this.capabilities.deviceMemoryGb !== null,
      hasUserAgentData:
        typeof navigator !== 'undefined' &&
        Boolean((navigator as Navigator & { userAgentData?: unknown }).userAgentData),
      hasWebGpu: Boolean(this.capabilities.webgpuSupported),
    });
    const metrics = this.monitor.getSnapshot();
    const fpsPolicy = this.getEffectiveFpsPolicy();
    const manualHintOverriddenByRuntime = Boolean(
      this.manualHintProfile &&
        getQualityProfile(profile.id).rank < getQualityProfile(this.manualHintProfile).rank
    );
    const maxDim = Math.max(this.lastInternalBufferWidth, this.lastInternalBufferHeight);
    const minDim = Math.min(this.lastInternalBufferWidth, this.lastInternalBufferHeight);
    const isNative1080pOrHigher = maxDim >= 1900 && minDim >= 1060;
    const thermalStateLabel = metrics.thermalThrottleDetected
      ? 'Sustained Thermal Pressure (Inferred from Frame-Time Drift)'
      : 'Nominal (No Sustained Thermal Drift Inferred)';

    return {
      initialized: this.initialized,
      userMode: this.userMode,
      badge: getPresetBadgeForMode(this.userMode, profile.id),
      detectedProfileId: this.detectionResult.recommendedProfile,
      activeProfileId: profile.id,
      activeProfileLabel: profile.label,
      targetResolutionLabel: profile.targetResolutionLabel,
      hardwareCategory: this.detectionResult.hardwareCategory,
      hardwareCategoryLabel: this.detectionResult.hardwareCategoryLabel,
      deviceCategoryLabel: this.detectionResult.deviceCategoryLabel,
      detectionConfidence: this.detectionResult.confidence,
      detectionReasons: [...this.detectionResult.reasons],
      dynamicResolutionEnabled: this.dynamicResolutionEnabled,
      effectivePixelRatio: this.lastAppliedPixelRatio,
      shadowMapSizeApplied: this.lastAppliedShadowSize,
      shadowsEnabled: this.lastAppliedShadowsEnabled,
      maxTextureSize: this.capabilities.maxTextureSize,
      webglVersion: this.capabilities.webglVersion,
      gpuClass: this.capabilities.gpuClass,
      gpuRenderer: this.capabilities.gpuRendererLocal || '',
      gpuVendor: this.capabilities.gpuVendorLocal || '',
      gpuExposed: gpuHonest.exposed,
      gpuDisplayLabel: gpuHonest.displayLabel,
      processorExposed: procHonest.exposed,
      processorDisplayLabel: procHonest.displayLabel,
      deviceManufacturer: this.capabilities.deviceManufacturer ?? null,
      deviceModel: this.capabilities.deviceModel ?? null,
      deviceModelExposed: modelHonest.exposed,
      deviceModelDisplayLabel: modelHonest.displayLabel,
      platformVersion: this.capabilities.platformVersion ?? null,
      browserFullVersion: this.capabilities.browserFullVersion ?? null,
      cpuArchitecture: this.capabilities.cpuArchitecture ?? null,
      webgpuSupported: Boolean(this.capabilities.webgpuSupported),
      webgpuAdapterDescription: this.capabilities.webgpuAdapterDescription ?? null,
      gpuTimerQuerySupported: Boolean(this.capabilities.gpuTimerQuerySupported),
      consentStatus: consentRec.status,
      consentDecidedAtIso: consentRec.decidedAtIso,
      isSecureContext: secureReport.isSecureContext,
      secureContextNote: secureReport.summaryNote,
      secureContextUnavailableApis: secureReport.restrictedApis,
      manualProcessorProfile: this.manualProcessorProfile,
      manualProcessorLabel: this.manualProcessorLabel,
      customDeviceModelNote: this.customDeviceModelNote,
      manualHintOverriddenByRuntime,
      textureQuality: this.textureQuality,
      effectsQuality: this.effectsQuality,
      animationQuality: this.animationQuality,
      environmentLod: this.environmentLod,
      particleDensity: this.particleDensity,
      isSoftwareRenderer: this.capabilities.isSoftwareRenderer,
      isLikelyIntegratedOnDesktop,
      viewportWidth: this.lastViewportWidth,
      viewportHeight: this.lastViewportHeight,
      internalBufferWidth: this.lastInternalBufferWidth,
      internalBufferHeight: this.lastInternalBufferHeight,
      internalWidth: this.lastInternalBufferWidth,
      internalHeight: this.lastInternalBufferHeight,
      resolutionTarget: this.resolutionTarget,
      isNative1080pOrHigher,
      measuredRefreshHz: this.refreshEstimator.getEstimatedHz(),
      effectiveFpsTarget: fpsPolicy.targetFps,
      effectiveFpsCap: fpsPolicy.effectiveCap,
      refreshRateGated: fpsPolicy.refreshGated,
      refreshRateNote: fpsPolicy.note,
      thermalStateLabel,
      drawCalls: this.lastDrawCalls,
      triangles: this.lastTriangles,
      geometries: this.lastGeometries,
      textures: this.lastTextures,
      isMobile: this.capabilities.isMobile,
      hasTouch: this.capabilities.hasTouch,
      deviceMemoryGb: this.capabilities.deviceMemoryGb,
      effectiveMemoryGb: this.capabilities.effectiveMemoryGb,
      hardwareConcurrency: this.capabilities.hardwareConcurrency,
      devicePixelRatio: this.capabilities.devicePixelRatio,
      screenWidth: this.capabilities.screenWidth,
      screenHeight: this.capabilities.screenHeight,
      maxAnisotropy: this.capabilities.maxAnisotropy,
      compressedTextureFormats: [...this.capabilities.compressedTextureFormats],
      osLabel: this.capabilities.osLabel || 'Unknown OS',
      browserLabel: this.capabilities.browserLabel || 'Web Browser',
      platformLabel: this.capabilities.platformLabel || 'Unknown',
      assetBudget: AssetStreamingManager.getSnapshot(),
      metrics,
    };
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // ignore listener errors
      }
    }
  }
}

export const AdaptiveGraphicsManager = new AdaptiveGraphicsManagerImpl();
