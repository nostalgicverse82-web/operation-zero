export type PerformanceProfileId =
  | 'safe_mobile'
  | 'balanced_mobile'
  | 'high_mobile'
  | 'desktop_high'
  | 'desktop_ultra';

export type GraphicsPresetMode =
  | 'auto'
  | 'ultra_smooth_120'
  | 'high_perf_90'
  | 'stable_60'
  | 'low_end_stability'
  | 'ultra_performance'
  | 'safe'
  | 'low'
  | 'medium'
  | 'high'
  | 'ultra'
  | 'very_low'
  | 'custom';

export type ResolutionTargetMode = 'auto' | '720p' | '900p' | '1080p' | '1440p' | 'native';

export interface TargetFpsPolicy {
  requestedFps: number;
  targetFps: number;
  effectiveCap: number; // 0 = uncapped (browser rAF)
  refreshGated: boolean;
  note: string;
}

export type ShadowFilterType = 'none' | 'basic' | 'pcf' | 'pcf_soft';

export interface QualityProfileConfig {
  id: PerformanceProfileId;
  rank: number; // 0 (lightest) .. 4 (highest)
  label: string;
  shortLabel: string;
  targetResolutionLabel: string;
  description: string;
  targetFps: number;
  defaultFpsCap: number; // 0 = uncapped
  renderScaleMin: number;
  renderScaleDefault: number;
  renderScaleMax: number;
  emergencyRenderScaleFloor: number;
  maxDpr: number;
  previewMaxDpr: number;
  maxCanvasPixels: number;
  previewMaxCanvasPixels: number;
  antialias: boolean;
  previewAntialias: boolean;
  shadowsEnabled: boolean;
  previewShadowsEnabled: boolean;
  shadowMapSize: 0 | 512 | 1024 | 2048 | 4096;
  previewShadowMapSize: 0 | 512 | 1024 | 2048;
  shadowType: ShadowFilterType;
  shadowUpdateIntervalFrames: number;
  textureSizeCap: 256 | 512 | 1024;
  anisotropy: 1 | 2 | 4 | 8 | 16;
  envMapIntensityScale: number;
  toneMappingExposure: number;
  particleBudgetScale: number;
  maxExplosionLights: number;
  remoteAnimLodNearDist: number;
  remoteAnimLodFarDist: number;
  distantAnimSkipFrames: number;
  weaponCacheMaxEntries: number;
  maxAudioVoices: number;
  hudSyncIntervalMs: number;
  arenaQualityBucket: 'low' | 'medium' | 'high' | 'ultra';
  effectsPoolTier: 'low_memory' | 'balanced' | 'high' | 'ultra';
  dynamicResolutionDefault: boolean;
}

export const PROFILE_ORDER: readonly PerformanceProfileId[] = [
  'safe_mobile',
  'balanced_mobile',
  'high_mobile',
  'desktop_high',
  'desktop_ultra',
] as const;

/**
 * Five carefully engineered graphics profiles balancing playability and visual craft.
 *
 * 720p-1080p-4K RENDERING POLICY:
 * - Lower-end supported mobile (`safe_mobile`) targets 720p-class internal rendering (up to 1280x720 = 921,600 px)
 *   where the GPU sustains smooth frame pacing, while keeping native-resolution crisp HUD text.
 * - If weak/overheated silicon cannot sustain 720p, an explicit emergency stability floor lowers internal
 *   scale gracefully rather than faking smooth FPS.
 * - Mid-range mobile scales 720p-900p; high-end/flagship mobile targets native 1080p; desktop targets
 *   native 1080p / 1440p / 4K with optional supersampling.
 */
export const QUALITY_PROFILES: Record<PerformanceProfileId, QualityProfileConfig> = {
  safe_mobile: {
    id: 'safe_mobile',
    rank: 0,
    label: 'Safe / 720p Mobile',
    shortLabel: 'SAFE 720P',
    targetResolutionLabel: '720p-Class Internal (up to 1280×720)',
    description:
      'Engineered for 4GB RAM Android and entry-level mobile GPUs. Targets 720p-class internal 3D rendering with crisp native HUD, tight asset budgets, and thermal stability.',
    targetFps: 30,
    defaultFpsCap: 60,
    renderScaleMin: 0.65,
    renderScaleDefault: 0.82,
    renderScaleMax: 1.0,
    emergencyRenderScaleFloor: 0.52,
    maxDpr: 1.25,
    previewMaxDpr: 1.15,
    maxCanvasPixels: 921_600, // 1280x720 true 720p-class internal ceiling
    previewMaxCanvasPixels: 680_000,
    antialias: false,
    previewAntialias: false,
    shadowsEnabled: false,
    previewShadowsEnabled: false,
    shadowMapSize: 0,
    previewShadowMapSize: 0,
    shadowType: 'none',
    shadowUpdateIntervalFrames: 0,
    textureSizeCap: 256,
    anisotropy: 1,
    envMapIntensityScale: 0.96,
    toneMappingExposure: 1.14,
    particleBudgetScale: 0.38,
    maxExplosionLights: 1,
    remoteAnimLodNearDist: 16,
    remoteAnimLodFarDist: 30,
    distantAnimSkipFrames: 4,
    weaponCacheMaxEntries: 3,
    maxAudioVoices: 8,
    hudSyncIntervalMs: 90,
    arenaQualityBucket: 'low',
    effectsPoolTier: 'low_memory',
    dynamicResolutionDefault: true,
  },
  balanced_mobile: {
    id: 'balanced_mobile',
    rank: 1,
    label: 'Balanced Mobile (720p–900p)',
    shortLabel: 'BALANCED',
    targetResolutionLabel: '720p–900p Internal (up to 1600×900)',
    description:
      'Balanced for capable mid-range Snapdragon/Dimensity/Exynos GPUs and entry laptops. Clean shadows with reduced update cadence and dynamic 720p–900p scaling.',
    targetFps: 45,
    defaultFpsCap: 60,
    renderScaleMin: 0.72,
    renderScaleDefault: 0.88,
    renderScaleMax: 1.0,
    emergencyRenderScaleFloor: 0.58,
    maxDpr: 1.35,
    previewMaxDpr: 1.35,
    maxCanvasPixels: 1_440_000, // 1600x900
    previewMaxCanvasPixels: 1_050_000,
    antialias: false,
    previewAntialias: true,
    shadowsEnabled: true,
    previewShadowsEnabled: true,
    shadowMapSize: 512,
    previewShadowMapSize: 512,
    shadowType: 'basic',
    shadowUpdateIntervalFrames: 3,
    textureSizeCap: 512,
    anisotropy: 2,
    envMapIntensityScale: 1.0,
    toneMappingExposure: 1.12,
    particleBudgetScale: 0.6,
    maxExplosionLights: 2,
    remoteAnimLodNearDist: 22,
    remoteAnimLodFarDist: 42,
    distantAnimSkipFrames: 3,
    weaponCacheMaxEntries: 5,
    maxAudioVoices: 12,
    hudSyncIntervalMs: 66,
    arenaQualityBucket: 'medium',
    effectsPoolTier: 'balanced',
    dynamicResolutionDefault: true,
  },
  high_mobile: {
    id: 'high_mobile',
    rank: 2,
    label: 'High Mobile / Native 1080p',
    shortLabel: 'HIGH 1080P',
    targetResolutionLabel: 'Native 1080p Internal (1920×1080)',
    description:
      'Native 1080p rendering, filtered shadows, and smooth 60 FPS for high-performance/flagship mobile GPUs and standard desktop/laptop silicon.',
    targetFps: 60,
    defaultFpsCap: 60,
    renderScaleMin: 0.8,
    renderScaleDefault: 1.0,
    renderScaleMax: 1.15,
    emergencyRenderScaleFloor: 0.66,
    maxDpr: 1.65,
    previewMaxDpr: 1.6,
    maxCanvasPixels: 2_073_600, // True native 1920x1080
    previewMaxCanvasPixels: 1_650_000,
    antialias: true,
    previewAntialias: true,
    shadowsEnabled: true,
    previewShadowsEnabled: true,
    shadowMapSize: 1024,
    previewShadowMapSize: 1024,
    shadowType: 'pcf',
    shadowUpdateIntervalFrames: 2,
    textureSizeCap: 512,
    anisotropy: 4,
    envMapIntensityScale: 1.05,
    toneMappingExposure: 1.1,
    particleBudgetScale: 0.82,
    maxExplosionLights: 3,
    remoteAnimLodNearDist: 30,
    remoteAnimLodFarDist: 56,
    distantAnimSkipFrames: 2,
    weaponCacheMaxEntries: 8,
    maxAudioVoices: 16,
    hudSyncIntervalMs: 55,
    arenaQualityBucket: 'medium',
    effectsPoolTier: 'balanced',
    dynamicResolutionDefault: true,
  },
  desktop_high: {
    id: 'desktop_high',
    rank: 3,
    label: 'Desktop High (1080p–1440p)',
    shortLabel: 'HIGH',
    targetResolutionLabel: 'Native 1080p–1440p (up to 2560×1440)',
    description:
      'Full native resolution, soft 2048px shadows, 8x anisotropic filtering, and full combat VFX for dedicated PC GPUs and high-end integrated silicon.',
    targetFps: 60,
    defaultFpsCap: 0,
    renderScaleMin: 0.82,
    renderScaleDefault: 1.0,
    renderScaleMax: 1.25,
    emergencyRenderScaleFloor: 0.72,
    maxDpr: 1.75,
    previewMaxDpr: 2.0,
    maxCanvasPixels: 3_686_400, // 2560x1440
    previewMaxCanvasPixels: 2_800_000,
    antialias: true,
    previewAntialias: true,
    shadowsEnabled: true,
    previewShadowsEnabled: true,
    shadowMapSize: 2048,
    previewShadowMapSize: 1024,
    shadowType: 'pcf_soft',
    shadowUpdateIntervalFrames: 1,
    textureSizeCap: 512,
    anisotropy: 8,
    envMapIntensityScale: 1.12,
    toneMappingExposure: 1.08,
    particleBudgetScale: 1.0,
    maxExplosionLights: 4,
    remoteAnimLodNearDist: 42,
    remoteAnimLodFarDist: 76,
    distantAnimSkipFrames: 2,
    weaponCacheMaxEntries: 14,
    maxAudioVoices: 24,
    hudSyncIntervalMs: 50,
    arenaQualityBucket: 'high',
    effectsPoolTier: 'high',
    dynamicResolutionDefault: false,
  },
  desktop_ultra: {
    id: 'desktop_ultra',
    rank: 4,
    label: 'Desktop Ultra (1080p–4K)',
    shortLabel: 'ULTRA',
    targetResolutionLabel: 'Native 1080p–4K (up to 3840×2160)',
    description:
      'Uncompromised PC flagship presentation: full native/4K DPR, 4096px soft shadows, 16x anisotropic filtering, maximum LOD range, and full VFX.',
    targetFps: 120,
    defaultFpsCap: 0,
    renderScaleMin: 0.88,
    renderScaleDefault: 1.0,
    renderScaleMax: 1.5,
    emergencyRenderScaleFloor: 0.75,
    maxDpr: 2.0,
    previewMaxDpr: 2.0,
    maxCanvasPixels: 8_294_400, // 3840x2160
    previewMaxCanvasPixels: 4_147_200,
    antialias: true,
    previewAntialias: true,
    shadowsEnabled: true,
    previewShadowsEnabled: true,
    shadowMapSize: 4096,
    previewShadowMapSize: 2048,
    shadowType: 'pcf_soft',
    shadowUpdateIntervalFrames: 1,
    textureSizeCap: 1024,
    anisotropy: 16,
    envMapIntensityScale: 1.18,
    toneMappingExposure: 1.08,
    particleBudgetScale: 1.25,
    maxExplosionLights: 6,
    remoteAnimLodNearDist: 56,
    remoteAnimLodFarDist: 105,
    distantAnimSkipFrames: 1,
    weaponCacheMaxEntries: 24,
    maxAudioVoices: 32,
    hudSyncIntervalMs: 45,
    arenaQualityBucket: 'ultra',
    effectsPoolTier: 'ultra',
    dynamicResolutionDefault: false,
  },
};

export function getQualityProfile(id: PerformanceProfileId): QualityProfileConfig {
  return QUALITY_PROFILES[id] || QUALITY_PROFILES.balanced_mobile;
}

export function stepProfileDown(id: PerformanceProfileId): PerformanceProfileId {
  const idx = PROFILE_ORDER.indexOf(id);
  if (idx <= 0) return PROFILE_ORDER[0];
  return PROFILE_ORDER[idx - 1];
}

export function stepProfileUp(id: PerformanceProfileId): PerformanceProfileId {
  const idx = PROFILE_ORDER.indexOf(id);
  if (idx < 0 || idx >= PROFILE_ORDER.length - 1) {
    return PROFILE_ORDER[PROFILE_ORDER.length - 1];
  }
  return PROFILE_ORDER[idx + 1];
}

/**
 * Resolves the explicit internal pixel budget for a user-selected ResolutionTargetMode.
 * Returns `0` for `'native'` (uncapped up to device DPR), or exact 16:9 pixel budgets
 * for `720p`, `900p`, `1080p`, and `1440p`.
 */
export function resolveResolutionTargetPixelCap(
  targetMode: ResolutionTargetMode | undefined,
  profileMaxCanvasPixels: number
): number {
  switch (targetMode) {
    case '720p':
      return 921_600; // 1280x720
    case '900p':
      return 1_440_000; // 1600x900
    case '1080p':
      return 2_073_600; // 1920x1080
    case '1440p':
      return 3_686_400; // 2560x1440
    case 'native':
      return 0; // Uncapped up to hardware DPR
    case 'auto':
    default:
      return profileMaxCanvasPixels;
  }
}

/**
 * Pure, honest frame-rate policy resolver.
 * - `ultra_smooth_120` targets 120 FPS ONLY when display refresh rate is verified >= 110 Hz.
 *   On 90Hz displays it honestly steps to 90 FPS; on 60Hz displays it honestly caps at 60 FPS.
 * - `high_perf_90` targets 90 FPS on >= 85 Hz displays, else 60 FPS.
 * - `stable_60` (`ULTRA STABLE 60`) targets locked 60 FPS with crisp 720p-class internal 3D.
 * - `low_end_stability` targets 60 FPS ceiling (45–60 sustained) for thermal/4GB stability.
 */
export function resolveTargetFpsForMode(input: {
  mode: GraphicsPresetMode;
  profile: QualityProfileConfig;
  userFpsCap: number;
  measuredRefreshHz: number;
  stepDownTargetFps?: number | null;
}): TargetFpsPolicy {
  const safeHz =
    Number.isFinite(input.measuredRefreshHz) && input.measuredRefreshHz >= 30
      ? Math.round(input.measuredRefreshHz)
      : 60;
  const userCap =
    Number.isFinite(input.userFpsCap) && input.userFpsCap > 0 ? Math.round(input.userFpsCap) : 0;

  let modeRequested = input.profile.targetFps;
  let defaultCap = input.profile.defaultFpsCap;

  if (input.mode === 'ultra_smooth_120') {
    modeRequested =
      typeof input.stepDownTargetFps === 'number' && input.stepDownTargetFps > 0
        ? Math.min(120, input.stepDownTargetFps)
        : 120;
    defaultCap = modeRequested;
  } else if (input.mode === 'high_perf_90') {
    modeRequested =
      typeof input.stepDownTargetFps === 'number' && input.stepDownTargetFps > 0
        ? Math.min(90, input.stepDownTargetFps)
        : 90;
    defaultCap = modeRequested;
  } else if (input.mode === 'stable_60') {
    modeRequested = 60;
    defaultCap = 60;
  } else if (input.mode === 'low_end_stability') {
    modeRequested = 60;
    defaultCap = 60;
  }

  const desiredTarget = userCap > 0 ? userCap : modeRequested;
  let effectiveTarget = desiredTarget;
  let refreshGated = false;
  let note = `Targeting ${desiredTarget} FPS on ~${safeHz}Hz display`;

  if (desiredTarget >= 115 && safeHz < 110) {
    effectiveTarget = safeHz >= 85 ? 90 : 60;
    refreshGated = true;
    note = `Requested ${desiredTarget} FPS gated to ${effectiveTarget} FPS (detected display refresh ~${safeHz}Hz)`;
  } else if (desiredTarget >= 85 && safeHz < 85) {
    effectiveTarget = 60;
    refreshGated = true;
    note = `Requested ${desiredTarget} FPS gated to 60 FPS (detected display refresh ~${safeHz}Hz)`;
  } else if (input.stepDownTargetFps && input.stepDownTargetFps < 120 && input.mode === 'ultra_smooth_120') {
    note = `Adaptive frame-rate fallback active (${effectiveTarget} FPS) for sustained smoothness`;
  }

  // Respect explicit user cap, otherwise apply mode/profile cap (0 = uncapped rAF)
  let effectiveCap = userCap > 0 ? userCap : defaultCap;
  if (refreshGated && effectiveCap > effectiveTarget) {
    effectiveCap = effectiveTarget;
  }
  // When effectiveCap matches or exceeds display refresh (e.g. 60 cap on 60Hz or 120 cap on 120Hz),
  // let rAF pace naturally (0) to avoid double-sync stutter unless cap is strictly below display Hz
  if (effectiveCap > 0 && effectiveCap >= safeHz - 2 && userCap === 0) {
    effectiveCap = 0;
  }

  return {
    requestedFps: desiredTarget,
    targetFps: effectiveTarget,
    effectiveCap,
    refreshGated,
    note,
  };
}

/**
 * Maps a user-selected GraphicsPresetMode to a concrete PerformanceProfileId.
 * When `mode === 'auto'`, returns the hardware-detected recommended profile.
 */
export function resolveProfileForMode(
  mode: GraphicsPresetMode,
  detectedProfile: PerformanceProfileId
): PerformanceProfileId {
  switch (mode) {
    case 'auto':
      return detectedProfile;
    case 'ultra_smooth_120':
      // High-frame-rate flagship mode: prioritizes crisp 1080p + 120 FPS headroom (avoids heavy 4K shadows)
      if (detectedProfile === 'desktop_ultra' || detectedProfile === 'desktop_high') {
        return 'desktop_high';
      }
      if (detectedProfile === 'high_mobile') {
        return 'high_mobile';
      }
      return 'balanced_mobile';
    case 'high_perf_90':
      if (detectedProfile === 'desktop_ultra') return 'desktop_high';
      if (detectedProfile === 'safe_mobile') return 'balanced_mobile';
      return detectedProfile;
    case 'stable_60':
    case 'low_end_stability':
    case 'ultra_performance':
    case 'safe':
    case 'very_low':
      return 'safe_mobile';
    case 'low':
      return 'balanced_mobile';
    case 'medium':
      return 'high_mobile';
    case 'high':
      return 'desktop_high';
    case 'ultra':
      return 'desktop_ultra';
    case 'custom':
    default:
      return detectedProfile;
  }
}

/**
 * Returns the UI preset label corresponding to a profile ID.
 */
export function getPresetBadgeForMode(
  mode: GraphicsPresetMode,
  activeProfile: PerformanceProfileId
): string {
  if (mode === 'auto') {
    return `AUTO (${QUALITY_PROFILES[activeProfile].shortLabel})`;
  }
  if (mode === 'ultra_smooth_120') return 'ULTRA 120';
  if (mode === 'high_perf_90') return 'PERF 90';
  if (mode === 'stable_60') return 'STABLE 60';
  if (mode === 'low_end_stability') return 'LOW-END 60';
  if (mode === 'ultra_performance') return 'ULTRA PERF';
  if (mode === 'safe' || mode === 'very_low') return 'SAFE';
  if (mode === 'low') return 'LOW';
  if (mode === 'medium') return 'MEDIUM';
  if (mode === 'high') return 'HIGH';
  if (mode === 'ultra') return 'ULTRA';
  return 'CUSTOM';
}
