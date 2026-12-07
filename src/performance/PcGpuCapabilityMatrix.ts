/**
 * Honest PC & Mobile GPU Capability Matrix + Web vs Native Technology Classification.
 *
 * ENGINEERING HONESTY PRINCIPLES:
 * 1. Never fake NVIDIA DLSS, DLAA, DLSS Frame Generation, Multi Frame Generation,
 *    Ray Reconstruction, or NVIDIA Reflex inside a browser WebGL/WebGPU app.
 * 2. Accurately classify NVIDIA GTX 10 Series (e.g. GTX 1080 Ti -> NO Tensor Cores / NO DLSS),
 *    RTX 20, RTX 30, RTX 40, RTX 50, AMD Radeon, Intel Arc/Integrated, Apple Silicon,
 *    and mobile GPUs (Adreno / Mali / Apple).
 * 3. Strictly gate FPS cap choices to genuinely detected display refresh capability.
 * 4. Clearly separate:
 *    - Features genuinely active in the current WebGL2 / Web runtime
 *    - Features requiring a future native PC rendering backend (DX12/Vulkan + NVIDIA Streamline/NGX)
 */

export type GpuVendorFamily =
  | 'nvidia'
  | 'amd'
  | 'intel'
  | 'apple'
  | 'qualcomm'
  | 'arm'
  | 'software'
  | 'unknown';

export type PcGpuGeneration =
  | 'nvidia_rtx_50'
  | 'nvidia_rtx_40'
  | 'nvidia_rtx_30'
  | 'nvidia_rtx_20'
  | 'nvidia_gtx_16'
  | 'nvidia_gtx_10'
  | 'nvidia_legacy'
  | 'amd_rdna_discrete'
  | 'amd_integrated'
  | 'intel_arc_discrete'
  | 'intel_integrated'
  | 'apple_silicon'
  | 'mobile_gpu'
  | 'software_rasterizer'
  | 'unknown';

export type FeatureSupportState =
  | 'available_web'
  | 'native_backend_required'
  | 'hardware_unsupported'
  | 'unverified_browser_masked';

export interface HardwareCapabilityItem {
  id: string;
  label: string;
  state: FeatureSupportState;
  stateLabel: string;
  detail: string;
}

export interface GpuCapabilityAssessment {
  rawRenderer: string;
  gpuExposed: boolean;
  vendor: GpuVendorFamily;
  generation: PcGpuGeneration;
  generationLabel: string;
  isDedicatedPcGpu: boolean;
  hardwareDlssSuperResolution: boolean;
  hardwareDlssFrameGen: boolean;
  hardwareDlssMultiFrameGen: boolean;
  hardwareRayTracing: boolean;
  hardwareReflexSupported: boolean;
  webEngineFeatures: HardwareCapabilityItem[];
  nativePcOnlyFeatures: HardwareCapabilityItem[];
  webGpuEvaluation: {
    apiDetected: boolean;
    activeBackend: 'WebGL2' | 'WebGL1' | 'Fallback';
    statusLabel: string;
    recommendation: string;
  };
}

export interface FpsCapOption {
  value: number; // 0 = Auto / Display Native
  label: string;
  supported: boolean;
  reason?: string;
}

/**
 * Pure GPU string classifier distinguishing GTX 10 / 16 vs RTX 20 / 30 / 40 / 50,
 * AMD discrete vs integrated, Intel Arc vs UHD/Iris, Apple Silicon, and Mobile GPUs.
 */
export function classifyGpuHardware(rawRenderer: string | null | undefined): {
  gpuExposed: boolean;
  vendor: GpuVendorFamily;
  generation: PcGpuGeneration;
  generationLabel: string;
  isDedicatedPcGpu: boolean;
} {
  const cleaned = String(rawRenderer || '').trim();
  if (
    !cleaned ||
    /^webgl(\s*[12])?$/i.test(cleaned) ||
    /^mozilla$/i.test(cleaned) ||
    /^webkit\s*webgl$/i.test(cleaned) ||
    /^unknown$/i.test(cleaned)
  ) {
    return {
      gpuExposed: false,
      vendor: 'unknown',
      generation: 'unknown',
      generationLabel: 'GPU Masked / Not Exposed by Browser',
      isDedicatedPcGpu: false,
    };
  }

  const lower = cleaned.toLowerCase();

  if (/swiftshader|llvmpipe|software|basic render|microsoft basic|warp/i.test(lower)) {
    return {
      gpuExposed: true,
      vendor: 'software',
      generation: 'software_rasterizer',
      generationLabel: 'Software Rasterizer (No Hardware GPU Acceleration)',
      isDedicatedPcGpu: false,
    };
  }

  if (/adreno/i.test(lower)) {
    return {
      gpuExposed: true,
      vendor: 'qualcomm',
      generation: 'mobile_gpu',
      generationLabel: 'Qualcomm Adreno Mobile GPU',
      isDedicatedPcGpu: false,
    };
  }

  if (/mali-|immortalis|powervr|xclipse/i.test(lower)) {
    return {
      gpuExposed: true,
      vendor: 'arm',
      generation: 'mobile_gpu',
      generationLabel: 'Mobile Tile-Based GPU (ARM Mali / Immortalis / Xclipse)',
      isDedicatedPcGpu: false,
    };
  }

  // NVIDIA classification — exact separation of GTX 10/16 vs RTX 20/30/40/50
  if (/nvidia|geforce|rtx|gtx|quadro|titan/i.test(lower)) {
    if (/\brtx\s*50\d{2}\b|blackwell/i.test(lower)) {
      return {
        gpuExposed: true,
        vendor: 'nvidia',
        generation: 'nvidia_rtx_50',
        generationLabel: 'NVIDIA GeForce RTX 50 Series (Blackwell)',
        isDedicatedPcGpu: true,
      };
    }
    if (/\brtx\s*40\d{2}\b|ada\s*lovelace/i.test(lower)) {
      return {
        gpuExposed: true,
        vendor: 'nvidia',
        generation: 'nvidia_rtx_40',
        generationLabel: 'NVIDIA GeForce RTX 40 Series (Ada Lovelace)',
        isDedicatedPcGpu: true,
      };
    }
    if (/\brtx\s*30\d{2}\b|ampere/i.test(lower)) {
      return {
        gpuExposed: true,
        vendor: 'nvidia',
        generation: 'nvidia_rtx_30',
        generationLabel: 'NVIDIA GeForce RTX 30 Series (Ampere)',
        isDedicatedPcGpu: true,
      };
    }
    if (/\brtx\s*20\d{2}\b|\brtx\s*titan\b/i.test(lower)) {
      return {
        gpuExposed: true,
        vendor: 'nvidia',
        generation: 'nvidia_rtx_20',
        generationLabel: 'NVIDIA GeForce RTX 20 Series (Turing)',
        isDedicatedPcGpu: true,
      };
    }
    if (/\bgtx\s*16\d{2}\b/i.test(lower)) {
      return {
        gpuExposed: true,
        vendor: 'nvidia',
        generation: 'nvidia_gtx_16',
        generationLabel: 'NVIDIA GeForce GTX 16 Series (Turing — No Tensor/RT Cores)',
        isDedicatedPcGpu: true,
      };
    }
    if (/\bgtx\s*10\d{2}\b|titan\s*x\s*pascal|titan\s*xp|pascal/i.test(lower)) {
      return {
        gpuExposed: true,
        vendor: 'nvidia',
        generation: 'nvidia_gtx_10',
        generationLabel: 'NVIDIA GeForce GTX 10 Series (Pascal — No DLSS Hardware)',
        isDedicatedPcGpu: true,
      };
    }
    return {
      gpuExposed: true,
      vendor: 'nvidia',
      generation: 'nvidia_legacy',
      generationLabel: 'NVIDIA GeForce / Quadro GPU',
      isDedicatedPcGpu: true,
    };
  }

  // AMD classification
  if (/amd|radeon|rx\s*\d{3,4}|vega/i.test(lower)) {
    if (/\brx\s*[56789]\d{2,3}\b|radeon\s*pro|rdna/i.test(lower)) {
      return {
        gpuExposed: true,
        vendor: 'amd',
        generation: 'amd_rdna_discrete',
        generationLabel: 'AMD Radeon RX Dedicated GPU',
        isDedicatedPcGpu: true,
      };
    }
    return {
      gpuExposed: true,
      vendor: 'amd',
      generation: 'amd_integrated',
      generationLabel: 'AMD Radeon Integrated / APU Graphics',
      isDedicatedPcGpu: false,
    };
  }

  // Intel classification
  if (/intel/i.test(lower)) {
    if (/\barc\b|\ba[357]\d{2}\b|\bb[57]\d{2}\b/i.test(lower)) {
      return {
        gpuExposed: true,
        vendor: 'intel',
        generation: 'intel_arc_discrete',
        generationLabel: 'Intel Arc Graphics',
        isDedicatedPcGpu: true,
      };
    }
    return {
      gpuExposed: true,
      vendor: 'intel',
      generation: 'intel_integrated',
      generationLabel: 'Intel Integrated Graphics (UHD / Iris)',
      isDedicatedPcGpu: false,
    };
  }

  if (/apple\s*m\d|apple\s*gpu/i.test(lower)) {
    return {
      gpuExposed: true,
      vendor: 'apple',
      generation: 'apple_silicon',
      generationLabel: 'Apple Silicon Unified GPU',
      isDedicatedPcGpu: false,
    };
  }

  return {
    gpuExposed: true,
    vendor: 'unknown',
    generation: 'unknown',
    generationLabel: cleaned,
    isDedicatedPcGpu: false,
  };
}

/**
 * Produces an honest, full capability assessment separating genuinely active WebGL2
 * rendering features from technologies that require a native PC DX12/Vulkan backend.
 */
export function assessGraphicsCapabilities(input: {
  rawRenderer: string | null | undefined;
  webglVersion: 0 | 1 | 2;
  webgpuSupported: boolean;
  webgpuAdapterDescription?: string | null;
  maxTextureSize: number;
  maxAnisotropy: number;
  compressedTextureFormats: string[];
  measuredRefreshHz: number;
}): GpuCapabilityAssessment {
  const cls = classifyGpuHardware(input.rawRenderer);

  const isRtx20Plus =
    cls.generation === 'nvidia_rtx_20' ||
    cls.generation === 'nvidia_rtx_30' ||
    cls.generation === 'nvidia_rtx_40' ||
    cls.generation === 'nvidia_rtx_50';
  const isRtx40Plus =
    cls.generation === 'nvidia_rtx_40' || cls.generation === 'nvidia_rtx_50';
  const isRtx50 = cls.generation === 'nvidia_rtx_50';
  const isNvidia900Plus =
    isRtx20Plus ||
    cls.generation === 'nvidia_gtx_16' ||
    cls.generation === 'nvidia_gtx_10';

  const webEngineFeatures: HardwareCapabilityItem[] = [
    {
      id: 'webgl2_instancing',
      label: 'WebGL2 Hardware Instancing & PBR Shading',
      state: input.webglVersion === 2 ? 'available_web' : 'hardware_unsupported',
      stateLabel: input.webglVersion === 2 ? 'ACTIVE (WEBGL2)' : 'WEBGL1 FALLBACK',
      detail:
        input.webglVersion === 2
          ? `Active WebGL2 context · Max texture ${input.maxTextureSize}px · ${input.maxAnisotropy}x anisotropy.`
          : 'WebGL2 unavailable on this browser context; using conservative compatibility path.',
    },
    {
      id: 'dynamic_resolution',
      label: 'Adaptive Dynamic Resolution Scaling (Hysteresis)',
      state: 'available_web',
      stateLabel: 'AVAILABLE NOW',
      detail:
        'Vendor-neutral real-time canvas pixel-ratio scaling that responds to sustained frame-time spikes without flickering.',
    },
    {
      id: 'spatial_upscaling',
      label: 'Vendor-Neutral Spatial Scaling & Sharpness',
      state: 'available_web',
      stateLabel: 'AVAILABLE NOW',
      detail:
        'Works on every GPU (GTX 10 Series, RTX, AMD, Intel, and Mobile). Renders crisp native HUD above bounded 3D internal resolution.',
    },
    {
      id: 'display_fps_pacing',
      label: 'Display-Gated Frame Rate Cap & Pacing',
      state: 'available_web',
      stateLabel: `GATED TO ${Math.max(60, Math.round(input.measuredRefreshHz || 60))}Hz`,
      detail:
        'Caps frame targets only to refresh rates actually supported by the detected display panel.',
    },
    {
      id: 'compressed_textures',
      label: 'GPU Compressed Texture Extensions',
      state: input.compressedTextureFormats.length > 0 ? 'available_web' : 'hardware_unsupported',
      stateLabel:
        input.compressedTextureFormats.length > 0
          ? input.compressedTextureFormats.join(' · ')
          : 'UNCOMPRESSED RGBA',
      detail:
        input.compressedTextureFormats.length > 0
          ? 'Hardware texture decompression formats exposed by this WebGL driver.'
          : 'Browser driver did not expose compressed texture extensions.',
    },
  ];

  // Honest native-only PC technology status (never faked in browser JS!)
  const resolveNativeState = (
    hwSupported: boolean,
    unsupportedDetail: string,
    nativeRequiredDetail: string
  ): { state: FeatureSupportState; stateLabel: string; detail: string } => {
    if (!cls.gpuExposed) {
      return {
        state: 'unverified_browser_masked',
        stateLabel: 'NATIVE PC ONLY · GPU MASKED',
        detail:
          'Browser privacy settings hide the exact GPU model. Even on supported hardware, this feature requires a native DX12/Vulkan build.',
      };
    }
    if (!hwSupported) {
      return {
        state: 'hardware_unsupported',
        stateLabel: 'NOT SUPPORTED ON THIS GPU',
        detail: unsupportedDetail,
      };
    }
    return {
      state: 'native_backend_required',
      stateLabel: 'REQUIRES NATIVE PC ENGINE (DX12/VULKAN)',
      detail: nativeRequiredDetail,
    };
  };

  const dlssSr = resolveNativeState(
    isRtx20Plus,
    cls.generation === 'nvidia_gtx_10' || cls.generation === 'nvidia_gtx_16'
      ? `${cls.generationLabel} does not include NVIDIA Tensor Cores and cannot run hardware DLSS. Use Dynamic Resolution or native rendering.`
      : 'Hardware DLSS Super Resolution requires an NVIDIA RTX GPU (RTX 20 Series or newer).',
    'Hardware capable (Tensor Cores present), but NVIDIA DLSS Super Resolution / DLAA requires a native DX12/Vulkan renderer with NVIDIA Streamline / NGX SDK — not available inside browser WebGL.'
  );

  const dlssFg = resolveNativeState(
    isRtx40Plus,
    isRtx20Plus
      ? `${cls.generationLabel} supports native DLSS Super Resolution, but NOT DLSS Frame Generation (requires RTX 40 Series or newer).`
      : 'DLSS Frame Generation requires an NVIDIA RTX 40 or RTX 50 Series GPU and a native DX12/Vulkan backend.',
    'Hardware capable (RTX 40/50 Optical Flow / Flip Metering), but requires a native DX12/Vulkan backend with NVIDIA Streamline SDK. Never faked via JS frame interpolation.'
  );

  const dlssMfg = resolveNativeState(
    isRtx50,
    isRtx40Plus
      ? 'RTX 40 Series supports standard DLSS Frame Generation in native builds, NOT DLSS Multi Frame Generation (RTX 50 Series only).'
      : 'DLSS Multi Frame Generation requires an NVIDIA RTX 50 Series (Blackwell) GPU and a native DX12/Vulkan backend.',
    'Hardware capable (RTX 50 Series Blackwell), but requires a native DX12/Vulkan backend with NVIDIA Streamline / DLSS 4 SDK.'
  );

  const reflex = resolveNativeState(
    isNvidia900Plus,
    'NVIDIA Reflex Low Latency SDK requires an NVIDIA GTX 900/10/16 or RTX GPU and a native PC backend.',
    'Hardware capable, but NVIDIA Reflex requires native driver-level render-queue synchronization (DX12/Vulkan). Web builds use low-latency pointer/input sampling instead.'
  );

  const nativePcOnlyFeatures: HardwareCapabilityItem[] = [
    {
      id: 'nvidia_dlss_sr',
      label: 'NVIDIA DLSS Super Resolution / DLAA / Ray Reconstruction',
      ...dlssSr,
    },
    {
      id: 'nvidia_dlss_fg',
      label: 'NVIDIA DLSS Frame Generation (RTX 40 / 50)',
      ...dlssFg,
    },
    {
      id: 'nvidia_dlss_mfg',
      label: 'NVIDIA DLSS Multi Frame Generation (RTX 50)',
      ...dlssMfg,
    },
    {
      id: 'nvidia_reflex',
      label: 'NVIDIA Reflex Low Latency SDK',
      ...reflex,
    },
    {
      id: 'amd_fsr_intel_xess',
      label: 'AMD FSR 3 / Intel XeSS Temporal Upscaling',
      state: 'native_backend_required',
      stateLabel: 'REQUIRES MOTION VECTORS / NATIVE PIPELINE',
      detail:
        'Temporal upscaling (FSR 3 / XeSS) requires engine velocity/motion-vector passes and native compute shaders. Web build uses honest spatial dynamic scaling.',
    },
  ];

  const activeBackend =
    input.webglVersion === 2 ? 'WebGL2' : input.webglVersion === 1 ? 'WebGL1' : 'Fallback';

  return {
    rawRenderer: String(input.rawRenderer || ''),
    gpuExposed: cls.gpuExposed,
    vendor: cls.vendor,
    generation: cls.generation,
    generationLabel: cls.generationLabel,
    isDedicatedPcGpu: cls.isDedicatedPcGpu,
    hardwareDlssSuperResolution: isRtx20Plus,
    hardwareDlssFrameGen: isRtx40Plus,
    hardwareDlssMultiFrameGen: isRtx50,
    hardwareRayTracing: isRtx20Plus || cls.generation === 'amd_rdna_discrete' || cls.generation === 'intel_arc_discrete',
    hardwareReflexSupported: isNvidia900Plus,
    webEngineFeatures,
    nativePcOnlyFeatures,
    webGpuEvaluation: {
      apiDetected: input.webgpuSupported,
      activeBackend,
      statusLabel: input.webgpuSupported
        ? `WebGPU API Detected (${input.webgpuAdapterDescription || 'Adapter Available'}) · Running Stable WebGL2`
        : 'WebGPU Not Exposed · Running Stable WebGL2',
      recommendation:
        'OPERATION ZERO uses Three.js r170 WebGL2 as its verified production renderer for 100% Android WebView and cross-browser stability. WebGPU migration is tracked separately once full PBR/instancing shader parity is verified on target mobile GPUs.',
    },
  };
}

/**
 * Returns ONLY genuinely supported FPS cap choices gated to the detected display refresh rate.
 * Never promises 90 or 120 FPS on a 60Hz display.
 */
export function getSupportedFpsCapOptions(
  measuredRefreshHz: number | null | undefined,
  isMobile: boolean
): FpsCapOption[] {
  const safeHz =
    typeof measuredRefreshHz === 'number' && Number.isFinite(measuredRefreshHz) && measuredRefreshHz >= 30
      ? Math.round(measuredRefreshHz)
      : 60;

  const candidates = isMobile ? [0, 30, 45, 60, 90, 120] : [0, 30, 45, 60, 90, 120, 144];
  return candidates.map((val) => {
    if (val === 0) {
      return {
        value: 0,
        label: `Auto (${safeHz}Hz Display)`,
        supported: true,
      };
    }
    const supported = val <= safeHz + 4;
    return {
      value: val,
      label: `${val} FPS`,
      supported,
      reason: supported
        ? undefined
        : `Requires a ${val}Hz+ display (current panel measured at ~${safeHz}Hz)`,
    };
  });
}
