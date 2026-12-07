import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  getQualityProfile,
  resolveProfileForMode,
  resolveResolutionTargetPixelCap,
  resolveTargetFpsForMode,
} from '../performance/QualityProfiles';
import {
  DisplayRefreshRateEstimator,
  PerformanceMonitor,
} from '../performance/PerformanceMonitor';
import { computeBoundedPixelRatio } from '../performance/AdaptiveGraphicsManager';
import {
  classifyDeviceProfile,
  classifyGpuRenderer,
  type DeviceCapabilities,
} from '../performance/DeviceProfiler';
import { createCharacterModel, createWeaponModel } from '../world/ProceduralModels';
import { applyWeaponSkinToGroup } from '../world/weaponSkinSystem';

function makeDeviceCaps(overrides: Partial<DeviceCapabilities>): DeviceCapabilities {
  return {
    isMobile: true,
    isAndroid: true,
    isIOS: false,
    hasTouch: true,
    deviceMemoryGb: 12,
    effectiveMemoryGb: 12,
    hardwareConcurrency: 8,
    devicePixelRatio: 2.75,
    screenWidth: 1080,
    screenHeight: 2400,
    viewportPixels: 1080 * 2400,
    webglVersion: 2,
    maxTextureSize: 8192,
    maxRenderbufferSize: 8192,
    maxVertexUniformVectors: 512,
    maxCombinedTextureImageUnits: 32,
    maxAnisotropy: 16,
    gpuRendererLocal: '',
    gpuVendorLocal: '',
    gpuClass: 'unknown',
    isSoftwareRenderer: false,
    prefersReducedMotion: false,
    saveData: false,
    compressedTextureFormats: ['ASTC'],
    osLabel: 'Android',
    browserLabel: 'Chrome',
    platformLabel: 'Android Mobile',
    isSecureContext: true,
    ...overrides,
  };
}

test('ULTRA SMOOTH 120 never fakes 120 FPS on 60Hz displays and unlocks 120 FPS on verified 120Hz+', () => {
  const highMobile = getQualityProfile('high_mobile');

  const on60Hz = resolveTargetFpsForMode({
    mode: 'ultra_smooth_120',
    profile: highMobile,
    userFpsCap: 0,
    measuredRefreshHz: 60,
  });
  assert.equal(on60Hz.targetFps, 60, '60Hz display must honestly gate ULTRA SMOOTH 120 to 60 FPS');
  assert.equal(on60Hz.refreshGated, true);

  const on90Hz = resolveTargetFpsForMode({
    mode: 'ultra_smooth_120',
    profile: highMobile,
    userFpsCap: 0,
    measuredRefreshHz: 90,
  });
  assert.equal(on90Hz.targetFps, 90, '90Hz display must gate ULTRA SMOOTH 120 to 90 FPS');
  assert.equal(on90Hz.refreshGated, true);

  const on120Hz = resolveTargetFpsForMode({
    mode: 'ultra_smooth_120',
    profile: highMobile,
    userFpsCap: 0,
    measuredRefreshHz: 120,
  });
  assert.equal(on120Hz.targetFps, 120, 'Verified 120Hz display unlocks 120 FPS');
  assert.equal(on120Hz.refreshGated, false);
});

test('DisplayRefreshRateEstimator defaults honestly to 60Hz and detects 120Hz / 144Hz from clean rAF intervals', () => {
  const est = new DisplayRefreshRateEstimator();
  assert.equal(est.getEstimatedHz(), 60);
  assert.equal(est.isConfirmed(), false);

  for (let i = 0; i < 20; i++) {
    est.recordRafDelta(8.33);
  }
  assert.equal(est.isConfirmed(), true);
  assert.equal(est.getEstimatedHz(), 120);

  est.reset();
  for (let i = 0; i < 20; i++) {
    est.recordRafDelta(6.94);
  }
  assert.equal(est.getEstimatedHz(), 144);
});

test('ULTRA SMOOTH 120 steps down gracefully 120 -> 90 -> 60 under sustained pressure without oscillation', () => {
  const monitor = new PerformanceMonitor('high_mobile');
  monitor.resetForProfile('high_mobile', 1.0, 0);

  let steppedTo90 = false;
  let steppedTo60 = false;

  // Simulate sustained ~14ms frames (too slow for 120 FPS = 8.33ms budget)
  for (let i = 0; i < 260; i++) {
    const out = monitor.recordFrame(14.0, 0.05, {
      allowProfileStep: false,
      allowDynamicResolution: true,
      ceilingProfileId: 'high_mobile',
      targetFpsOverride: 120,
      allowFpsStepDown: true,
      measuredRefreshHz: 120,
      cpuMs: 4.0,
      gpuMs: 13.0,
      gpuTimingAvailable: true,
    });
    if (out.targetFpsChanged && out.newStepDownTargetFps === 90) steppedTo90 = true;
    if (out.targetFpsChanged && out.newStepDownTargetFps === 60) steppedTo60 = true;
  }

  assert.equal(steppedTo90, true, 'Must step 120 -> 90 first');
  // At 14ms avg frame time, 90 FPS (11.1ms budget * 1.24 = 13.8ms) also steps cleanly to 60
  assert.equal(steppedTo60, true, 'Must step 90 -> 60 under sustained pressure');
  assert.equal(monitor.getStepDownTargetFps(), 60);
});

test('ULTRA STABLE 60 and resolution targets enforce true 720p-class and 1080p pixel budgets', () => {
  const safeId = resolveProfileForMode('stable_60', 'desktop_ultra');
  assert.equal(safeId, 'safe_mobile');

  const cap720 = resolveResolutionTargetPixelCap('720p', 8_000_000);
  const cap1080 = resolveResolutionTargetPixelCap('1080p', 8_000_000);
  const capNative = resolveResolutionTargetPixelCap('native', 921_600);
  assert.equal(cap720, 921_600);
  assert.equal(cap1080, 2_073_600);
  assert.equal(capNative, 0);

  // High-DPI phone (390x844 @ 3x DPR) capped to 720p stays <= 921,600 internal pixels
  const ratio720 = computeBoundedPixelRatio(844, 390, 3, 2.0, 1.0, cap720);
  const px720 = Math.round(844 * ratio720) * Math.round(390 * ratio720);
  assert.ok(px720 <= cap720 * 1.02, `720p-class buffer (${px720} px) must stay within 720p cap`);

  // Desktop 1920x1080 @ 1x DPR targeting 1080p stays full crisp 1920x1080 (ratio = 1.0)
  const ratio1080 = computeBoundedPixelRatio(1920, 1080, 1, 1.75, 1.0, cap1080);
  assert.equal(ratio1080, 1.0);
});

test('Dynamic resolution NEVER scales down due to network lag, asset streaming, or pure CPU bottleneck', () => {
  const monitor = new PerformanceMonitor('high_mobile');
  monitor.resetForProfile('high_mobile', 1.0, 0);
  const initialScale = monitor.getDynamicRenderScale();

  // 1. High network RTT with healthy rendering -> no scale drop
  for (let i = 0; i < 120; i++) {
    monitor.recordFrame(16.0, 0.05, {
      allowProfileStep: false,
      allowDynamicResolution: true,
      ceilingProfileId: 'high_mobile',
      targetFpsOverride: 60,
      cpuMs: 4.0,
      networkRttMs: 260,
      networkJitterMs: 55,
      packetLossPct: 6,
    });
  }
  assert.equal(monitor.getDynamicRenderScale(), initialScale, 'Network latency must never lower render scale');

  // 2. Active asset loading spike -> no scale drop
  for (let i = 0; i < 120; i++) {
    monitor.recordFrame(42.0, 0.05, {
      allowProfileStep: false,
      allowDynamicResolution: true,
      ceilingProfileId: 'high_mobile',
      targetFpsOverride: 60,
      cpuMs: 12.0,
      isAssetLoading: true,
    });
  }
  assert.equal(monitor.getDynamicRenderScale(), initialScale, 'Asset streaming must never lower render scale');

  // 3. Pure CPU-LIMITED bottleneck (CPU saturates frame time while GPU is light) -> no render scale blur!
  for (let i = 0; i < 120; i++) {
    monitor.recordFrame(28.0, 0.05, {
      allowProfileStep: false,
      allowDynamicResolution: true,
      ceilingProfileId: 'high_mobile',
      targetFpsOverride: 60,
      cpuMs: 25.5,
      gpuMs: 4.0,
      gpuTimingAvailable: true,
    });
  }
  assert.equal(monitor.getDynamicRenderScale(), initialScale, 'CPU-only bottleneck must not blur resolution');
});

test('Two 12GB Android phones with different GPUs classify into distinct hardware tiers (never RAM alone)', () => {
  const weak12Gb = classifyDeviceProfile(
    makeDeviceCaps({
      deviceMemoryGb: 12,
      effectiveMemoryGb: 12,
      gpuRendererLocal: 'Mali-G57 MC2',
      gpuClass: classifyGpuRenderer('Mali-G57 MC2', true).gpuClass,
      maxTextureSize: 4096,
    })
  );
  const flagship12Gb = classifyDeviceProfile(
    makeDeviceCaps({
      deviceMemoryGb: 12,
      effectiveMemoryGb: 12,
      gpuRendererLocal: 'Adreno (TM) 750',
      gpuClass: classifyGpuRenderer('Adreno (TM) 750', true).gpuClass,
      maxTextureSize: 16384,
    })
  );

  assert.notEqual(
    weak12Gb.recommendedProfile,
    flagship12Gb.recommendedProfile,
    'Two 12GB phones with Mali-G57 vs Adreno 750 must never receive the same profile'
  );
  assert.equal(flagship12Gb.recommendedProfile, 'high_mobile');
  assert.ok(
    weak12Gb.recommendedProfile === 'safe_mobile' || weak12Gb.recommendedProfile === 'balanced_mobile'
  );
});

test('Static geometry batching slashes draw calls while preserving weapon sockets, moving assemblies, and skins', () => {
  const ar = createWeaponModel('assault_rifle');
  let visibleMeshes = 0;
  ar.group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      let vis = true;
      let p: THREE.Object3D | null = o;
      while (p) {
        if (!p.visible) {
          vis = false;
          break;
        }
        p = p.parent;
      }
      if (vis) visibleMeshes++;
    }
  });

  // Was 182 visible meshes pre-optimization; now batched well under 80
  assert.ok(visibleMeshes < 80, `1P assault_rifle visible meshes (${visibleMeshes}) should be < 80`);
  assert.ok(ar.group.getObjectByName('MAGAZINE'), 'MAGAZINE assembly must remain intact');
  assert.ok(ar.group.getObjectByName('BOLT_OR_PUMP'), 'BOLT_OR_PUMP assembly must remain intact');
  assert.ok(ar.group.getObjectByName('RightHandGripSocket'), 'RightHandGripSocket must remain intact');
  assert.ok(ar.group.getObjectByName('LeftHandGuardSocket'), 'LeftHandGuardSocket must remain intact');

  // Verify weapon skin application works cleanly on batched meshes
  assert.doesNotThrow(() => {
    applyWeaponSkinToGroup(ar.group, 'wrap_crimson_overdrive');
    applyWeaponSkinToGroup(ar.group, 'wrap_factory_slate');
  });

  // Verify Vanguard character model collapsed from 187 visible meshes to <= 45
  const vanguard = createCharacterModel('alpha', 'strafer', 'char_vanguard_default');
  let charVisibleMeshes = 0;
  vanguard.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      let vis = true;
      let p: THREE.Object3D | null = o;
      while (p) {
        if (!p.visible) {
          vis = false;
          break;
        }
        p = p.parent;
      }
      if (vis) charVisibleMeshes++;
    }
  });
  assert.ok(
    charVisibleMeshes <= 45,
    `Vanguard visible meshes (${charVisibleMeshes}) should be <= 45 (was 187)`
  );
});
