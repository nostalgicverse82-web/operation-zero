import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DeviceConsentManager,
  evaluateSecureContextCapabilities,
} from '../performance/DeviceConsentManager';
import {
  classifyDeviceProfile,
  classifyGpuRenderer,
  DEVICE_MODEL_NOT_EXPOSED_LABEL,
  DeviceCapabilities,
  formatHonestDeviceModel,
  formatHonestGpuRenderer,
  formatHonestProcessorModel,
  GPU_NOT_EXPOSED_LABEL,
  PROCESSOR_NOT_EXPOSED_LABEL,
} from '../performance/DeviceProfiler';

function makeBaseCaps(overrides: Partial<DeviceCapabilities>): DeviceCapabilities {
  return {
    isMobile: true,
    isAndroid: true,
    isIOS: false,
    hasTouch: true,
    deviceMemoryGb: 4,
    effectiveMemoryGb: 4,
    hardwareConcurrency: 8,
    devicePixelRatio: 2.5,
    screenWidth: 844,
    screenHeight: 390,
    viewportPixels: 844 * 390,
    webglVersion: 2,
    maxTextureSize: 4096,
    maxRenderbufferSize: 4096,
    maxVertexUniformVectors: 256,
    maxCombinedTextureImageUnits: 32,
    maxAnisotropy: 4,
    compressedTextureFormats: ['etc2'],
    gpuRendererLocal: 'Unknown',
    gpuClass: 'unknown',
    isSoftwareRenderer: false,
    prefersReducedMotion: false,
    saveData: false,
    platformVersion: null,
    browserFullVersion: null,
    isSecureContext: true,
    deviceManufacturer: null,
    deviceModel: null,
    processorModelReported: null,
    cpuArchitecture: null,
    webgpuSupported: false,
    webgpuAdapterDescription: null,
    ...overrides,
  };
}

describe('DeviceConsentManager — One-Time Local-Only Consent Lifecycle', () => {
  it('starts pending, persists grant/decline once, and never saves diagnostics when declined', () => {
    DeviceConsentManager.resetForTests();
    assert.equal(DeviceConsentManager.getStatus(), 'pending');
    assert.equal(DeviceConsentManager.hasDecided(), false);
    assert.equal(DeviceConsentManager.isDiagnosticsAllowed(), false);

    // Declining marks decision once so prompt is not repeated
    DeviceConsentManager.declineConsent('2026-11-24T12:00:00.000Z');
    assert.equal(DeviceConsentManager.getStatus(), 'declined');
    assert.equal(DeviceConsentManager.hasDecided(), true);
    assert.equal(DeviceConsentManager.isDiagnosticsAllowed(), false);

    // Attempting to save diagnostics while declined is ignored
    DeviceConsentManager.saveExtendedDiagnostics({
      deviceManufacturer: 'Samsung',
      deviceModel: 'SM-S918B',
      platformVersion: '14',
      browserFullVersion: 'Chrome 130',
      processorModelReported: null,
      cpuArchitecture: 'arm64',
      webgpuSupported: true,
      webgpuAdapterDescription: 'Adreno 740',
      nativeBridgeAvailable: false,
      capturedAtIso: '2026-11-24T12:00:01.000Z',
    });
    assert.equal(DeviceConsentManager.getRecord().savedDiagnostics, null);

    // Switching to granted allows saving and explicit deletion
    DeviceConsentManager.grantConsent('2026-11-24T12:01:00.000Z');
    assert.equal(DeviceConsentManager.getStatus(), 'granted');
    assert.equal(DeviceConsentManager.isDiagnosticsAllowed(), true);

    DeviceConsentManager.saveExtendedDiagnostics({
      deviceManufacturer: 'Samsung',
      deviceModel: 'SM-S918B',
      platformVersion: '14',
      browserFullVersion: 'Chrome 130',
      processorModelReported: null,
      cpuArchitecture: 'arm64',
      webgpuSupported: true,
      webgpuAdapterDescription: 'Adreno 740',
      nativeBridgeAvailable: false,
      capturedAtIso: '2026-11-24T12:01:05.000Z',
    });
    assert.equal(DeviceConsentManager.getRecord().savedDiagnostics?.deviceModel, 'SM-S918B');

    // Deleting saved diagnostics clears payload while keeping user's consent decision intact
    DeviceConsentManager.deleteSavedDiagnostics();
    assert.equal(DeviceConsentManager.getRecord().savedDiagnostics, null);
    assert.equal(DeviceConsentManager.hasDecided(), true);

    DeviceConsentManager.resetForTests();
  });
});

describe('Secure Context Awareness — HTTPS vs LAN HTTP', () => {
  it('flags restricted APIs honestly on non-secure LAN HTTP origins', () => {
    const lanReport = evaluateSecureContextCapabilities({
      isSecureContext: false,
      protocol: 'http:',
      hostname: '192.168.68.107',
    });
    assert.equal(lanReport.isSecureContext, false);
    assert.equal(lanReport.isLanHttp, true);
    assert.ok(lanReport.restrictedApis.length >= 3);
    assert.match(lanReport.summaryNote, /LAN HTTP/i);
  });

  it('recognizes secure HTTPS and localhost contexts cleanly', () => {
    const httpsReport = evaluateSecureContextCapabilities({
      isSecureContext: true,
      protocol: 'https:',
      hostname: 'play.operationzero.example',
      hasDeviceMemory: true,
      hasUserAgentData: true,
      hasWebGpu: true,
    });
    assert.equal(httpsReport.isSecureContext, true);
    assert.equal(httpsReport.isLanHttp, false);
    assert.equal(httpsReport.restrictedApis.length, 0);
  });
});

describe('Honest Hardware Reporting — Never Fabricate Hidden Models', () => {
  it('reports honest unavailable labels when browser masks device, CPU, or GPU', () => {
    const devBlank = formatHonestDeviceModel('');
    assert.equal(devBlank.exposed, false);
    assert.equal(devBlank.displayLabel, DEVICE_MODEL_NOT_EXPOSED_LABEL);

    const devGenericK = formatHonestDeviceModel('K');
    assert.equal(devGenericK.exposed, false);
    assert.equal(devGenericK.displayLabel, DEVICE_MODEL_NOT_EXPOSED_LABEL);

    const cpuBlank = formatHonestProcessorModel(null);
    assert.equal(cpuBlank.exposed, false);
    assert.equal(cpuBlank.displayLabel, PROCESSOR_NOT_EXPOSED_LABEL);

    const gpuMasked = formatHonestGpuRenderer('WebKit WebGL');
    assert.equal(gpuMasked.exposed, false);
    assert.equal(gpuMasked.displayLabel, GPU_NOT_EXPOSED_LABEL);
  });

  it('preserves genuinely exposed device, processor, and GPU strings', () => {
    const devReal = formatHonestDeviceModel('SM-S918B');
    assert.equal(devReal.exposed, true);
    assert.equal(devReal.displayLabel, 'SM-S918B');

    const gpuReal = formatHonestGpuRenderer(
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)'
    );
    assert.equal(gpuReal.exposed, true);
    assert.match(gpuReal.displayLabel, /RTX 3060/i);
  });
});

describe('Processor/GPU-Aware Classification Beyond RAM Alone', () => {
  it('protects 4GB phones from OOM and differentiates same-RAM 6GB phones by GPU/CPU', () => {
    const weakGpu = classifyGpuRenderer('Mali-G52 MC2', true);
    const strongGpu = classifyGpuRenderer('Adreno (TM) 740', true);

    const entry4Gb = classifyDeviceProfile(
      makeBaseCaps({
        deviceMemoryGb: 4,
        effectiveMemoryGb: 4,
        hardwareConcurrency: 4,
        gpuRendererLocal: 'Mali-G52 MC2',
        gpuClass: weakGpu.gpuClass,
      })
    );
    assert.equal(entry4Gb.recommendedProfile, 'safe_mobile');

    const weak6Gb = classifyDeviceProfile(
      makeBaseCaps({
        deviceMemoryGb: 6,
        effectiveMemoryGb: 6,
        hardwareConcurrency: 8,
        gpuRendererLocal: 'Mali-G52 MC2',
        gpuClass: weakGpu.gpuClass,
      })
    );

    const strong6Gb = classifyDeviceProfile(
      makeBaseCaps({
        deviceMemoryGb: 6,
        effectiveMemoryGb: 6,
        hardwareConcurrency: 8,
        gpuRendererLocal: 'Adreno (TM) 740',
        gpuClass: strongGpu.gpuClass,
        maxTextureSize: 16384,
      })
    );

    assert.equal(weak6Gb.recommendedProfile, 'safe_mobile');
    assert.equal(strong6Gb.recommendedProfile, 'high_mobile');
    assert.notEqual(strong6Gb.hardwareCategory, weak6Gb.hardwareCategory);
  });

  it('grants RTX 3060 desktop high-performance desktop profile without mobile throttling', () => {
    const rtxGpu = classifyGpuRenderer(
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
      false
    );
    const rtxDesktop = classifyDeviceProfile(
      makeBaseCaps({
        isMobile: false,
        isAndroid: false,
        hasTouch: false,
        deviceMemoryGb: 8,
        effectiveMemoryGb: 8,
        hardwareConcurrency: 12,
        devicePixelRatio: 1,
        screenWidth: 1920,
        screenHeight: 1080,
        viewportPixels: 1920 * 1080,
        maxTextureSize: 16384,
        gpuRendererLocal: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0)',
        gpuClass: rtxGpu.gpuClass,
      })
    );

    assert.equal(rtxDesktop.hardwareCategory, 'high_end_desktop_gpu');
    assert.ok(
      rtxDesktop.recommendedProfile === 'desktop_ultra' ||
        rtxDesktop.recommendedProfile === 'desktop_high',
      `Unexpected RTX 3060 profile: ${rtxDesktop.recommendedProfile}`
    );
  });
});
