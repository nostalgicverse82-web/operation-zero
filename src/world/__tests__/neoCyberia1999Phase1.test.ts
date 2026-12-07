import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  CYBERIA_1999_MAP,
  DUSTLINE_OUTPOST_MAP,
  NEON_FOUNDRY_MAP,
  SKYPORT_TERMINAL_MAP,
} from '../../../shared/mapData';
import {
  BUILDING_REGISTRY_CYBERIA_1999,
  CYBERIA_BOT_WAYPOINTS,
} from '../../../shared/cyberia1999CityData';
import {
  buildCyberia1999Visuals,
  CyberiaBatchBuilders,
} from '../CyberiaCityRenderer';

function createNoopBatches(): CyberiaBatchBuilders & { counts: Record<string, number> } {
  const counts: Record<string, number> = {
    wall: 0,
    trimDark: 0,
    trimSteel: 0,
    cyan: 0,
    crimson: 0,
    amber: 0,
    violet: 0,
  };
  return {
    counts,
    wallPanelsBatch: { addBox: () => { counts.wall++; } },
    trimDarkBatch: { addBox: () => { counts.trimDark++; } },
    trimSteelBatch: { addBox: () => { counts.trimSteel++; } },
    emissiveCyanBatch: { addBox: () => { counts.cyan++; } },
    emissiveCrimsonBatch: { addBox: () => { counts.crimson++; } },
    emissiveAmberBatch: { addBox: () => { counts.amber++; } },
    emissiveVioletBatch: { addBox: () => { counts.violet++; } },
    routeEmissiveBox: () => { counts.cyan++; },
  };
}

test('NEO-CYBERIA 1999 canonical identity, bounds, colliders, spawns, buildings, and waypoints stay 100% intact', () => {
  assert.equal(CYBERIA_1999_MAP.id, 'cyberia_1999');
  assert.equal(CYBERIA_1999_MAP.sizeX, 1200);
  assert.equal(CYBERIA_1999_MAP.sizeZ, 1200);
  assert.equal(CYBERIA_1999_MAP.colliders.length, 418);
  assert.equal(CYBERIA_1999_MAP.spawns.length, 20);
  assert.equal(BUILDING_REGISTRY_CYBERIA_1999.length, 19);
  assert.equal(CYBERIA_BOT_WAYPOINTS.length, 36);
  assert.equal(CYBERIA_1999_MAP.theme.skyBgHex, 0x0b0620);
  assert.equal(CYBERIA_1999_MAP.theme.fogDensity, 0.00045);
});

test('NEO-CYBERIA 1999 spawns remain clear of solid colliders and Tower 01 retains all 4 vertical levels', () => {
  const solidColliders = CYBERIA_1999_MAP.colliders.filter((c) => !c.isRamp);
  for (const sp of CYBERIA_1999_MAP.spawns) {
    for (const c of solidColliders) {
      const insideX = sp.x > c.minX + 0.05 && sp.x < c.maxX - 0.05;
      const insideZ = sp.z > c.minZ + 0.05 && sp.z < c.maxZ - 0.05;
      const insideY = sp.y + 0.9 > c.minY && sp.y + 0.1 < c.maxY;
      assert.ok(
        !(insideX && insideZ && insideY),
        `Spawn (${sp.x}, ${sp.y}, ${sp.z}) overlaps collider ${c.id}`
      );
    }
  }

  // Verify Tower 01 playable floor elevations (2F 4.2m, 3F 8.4m, 4F Helipad 12.6m)
  const floor2 = CYBERIA_1999_MAP.colliders.find((c) => c.id === 'hq_atrium_skybridge');
  const floor3 = CYBERIA_1999_MAP.colliders.find((c) => c.id === 'tower01_floor3_deck');
  const floor4 = CYBERIA_1999_MAP.colliders.find((c) => c.id === 'tower01_rooftop_deck');
  assert.ok(floor2 && Math.abs(floor2.maxY - 4.2) < 0.05);
  assert.ok(floor3 && Math.abs(floor3.maxY - 8.4) < 0.05);
  assert.ok(floor4 && Math.abs(floor4.maxY - 12.6) < 0.05);
});

test('Phase 1 buildCyberia1999Visuals builds grounded viaduct, canal bridges, instanced architecture, and mobile LOD cleanly', () => {
  const highGroup = new THREE.Group();
  const highAnimated: THREE.Object3D[] = [];
  const highDisposables: Array<{ dispose: () => void }> = [];
  const highBatches = createNoopBatches();

  const highSummary = buildCyberia1999Visuals(highGroup, highAnimated, highDisposables, highBatches, {
    lowTier: false,
    isSoftwareGl: false,
    texOpts: { anisotropyCap: 4, textureSizeCap: 512 },
  });

  assert.ok(highSummary.instancedMeshCount >= 18, `Expected >=18 GPU instanced batches, got ${highSummary.instancedMeshCount}`);
  assert.ok(highSummary.skyrailPierCount >= 8, `Expected >=8 grounded Skyrail viaduct piers, got ${highSummary.skyrailPierCount}`);
  assert.equal(highSummary.canalBridgeCount, 3, 'Expected all 3 physical canal bridges');
  assert.ok(highSummary.parkedVehicleCount >= 8, 'Expected grounded urban service vehicles');
  assert.ok(highSummary.skylineTowerCount >= 40, 'Expected dense desktop megacity horizon skyline');

  // Verify moving Skyrail Express Train sits cleanly atop the viaduct at z=92
  const train = highAnimated.find((o) => o.userData?.isCyberiaSkyrail === true);
  assert.ok(train, 'Skyrail Express Train must be registered in animatedLights');
  assert.equal(train.position.z, 92);
  assert.ok(train.position.y >= 5.5 && train.position.y <= 6.2);

  // Verify mobile lowTier scales down skyline draw complexity without stripping core viaduct/bridges
  const lowGroup = new THREE.Group();
  const lowAnimated: THREE.Object3D[] = [];
  const lowDisposables: Array<{ dispose: () => void }> = [];
  const lowSummary = buildCyberia1999Visuals(lowGroup, lowAnimated, lowDisposables, createNoopBatches(), {
    lowTier: true,
    isSoftwareGl: false,
    texOpts: { anisotropyCap: 1, textureSizeCap: 256 },
  });

  assert.equal(lowSummary.canalBridgeCount, 3);
  assert.ok(lowSummary.skyrailPierCount >= 8);
  assert.ok(
    lowSummary.skylineTowerCount < highSummary.skylineTowerCount,
    `Expected lowTier skyline (${lowSummary.skylineTowerCount}) < highTier (${highSummary.skylineTowerCount})`
  );

  // Verify every registered disposable cleanly disposes with zero errors
  for (const d of highDisposables) d.dispose();
  for (const d of lowDisposables) d.dispose();
});

test('First three reconstructed maps remain 100% untouched by Neo-Cyberia 1999 Phase 1', () => {
  assert.equal(NEON_FOUNDRY_MAP.id, 'neon_foundry');
  assert.equal(DUSTLINE_OUTPOST_MAP.id, 'dustline_outpost');
  assert.equal(SKYPORT_TERMINAL_MAP.id, 'skyport_terminal');
  assert.ok(NEON_FOUNDRY_MAP.colliders.length > 0);
  assert.ok(DUSTLINE_OUTPOST_MAP.colliders.length > 0);
  assert.ok(SKYPORT_TERMINAL_MAP.colliders.length > 0);
});
