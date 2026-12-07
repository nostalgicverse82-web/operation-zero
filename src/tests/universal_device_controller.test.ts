import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ANIMATION_PRESENTATION_REGISTRY,
  classifyAspectRatioBucket,
  classifyPresentationLayout,
  computeCinematicCameraPreset,
} from '../ui/ResponsivePresentationEngine';
import {
  GPU_NOT_EXPOSED_LABEL,
  detectLocalRuntimeLabels,
  formatHonestGpuRenderer,
  formatHonestMemoryLabel,
} from '../performance/DeviceProfiler';
import {
  TriggerCapabilityDetector,
  getControllerButtonGlyph,
  identifyController,
} from '../input/InputManager';
import {
  DEFAULT_CONTROLLER_BINDINGS,
  remapControllerBindingNoDuplicates,
} from '../core/SettingsManager';

describe('Universal Responsive Presentation Engine', () => {
  it('classifies mobile landscape viewports (800x360, 844x390, 915x412) into compact landscape mode with safe modal bounds', () => {
    for (const [w, h] of [
      [800, 360],
      [844, 390],
      [915, 412],
      [960, 432],
    ]) {
      const m = classifyPresentationLayout(w, h, true, { top: 0, right: 24, bottom: 12, left: 24 }, 2, false);
      assert.equal(m.orientation, 'landscape');
      assert.equal(m.layoutMode, 'mobile_landscape');
      assert.equal(m.isCompactLandscape, true);
      assert.ok(m.maxModalHeightPx <= h, `Modal height ${m.maxModalHeightPx} must fit within viewport height ${h}`);
      assert.ok(m.touchTargetMinPx >= 44, 'Touch targets must be >= 44px on mobile');
    }
  });

  it('classifies tall mobile portrait viewports (360x800, 390x844, 412x915, 432x960) into mobile_portrait mode', () => {
    for (const [w, h] of [
      [360, 800],
      [390, 844],
      [412, 915],
      [432, 960],
    ]) {
      const m = classifyPresentationLayout(w, h, true, { top: 44, right: 0, bottom: 34, left: 0 }, 3, false);
      assert.equal(m.orientation, 'portrait');
      assert.equal(m.layoutMode, 'mobile_portrait');
      assert.equal(m.isCompactLandscape, false);
      assert.equal(m.isCompactPortrait, true);
      assert.ok(m.maxModalHeightPx <= h - 78, 'Portrait modal must respect top and bottom safe areas');
    }
  });

  it('classifies desktop (1366x768, 1920x1080) and ultrawide (2560x1080) properly', () => {
    const hd = classifyPresentationLayout(1366, 768, false);
    assert.equal(hd.layoutMode, 'desktop');
    assert.equal(classifyAspectRatioBucket(1366 / 768), '16:9');

    const uw = classifyPresentationLayout(2560, 1080, false);
    assert.equal(uw.layoutMode, 'ultrawide');
    assert.equal(uw.aspectBucket, '21:9');
  });

  it('provides distinct orientation-aware 3D camera presets and audits all major animation surfaces', () => {
    const portCam = computeCinematicCameraPreset('mobile_portrait', 'operator');
    const landCam = computeCinematicCameraPreset('mobile_landscape', 'operator');
    assert.ok(portCam.distance > landCam.distance, 'Portrait camera pulls back to prevent cropping');
    assert.ok(ANIMATION_PRESENTATION_REGISTRY.length >= 6);
    for (const entry of ANIMATION_PRESENTATION_REGISTRY) {
      assert.equal(entry.adaptsToLandscape, true);
      assert.equal(entry.adaptsToPortrait, true);
      assert.equal(entry.respectsReducedMotion, true);
    }
  });
});

describe('Device Intelligence Honesty Guards', () => {
  it('returns GPU MODEL NOT EXPOSED BY BROWSER when renderer string is empty or masked', () => {
    assert.deepEqual(formatHonestGpuRenderer(''), {
      exposed: false,
      displayLabel: GPU_NOT_EXPOSED_LABEL,
    });
    assert.deepEqual(formatHonestGpuRenderer('WebGL 2'), {
      exposed: false,
      displayLabel: GPU_NOT_EXPOSED_LABEL,
    });
    assert.deepEqual(formatHonestGpuRenderer('Mozilla'), {
      exposed: false,
      displayLabel: GPU_NOT_EXPOSED_LABEL,
    });
    const rtx = formatHonestGpuRenderer('ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11)');
    assert.equal(rtx.exposed, true);
    assert.ok(rtx.displayLabel.includes('RTX 3060'));
  });

  it('never fabricates RAM when navigator.deviceMemory is unavailable', () => {
    assert.match(formatHonestMemoryLabel(null), /(Unknown|Unavailable) in this browser/);
    assert.match(formatHonestMemoryLabel(undefined), /(Unknown|Unavailable) in this browser/);
    assert.ok(formatHonestMemoryLabel(4).includes('Approximate'));
    assert.ok(formatHonestMemoryLabel(8).includes('Approximate'));
  });

  it('parses local OS and browser runtime labels cleanly', () => {
    const androidChrome = detectLocalRuntimeLabels(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36'
    );
    assert.equal(androidChrome.osLabel, 'Android');
    assert.equal(androidChrome.browserLabel, 'Chromium / Chrome');

    const winEdge = detectLocalRuntimeLabels(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0 Safari/537.36 Edg/126.0'
    );
    assert.equal(winEdge.osLabel, 'Windows');
    assert.equal(winEdge.browserLabel, 'Microsoft Edge');
  });
});

describe('Advanced Game Controller Identification, Glyphs, Haptics & Remapping', () => {
  it('identifies PlayStation DualSense, DualShock 4, Xbox, and Nintendo only from verified signatures', () => {
    const ds = identifyController('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)');
    assert.equal(ds.family, 'playstation_dualsense');
    assert.equal(ds.exactModelVerified, true);
    assert.equal(ds.displayName, 'PlayStation DualSense Controller');

    const ds4 = identifyController('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)');
    assert.equal(ds4.family, 'playstation_dualshock');
    assert.equal(ds4.displayName, 'PlayStation DualShock 4');

    const xbox = identifyController('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)');
    assert.equal(xbox.family, 'xbox');
    assert.equal(xbox.exactModelVerified, true);
    assert.ok(xbox.displayName.includes('Xbox'));

    const nintendo = identifyController('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)');
    assert.equal(nintendo.family, 'nintendo');
    assert.equal(nintendo.displayName, 'Nintendo Switch Pro Controller');
  });

  it('never fakes DualSense or Xbox for unknown/generic Bluetooth controllers', () => {
    const unknownBt = identifyController('Bluetooth HID Gamepad');
    assert.equal(unknownBt.family, 'generic_bluetooth');
    assert.equal(unknownBt.exactModelVerified, false);
    assert.ok(!/dualsense|xbox/i.test(unknownBt.displayName));

    const generic = identifyController('Standard Gamepad', 'standard');
    assert.equal(generic.exactModelVerified, false);
    assert.equal(generic.displayName, 'Standard USB / Wireless Gamepad');
  });

  it('returns authentic family-specific button glyphs', () => {
    assert.equal(getControllerButtonGlyph('playstation_dualsense', 0), '✕ (Cross)');
    assert.equal(getControllerButtonGlyph('playstation_dualsense', 6), 'L2');
    assert.equal(getControllerButtonGlyph('xbox', 0), 'A');
    assert.equal(getControllerButtonGlyph('xbox', 7), 'RT');
    assert.equal(getControllerButtonGlyph('nintendo', 0), 'B');
    assert.equal(getControllerButtonGlyph('nintendo', 7), 'ZR');
  });

  it('honestly distinguishes Dual-Rumble, Trigger-Rumble, and Adaptive Trigger Resistance', () => {
    const mockPad = {
      id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',
      mapping: 'standard',
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
      axes: [0, 0, 0, 0],
      vibrationActuator: {
        effects: ['dual-rumble', 'trigger-rumble'],
        playEffect: async () => 'complete',
      },
    } as unknown as Gamepad;

    const report = TriggerCapabilityDetector.inspect(mockPad);
    assert.equal(report.analogTriggerReadSupported, true);
    assert.equal(report.dualRumbleSupported, true);
    assert.equal(report.triggerRumbleSupported, true);
    assert.equal(report.adaptiveTriggerResistanceSupported, false);
    assert.ok(report.hapticSummary.includes('Trigger-Rumble'));
  });

  it('prevents duplicate button bindings by cleanly swapping conflicting actions', () => {
    const swapped = remapControllerBindingNoDuplicates(
      DEFAULT_CONTROLLER_BINDINGS,
      'jumpButton',
      DEFAULT_CONTROLLER_BINDINGS.reloadButton // button 2
    );
    assert.equal(swapped.jumpButton, 2);
    assert.equal(swapped.reloadButton, 0); // cleanly swapped with previous jumpButton
  });
});
