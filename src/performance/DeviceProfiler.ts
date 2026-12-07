import { PerformanceProfileId } from './QualityProfiles';

export type GpuPerformanceClass =
  | 'software'
  | 'low_mobile'
  | 'mid_mobile'
  | 'high_mobile'
  | 'integrated_desktop'
  | 'mid_desktop'
  | 'high_desktop'
  | 'unknown';

export type HardwarePerformanceCategory =
  | 'low_end_mobile'
  | 'entry_level_mobile'
  | 'mid_range_mobile'
  | 'high_performance_mobile'
  | 'flagship_mobile'
  | 'desktop_integrated_gpu'
  | 'desktop_dedicated_gpu'
  | 'high_end_desktop_gpu';

export const HARDWARE_CATEGORY_LABELS: Record<HardwarePerformanceCategory, string> = {
  low_end_mobile: 'LOW-END MOBILE',
  entry_level_mobile: 'ENTRY-LEVEL MOBILE',
  mid_range_mobile: 'MID-RANGE MOBILE',
  high_performance_mobile: 'HIGH-PERFORMANCE MOBILE',
  flagship_mobile: 'FLAGSHIP MOBILE',
  desktop_integrated_gpu: 'DESKTOP INTEGRATED GPU',
  desktop_dedicated_gpu: 'DESKTOP DEDICATED GPU',
  high_end_desktop_gpu: 'HIGH-END DESKTOP GPU',
};

export interface ExtendedHardwareProbe {
  deviceManufacturer: string | null;
  deviceModel: string | null;
  platformVersion: string | null;
  browserFullVersion: string | null;
  processorModelReported: string | null;
  cpuArchitecture: string | null;
  webgpuSupported: boolean;
  webgpuAdapterDescription: string | null;
  nativeBridgeAvailable: boolean;
}

export interface DeviceCapabilities {
  isMobile: boolean;
  isAndroid: boolean;
  isIOS: boolean;
  hasTouch: boolean;
  deviceMemoryGb: number | null;
  effectiveMemoryGb: number;
  hardwareConcurrency: number;
  devicePixelRatio: number;
  screenWidth: number;
  screenHeight: number;
  viewportPixels: number;
  webglVersion: 0 | 1 | 2;
  maxTextureSize: number;
  maxRenderbufferSize: number;
  maxVertexUniformVectors: number;
  maxCombinedTextureImageUnits: number;
  maxAnisotropy: number;
  compressedTextureFormats: string[];
  /** Kept strictly local for GPU class scoring; never transmitted over network. */
  gpuRendererLocal: string;
  /** Optional local WebGL vendor string for diagnostics card; never transmitted. */
  gpuVendorLocal?: string;
  gpuClass: GpuPerformanceClass;
  isSoftwareRenderer: boolean;
  prefersReducedMotion: boolean;
  saveData: boolean;
  /** True only when browser exposed a specific non-generic WebGL renderer string. */
  gpuExposed?: boolean;
  /** Local-only OS hint parsed from userAgent/platform (never transmitted). */
  osLabel?: string;
  /** Local-only browser runtime hint (never transmitted). */
  browserLabel?: string;
  /** Local-only platform hint (never transmitted). */
  platformLabel?: string;
  /** Verified hardware model/SoC only if genuinely exposed by browser Client Hints, WebGPU, or native bridge. */
  deviceManufacturer?: string | null;
  deviceModel?: string | null;
  platformVersion?: string | null;
  browserFullVersion?: string | null;
  processorModelReported?: string | null;
  cpuArchitecture?: string | null;
  webgpuSupported?: boolean;
  webgpuAdapterDescription?: string | null;
  gpuTimerQuerySupported?: boolean;
  isSecureContext?: boolean;
}

export const GPU_NOT_EXPOSED_LABEL = 'GPU MODEL NOT EXPOSED BY BROWSER';
export const GPU_LIMITED_LABEL = 'GPU INFORMATION LIMITED BY BROWSER';
export const PROCESSOR_NOT_EXPOSED_LABEL = 'PROCESSOR MODEL NOT EXPOSED BY BROWSER';
export const DEVICE_MODEL_NOT_EXPOSED_LABEL = 'DEVICE MODEL NOT EXPOSED';

/**
 * Pure honest formatter for WebGL renderer strings.
 * Returns GPU_NOT_EXPOSED_LABEL whenever the browser masks or omits the renderer.
 */
export function formatHonestGpuRenderer(rawRenderer: string | undefined | null): {
  exposed: boolean;
  displayLabel: string;
} {
  const cleaned = String(rawRenderer || '').trim();
  if (
    !cleaned ||
    /^webgl(\s*[12])?$/i.test(cleaned) ||
    /^mozilla$/i.test(cleaned) ||
    /^webkit\s*webgl$/i.test(cleaned) ||
    /^unknown$/i.test(cleaned)
  ) {
    return { exposed: false, displayLabel: GPU_NOT_EXPOSED_LABEL };
  }
  return { exposed: true, displayLabel: cleaned };
}

/**
 * Pure honest formatter for device model reporting.
 * Returns DEVICE_MODEL_NOT_EXPOSED_LABEL whenever Client Hints / native bridge omit the model.
 */
export function formatHonestDeviceModel(reportedModel: string | undefined | null): {
  exposed: boolean;
  displayLabel: string;
} {
  const cleaned = String(reportedModel || '').trim();
  if (!cleaned || /^unknown$/i.test(cleaned) || /^k$/i.test(cleaned)) {
    return { exposed: false, displayLabel: DEVICE_MODEL_NOT_EXPOSED_LABEL };
  }
  return { exposed: true, displayLabel: cleaned };
}

/**
 * Pure honest formatter for processor / SoC model reporting.
 * Never fabricates Snapdragon/Exynos/Intel/AMD CPU names from core count alone.
 */
export function formatHonestProcessorModel(reportedModel: string | undefined | null): {
  exposed: boolean;
  displayLabel: string;
} {
  const cleaned = String(reportedModel || '').trim();
  if (!cleaned || /^unknown$/i.test(cleaned)) {
    return { exposed: false, displayLabel: PROCESSOR_NOT_EXPOSED_LABEL };
  }
  return { exposed: true, displayLabel: cleaned };
}

/**
 * Pure honest memory readout formatter.
 * Browser navigator.deviceMemory is bucketed/approximate (0.25..8 GB) or omitted entirely.
 */
export function formatHonestMemoryLabel(rawDeviceMemoryGb: number | null | undefined): string {
  if (typeof rawDeviceMemoryGb === 'number' && Number.isFinite(rawDeviceMemoryGb) && rawDeviceMemoryGb > 0) {
    return rawDeviceMemoryGb >= 8
      ? `~${rawDeviceMemoryGb} GB+ (Approximate Browser Cap)`
      : `~${rawDeviceMemoryGb} GB (Approximate Browser Hint)`;
  }
  return 'Unknown in this browser';
}

/**
 * Pure local OS and browser runtime label parser. Never fabricates CPU model or hardware serials.
 */
export function detectLocalRuntimeLabels(userAgent: string, platform = ''): {
  osLabel: string;
  browserLabel: string;
  platformLabel: string;
} {
  const ua = userAgent || '';
  let osLabel = 'Unknown OS';
  if (/Android/i.test(ua)) osLabel = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) osLabel = 'iOS / iPadOS';
  else if (/Windows NT/i.test(ua)) osLabel = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) osLabel = 'macOS';
  else if (/CrOS/i.test(ua)) osLabel = 'ChromeOS';
  else if (/Linux/i.test(ua)) osLabel = 'Linux';

  let browserLabel = 'Web Browser';
  if (/Edg\//i.test(ua)) browserLabel = 'Microsoft Edge';
  else if (/OPR\/|Opera/i.test(ua)) browserLabel = 'Opera';
  else if (/Firefox\//i.test(ua)) browserLabel = 'Mozilla Firefox';
  else if (/SamsungBrowser\//i.test(ua)) browserLabel = 'Samsung Internet';
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browserLabel = 'Chromium / Chrome';
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browserLabel = 'Safari';

  const platformLabel = (platform || osLabel).trim() || osLabel;
  return { osLabel, browserLabel, platformLabel };
}

/**
 * Maps a user-selected ManualProcessorProfileId into an initial profile hint.
 * Always subject to runtime frame-time calibration (never overrides a failing benchmark).
 */
export function resolveManualProcessorHint(manualProcessorProfile: string | undefined): {
  profileHint: PerformanceProfileId | null;
  categoryHint: HardwarePerformanceCategory | null;
  label: string;
} {
  switch (manualProcessorProfile) {
    case 'snapdragon_entry':
    case 'dimensity_entry':
      return {
        profileHint: 'safe_mobile',
        categoryHint: 'entry_level_mobile',
        label: manualProcessorProfile === 'snapdragon_entry' ? 'Entry-Level Snapdragon (Hint)' : 'Entry-Level Dimensity (Hint)',
      };
    case 'snapdragon_mid':
    case 'dimensity_mid':
    case 'exynos_mid':
      return {
        profileHint: 'balanced_mobile',
        categoryHint: 'mid_range_mobile',
        label:
          manualProcessorProfile === 'snapdragon_mid'
            ? 'Mid-Range Snapdragon (Hint)'
            : manualProcessorProfile === 'dimensity_mid'
              ? 'Mid-Range Dimensity (Hint)'
              : 'Mid-Range Exynos (Hint)',
      };
    case 'tensor':
    case 'exynos_flagship':
      return {
        profileHint: 'high_mobile',
        categoryHint: 'high_performance_mobile',
        label: manualProcessorProfile === 'tensor' ? 'Google Tensor (Hint)' : 'Flagship Exynos (Hint)',
      };
    case 'snapdragon_flagship':
    case 'dimensity_flagship':
    case 'apple_mobile':
      return {
        profileHint: 'high_mobile',
        categoryHint: 'flagship_mobile',
        label:
          manualProcessorProfile === 'snapdragon_flagship'
            ? 'Flagship Snapdragon (Hint)'
            : manualProcessorProfile === 'dimensity_flagship'
              ? 'Flagship Dimensity (Hint)'
              : 'Apple Mobile Silicon (Hint)',
      };
    case 'desktop_integrated':
      return {
        profileHint: 'high_mobile',
        categoryHint: 'desktop_integrated_gpu',
        label: 'Desktop Integrated Graphics (Hint)',
      };
    case 'desktop_nvidia':
    case 'desktop_amd':
      return {
        profileHint: 'desktop_high',
        categoryHint: 'desktop_dedicated_gpu',
        label: manualProcessorProfile === 'desktop_nvidia' ? 'Dedicated NVIDIA GPU (Hint)' : 'Dedicated AMD GPU (Hint)',
      };
    case 'other_unknown':
      return {
        profileHint: 'balanced_mobile',
        categoryHint: null,
        label: 'Other / Unknown Hardware (Conservative Hint)',
      };
    case 'auto':
    default:
      return { profileHint: null, categoryHint: null, label: 'Auto-Detected' };
  }
}

export interface DeviceProfileResult {
  recommendedProfile: PerformanceProfileId;
  hardwareCategory: HardwarePerformanceCategory;
  hardwareCategoryLabel: string;
  deviceCategoryLabel: string;
  reasons: string[];
  capabilities: DeviceCapabilities;
  confidence: 'high' | 'medium' | 'fallback';
}

/**
 * Classifies a WebGL UNMASKED_RENDERER string into a coarse GPU performance tier.
 * Pure function so it can be unit-tested across mobile/desktop hardware families.
 */
export function classifyGpuRenderer(
  rendererRaw: string,
  isMobile: boolean
): { gpuClass: GpuPerformanceClass; isSoftwareRenderer: boolean } {
  const r = (rendererRaw || '').trim();
  if (!r) {
    return { gpuClass: 'unknown', isSoftwareRenderer: false };
  }

  // Software / CPU rasterizers (headless Chromium SwiftShader, Mesa llvmpipe, Windows WARP)
  if (/swiftshader|llvmpipe|softpipe|software|microsoft basic render|mesa offscreen|angle.*swiftshader/i.test(r)) {
    return { gpuClass: 'software', isSoftwareRenderer: true };
  }

  // High-end discrete desktop GPUs (RTX 2060+, 3050+, 3060, 40xx, 50xx, RX 6600+/7xxx/9xxx, Arc A7xx/B5xx, Apple M2+ Pro/Max/Ultra)
  if (
    /rtx\s*(20[6-9]0|30[5-9]0|40[5-9]0|50[5-9]0)/i.test(r) ||
    /gtx\s*(10[78]0|16[6-9]0)/i.test(r) ||
    /radeon\s*(rx\s*(6[6-9]00|7[6-9]00|90[6-9]0)|pro\s*w[67])/i.test(r) ||
    /arc\s*(a7\d0|b5\d0)/i.test(r) ||
    /apple\s*m[2-5]\s*(pro|max|ultra)/i.test(r)
  ) {
    return { gpuClass: 'high_desktop', isSoftwareRenderer: false };
  }

  // Mid-range discrete desktop GPUs
  if (
    /gtx\s*(9[6-8]0|10[56]0|1650)|rtx\s*2050|quadro|radeon\s*rx\s*(4[78]0|5[6-9]0|5[5-7]00|6[45]00)|arc\s*a[35]\d0/i.test(
      r
    )
  ) {
    return { gpuClass: 'mid_desktop', isSoftwareRenderer: false };
  }

  // Flagship mobile GPUs (Snapdragon 8 Gen 1/2/3/Elite, Dimensity 9xxx, Apple A15+/M-series mobile, Exynos Xclipse 9xx)
  if (
    /adreno\s*\(tm\)\s*(7[3-9]\d|8\d\d)|adreno\s*(7[3-9]\d|8\d\d)/i.test(r) ||
    /immortalis/i.test(r) ||
    /mali-g(71[05]|720|725|925)/i.test(r) ||
    /xclipse\s*9\d\d/i.test(r) ||
    (isMobile && /apple\s*gpu|apple\s*a1[5-9]|apple\s*m[1-5]/i.test(r))
  ) {
    return { gpuClass: 'high_mobile', isSoftwareRenderer: false };
  }

  // Mid-range mobile GPUs (Snapdragon 6/7/855/865/870/888, Dimensity 700-8300, Mali-G76/G77/G78/G610/G615/G68, Xclipse 5xx)
  if (
    /adreno\s*\(tm\)\s*(6[2-9]\d|7[0-2]\d)|adreno\s*(6[2-9]\d|7[0-2]\d)/i.test(r) ||
    /mali-g(7[6-9]|61[05]|68)/i.test(r) ||
    /xclipse\s*5\d\d/i.test(r)
  ) {
    return { gpuClass: 'mid_mobile', isSoftwareRenderer: false };
  }

  // Entry / budget mobile GPUs (Mali-G31/G51/G52/G57, Adreno 3xx-61x, PowerVR GE/IMG)
  if (
    /adreno\s*\(tm\)\s*([3-5]\d\d|60\d|61\d)|adreno\s*([3-5]\d\d|60\d|61\d)/i.test(r) ||
    /mali-(g31|g51|g52|g57|t[6-8]\d\d|400|450)/i.test(r) ||
    /powervr|img\s*b|ge8\d\d\d|gm9\d\d\d|vivante|tegra\s*[2-4]/i.test(r)
  ) {
    return { gpuClass: 'low_mobile', isSoftwareRenderer: false };
  }

  // Integrated desktop / laptop GPUs (Intel UHD/HD/Iris, AMD Vega/780M iGPU, Apple M1/M2 base)
  if (
    /intel.*(uhd|hd\s*graphics|iris|xe|graphics)|amd\s*radeon(\(tm\))?\s*(vega|graphics|6\d0m|7\d0m|8\d0m)|apple\s*m[1-4]\b|apple\s*gpu/i.test(
      r
    )
  ) {
    return { gpuClass: isMobile ? 'mid_mobile' : 'integrated_desktop', isSoftwareRenderer: false };
  }

  return { gpuClass: 'unknown', isSoftwareRenderer: false };
}

/**
 * Multi-signal Processor + GPU + Memory + WebGL classification engine.
 *
 * CRITICAL GUARANTEES:
 * 1. NEVER classifies devices by RAM alone: two 6GB or 12GB phones with different GPUs
 *    (e.g. Mali-G57 vs Adreno 730) receive distinct hardware categories and profiles.
 * 2. 4GB RAM Android phones ALWAYS map to `safe_mobile` (720p-class + tight asset cache budget)
 *    to prevent OS OOM kills, while still distinguishing `low_end_mobile` vs `entry_level_mobile`.
 * 3. RAM alone NEVER triggers `desktop_ultra` without verified strong discrete GPU + WebGL2 + >=8192 textures.
 */
export function classifyDeviceProfile(caps: DeviceCapabilities): DeviceProfileResult {
  const reasons: string[] = [];
  const hasExplicitMemory = caps.deviceMemoryGb !== null && Number.isFinite(caps.deviceMemoryGb);
  const confidence: 'high' | 'medium' | 'fallback' =
    hasExplicitMemory && caps.gpuClass !== 'unknown'
      ? 'high'
      : caps.gpuClass !== 'unknown' || hasExplicitMemory
        ? 'medium'
        : 'fallback';

  const makeResult = (
    recommendedProfile: PerformanceProfileId,
    hardwareCategory: HardwarePerformanceCategory,
    deviceCategoryLabel: string,
    overrideConfidence?: 'high' | 'medium' | 'fallback'
  ): DeviceProfileResult => ({
    recommendedProfile,
    hardwareCategory,
    hardwareCategoryLabel: HARDWARE_CATEGORY_LABELS[hardwareCategory],
    deviceCategoryLabel,
    reasons,
    capabilities: caps,
    confidence: overrideConfidence ?? confidence,
  });

  // 1. Software rasterizer guard (headless/VM/broken GPU driver)
  if (caps.isSoftwareRenderer || caps.gpuClass === 'software') {
    reasons.push('Software WebGL renderer detected; disabling shadows/MSAA and scaling conservatively.');
    return makeResult(
      'safe_mobile',
      caps.isMobile ? 'low_end_mobile' : 'desktop_integrated_gpu',
      caps.isMobile ? 'Mobile (Software WebGL)' : 'Desktop (Software WebGL)',
      'high'
    );
  }

  // 2. Hard WebGL capability floor
  if (caps.webglVersion < 2 || caps.maxTextureSize < 4096) {
    reasons.push(
      `Limited WebGL capability (WebGL${caps.webglVersion}, maxTexture=${caps.maxTextureSize}).`
    );
    return makeResult(
      'safe_mobile',
      caps.isMobile ? 'low_end_mobile' : 'desktop_integrated_gpu',
      caps.isMobile ? 'Mobile (Legacy WebGL)' : 'Desktop (Legacy WebGL)'
    );
  }

  // 3. Mobile classification path (Processor + GPU first, memory budget second!)
  if (caps.isMobile) {
    // Weak / entry GPU ALWAYS stays in safe_mobile regardless of whether RAM is 4GB, 6GB, 8GB, or 12GB!
    if (caps.gpuClass === 'low_mobile' || caps.saveData) {
      if (caps.gpuClass === 'low_mobile') {
        reasons.push(
          `Entry/low-tier mobile GPU detected (${caps.effectiveMemoryGb}GB RAM does not override GPU fill-rate limits).`
        );
      }
      if (caps.saveData) {
        reasons.push('Data-saver / lightweight browser mode active.');
      }
      const cat: HardwarePerformanceCategory =
        caps.effectiveMemoryGb <= 4 || caps.hardwareConcurrency <= 4
          ? 'low_end_mobile'
          : 'entry_level_mobile';
      return makeResult(
        'safe_mobile',
        cat,
        caps.isAndroid
          ? `Android Mobile (${HARDWARE_CATEGORY_LABELS[cat]})`
          : `Mobile (${HARDWARE_CATEGORY_LABELS[cat]})`
      );
    }

    // 4GB RAM Android/Mobile safety envelope: keep asset cache & shader budget safe_mobile (720p-class)
    // while still honestly distinguishing capable SoC/GPU (entry_level_mobile) vs low-end.
    if (caps.effectiveMemoryGb <= 4) {
      reasons.push(
        caps.gpuClass === 'mid_mobile' || caps.gpuClass === 'high_mobile'
          ? `4GB RAM mobile with capable GPU (${caps.gpuClass}) — applying 720p-class rendering with strict 4GB asset memory budget.`
          : `Low-memory mobile device (${caps.effectiveMemoryGb}GB RAM class) — 720p-class safe profile.`
      );
      const cat: HardwarePerformanceCategory =
        caps.gpuClass === 'mid_mobile' || caps.gpuClass === 'high_mobile'
          ? 'entry_level_mobile'
          : 'low_end_mobile';
      return makeResult(
        'safe_mobile',
        cat,
        caps.isAndroid
          ? `Android Mobile (4GB Safe 720p Class)`
          : `Mobile (4GB Safe 720p Class)`
      );
    }

    // Flagship mobile: verified flagship GPU + >=8GB RAM + >=6 threads + >=8192 textures
    if (
      caps.gpuClass === 'high_mobile' &&
      caps.effectiveMemoryGb >= 8 &&
      caps.hardwareConcurrency >= 6 &&
      caps.maxTextureSize >= 8192
    ) {
      reasons.push(
        `Flagship mobile GPU with ${caps.effectiveMemoryGb}GB RAM class and ${caps.hardwareConcurrency} logical threads.`
      );
      return makeResult(
        'high_mobile',
        'flagship_mobile',
        caps.isAndroid ? 'Android Mobile (Flagship 1080p)' : 'Mobile (Flagship 1080p)'
      );
    }

    // 6GB phone with a genuinely strong flagship GPU -> High-Performance Mobile (native 1080p capable!)
    if (
      caps.gpuClass === 'high_mobile' &&
      caps.effectiveMemoryGb >= 6 &&
      caps.hardwareConcurrency >= 6
    ) {
      reasons.push(
        `High-performance mobile GPU on ${caps.effectiveMemoryGb}GB device — GPU capability justifies High Mobile (1080p).`
      );
      return makeResult(
        'high_mobile',
        'high_performance_mobile',
        caps.isAndroid ? 'Android Mobile (High-Performance GPU)' : 'Mobile (High-Performance GPU)'
      );
    }

    // iOS devices omit navigator.deviceMemory; treat known Apple mobile GPU + >=6 threads as flagship/high_mobile
    if (caps.isIOS && caps.gpuClass === 'high_mobile' && caps.hardwareConcurrency >= 6) {
      reasons.push('High-performance Apple mobile silicon detected.');
      return makeResult('high_mobile', 'flagship_mobile', 'iOS Mobile (High Performance)', 'medium');
    }

    // Mid-range mobile GPU (Adreno 620-720, Mali-G76/G77/G78/G610/G615/G68, Xclipse 5xx) or unknown 6GB+ mobile -> balanced_mobile
    reasons.push(
      caps.gpuClass === 'mid_mobile'
        ? `Mid-range mobile GPU (${caps.effectiveMemoryGb}GB RAM class, ${caps.hardwareConcurrency} threads) — 720p–900p Balanced.`
        : `Mobile GPU unverified (${caps.effectiveMemoryGb}GB RAM class, ${caps.hardwareConcurrency} threads) — conservative Balanced pending runtime calibration.`
    );
    return makeResult(
      'balanced_mobile',
      caps.gpuClass === 'mid_mobile' ? 'mid_range_mobile' : 'entry_level_mobile',
      caps.isAndroid ? 'Android Mobile (Mid-Range Balanced)' : 'Mobile (Balanced)'
    );
  }

  // 4. Desktop / Laptop classification path
  if (caps.effectiveMemoryGb <= 4 || caps.hardwareConcurrency <= 2) {
    reasons.push(
      `Low-memory desktop/laptop (${caps.effectiveMemoryGb}GB RAM, ${caps.hardwareConcurrency} logical threads).`
    );
    return makeResult('balanced_mobile', 'desktop_integrated_gpu', 'Desktop / Laptop (Low-Memory)');
  }

  // Desktop Ultra requires VERIFIED strong discrete GPU + >=8GB RAM + >=6 threads + WebGL2 + >=8192 textures.
  if (
    caps.gpuClass === 'high_desktop' &&
    caps.effectiveMemoryGb >= 8 &&
    caps.hardwareConcurrency >= 6 &&
    caps.maxTextureSize >= 8192
  ) {
    reasons.push(
      `High-end discrete desktop GPU (${caps.effectiveMemoryGb}GB RAM class, ${caps.hardwareConcurrency} threads, ${caps.maxTextureSize}px textures).`
    );
    return makeResult('desktop_ultra', 'high_end_desktop_gpu', 'Desktop (High-End Dedicated GPU)', 'high');
  }

  // Mid discrete desktop or strong modern integrated desktop with >=8GB RAM
  if (
    caps.gpuClass === 'mid_desktop' ||
    (caps.gpuClass === 'integrated_desktop' &&
      caps.effectiveMemoryGb >= 8 &&
      caps.hardwareConcurrency >= 6 &&
      caps.maxTextureSize >= 8192)
  ) {
    reasons.push(
      caps.gpuClass === 'mid_desktop'
        ? `Dedicated desktop GPU with ${caps.effectiveMemoryGb}GB RAM class.`
        : `Modern integrated desktop GPU (${caps.effectiveMemoryGb}GB RAM, ${caps.hardwareConcurrency} threads) — capped at High rather than Ultra.`
    );
    return makeResult(
      'desktop_high',
      caps.gpuClass === 'mid_desktop' ? 'desktop_dedicated_gpu' : 'desktop_integrated_gpu',
      caps.gpuClass === 'mid_desktop'
        ? 'Desktop (Dedicated GPU High)'
        : 'Desktop / Laptop (Integrated High)'
    );
  }

  // Standard integrated laptop/desktop
  if (caps.gpuClass === 'integrated_desktop' || caps.effectiveMemoryGb < 8) {
    reasons.push(
      `Standard integrated desktop/laptop GPU (${caps.effectiveMemoryGb}GB RAM, ${caps.hardwareConcurrency} threads).`
    );
    return makeResult('high_mobile', 'desktop_integrated_gpu', 'Desktop / Laptop (Integrated GPU)');
  }

  // Unknown desktop GPU with >=8GB RAM and >=6 threads -> conservative desktop_high (never blind ultra)
  if (caps.effectiveMemoryGb >= 8 && caps.hardwareConcurrency >= 6) {
    reasons.push(
      `Desktop hardware (${caps.effectiveMemoryGb}GB RAM, ${caps.hardwareConcurrency} threads, unmasked GPU unavailable) — selecting balanced High.`
    );
    return makeResult('desktop_high', 'desktop_dedicated_gpu', 'Desktop (Auto High)', 'fallback');
  }

  reasons.push('Conservative fallback desktop profile selected.');
  return makeResult('high_mobile', 'desktop_integrated_gpu', 'Desktop (Balanced Fallback)', 'fallback');
}

/**
 * Asynchronous honest probe for optional Chromium User-Agent Client Hints,
 * WebGPU adapter metadata, and trusted native Android bridge (if present).
 * Never fabricates data and never transmits anything over the network.
 */
export async function probeExtendedHardwareSignals(): Promise<ExtendedHardwareProbe> {
  const result: ExtendedHardwareProbe = {
    deviceManufacturer: null,
    deviceModel: null,
    platformVersion: null,
    browserFullVersion: null,
    processorModelReported: null,
    cpuArchitecture: null,
    webgpuSupported: false,
    webgpuAdapterDescription: null,
    nativeBridgeAvailable: false,
  };

  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return result;
  }

  // 1. Optional trusted native Android wrapper bridge (only if already injected by native shell)
  const winNative = (
    window as unknown as {
      __ozNativeDeviceInfo?: {
        manufacturer?: string;
        model?: string;
        socModel?: string;
        architecture?: string;
      };
    }
  ).__ozNativeDeviceInfo;
  if (winNative && typeof winNative === 'object') {
    result.nativeBridgeAvailable = true;
    if (typeof winNative.manufacturer === 'string' && winNative.manufacturer.trim()) {
      result.deviceManufacturer = winNative.manufacturer.trim();
    }
    if (typeof winNative.model === 'string' && winNative.model.trim()) {
      result.deviceModel = winNative.model.trim();
    }
    if (typeof winNative.socModel === 'string' && winNative.socModel.trim()) {
      result.processorModelReported = winNative.socModel.trim();
    }
    if (typeof winNative.architecture === 'string' && winNative.architecture.trim()) {
      result.cpuArchitecture = winNative.architecture.trim();
    }
  }

  // 2. Chromium User-Agent Client Hints (strictly local, requires secure context)
  try {
    const uaData = (
      navigator as Navigator & {
        userAgentData?: {
          getHighEntropyValues?: (
            hints: string[]
          ) => Promise<{
            model?: string;
            architecture?: string;
            bitness?: string;
            platformVersion?: string;
            fullVersionList?: Array<{ brand?: string; version?: string }>;
          }>;
        };
      }
    ).userAgentData;
    if (window.isSecureContext && uaData && typeof uaData.getHighEntropyValues === 'function') {
      const high = await uaData.getHighEntropyValues([
        'model',
        'platformVersion',
        'architecture',
        'bitness',
        'fullVersionList',
      ]);
      if (!result.deviceModel && typeof high?.model === 'string' && high.model.trim()) {
        result.deviceModel = high.model.trim();
      }
      if (typeof high?.platformVersion === 'string' && high.platformVersion.trim()) {
        result.platformVersion = high.platformVersion.trim();
      }
      if (!result.cpuArchitecture && typeof high?.architecture === 'string' && high.architecture.trim()) {
        const bits = typeof high?.bitness === 'string' && high.bitness.trim() ? ` (${high.bitness}-bit)` : '';
        result.cpuArchitecture = `${high.architecture.trim()}${bits}`;
      }
      if (Array.isArray(high?.fullVersionList) && high.fullVersionList.length > 0) {
        const primary = high.fullVersionList.find(
          (entry) =>
            entry?.brand &&
            !/not.?a.?brand|chromium/i.test(entry.brand) &&
            entry?.version
        ) || high.fullVersionList.find((entry) => entry?.brand && !/not.?a.?brand/i.test(entry.brand));
        if (primary?.brand && primary?.version) {
          result.browserFullVersion = `${primary.brand} ${primary.version}`;
        }
      }
    }
  } catch {
    // Ignore blocked Client Hints
  }

  // 3. WebGPU Adapter Info (if browser supports WebGPU)
  try {
    const navGpu = (
      navigator as Navigator & {
        gpu?: {
          requestAdapter?: (opts?: { powerPreference?: string }) => Promise<{
            info?: { vendor?: string; architecture?: string; device?: string; description?: string };
            requestAdapterInfo?: () => Promise<{
              vendor?: string;
              architecture?: string;
              device?: string;
              description?: string;
            }>;
          } | null>;
        };
      }
    ).gpu;
    if (navGpu && typeof navGpu.requestAdapter === 'function') {
      const adapter = await navGpu.requestAdapter({ powerPreference: 'high-performance' });
      if (adapter) {
        result.webgpuSupported = true;
        const adapterAny = adapter as {
          info?: { vendor?: string; architecture?: string; device?: string; description?: string };
          requestAdapterInfo?: () => Promise<{
            vendor?: string;
            architecture?: string;
            device?: string;
            description?: string;
          }>;
        };
        const info =
          adapterAny.info ||
          (typeof adapterAny.requestAdapterInfo === 'function'
            ? await adapterAny.requestAdapterInfo()
            : null);
        if (info) {
          const parts = [info.vendor, info.architecture, info.device, info.description]
            .map((v) => (typeof v === 'string' ? v.trim() : ''))
            .filter(Boolean);
          if (parts.length > 0) {
            result.webgpuAdapterDescription = Array.from(new Set(parts)).join(' · ');
          }
        }
      }
    }
  } catch {
    // Ignore unavailable WebGPU
  }

  return result;
}

/**
 * Safely probes browser hardware & WebGL capabilities in-browser without leaking contexts
 * or throwing on restricted/headless environments.
 */
export function probeDeviceCapabilities(
  existingGl?: WebGLRenderingContext | WebGL2RenderingContext | null
): DeviceCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      isMobile: false,
      isAndroid: false,
      isIOS: false,
      hasTouch: false,
      deviceMemoryGb: 8,
      effectiveMemoryGb: 8,
      hardwareConcurrency: 8,
      devicePixelRatio: 1,
      screenWidth: 1280,
      screenHeight: 720,
      viewportPixels: 1280 * 720,
      webglVersion: 2,
      maxTextureSize: 8192,
      maxRenderbufferSize: 8192,
      maxVertexUniformVectors: 1024,
      maxCombinedTextureImageUnits: 32,
      maxAnisotropy: 8,
      compressedTextureFormats: [],
      gpuRendererLocal: '',
      gpuClass: 'unknown',
      isSoftwareRenderer: false,
      prefersReducedMotion: false,
      saveData: false,
      deviceManufacturer: null,
      deviceModel: null,
      processorModelReported: null,
      cpuArchitecture: null,
      webgpuSupported: false,
      webgpuAdapterDescription: null,
      gpuTimerQuerySupported: false,
    };
  }

  const ua = navigator.userAgent || '';
  const navAny = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean };
  };

  const isAndroid = /Android/i.test(ua);
  const isIOS =
    /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
  const hasTouch = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
  const screenWidth = Math.max(320, window.screen?.width || window.innerWidth || 1280);
  const screenHeight = Math.max(320, window.screen?.height || window.innerHeight || 720);
  const minDim = Math.min(screenWidth, screenHeight);
  const isMobile =
    isAndroid ||
    isIOS ||
    /Mobi|Mobile|Tablet|Silk/i.test(ua) ||
    (hasTouch && minDim <= 900);

  const rawMem =
    typeof navAny.deviceMemory === 'number' && Number.isFinite(navAny.deviceMemory)
      ? navAny.deviceMemory
      : null;

  const hardwareConcurrency = Math.max(
    1,
    Math.min(64, Math.floor(navigator.hardwareConcurrency || (isMobile ? 4 : 6)))
  );

  // Conservative memory estimate when browser hides navigator.deviceMemory
  const effectiveMemoryGb =
    rawMem !== null
      ? rawMem
      : isAndroid
        ? hardwareConcurrency <= 6
          ? 4
          : 6
        : isIOS
          ? 6
          : hardwareConcurrency >= 8
            ? 8
            : 6;

  const devicePixelRatio = Math.max(1, Math.min(4, window.devicePixelRatio || 1));
  const viewportW = Math.max(320, window.innerWidth || screenWidth);
  const viewportH = Math.max(240, window.innerHeight || screenHeight);
  const viewportPixels = Math.round(viewportW * viewportH * devicePixelRatio * devicePixelRatio);

  let gl: WebGLRenderingContext | WebGL2RenderingContext | null = existingGl ?? null;
  let ownsProbeContext = false;
  let webglVersion: 0 | 1 | 2 = 0;

  if (!gl && typeof document !== 'undefined') {
    try {
      const probeCanvas = document.createElement('canvas');
      probeCanvas.width = 1;
      probeCanvas.height = 1;
      const gl2 = probeCanvas.getContext('webgl2', {
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
      if (gl2) {
        gl = gl2;
        webglVersion = 2;
        ownsProbeContext = true;
      } else {
        const gl1 = probeCanvas.getContext('webgl', {
          antialias: false,
          depth: false,
          stencil: false,
        });
        if (gl1) {
          gl = gl1;
          webglVersion = 1;
          ownsProbeContext = true;
        }
      }
    } catch {
      gl = null;
    }
  } else if (gl) {
    webglVersion =
      typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext ? 2 : 1;
  }

  let maxTextureSize = 4096;
  let maxRenderbufferSize = 4096;
  let maxVertexUniformVectors = 256;
  let maxCombinedTextureImageUnits = 16;
  let maxAnisotropy = 1;
  let gpuRendererLocal = '';
  let gpuVendorLocal = '';
  let gpuTimerQuerySupported = false;
  const compressedTextureFormats: string[] = [];

  if (gl) {
    try {
      maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 4096;
      maxRenderbufferSize = Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)) || 4096;
      maxVertexUniformVectors = Number(gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS)) || 256;
      maxCombinedTextureImageUnits =
        Number(gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)) || 16;

      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      if (debugInfo) {
        gpuRendererLocal = String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '');
        gpuVendorLocal = String(gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) || '');
      }
      if (!gpuRendererLocal) {
        gpuRendererLocal = String(gl.getParameter(gl.RENDERER) || '');
      }
      if (!gpuVendorLocal) {
        gpuVendorLocal = String(gl.getParameter(gl.VENDOR) || '');
      }

      const anisoExt =
        gl.getExtension('EXT_texture_filter_anisotropic') ||
        gl.getExtension('MOZ_EXT_texture_filter_anisotropic') ||
        gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if (anisoExt) {
        maxAnisotropy = Math.max(
          1,
          Math.min(16, Number(gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 1)
        );
      }

      if (gl.getExtension('WEBGL_compressed_texture_astc')) compressedTextureFormats.push('astc');
      if (gl.getExtension('WEBGL_compressed_texture_etc')) compressedTextureFormats.push('etc2');
      if (gl.getExtension('WEBGL_compressed_texture_s3tc')) compressedTextureFormats.push('s3tc');
      if (gl.getExtension('EXT_texture_compression_bptc')) compressedTextureFormats.push('bptc');
      gpuTimerQuerySupported = Boolean(
        gl.getExtension('EXT_disjoint_timer_query_webgl2') ||
          gl.getExtension('EXT_disjoint_timer_query')
      );
    } catch {
      // ignore restricted WebGL parameter queries
    } finally {
      if (ownsProbeContext) {
        try {
          gl.getExtension('WEBGL_lose_context')?.loseContext();
        } catch {
          // ignore
        }
      }
    }
  }

  const { gpuClass, isSoftwareRenderer } = classifyGpuRenderer(gpuRendererLocal, isMobile);
  const { exposed: gpuExposed } = formatHonestGpuRenderer(gpuRendererLocal);
  const { osLabel, browserLabel, platformLabel } = detectLocalRuntimeLabels(
    ua,
    navigator.platform || ''
  );
  const prefersReducedMotion =
    typeof window.matchMedia === 'function'
      ? Boolean(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      : false;
  const saveData = Boolean(navAny.connection?.saveData);

  return {
    isMobile,
    isAndroid,
    isIOS,
    hasTouch,
    deviceMemoryGb: rawMem,
    effectiveMemoryGb,
    hardwareConcurrency,
    devicePixelRatio,
    screenWidth,
    screenHeight,
    viewportPixels,
    webglVersion,
    maxTextureSize,
    maxRenderbufferSize,
    maxVertexUniformVectors,
    maxCombinedTextureImageUnits,
    maxAnisotropy,
    compressedTextureFormats,
    gpuRendererLocal,
    gpuVendorLocal,
    gpuClass,
    isSoftwareRenderer,
    prefersReducedMotion,
    saveData,
    gpuExposed,
    osLabel,
    browserLabel,
    platformLabel,
    deviceManufacturer: null,
    deviceModel: null,
    platformVersion: null,
    browserFullVersion: null,
    processorModelReported: null,
    cpuArchitecture: null,
    webgpuSupported: false,
    webgpuAdapterDescription: null,
    gpuTimerQuerySupported,
    isSecureContext: typeof window !== 'undefined' ? Boolean(window.isSecureContext) : true,
  };
}
