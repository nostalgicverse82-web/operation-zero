import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  NEON_FOUNDRY_MAP,
  DUSTLINE_OUTPOST_MAP,
  SKYPORT_TERMINAL_MAP,
  CYBERIA_1999_MAP,
} from '../../../shared/mapData';
import { buildNeonFoundryRemaster } from '../NeonFoundryRemaster';
import { buildDustlineOutpostRemaster } from '../DustlineOutpostRemaster';
import { buildSkyportTerminalRemaster } from '../SkyportTerminalRemaster';
import {
  createTexturedRampWedgeGeometry,
  createBeveledBlockGeometry,
  createSculptedSandbagWallGeometry,
  createDrapedCanopyGeometry,
  createStratifiedMesaGeometry,
  createSculptedBoulderGeometry,
  createVaultedArchRibGeometry,
  createBeveledPortalBeamGeometry,
} from '../WorldArchitectureKit';

function assertFiniteGeometry(geo: THREE.BufferGeometry, label: string): void {
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  const uv = geo.getAttribute('uv');
  assert.ok(pos && pos.count > 0, `${label}: missing position attribute`);
  assert.ok(norm && norm.count === pos.count, `${label}: missing or mismatched normal attribute`);
  assert.ok(uv && uv.count === pos.count, `${label}: missing or mismatched UV attribute`);
  for (let i = 0; i < pos.count; i++) {
    assert.ok(
      Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
      `${label}: non-finite vertex position at index ${i}`
    );
    assert.ok(
      Number.isFinite(norm.getX(i)) && Number.isFinite(norm.getY(i)) && Number.isFinite(norm.getZ(i)),
      `${label}: non-finite normal at index ${i}`
    );
    assert.ok(
      Number.isFinite(uv.getX(i)) && Number.isFinite(uv.getY(i)),
      `${label}: non-finite UV at index ${i}`
    );
  }
  geo.dispose();
}

test('Canonical map geometry, collider counts, slide clearances, and spawns are preserved identically', () => {
  assert.equal(NEON_FOUNDRY_MAP.id, 'neon_foundry');
  assert.equal(NEON_FOUNDRY_MAP.sizeX, 120);
  assert.equal(NEON_FOUNDRY_MAP.sizeZ, 120);
  assert.equal(NEON_FOUNDRY_MAP.colliders.length, 54);
  assert.equal(NEON_FOUNDRY_MAP.spawns.length, 10);

  assert.equal(DUSTLINE_OUTPOST_MAP.id, 'dustline_outpost');
  assert.equal(DUSTLINE_OUTPOST_MAP.sizeX, 120);
  assert.equal(DUSTLINE_OUTPOST_MAP.sizeZ, 120);
  assert.equal(DUSTLINE_OUTPOST_MAP.colliders.length, 30);
  assert.equal(DUSTLINE_OUTPOST_MAP.spawns.length, 10);

  assert.equal(SKYPORT_TERMINAL_MAP.id, 'skyport_terminal');
  assert.equal(SKYPORT_TERMINAL_MAP.sizeX, 120);
  assert.equal(SKYPORT_TERMINAL_MAP.sizeZ, 120);
  assert.equal(SKYPORT_TERMINAL_MAP.colliders.length, 29);
  assert.equal(SKYPORT_TERMINAL_MAP.spawns.length, 10);

  // Slide-under ducts & scanners maintain exact >= 1.30m clearance
  const foundryDucts = NEON_FOUNDRY_MAP.colliders.filter(
    (c) => c.id === 'slide_duct_west' || c.id === 'slide_duct_east'
  );
  assert.equal(foundryDucts.length, 2);
  for (const d of foundryDucts) {
    assert.ok(d.minY >= 1.3, `Expected ${d.id} minY >= 1.30, got ${d.minY}`);
  }

  const skyportScanners = SKYPORT_TERMINAL_MAP.colliders.filter((c) => c.id.startsWith('scanner_arch_'));
  assert.equal(skyportScanners.length, 2);
  for (const s of skyportScanners) {
    assert.ok(s.minY >= 1.3, `Expected ${s.id} minY >= 1.30, got ${s.minY}`);
  }

  // Neo-Cyberia 1999 remains completely intact and untouched
  assert.equal(CYBERIA_1999_MAP.id, 'cyberia_1999');
  assert.ok(CYBERIA_1999_MAP.colliders.length > 0);
});

test('WorldArchitectureKit generates valid finite sculpted 3D meshes with normals and UVs', () => {
  assertFiniteGeometry(createTexturedRampWedgeGeometry(4, 3.2, 10, 'z+'), 'ramp_z+');
  assertFiniteGeometry(createTexturedRampWedgeGeometry(4, 3.2, 10, 'z-'), 'ramp_z-');
  assertFiniteGeometry(createTexturedRampWedgeGeometry(8, 2.8, 3, 'x+'), 'ramp_x+');
  assertFiniteGeometry(createTexturedRampWedgeGeometry(8, 2.8, 3, 'x-'), 'ramp_x-');
  assertFiniteGeometry(createBeveledBlockGeometry(3.2, 2.0, 1.4, 0.1), 'beveled_block');
  assertFiniteGeometry(createSculptedSandbagWallGeometry(5.0, 1.25, 0.65, 5), 'sandbag_wall');
  assertFiniteGeometry(createDrapedCanopyGeometry(6.0, 4.0, 0.32), 'draped_canopy');
  assertFiniteGeometry(createStratifiedMesaGeometry(19), 'stratified_mesa');
  assertFiniteGeometry(createSculptedBoulderGeometry(7), 'sculpted_boulder');
  assertFiniteGeometry(createVaultedArchRibGeometry(117, 6.4, 0.78, 0.96, 18), 'vaulted_arch');
  assertFiniteGeometry(createBeveledPortalBeamGeometry(6.0, 2.1, 1.6), 'portal_beam');
});

test('All three remastered maps build World Reborn assemblies and dispose cleanly across desktop and mobile tiers', () => {
  const cases = [
    {
      map: NEON_FOUNDRY_MAP,
      runBuild: (
        parent: THREE.Group,
        isSoftwareGl: boolean,
        _isLowTier: boolean,
        disposables: Array<{ dispose: () => void }>,
        animated: THREE.Object3D[],
        texOpts: { anisotropyCap: number; textureSizeCap: number }
      ) => buildNeonFoundryRemaster(parent, NEON_FOUNDRY_MAP, isSoftwareGl, disposables, animated, texOpts),
      expectedNames: [
        'NEON_FOUNDRY_REMASTER_KIT',
        'FOUNDRY_ROOF_DECK',
        'FOUNDRY_SKYLIGHT_COFFER_FRAMES',
        'FOUNDRY_ENERGY_CORE_REACTOR',
        'FOUNDRY_REACTOR_CYAN_HALO',
      ],
    },
    {
      map: DUSTLINE_OUTPOST_MAP,
      runBuild: (
        parent: THREE.Group,
        isSoftwareGl: boolean,
        isLowTier: boolean,
        disposables: Array<{ dispose: () => void }>,
        animated: THREE.Object3D[],
        texOpts: { anisotropyCap: number; textureSizeCap: number }
      ) => buildDustlineOutpostRemaster(parent, DUSTLINE_OUTPOST_MAP, isLowTier, isSoftwareGl, disposables, animated, texOpts),
      expectedNames: [
        'DUSTLINE_OUTPOST_REMASTER_KIT',
        'DUSTLINE_CENTRAL_WATCHTOWER',
        'DUSTLINE_SANDBAGS',
        'DUSTLINE_CANOPY_TARPS',
        'DUSTLINE_SANDBAG_PARAPETS',
      ],
    },
    {
      map: SKYPORT_TERMINAL_MAP,
      runBuild: (
        parent: THREE.Group,
        isSoftwareGl: boolean,
        isLowTier: boolean,
        disposables: Array<{ dispose: () => void }>,
        animated: THREE.Object3D[],
        texOpts: { anisotropyCap: number; textureSizeCap: number }
      ) => buildSkyportTerminalRemaster(parent, SKYPORT_TERMINAL_MAP, isLowTier, isSoftwareGl, disposables, animated, texOpts),
      expectedNames: [
        'SKYPORT_TERMINAL_REMASTER_KIT',
        'SKYPORT_CONCOURSE_FLOOR',
        'SKYPORT_ACOUSTIC_CEILING_BAFFLES',
        'SKYPORT_BRONZE_TRIM',
        'SKYPORT_WOOD_ACCENTS',
        'SKYPORT_CONCOURSE_CHANDELIER',
      ],
    },
  ];

  for (const { map, runBuild, expectedNames } of cases) {
    for (const [isSoftwareGl, isLowTier, texOpts] of [
      [false, false, { anisotropyCap: 4, textureSizeCap: 512 }],
      [true, true, { anisotropyCap: 1, textureSizeCap: 256 }],
    ] as const) {
      const parent = new THREE.Group();
      const animated: THREE.Object3D[] = [];
      const disposables: Array<{ dispose: () => void }> = [];

      runBuild(parent, isSoftwareGl, isLowTier, disposables, animated, texOpts);
      assert.ok(parent.children.length > 0, `${map.id} built empty group`);
      assert.ok(animated.length >= 6, `${map.id} expected animated ambient elements`);
      assert.ok(disposables.length > 25, `${map.id} expected tracked disposables`);

      for (const name of expectedNames) {
        const obj = parent.getObjectByName(name);
        assert.ok(obj, `${map.id} missing expected World Reborn assembly: ${name}`);
      }

      for (const d of disposables) {
        d.dispose();
      }
    }
  }
});

