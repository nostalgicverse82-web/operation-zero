import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DeviceCapabilities,
  classifyDeviceProfile,
  classifyGpuRenderer,
} from '../DeviceProfiler';
import {
  QUALITY_PROFILES,
  getQualityProfile,
  resolveProfileForMode,
  stepProfileDown,
  stepProfileUp,
} from '../QualityProfiles';
import { PerformanceMonitor } from '../PerformanceMonitor';
import {
  computeBoundedPixelRatio,
  evaluateRemoteActorLod,
} from '../AdaptiveGraphicsManager';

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

test('DeviceProfiler: 4GB Android phone always classifies into safe_mobile', () => {
  const adreno610 = classifyGpuRenderer('Adreno (TM) 610', true);
  assert.equal(adreno610.gpuClass, 'low_mobile');

  const res = classifyDeviceProfile(
    makeCaps({
      isMobile: true,
      isAndroid: true,
      hasTouch: true,
      deviceMemoryGb: 4,
      effectiveMemoryGb: 4,
      hardwareConcurrency: 8,
      devicePixelRatio: 2.75,
      screenWidth: 1080,
      screenHeight: 2400,
      maxTextureSize: 4096,
      gpuRendererLocal: 'Adreno (TM) 610',
      gpuClass: adreno610.gpuClass,
    })
  );
  assert.equal(res.recommendedProfile, 'safe_mobile');
  assert.equal(res.confidence, 'high');
});

test('DeviceProfiler: 6GB mid-range Android classifies into balanced_mobile', () => {
  const gpu = classifyGpuRenderer('Mali-G77 MC9', true);
  assert.equal(gpu.gpuClass, 'mid_mobile');

  const res = classifyDeviceProfile(
    makeCaps({
      isMobile: true,
      isAndroid: true,
      hasTouch: true,
      deviceMemoryGb: 6,
      effectiveMemoryGb: 6,
      hardwareConcurrency: 8,
      maxTextureSize: 8192,
      gpuRendererLocal: 'Mali-G77 MC9',
      gpuClass: gpu.gpuClass,
    })
  );
  assert.equal(res.recommendedProfile, 'balanced_mobile');
});

test('DeviceProfiler: 12GB flagship Android classifies into high_mobile', () => {
  const gpu = classifyGpuRenderer('Adreno (TM) 750', true);
  assert.equal(gpu.gpuClass, 'high_mobile');

  const res = classifyDeviceProfile(
    makeCaps({
      isMobile: true,
      isAndroid: true,
      hasTouch: true,
      deviceMemoryGb: 12,
      effectiveMemoryGb: 12,
      hardwareConcurrency: 8,
      maxTextureSize: 16384,
      gpuRendererLocal: 'Adreno (TM) 750',
      gpuClass: gpu.gpuClass,
    })
  );
  assert.equal(res.recommendedProfile, 'high_mobile');
});

test('DeviceProfiler: high RAM desktop with integrated GPU does NOT falsely get desktop_ultra', () => {
  const gpu = classifyGpuRenderer('ANGLE (Intel, Intel(R) UHD Graphics 770 Direct3D11)', false);
  assert.equal(gpu.gpuClass, 'integrated_desktop');

  const res = classifyDeviceProfile(
    makeCaps({
      isMobile: false,
      deviceMemoryGb: 16,
      effectiveMemoryGb: 16,
      hardwareConcurrency: 12,
      maxTextureSize: 16384,
      gpuRendererLocal: 'ANGLE (Intel, Intel(R) UHD Graphics 770 Direct3D11)',
      gpuClass: gpu.gpuClass,
    })
  );
  assert.equal(res.recommendedProfile, 'desktop_high');
  assert.notEqual(res.recommendedProfile, 'desktop_ultra');
});

test('DeviceProfiler: dedicated gaming desktop RTX 4070 + 16GB RAM unlocks desktop_ultra', () => {
  const gpu = classifyGpuRenderer('ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11)', false);
  assert.equal(gpu.gpuClass, 'high_desktop');

  const res = classifyDeviceProfile(
    makeCaps({
      isMobile: false,
      deviceMemoryGb: 16,
      effectiveMemoryGb: 16,
      hardwareConcurrency: 12,
      maxTextureSize: 16384,
      gpuRendererLocal: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11)',
      gpuClass: gpu.gpuClass,
    })
  );
  assert.equal(res.recommendedProfile, 'desktop_ultra');
});

test('DeviceProfiler: software WebGL (SwiftShader) routes safely and marks isSoftwareRenderer', () => {
  const gpu = classifyGpuRenderer('Google SwiftShader', false);
  assert.equal(gpu.isSoftwareRenderer, true);
  assert.equal(gpu.gpuClass, 'software');

  const res = classifyDeviceProfile(
    makeCaps({
      gpuRendererLocal: 'Google SwiftShader',
      gpuClass: gpu.gpuClass,
      isSoftwareRenderer: gpu.isSoftwareRenderer,
    })
  );
  assert.equal(res.recommendedProfile, 'safe_mobile');
});

test('DeviceProfiler: missing deviceMemory + unknown GPU falls back conservatively without crashing', () => {
  const res = classifyDeviceProfile(
    makeCaps({
      isMobile: false,
      deviceMemoryGb: null,
      effectiveMemoryGb: 6,
      hardwareConcurrency: 4,
      gpuRendererLocal: '',
      gpuClass: 'unknown',
    })
  );
  assert.equal(res.recommendedProfile, 'high_mobile');
  assert.equal(res.confidence, 'fallback');
});

test('QualityProfiles: visual preservation invariants hold even on safe_mobile', () => {
  const safe = QUALITY_PROFILES.safe_mobile;
  const ultra = QUALITY_PROFILES.desktop_ultra;

  assert.ok(safe.envMapIntensityScale >= 0.9, 'Safe mobile keeps PBR studio reflections readable');
  assert.ok(safe.toneMappingExposure >= 1.1, 'Safe mobile keeps clear contrast without shadows');
  assert.ok(safe.renderScaleMin >= 0.55, 'Safe mobile never drops to unreadable mush');
  assert.equal(safe.shadowsEnabled, false, 'Safe mobile disables shadow pass for 4GB GPUs');
  assert.equal(safe.antialias, false, 'Safe mobile disables expensive MSAA');
  assert.equal(ultra.shadowMapSize, 4096, 'Desktop Ultra unlocks 4096px shadows');
  assert.equal(ultra.anisotropy, 16, 'Desktop Ultra unlocks 16x anisotropy');

  assert.equal(stepProfileDown('desktop_ultra'), 'desktop_high');
  assert.equal(stepProfileDown('safe_mobile'), 'safe_mobile');
  assert.equal(stepProfileUp('safe_mobile'), 'balanced_mobile');
  assert.equal(resolveProfileForMode('auto', 'safe_mobile'), 'safe_mobile');
  assert.equal(resolveProfileForMode('ultra', 'safe_mobile'), 'desktop_ultra');
});

test('Bounded pixel ratio prevents high-DPI 4GB Android screens from overflowing GPU fill-rate', () => {
  const safe = getQualityProfile('safe_mobile');
  const ratio = computeBoundedPixelRatio(
    844,
    390,
    3.0,
    safe.maxDpr,
    safe.renderScaleDefault,
    safe.maxCanvasPixels
  );
  const renderedPixels = 844 * ratio * (390 * ratio);
  assert.ok(ratio <= safe.maxDpr, 'Ratio respects safe_mobile DPR cap');
  assert.ok(renderedPixels <= safe.maxCanvasPixels + 1000, 'Rendered pixels stay within budget');

  const ultra = getQualityProfile('desktop_ultra');
  const desktopRatio = computeBoundedPixelRatio(
    1920,
    1080,
    2.0,
    ultra.maxDpr,
    1.0,
    ultra.maxCanvasPixels
  );
  assert.ok(desktopRatio >= 1.9, 'Desktop Ultra preserves crisp HiDPI rendering');
});

test('PerformanceMonitor: ignores warmup and single spikes, steps down smoothly on sustained lag, respects manual override', () => {
  const monitor = new PerformanceMonitor('desktop_high');
  const initialScale = monitor.getDynamicRenderScale();

  // 1. Warmup window (2.5s): even 90ms shader-compile spikes must NOT trigger downgrade
  for (let i = 0; i < 20; i++) {
    const out = monitor.recordFrame(90, 0.1, {
      allowProfileStep: true,
      allowDynamicResolution: true,
      ceilingProfileId: 'desktop_high',
    });
    assert.equal(out.renderScaleChanged, false);
    assert.equal(out.profileChanged, false);
  }

  // Advance past warmup with healthy 16ms frames
  for (let i = 0; i < 25; i++) {
    monitor.recordFrame(16, 0.1, {
      allowProfileStep: true,
      allowDynamicResolution: true,
      ceilingProfileId: 'desktop_high',
    });
  }

  // 2. Single isolated 130ms spike must NOT downgrade
  const spikeOut = monitor.recordFrame(130, 0.13, {
    allowProfileStep: true,
    allowDynamicResolution: true,
    ceilingProfileId: 'desktop_high',
  });
  assert.equal(spikeOut.renderScaleChanged, false);
  assert.equal(spikeOut.profileChanged, false);

  // 3. Sustained 42ms frame times lower dynamicRenderScale first
  let scaleLowered = false;
  for (let i = 0; i < 60; i++) {
    const out = monitor.recordFrame(42, 0.08, {
      allowProfileStep: true,
      allowDynamicResolution: true,
      ceilingProfileId: 'desktop_high',
    });
    if (out.renderScaleChanged) {
      scaleLowered = true;
      break;
    }
  }
  assert.equal(scaleLowered, true, 'Sustained lag lowers dynamic resolution');
  assert.ok(monitor.getDynamicRenderScale() < initialScale);

  // 4. Continued severe lag eventually triggers AUTO profile step-down + thermal throttle flag
  let profileSteppedDown = false;
  for (let i = 0; i < 240; i++) {
    const out = monitor.recordFrame(48, 0.1, {
      allowProfileStep: true,
      allowDynamicResolution: true,
      ceilingProfileId: 'desktop_high',
    });
    if (out.profileChanged) {
      profileSteppedDown = true;
      break;
    }
  }
  assert.equal(profileSteppedDown, true, 'Continued lag at min render scale steps down AUTO profile');
  assert.equal(monitor.getActiveProfileId(), 'high_mobile');
  assert.equal(monitor.getSnapshot().thermalThrottleDetected, true);

  // 5. Manual lock (allowProfileStep: false) NEVER changes active profile
  const manualMonitor = new PerformanceMonitor('desktop_ultra');
  manualMonitor.resetForProfile('desktop_ultra', 1.0, 0);
  for (let i = 0; i < 260; i++) {
    const out = manualMonitor.recordFrame(55, 0.1, {
      allowProfileStep: false,
      allowDynamicResolution: false,
      ceilingProfileId: 'desktop_ultra',
    });
    assert.equal(out.profileChanged, false);
  }
  assert.equal(manualMonitor.getActiveProfileId(), 'desktop_ultra');
});

test('PerformanceMonitor: recovers dynamic resolution gradually when frame headroom returns', () => {
  const monitor = new PerformanceMonitor('balanced_mobile');
  monitor.resetForProfile('balanced_mobile', 0.72, 0); // below balanced_mobile default (0.85)

  let recovered = false;
  for (let i = 0; i < 120; i++) {
    const out = monitor.recordFrame(12, 0.1, {
      allowProfileStep: true,
      allowDynamicResolution: true,
      ceilingProfileId: 'balanced_mobile',
    });
    if (out.renderScaleChanged && out.newRenderScale > 0.72) {
      recovered = true;
      break;
    }
  }
  assert.equal(recovered, true, 'Sustained headroom recovers render scale upward');
});

test('Remote actor LOD scales thresholds and staggers animation ticks cleanly across profiles', () => {
  const safe = getQualityProfile('safe_mobile');
  const ultra = getQualityProfile('desktop_ultra');

  // 10m away (distSq = 100): full detail on all tiers
  const nearSafe = evaluateRemoteActorLod(100, safe, 1, 0);
  assert.equal(nearSafe.tier, 'full');
  assert.equal(nearSafe.shouldUpdateAnimation, true);

  // 40m away (distSq = 1600): minimal staggered LOD on safe_mobile, still full on desktop_ultra
  const farSafeCounts = [0, 1, 2, 3].filter(
    (frame) => evaluateRemoteActorLod(1600, safe, frame, 0).shouldUpdateAnimation
  ).length;
  assert.equal(farSafeCounts, 1, 'Safe mobile ticks far actor animation at 1/4 rate');
  assert.equal(evaluateRemoteActorLod(1600, safe, 0, 0).shouldUpdateCosmetics, false);

  const farUltra = evaluateRemoteActorLod(1600, ultra, 1, 0);
  assert.equal(farUltra.tier, 'full');
  assert.equal(farUltra.shouldUpdateAnimation, true);
});
