import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DeviceCapabilities,
  GPU_NOT_EXPOSED_LABEL,
  HARDWARE_CATEGORY_LABELS,
  PROCESSOR_NOT_EXPOSED_LABEL,
  classifyDeviceProfile,
  classifyGpuRenderer,
  formatHonestGpuRenderer,
  formatHonestMemoryLabel,
  formatHonestProcessorModel,
  resolveManualProcessorHint,
} from '../performance/DeviceProfiler';
import {
  QUALITY_PROFILES,
  getQualityProfile,
  resolveProfileForMode,
} from '../performance/QualityProfiles';
import {
  PerformanceMonitor,
  diagnosePerformanceBottleneck,
} from '../performance/PerformanceMonitor';
import { computeBoundedPixelRatio } from '../performance/AdaptiveGraphicsManager';
import {
  AssetStreamingManager,
  computeAssetCacheBudgetBytes,
} from '../performance/AssetStreamingManager';

function makeCaps(overrides: Partial<DeviceCapabilities>): DeviceCapabilities {
  return {
    isMobile: false,
    isAndroid: false,
    isIOS: false,
    hasTouch: false,
    deviceMemoryGb: 8,
    effectiveMemoryGb: 8,
    hardwareConcurrency: 8,
    devicePixelRatio: 1,
    screenWidth: 1920,
    screenHeight: 1080,
    viewportPixels: 1920 * 1080,
    webglVersion: 2,
    maxTextureSize: 8192,
    maxRenderbufferSize: 8192,
    maxVertexUniformVectors: 1024,
    maxCombinedTextureImageUnits: 32,
    maxAnisotropy: 8,
    compressedTextureFormats: ['s3tc'],
    gpuRendererLocal: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
    gpuClass: 'high_desktop',
    isSoftwareRenderer: false,
    prefersReducedMotion: false,
    saveData: false,
    ...overrides,
  };
}

test('PART 03: Same RAM (6GB Android) with different GPUs/SoCs classifies into distinct tiers — never RAM alone', () => {
  const weakGpu = classifyGpuRenderer('Mali-G57 MC2', true);
  assert.equal(weakGpu.gpuClass, 'low_mobile');

  const midGpu = classifyGpuRenderer('Adreno (TM) 642L', true);
  assert.equal(midGpu.gpuClass, 'mid_mobile');

  const strongGpu = classifyGpuRenderer('Adreno (TM) 740', true);
  assert.equal(strongGpu.gpuClass, 'high_mobile');

  const phoneWeak6Gb = classifyDeviceProfile(
    makeCaps({
      isMobile: true,
      isAndroid: true,
      hasTouch: true,
      deviceMemoryGb: 6,
      effectiveMemoryGb: 6,
      hardwareConcurrency: 8,
      maxTextureSize: 4096,
      gpuRendererLocal: 'Mali-G57 MC2',
      gpuClass: weakGpu.gpuClass,
    })
  );
  const phoneMid6Gb = classifyDeviceProfile(
    makeCaps({
      isMobile: true,
      isAndroid: true,
      hasTouch: true,
      deviceMemoryGb: 6,
      effectiveMemoryGb: 6,
      hardwareConcurrency: 8,
      maxTextureSize: 8192,
      gpuRendererLocal: 'Adreno (TM) 642L',
      gpuClass: midGpu.gpuClass,
    })
  );
  const phoneFlagship6Gb = classifyDeviceProfile(
    makeCaps({
      isMobile: true,
      isAndroid: true,
      hasTouch: true,
      deviceMemoryGb: 6,
      effectiveMemoryGb: 6,
      hardwareConcurrency: 8,
      maxTextureSize: 16384,
      gpuRendererLocal: 'Adreno (TM) 740',
      gpuClass: strongGpu.gpuClass,
    })
  );

  assert.equal(phoneWeak6Gb.recommendedProfile, 'safe_mobile');
  assert.equal(phoneWeak6Gb.hardwareCategory, 'entry_level_mobile');

  assert.equal(phoneMid6Gb.recommendedProfile, 'balanced_mobile');
  assert.equal(phoneMid6Gb.hardwareCategory, 'mid_range_mobile');

  assert.equal(phoneFlagship6Gb.recommendedProfile, 'high_mobile');
  assert.equal(phoneFlagship6Gb.hardwareCategory, 'high_performance_mobile');
});

test('PART 02 & 03: RTX 3060 12GB desktop classifies into HIGH-END DESKTOP GPU & desktop_ultra', () => {
  const gpu = classifyGpuRenderer(
    'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0)',
    false
  );
  assert.equal(gpu.gpuClass, 'high_desktop');

  const res = classifyDeviceProfile(
    makeCaps({
      isMobile: false,
      deviceMemoryGb: 8, // Chromium caps navigator.deviceMemory at 8 even on 16-32GB PCs
      effectiveMemoryGb: 8,
      hardwareConcurrency: 12,
      maxTextureSize: 16384,
      gpuRendererLocal:
        'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 (0x00002504) Direct3D11 vs_5_0 ps_5_0)',
      gpuClass: gpu.gpuClass,
    })
  );
  assert.equal(res.recommendedProfile, 'desktop_ultra');
  assert.equal(res.hardwareCategory, 'high_end_desktop_gpu');
  assert.equal(res.hardwareCategoryLabel, HARDWARE_CATEGORY_LABELS.high_end_desktop_gpu);
});

test('PART 02: Honest hardware reporting never fabricates CPU, GPU, or RAM when browser masks them', () => {
  assert.deepEqual(formatHonestProcessorModel(null), {
    exposed: false,
    displayLabel: PROCESSOR_NOT_EXPOSED_LABEL,
  });
  assert.deepEqual(formatHonestProcessorModel(''), {
    exposed: false,
    displayLabel: PROCESSOR_NOT_EXPOSED_LABEL,
  });
  assert.deepEqual(formatHonestProcessorModel('Snapdragon 8 Gen 3'), {
    exposed: true,
    displayLabel: 'Snapdragon 8 Gen 3',
  });

  assert.deepEqual(formatHonestGpuRenderer('WebGL 2'), {
    exposed: false,
    displayLabel: GPU_NOT_EXPOSED_LABEL,
  });
  assert.equal(formatHonestMemoryLabel(null), 'Unknown in this browser');
  assert.match(formatHonestMemoryLabel(4), /~4 GB/);
});

test('PART 04: 720p-class safe_mobile budget & 1080p high_mobile budget behave cleanly', () => {
  const safe = QUALITY_PROFILES.safe_mobile;
  const highMob = QUALITY_PROFILES.high_mobile;
  assert.equal(safe.maxCanvasPixels, 921_600, 'safe_mobile targets 1280x720 (921,600 px) ceiling');
  assert.equal(highMob.maxCanvasPixels, 2_073_600, 'high_mobile supports native 1920x1080');
  assert.ok(safe.emergencyRenderScaleFloor < safe.renderScaleMin);

  // Typical Android 1080x2400 phone in landscape (~844x390 CSS @ 2.75x DPR)
  const ratio720 = computeBoundedPixelRatio(
    844,
    390,
    2.75,
    safe.maxDpr,
    safe.renderScaleDefault,
    safe.maxCanvasPixels
  );
  const px = 844 * ratio720 * (390 * ratio720);
  assert.ok(px <= 922_500, `720p-class mobile stays within 921.6k px budget (got ${Math.round(px)})`);
  assert.ok(px >= 250_000, '720p-class mobile remains sharp and readable');
  assert.equal(resolveProfileForMode('ultra_performance', 'desktop_ultra'), 'safe_mobile');
});

test('PART 04: Emergency Stability Fallback activates cleanly on safe_mobile under sustained severe lag', () => {
  const monitor = new PerformanceMonitor('safe_mobile');
  monitor.resetForProfile('safe_mobile', 0.65, 0); // already at safe_mobile renderScaleMin (0.65)

  let hitEmergency = false;
  for (let i = 0; i < 120; i++) {
    const out = monitor.recordFrame(55, 0.09, {
      allowProfileStep: true,
      allowDynamicResolution: true,
      ceilingProfileId: 'safe_mobile',
      cpuMs: 8,
    });
    if (out.renderScaleChanged && out.newRenderScale < 0.65) {
      hitEmergency = true;
      break;
    }
  }
  assert.equal(hitEmergency, true, 'Emergency stability fallback engages below 720p floor when needed');
  const snap = monitor.getSnapshot();
  assert.equal(snap.emergencyStabilityActive, true);
  assert.ok(snap.dynamicRenderScale >= getQualityProfile('safe_mobile').emergencyRenderScaleFloor);
});

test('PART 12: Honest bottleneck diagnosis separates CPU, GPU, Asset Loading, Instability, Network, and Insufficient Diagnostics', () => {
  // Insufficient samples
  assert.equal(
    diagnosePerformanceBottleneck({
      sampleCount: 5,
      targetFps: 60,
      avgFrameMs: 16,
      p95FrameMs: 18,
      avgCpuMs: 4,
      p95CpuMs: 5,
      gpuFrameMs: null,
      gpuTimingAvailable: false,
      isAssetLoading: false,
      networkRttMs: 20,
      networkJitterMs: 2,
      packetLossPct: 0,
    }).diagnosis,
    'INSUFFICIENT DIAGNOSTICS'
  );

  // Asset loading spike
  assert.equal(
    diagnosePerformanceBottleneck({
      sampleCount: 40,
      targetFps: 60,
      avgFrameMs: 24,
      p95FrameMs: 42,
      avgCpuMs: 10,
      p95CpuMs: 20,
      gpuFrameMs: null,
      gpuTimingAvailable: false,
      isAssetLoading: true,
      networkRttMs: 20,
      networkJitterMs: 2,
      packetLossPct: 0,
    }).diagnosis,
    'ASSET-LOADING'
  );

  // Network latency while rendering is smooth
  assert.equal(
    diagnosePerformanceBottleneck({
      sampleCount: 40,
      targetFps: 60,
      avgFrameMs: 16.5,
      p95FrameMs: 19,
      avgCpuMs: 4.5,
      p95CpuMs: 6,
      gpuFrameMs: null,
      gpuTimingAvailable: false,
      isAssetLoading: false,
      networkRttMs: 185,
      networkJitterMs: 42,
      packetLossPct: 4,
    }).diagnosis,
    'NETWORK-LATENCY'
  );

  // CPU-LIMITED
  assert.equal(
    diagnosePerformanceBottleneck({
      sampleCount: 40,
      targetFps: 60,
      avgFrameMs: 28,
      p95FrameMs: 32,
      avgCpuMs: 15.5,
      p95CpuMs: 22,
      gpuFrameMs: null,
      gpuTimingAvailable: false,
      isAssetLoading: false,
      networkRttMs: 15,
      networkJitterMs: 1,
      packetLossPct: 0,
    }).diagnosis,
    'CPU-LIMITED'
  );

  // GPU-LIMITED (confirmed via hardware timer)
  assert.equal(
    diagnosePerformanceBottleneck({
      sampleCount: 40,
      targetFps: 60,
      avgFrameMs: 26,
      p95FrameMs: 29,
      avgCpuMs: 4.2,
      p95CpuMs: 6,
      gpuFrameMs: 21.5,
      gpuTimingAvailable: true,
      isAssetLoading: false,
      networkRttMs: 15,
      networkJitterMs: 1,
      packetLossPct: 0,
    }).diagnosis,
    'GPU-LIMITED'
  );

  // FRAME-TIME INSTABILITY
  assert.equal(
    diagnosePerformanceBottleneck({
      sampleCount: 40,
      targetFps: 60,
      avgFrameMs: 20,
      p95FrameMs: 48,
      avgCpuMs: 8,
      p95CpuMs: 12,
      gpuFrameMs: 9,
      gpuTimingAvailable: true,
      isAssetLoading: false,
      networkRttMs: 15,
      networkJitterMs: 1,
      packetLossPct: 0,
    }).diagnosis,
    'FRAME-TIME INSTABILITY'
  );
});

test('PART 07 & 08: AssetStreamingManager scales cache budget by hardware, evicts unreferenced LRU assets, and drains tasks by priority', () => {
  const budget4Gb = computeAssetCacheBudgetBytes('safe_mobile', 4);
  const budgetDesktop = computeAssetCacheBudgetBytes('desktop_ultra', 16);
  assert.ok(budget4Gb < budgetDesktop, 'Desktop receives a much larger streaming cache budget than 4GB mobile');

  AssetStreamingManager.resetForTests();
  AssetStreamingManager.setDeviceBudget('safe_mobile', 4);
  AssetStreamingManager.setSceneScope('gameplay');

  let disposedA = false;
  let disposedB = false;

  AssetStreamingManager.acquireAsset({
    id: 'test_chunk_a',
    category: 'weapon_viewmodel',
    priority: 'normal',
    estimatedBytes: 40 * 1024 * 1024,
    disposeFn: () => {
      disposedA = true;
    },
  });
  // Release ref so chunk A becomes eligible for LRU eviction when budget overflows
  AssetStreamingManager.releaseAsset('test_chunk_a', false);

  AssetStreamingManager.acquireAsset({
    id: 'test_chunk_b',
    category: 'weapon_viewmodel',
    priority: 'normal',
    estimatedBytes: 45 * 1024 * 1024,
    disposeFn: () => {
      disposedB = true;
    },
  });

  // 40 + 45 = 85 MB exceeds 56 MB 4GB safe_mobile budget -> unreferenced asset A must be LRU-evicted!
  assert.equal(disposedA, true, 'Oldest unreferenced asset evicted cleanly when exceeding 4GB cache budget');
  assert.equal(disposedB, false, 'Active referenced asset retained safely within cache budget');

  // Releasing asset B with forceDispose immediately disposes it
  AssetStreamingManager.releaseAsset('test_chunk_b', true);
  assert.equal(disposedB, true, 'Explicit release with forceDispose frees asset immediately');

  // Background task scheduler respects priority ordering
  const order: string[] = [];
  AssetStreamingManager.scheduleBackgroundTask('t_low', 'low', () => order.push('low'));
  AssetStreamingManager.scheduleBackgroundTask('t_high', 'high', () => order.push('high'));
  AssetStreamingManager.scheduleBackgroundTask('t_norm', 'normal', () => order.push('normal'));
  AssetStreamingManager.drainTasksWithinBudget(50);
  assert.deepEqual(order, ['high', 'normal', 'low']);

  AssetStreamingManager.resetForTests();
});

test('PART 14: Manual processor profile hints map cleanly across all mobile & desktop families', () => {
  assert.equal(resolveManualProcessorHint('snapdragon_entry').profileHint, 'safe_mobile');
  assert.equal(resolveManualProcessorHint('dimensity_mid').profileHint, 'balanced_mobile');
  assert.equal(resolveManualProcessorHint('snapdragon_flagship').profileHint, 'high_mobile');
  assert.equal(resolveManualProcessorHint('exynos_flagship').profileHint, 'high_mobile');
  assert.equal(resolveManualProcessorHint('tensor').profileHint, 'high_mobile');
  assert.equal(resolveManualProcessorHint('apple_mobile').profileHint, 'high_mobile');
  assert.equal(resolveManualProcessorHint('desktop_integrated').profileHint, 'high_mobile');
  assert.equal(resolveManualProcessorHint('desktop_nvidia').profileHint, 'desktop_high');
  assert.equal(resolveManualProcessorHint('desktop_amd').profileHint, 'desktop_high');
  assert.equal(resolveManualProcessorHint('auto').profileHint, null);
});
