import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyTouchGesture,
  computeBoundingBoxCameraFit,
  computeMobileShowcaseHeightPx,
  filterCatalogBySearch,
  getOperatorDossierMeta,
} from '../mobileCameraFraming';

const MOBILE_VIEWPORTS = [
  { name: '360x800 Android Compact', w: 360, h: 800, landscape: false },
  { name: '375x812 iPhone Mini/X', w: 375, h: 812, landscape: false },
  { name: '390x844 iPhone 14', w: 390, h: 844, landscape: false },
  { name: '412x915 Pixel 7', w: 412, h: 915, landscape: false },
  { name: '430x932 iPhone Pro Max', w: 430, h: 932, landscape: false },
  { name: '844x390 Mobile Landscape', w: 844, h: 390, landscape: true },
];

test('computeBoundingBoxCameraFit keeps full-body character head-to-boots inside vertical & horizontal FOV on every mobile viewport', () => {
  const charBoxSize = { x: 0.44, y: 0.94, z: 0.36 };
  const charBoxCenter = { x: 0, y: -0.01, z: 0 };
  const fovDeg = 40;
  const tanHalfV = Math.tan(((fovDeg * Math.PI) / 180) * 0.5);

  for (const vp of MOBILE_VIEWPORTS) {
    const h = computeMobileShowcaseHeightPx({
      viewportWidth: vp.w,
      viewportHeight: vp.h,
      isLandscape: vp.landscape,
      subjectType: 'character',
    });
    const containerW = vp.landscape ? Math.round(vp.w * 0.52) : vp.w;
    const aspect = containerW / h;

    const fit = computeBoundingBoxCameraFit({
      boxSize: charBoxSize,
      boxCenter: charBoxCenter,
      fovDeg,
      aspect,
      subjectType: 'character',
      inspectView: 'orbit',
    });

    // Visible height & width at camera distance must comfortably exceed character bounds
    const visibleH = 2 * (fit.distance - 0.16) * tanHalfV;
    const visibleW = visibleH * aspect;

    assert.ok(
      visibleH >= charBoxSize.y * 1.05,
      `${vp.name}: visible height ${visibleH.toFixed(3)} too small for character ${charBoxSize.y}`
    );
    assert.ok(
      visibleW >= charBoxSize.x * 1.05,
      `${vp.name}: visible width ${visibleW.toFixed(3)} too small for character ${charBoxSize.x}`
    );
    assert.ok(fit.minDistance < fit.distance && fit.distance < fit.maxDistance);
  }
});

test('computeBoundingBoxCameraFit zooms cleanly on face and hand character inspection views', () => {
  const baseInput = {
    boxSize: { x: 0.44, y: 0.94, z: 0.36 },
    boxCenter: { x: 0, y: -0.01, z: 0 },
    fovDeg: 40,
    aspect: 1.05,
    subjectType: 'character' as const,
  };

  const fullFit = computeBoundingBoxCameraFit({ ...baseInput, inspectView: 'orbit' });
  const faceFit = computeBoundingBoxCameraFit({ ...baseInput, inspectView: 'face' });
  const handFit = computeBoundingBoxCameraFit({ ...baseInput, inspectView: 'hand' });

  assert.ok(faceFit.distance < fullFit.distance * 0.5, 'Face view must zoom in tightly on head');
  assert.ok(faceFit.lookAtOffset.y > fullFit.lookAtOffset.y + 0.25, 'Face view must aim at head eye-line');
  assert.ok(handFit.distance < fullFit.distance * 0.65, 'Hand view must zoom closer than full body');
});

test('computeBoundingBoxCameraFit scales dynamically between compact pistol and long sniper rifle', () => {
  const pistolFit = computeBoundingBoxCameraFit({
    boxSize: { x: 0.05, y: 0.16, z: 0.24 },
    boxCenter: { x: 0, y: 0, z: 0 },
    fovDeg: 40,
    aspect: 1.35,
    subjectType: 'weapon',
  });
  const sniperFit = computeBoundingBoxCameraFit({
    boxSize: { x: 0.08, y: 0.24, z: 1.12 },
    boxCenter: { x: 0, y: 0, z: 0 },
    fovDeg: 40,
    aspect: 1.35,
    subjectType: 'weapon',
  });

  assert.ok(
    sniperFit.distance > pistolFit.distance * 1.8,
    `Sniper distance (${sniperFit.distance.toFixed(2)}) should be significantly larger than pistol (${pistolFit.distance.toFixed(2)})`
  );
  assert.ok(pistolFit.distance >= 0.38 && pistolFit.distance <= 0.72);
  assert.ok(sniperFit.distance >= 1.2 && sniperFit.distance <= 1.75);
});

test('computeMobileShowcaseHeightPx gives operator showcase 45-55% usable height in portrait and adapts to landscape', () => {
  for (const vp of MOBILE_VIEWPORTS) {
    const h = computeMobileShowcaseHeightPx({
      viewportWidth: vp.w,
      viewportHeight: vp.h,
      isLandscape: vp.landscape,
      subjectType: 'character',
    });
    const usable = vp.h - 48 - 56;
    if (!vp.landscape) {
      const ratio = h / usable;
      assert.ok(
        ratio >= 0.44 && ratio <= 0.56,
        `${vp.name}: character showcase ratio ${ratio.toFixed(2)} outside 44%-56%`
      );
    } else {
      assert.ok(h >= 190 && h <= usable, `${vp.name}: landscape showcase height ${h} out of range`);
    }
  }
});

test('classifyTouchGesture separates tap, pinch, orbit, and vertical scroll cleanly', () => {
  assert.equal(classifyTouchGesture({ dx: 2, dy: -3, pointerCount: 1 }), 'tap');
  assert.equal(classifyTouchGesture({ dx: 0, dy: 0, pointerCount: 2 }), 'pinch');
  assert.equal(classifyTouchGesture({ dx: 22, dy: 6, pointerCount: 1 }), 'orbit');
  assert.equal(classifyTouchGesture({ dx: 18, dy: 16, pointerCount: 1 }), 'orbit');
  assert.equal(classifyTouchGesture({ dx: 2, dy: 42, pointerCount: 1 }), 'scroll');
});

test('filterCatalogBySearch matches multi-token queries across name, category, rarity, and weapon label', () => {
  const sample = [
    {
      id: 'ultra_m416_sovereign_plasma',
      name: 'Sovereign Plasma Core',
      rarity: 'ultra_legendary',
      targetWeaponLabel: 'M416 Vanguard',
    },
    {
      id: 'char_cobalt_spectre',
      name: 'Cobalt Spectre',
      category: 'character_skin',
      rarity: 'mythic',
      description: 'Deep cobalt recon operator chassis',
    },
  ];

  assert.equal(filterCatalogBySearch(sample, '').length, 2);
  assert.equal(filterCatalogBySearch(sample, 'm416 plasma').length, 1);
  assert.equal(filterCatalogBySearch(sample, 'cobalt recon')[0]?.id, 'char_cobalt_spectre');
  assert.equal(filterCatalogBySearch(sample, 'nonexistent_xyz').length, 0);
});

test('getOperatorDossierMeta returns rich metadata for all 7 operators', () => {
  const ids = [
    'char_vanguard_default',
    'char_kuro_oni_omega',
    'char_foundry_hazard',
    'char_cobalt_spectre',
    'char_crimson_apex',
    'char_cyber_ronin_99',
    'char_emerald_phantom',
  ];
  for (const id of ids) {
    const meta = getOperatorDossierMeta(id);
    assert.equal(meta.id, id);
    assert.ok(meta.visualFeatures.length >= 3);
    assert.ok(meta.equipment.length >= 3);
  }
});
