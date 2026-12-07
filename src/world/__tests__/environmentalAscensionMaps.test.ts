import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CYBERIA_1999_MAP,
  DUSTLINE_OUTPOST_MAP,
  NEON_FOUNDRY_MAP,
  SKYPORT_TERMINAL_MAP,
  TRAINING_TARGETS,
} from '../../../shared/mapData';
import { buildNeonFoundryRemaster, FOUNDRY_SCALE_STANDARDS } from '../NeonFoundryRemaster';
import { buildDustlineOutpostRemaster, DUSTLINE_SCALE_STANDARDS } from '../DustlineOutpostRemaster';
import { buildSkyportTerminalRemaster, SKYPORT_SCALE_STANDARDS } from '../SkyportTerminalRemaster';
import { resolveFootstepSurface } from '../../core/AudioManager';
import { MapSurfaceParticleSystem } from '../MapSurfaceParticleSystem';

describe('Environmental Ascension — First Three Maps Integrity & Scale Verification', () => {
  it('preserves exact 120x120m footprints, collider counts, and spawn symmetry across all 3 reconstructed maps', () => {
    for (const [map, expectedColliders] of [
      [NEON_FOUNDRY_MAP, 54],
      [DUSTLINE_OUTPOST_MAP, 30],
      [SKYPORT_TERMINAL_MAP, 29],
    ] as const) {
      assert.equal(map.sizeX, 120, `${map.id} width must remain 120m`);
      assert.equal(map.sizeZ, 120, `${map.id} depth must remain 120m`);
      assert.equal(map.colliders.length, expectedColliders, `${map.id} collider count preserved 1:1`);
      assert.equal(map.spawns.length, 10, `${map.id} spawn count preserved 1:1`);
      const alphaSpawns = map.spawns.filter((s) => s.team === 'alpha');
      const omegaSpawns = map.spawns.filter((s) => s.team === 'omega');
      const ffaSpawns = map.spawns.filter((s) => s.team === 'none');
      assert.equal(alphaSpawns.length, 4, `${map.id} alpha spawns`);
      assert.equal(omegaSpawns.length, 4, `${map.id} omega spawns`);
      assert.equal(ffaSpawns.length, 2, `${map.id} ffa spawns`);
    }
    assert.ok(TRAINING_TARGETS.length >= 6, 'Training Range targets preserved');
  });

  it('preserves slide-under 1.3m headroom clearances and tactical cover scale ratios against 1.80m operator', () => {
    // Slide-under clearances across all 3 maps
    const foundryDuctW = NEON_FOUNDRY_MAP.colliders.find((c) => c.id === 'slide_duct_west');
    const dustlineBridge = DUSTLINE_OUTPOST_MAP.colliders.find((c) => c.id === 'cargo_w_bridge');
    const skyportScannerW = SKYPORT_TERMINAL_MAP.colliders.find((c) => c.id === 'scanner_arch_w');
    const skyportScannerE = SKYPORT_TERMINAL_MAP.colliders.find((c) => c.id === 'scanner_arch_e');

    assert.equal(foundryDuctW?.minY, 1.3);
    assert.equal(dustlineBridge?.minY, 1.3);
    assert.equal(skyportScannerW?.minY, 1.3);
    assert.equal(skyportScannerE?.minY, 1.3);

    // Operator scale invariants (1.80m tall, 1.60m eye height)
    assert.equal(FOUNDRY_SCALE_STANDARDS.operatorHeightM, 1.8);
    assert.equal(DUSTLINE_SCALE_STANDARDS.operatorHeightM, 1.8);
    assert.equal(SKYPORT_SCALE_STANDARDS.operatorHeightM, 1.8);
    assert.equal(DUSTLINE_SCALE_STANDARDS.ridgeRailingHeightM, 1.05);
    assert.equal(SKYPORT_SCALE_STANDARDS.balustradeHeightM, 1.05);
    assert.ok(
      DUSTLINE_SCALE_STANDARDS.vehicleHeightM > DUSTLINE_SCALE_STANDARDS.operatorHeightM,
      'Military utility vehicle height exceeds 1.80m operator realistically'
    );
  });

  it('strictly leaves NEO-CYBERIA 1999 completely untouched (reserved for two-session reconstruction)', () => {
    assert.equal(CYBERIA_1999_MAP.id, 'cyberia_1999');
    assert.equal(CYBERIA_1999_MAP.sizeX, 1200);
    assert.equal(CYBERIA_1999_MAP.sizeZ, 1200);
    assert.equal(CYBERIA_1999_MAP.theme.skyBgHex, 0x0b0620);
    assert.equal(CYBERIA_1999_MAP.theme.fogDensity, 0.00045);
    assert.ok(CYBERIA_1999_MAP.colliders.length > 50, 'Cyberia 1999 megacity colliders intact');
    assert.ok(CYBERIA_1999_MAP.spawns.length >= 10, 'Cyberia 1999 spawns intact');
  });

  it('builds and disposes Neon Foundry, Dustline Outpost, and Skyport Terminal ultra-legendary 3D remasters cleanly with animations', () => {
    // 1. Neon Foundry
    const foundryRoot = new THREE.Group();
    const foundryDisposables: Array<{ dispose: () => void }> = [];
    const foundryAnims: THREE.Object3D[] = [];
    const foundryKit = buildNeonFoundryRemaster(
      foundryRoot,
      NEON_FOUNDRY_MAP,
      false,
      foundryDisposables,
      foundryAnims
    );
    assert.equal(foundryKit.name, 'NEON_FOUNDRY_REMASTER_KIT');
    assert.ok(foundryKit.getObjectByName('FOUNDRY_SMELTER_MOLTEN_CORES'), 'Foundry smelting bays present');
    assert.ok(foundryKit.getObjectByName('FOUNDRY_CRANE_TROLLEY'), 'Foundry animated crane trolley present');
    assert.ok(foundryKit.getObjectByName('FOUNDRY_CRANE_LADLE'), 'Foundry molten crane ladle present');
    assert.ok(foundryKit.getObjectByName('FOUNDRY_MOLTEN_CHANNELS'), 'Foundry flowing molten slag channels present');
    assert.ok(foundryKit.getObjectByName('FOUNDRY_REACTOR_GYRO_OUTER'), 'Foundry outer plasma gyro-ring present');
    assert.ok(foundryKit.getObjectByName('FOUNDRY_REACTOR_GYRO_INNER'), 'Foundry inner plasma gyro-ring present');
    assert.ok(foundryKit.getObjectByName('FOUNDRY_COOLING_STEAM'), 'Foundry pressurized cooling steam present');
    assert.ok(foundryKit.getObjectByName('FOUNDRY_SMELTER_SPARKS'), 'Foundry cascading smelter sparks present');
    assert.ok(foundryAnims.length >= 14, 'Foundry registers crane, turbines, gyros, steam, sparks, strobes, and pulsing core');
    assert.ok(foundryDisposables.length > 25, 'Foundry tracks GPU disposables');
    for (const d of foundryDisposables) d.dispose();

    // 2. Dustline Outpost
    const dustRoot = new THREE.Group();
    const dustDisposables: Array<{ dispose: () => void }> = [];
    const dustAnims: THREE.Object3D[] = [];
    const dustKit = buildDustlineOutpostRemaster(
      dustRoot,
      DUSTLINE_OUTPOST_MAP,
      false,
      false,
      dustDisposables,
      dustAnims
    );
    assert.equal(dustKit.name, 'DUSTLINE_OUTPOST_REMASTER_KIT');
    assert.ok(dustKit.getObjectByName('DUSTLINE_SKY_DOME'), 'Dustline open desert sky dome present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_DISTANT_MESAS'), 'Dustline distant desert mesas present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_RADAR_DISH_PIVOT'), 'Dustline rotating radar dish present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_MILITARY_UTILITY_VEHICLE'), 'Dustline military utility vehicles present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_SAND_DRIFTS'), 'Dustline 3D wind-blown sand drifts present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_EXTERIOR_DUNES'), 'Dustline exterior barchan dunes present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_EXTRACTION_HELIPAD'), 'Dustline sand-swept extraction helipads present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_PATROL_GUNSHIP'), 'Dustline patrolling desert recon gunship present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_WIND_FLAGS'), 'Dustline animated fluttering flags present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_SAND_STREAMERS'), 'Dustline ground-skimming sand streamers present');
    assert.ok(dustKit.getObjectByName('DUSTLINE_SUNBEAM_SHAFTS'), 'Dustline golden-hour sunbeam shafts present');
    assert.ok(dustAnims.length >= 14, 'Dustline registers radar, gunship, flags, helipad strobes, dust, and sand streamers');
    assert.ok(dustDisposables.length > 25, 'Dustline tracks GPU disposables');
    for (const d of dustDisposables) d.dispose();

    // 3. Skyport Terminal
    const skyRoot = new THREE.Group();
    const skyDisposables: Array<{ dispose: () => void }> = [];
    const skyAnims: THREE.Object3D[] = [];
    const skyKit = buildSkyportTerminalRemaster(
      skyRoot,
      SKYPORT_TERMINAL_MAP,
      false,
      false,
      skyDisposables,
      skyAnims
    );
    assert.equal(skyKit.name, 'SKYPORT_TERMINAL_REMASTER_KIT');
    assert.ok(skyKit.getObjectByName('SKYPORT_SKY_DOME'), 'Skyport high-altitude orbital sky dome present');
    assert.ok(skyKit.getObjectByName('SKYPORT_VAULT_ARCHES'), 'Skyport vaulted titanium roof arches present');
    assert.ok(skyKit.getObjectByName('SKYPORT_ORBITAL_SHUTTLE'), 'Skyport exterior docked shuttles present');
    assert.ok(skyKit.getObjectByName('SKYPORT_EXTERIOR_TRANSIT_POD'), 'Skyport animated exterior transit pod present');
    assert.ok(skyKit.getObjectByName('SKYPORT_CLOUD_SEA_DECK'), 'Skyport volumetric drifting cloud-sea deck present');
    assert.ok(skyKit.getObjectByName('SKYPORT_ORBITAL_MEGASTRUCTURES'), 'Skyport orbital megastructures present');
    assert.ok(skyKit.getObjectByName('SKYPORT_HOLO_ORBITAL_GLOBE'), 'Skyport central holographic orbital globe present');
    assert.ok(skyKit.getObjectByName('SKYPORT_HIGH_ALT_STARLINER'), 'Skyport patrolling orbital starliner present');
    assert.ok(skyKit.getObjectByName('SKYPORT_HOVER_SHUTTLE'), 'Skyport hovering approach shuttle present');
    assert.ok(skyKit.getObjectByName('SKYPORT_RUNWAY_STROBES'), 'Skyport sequenced runway chase strobes present');
    assert.ok(skyKit.getObjectByName('SKYPORT_ATMO_MOTES'), 'Skyport stratospheric atmospheric vapor motes present');
    assert.ok(skyAnims.length >= 6, 'Skyport registers chandelier, holo globe, starliner, hover shuttle, runway strobes, and motes');
    assert.ok(skyDisposables.length > 25, 'Skyport tracks GPU disposables');
    for (const d of skyDisposables) d.dispose();
  });

  it('resolves realistic footstep surfaces for all 3 reconstructed maps', () => {
    assert.equal(resolveFootstepSurface('neon_foundry', 0, 0, 0), 'metal');
    assert.equal(resolveFootstepSurface('neon_foundry', 3.0, -34, 0), 'metal');
    assert.equal(resolveFootstepSurface('dustline_outpost', 0, 38, 12), 'dirt');
    assert.equal(resolveFootstepSurface('dustline_outpost', 0, 2, 2), 'concrete');
    assert.equal(resolveFootstepSurface('dustline_outpost', 3.2, 35, 0), 'metal');
    assert.equal(resolveFootstepSurface('skyport_terminal', 0, 2, 4), 'metal');
    assert.equal(resolveFootstepSurface('skyport_terminal', 0, 22, 24), 'concrete');
  });

  it('emits, simulates, expires, and disposes real-time desert sand running/sliding/landing particles', () => {
    const sys = new MapSurfaceParticleSystem(false);
    assert.equal(sys.getActiveCounts().puffs, 0);
    assert.equal(sys.getActiveCounts().grains, 0);

    // Sprinting footstep on Dustline desert sand kicks up puffs + granular sand arcs
    sys.emitFootstep(
      { x: 12, y: 0, z: -14 },
      { x: 0, y: 0, z: -7.5 },
      'dustline_outpost',
      'dirt',
      true,
      'left'
    );
    const afterSprint = sys.getActiveCounts();
    assert.ok(afterSprint.puffs >= 3, 'Sprint footstep on Dustline emits billowing sand puffs');
    assert.ok(afterSprint.grains >= 18, 'Sprint footstep on Dustline emits flying sand grains');
    assert.ok(afterSprint.scuffs >= 1, 'Sprint footstep on Dustline leaves a sand track scuff');

    // Sliding trail on Dustline emits continuous desert sand roostertail
    sys.emitSlideTrail(
      { x: 12, y: 0, z: -18 },
      { x: 0, y: 0, z: -10.5 },
      'dustline_outpost',
      'dirt',
      0.04
    );
    const afterSlide = sys.getActiveCounts();
    assert.ok(afterSlide.puffs > afterSprint.puffs, 'Sliding emits extra sand roostertail puffs');
    assert.ok(afterSlide.grains > afterSprint.grains, 'Sliding emits extra granular sand roostertail');
    assert.ok(afterSlide.scuffs > afterSprint.scuffs, 'Sliding leaves a sand trough scuff');

    // Landing impact emits 360-degree radial sand shock-ring
    sys.emitLandingImpact({ x: 14, y: 0, z: -20 }, -7.2, 'dustline_outpost', 'dirt');
    const afterLand = sys.getActiveCounts();
    assert.ok(afterLand.puffs > afterSlide.puffs, 'Landing emits radial sand puffs');
    assert.ok(afterLand.grains > afterSlide.grains, 'Landing emits radial sand grains');

    // Physics update advances particles and expires them cleanly after lifetime
    for (let step = 0; step < 75; step++) {
      sys.update(0.05);
    }
    const afterExpire = sys.getActiveCounts();
    assert.equal(afterExpire.puffs, 0, 'Sand puffs expire cleanly');
    assert.equal(afterExpire.grains, 0, 'Sand grains expire cleanly');
    assert.equal(afterExpire.scuffs, 0, 'Sand scuffs fade and expire cleanly');

    // Foundry & Skyport slide trails also work and clear cleanly
    sys.emitSlideTrail({ x: 0, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }, 'neon_foundry', 'metal', 0.05);
    sys.emitSlideTrail({ x: 0, y: 0, z: 0 }, { x: 8, y: 0, z: 0 }, 'skyport_terminal', 'concrete', 0.05);
    assert.ok(sys.getActiveCounts().grains > 0, 'Foundry/Skyport slide trails emit surface sparks/streaks');

    sys.clear();
    assert.equal(sys.getActiveCounts().puffs, 0);
    assert.equal(sys.getActiveCounts().grains, 0);
    assert.equal(sys.getActiveCounts().scuffs, 0);
    sys.dispose();
  });
});
