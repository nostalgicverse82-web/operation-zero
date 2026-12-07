import * as THREE from 'three';
import {
  createRichPbrMaterial,
  createFacetedCrystalMaterial,
  createMasterReactorShaderMaterial,
  SurfacePatternKind,
} from './ultraMaterialsAndTextures';
import { buildSculptedFeatherBladeGeometry } from './weapons/sculptedLoftEngine';

// ============================================================================
// SHARED BEVELED EXTRUSION GEOMETRY CACHE (Zero Per-Instance Leak)
// ============================================================================

const _extrudeGeoCache = new Map<string, THREE.BufferGeometry>();

function getCachedExtrudeGeometry(
  key: string,
  buildShape: () => THREE.Shape,
  settings: THREE.ExtrudeGeometryOptions
): THREE.BufferGeometry {
  const cached = _extrudeGeoCache.get(key);
  if (cached) return cached;
  const geo = new THREE.ExtrudeGeometry(buildShape(), settings);
  geo.center();
  geo.computeVertexNormals();
  geo.userData.__sharedUltraGeo = true;
  _extrudeGeoCache.set(key, geo);
  return geo;
}

/**
 * True 3D cambered airfoil sculpted feather / scale blade geometry with central rachis ridge
 * and tapered tip (replaces flat 2D cutout feathers on Cyber-Pegasus, Valkyrie, and Halcyon Leviathan).
 */
export function getSculptedFeatherBladeGeometry(length = 0.14, width = 0.022, thickness = 0.004): THREE.BufferGeometry {
  const key = `feather3d_${length.toFixed(3)}_${width.toFixed(3)}_${thickness.toFixed(4)}`;
  const cached = _extrudeGeoCache.get(key);
  if (cached) return cached;
  const geo = buildSculptedFeatherBladeGeometry(
    key,
    length,
    width,
    Math.max(0.0032, thickness * 1.15),
    length * 0.09,
    length * 0.045
  ).clone();
  geo.center();
  geo.userData.__sharedUltraGeo = true;
  _extrudeGeoCache.set(key, geo);
  return geo;
}

/**
 * Beveled trapezoidal armor carapace plate geometry with chamfered corners.
 */
export function getBeveledArmorPlateGeometry(w = 0.12, h = 0.036, depth = 0.008): THREE.BufferGeometry {
  const key = `plate_${w.toFixed(3)}_${h.toFixed(3)}_${depth.toFixed(4)}`;
  return getCachedExtrudeGeometry(
    key,
    () => {
      const s = new THREE.Shape();
      const hw = w * 0.5;
      const hh = h * 0.5;
      const cut = Math.min(w, h) * 0.22;
      s.moveTo(-hw + cut, -hh);
      s.lineTo(hw - cut * 0.6, -hh);
      s.lineTo(hw, 0);
      s.lineTo(hw - cut, hh);
      s.lineTo(-hw + cut * 0.7, hh);
      s.lineTo(-hw, hh * 0.2);
      s.closePath();
      return s;
    },
    {
      steps: 1,
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.35,
      bevelSize: Math.min(w, h) * 0.06,
      bevelSegments: 2,
    }
  );
}

/**
 * Beveled curved horn / claw / talon segment geometry.
 */
export function getCurvedHornGeometry(radiusBase = 0.012, length = 0.095, curveAmt = 0.028): THREE.BufferGeometry {
  const key = `horn2_${radiusBase.toFixed(4)}_${length.toFixed(3)}_${curveAmt.toFixed(3)}`;
  const cached = _extrudeGeoCache.get(key);
  if (cached) return cached;

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-length * 0.36, length * 0.32, curveAmt * 0.38),
    new THREE.Vector3(-length * 0.76, length * 0.54, curveAmt * 0.82),
    new THREE.Vector3(-length * 1.08, length * 0.62, curveAmt),
  ]);
  const geo = new THREE.TubeGeometry(curve, 16, radiusBase, 8, false);
  // Taper the horn vertices smoothly toward the tip along the tube UV/segment index
  const pos = geo.attributes.position;
  const ringVerts = 9; // radialSegments (8) + 1
  const tubularSegs = 16;
  const v = new THREE.Vector3();
  for (let seg = 0; seg <= tubularSegs; seg++) {
    const t = seg / tubularSegs;
    const spinePt = curve.getPoint(t);
    const radiusScale = Math.max(0.08, Math.pow(1 - t, 0.85));
    for (let r = 0; r < ringVerts; r++) {
      const idx = seg * ringVerts + r;
      if (idx < pos.count) {
        v.fromBufferAttribute(pos, idx);
        v.sub(spinePt).multiplyScalar(radiusScale).add(spinePt);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
  }
  geo.computeVertexNormals();
  geo.userData.__sharedUltraGeo = true;
  _extrudeGeoCache.set(key, geo);
  return geo;
}

// ============================================================================
// 1. FULL-CHASSIS LEGENDARY CARAPACE CONVERSION ENGINE
// ============================================================================

export interface FullChassisCarapaceOptions {
  primaryHex: number;
  secondaryHex: number;
  trimHex: number;
  emissiveHex: number;
  pattern?: SurfacePatternKind;
  trimPattern?: SurfacePatternKind;
  /** Length scale for compact SMGs/pistols (0.7) vs standard rifles (1.0) vs snipers (1.28) */
  lengthScale?: number;
  /** Style of muzzle crown */
  muzzleStyle?: 'brake' | 'suppressor' | 'rail_fork' | 'dragon_nozzle' | 'none';
  /** Whether to add a flush glowing window on the magazine */
  magWindowMode?: 'plasma' | 'singularity' | 'magma' | 'bio_venom' | 'turbine' | 'none';
}

/**
 * Wraps the entire base weapon (receiver, handguard, barrel, magazine, grip, and buttstock)
 * in multi-layered beveled PBR armor plates, hex-rivets, recessed neon conduits, and mechanical linkages
 * so no plain boxy primitive from the base gun looks unfinished.
 * Preserves 100% ADS sight corridor clearance (`|z| < 0.015, y > 0.038`).
 */
export function buildFullChassisLegendaryCarapace(
  group: THREE.Group,
  opts: FullChassisCarapaceOptions
): THREE.Group {
  const carapace = new THREE.Group();
  carapace.name = 'FULL_CHASSIS_CARAPACE';
  const len = opts.lengthScale ?? 1.0;

  const primaryMat = createRichPbrMaterial(opts.primaryHex, {
    metalness: 0.88,
    roughness: 0.2,
    clearcoat: 0.72,
    pattern: opts.pattern ?? 'carbon_fiber',
    bumpScale: 0.014,
  });

  const secondaryMat = createRichPbrMaterial(opts.secondaryHex, {
    metalness: 0.9,
    roughness: 0.18,
    clearcoat: 0.78,
    pattern: opts.trimPattern ?? 'machined_titanium',
    bumpScale: 0.012,
  });

  const trimMat = createRichPbrMaterial(opts.trimHex, {
    metalness: 0.95,
    roughness: 0.13,
    clearcoat: 0.88,
    pattern: 'royal_filigree',
    bumpScale: 0.015,
  });

  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.emissiveHex),
    emissive: new THREE.Color(opts.emissiveHex),
    emissiveIntensity: 2.75,
    roughness: 0.12,
    metalness: 0.2,
  });

  const plateGeoCrown = getBeveledArmorPlateGeometry(0.24 * len, 0.011, 0.007);
  const plateGeoSill = getBeveledArmorPlateGeometry(0.24 * len, 0.013, 0.007);
  const plateGeoPillar = getBeveledArmorPlateGeometry(0.028 * len, 0.046, 0.008);
  const plateGeoHandguard = getBeveledArmorPlateGeometry(0.21 * len, 0.014, 0.006);
  const plateGeoStock = getBeveledArmorPlateGeometry(0.18 * len, 0.036, 0.006);

  for (const side of [-1, 1]) {
    // 1. Panoramic Open-Window Receiver Carapace Frame (leaves y ∈ [-0.011, +0.025] 100% open for reactors/gears!)
    const upperCrown = new THREE.Mesh(plateGeoCrown, primaryMat);
    upperCrown.position.set(-0.005 * len, 0.031, side * 0.029);
    carapace.add(upperCrown);

    const lowerSill = new THREE.Mesh(plateGeoSill, primaryMat);
    lowerSill.position.set(-0.005 * len, -0.019, side * 0.029);
    carapace.add(lowerSill);

    for (const pillarX of [-0.115 * len, 0.105 * len]) {
      const pillar = new THREE.Mesh(plateGeoPillar, trimMat);
      pillar.position.set(pillarX, 0.006, side * 0.031);
      pillar.rotation.z = pillarX > 0 ? -0.18 : 0.18;
      carapace.add(pillar);
    }

    // Sculpted gold/trim chevron accent bar along lower receiver sill
    const recTrim = new THREE.Mesh(
      getBeveledArmorPlateGeometry(0.18 * len, 0.007, 0.004),
      trimMat
    );
    recTrim.position.set(-0.005 * len, -0.018, side * 0.033);
    carapace.add(recTrim);

    // Recessed glowing energy bus line along upper receiver & handguard crown
    const busStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.42 * len, 0.0038, 0.003),
      glowMat
    );
    busStrip.position.set(0.08 * len, 0.031, side * 0.034);
    busStrip.userData.__ultraRole = 'pulse_emissive';
    busStrip.userData.__phase = side * 0.5;
    carapace.add(busStrip);

    // 2. Sculpted Split Handguard Shroud + Heat-Sink Louvers
    const hgUpper = new THREE.Mesh(plateGeoHandguard, secondaryMat);
    hgUpper.position.set(0.22 * len, 0.024, side * 0.029);
    carapace.add(hgUpper);

    const hgLower = new THREE.Mesh(plateGeoHandguard, primaryMat);
    hgLower.position.set(0.22 * len, -0.006, side * 0.029);
    carapace.add(hgLower);

    for (let v = 0; v < 4; v++) {
      const louver = new THREE.Mesh(
        new THREE.BoxGeometry(0.022 * len, 0.012, 0.005),
        v % 2 === 0 ? trimMat : glowMat
      );
      louver.position.set((0.14 + v * 0.048) * len, 0.009, side * 0.033);
      louver.rotation.z = -0.38;
      if (v % 2 === 1) {
        louver.userData.__ultraRole = 'pulse_emissive';
        louver.userData.__phase = v * 0.4;
      }
      carapace.add(louver);
    }

    // 3. Left & Right Top Picatinny Rail Flank Guards (|z| = 0.022 so central sight line |z| < 0.015 stays 100% open)
    for (let r = 0; r < 6; r++) {
      const railTooth = new THREE.Mesh(
        new THREE.BoxGeometry(0.022 * len, 0.008, 0.009),
        r % 2 === 0 ? trimMat : primaryMat
      );
      railTooth.position.set((-0.08 + r * 0.062) * len, 0.042, side * 0.023);
      carapace.add(railTooth);
    }

    // 4. Buttstock Hydraulic Frame & Armored Cheek Rest (x ∈ [-0.36, -0.15])
    const stockPlate = new THREE.Mesh(plateGeoStock, primaryMat);
    stockPlate.position.set(-0.24 * len, 0.002, side * 0.028);
    carapace.add(stockPlate);

    const piston = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.16 * len, 8),
      trimMat
    );
    piston.rotation.z = Math.PI / 2;
    piston.position.set(-0.23 * len, -0.018, side * 0.031);
    carapace.add(piston);

    // 5. Hex-Bolt Mechanical Rivets along receiver & handguard
    for (let b = 0; b < 5; b++) {
      const bolt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 6),
        trimMat
      );
      bolt.rotation.x = Math.PI / 2;
      bolt.position.set((-0.14 + b * 0.095) * len, 0.028, side * 0.038);
      carapace.add(bolt);
    }

    // 6. Flared Lower Receiver & Magwell Collar Plates (Flush along lower receiver at y ∈ [-0.028, -0.014])
    const magCollar = new THREE.Mesh(
      new THREE.BoxGeometry(0.088 * len, 0.014, 0.006),
      trimMat
    );
    magCollar.position.set(0.065 * len, -0.021, side * 0.025);
    magCollar.rotation.z = -0.04;
    carapace.add(magCollar);

    for (let m = 0; m < 3; m++) {
      const magRib = new THREE.Mesh(
        new THREE.BoxGeometry(0.048 * len, 0.008, 0.004),
        m === 1 ? glowMat : secondaryMat
      );
      magRib.position.set((-0.04 + m * 0.065) * len, -0.017 - (m % 2) * 0.006, side * 0.026);
      if (m === 1) {
        magRib.userData.__ultraRole = 'pulse_emissive';
      }
      carapace.add(magRib);
    }

    // 6b. Engraved Glowing Rune / Magma / Bioluminescent Circuit Filigree Veins across Receiver & Buttstock Flanks
    for (let v = 0; v < 4; v++) {
      const veinSeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.044 * len, 0.0028, 0.0025),
        glowMat
      );
      veinSeg.position.set(
        (-0.24 + v * 0.115) * len,
        0.006 + (v % 2 === 0 ? 0.011 : -0.009),
        side * 0.0325
      );
      veinSeg.rotation.z = (v % 2 === 0 ? 1 : -1) * 0.28;
      veinSeg.userData.__ultraRole = 'pulse_emissive';
      veinSeg.userData.__phase = v * 0.55 + side * 0.3;
      carapace.add(veinSeg);
    }

    // 6c. Sculpted Ergonomic Pistol-Grip Armor Scales & Gold Trigger-Guard Filigree Struts (flush at |z| <= 0.015 so fingers wrap cleanly)
    const gripScalePlate = new THREE.Mesh(
      getBeveledArmorPlateGeometry(0.032, 0.062, 0.004),
      secondaryMat
    );
    gripScalePlate.position.set(-0.078 * len, -0.068, side * 0.013);
    gripScalePlate.rotation.z = -0.28;
    carapace.add(gripScalePlate);

    const gripTrimInlay = new THREE.Mesh(
      getSculptedFeatherBladeGeometry(0.046, 0.01, 0.003),
      trimMat
    );
    gripTrimInlay.position.set(-0.078 * len, -0.068, side * 0.015);
    gripTrimInlay.rotation.z = 1.28;
    carapace.add(gripTrimInlay);
  }

  // 7. Flush Magazine Window (if requested) — sits at z = ±0.021 so it NEVER pokes out front/back
  if (opts.magWindowMode && opts.magWindowMode !== 'none') {
    if (opts.magWindowMode === 'turbine') {
      buildFlushMagazineTurbineWindow(carapace, [0.062 * len, -0.095, 0], {
        trimHex: opts.trimHex,
        glowHex: opts.emissiveHex,
      });
    } else {
      const shaderMat = createMasterReactorShaderMaterial(
        opts.magWindowMode,
        opts.emissiveHex,
        opts.trimHex
      );
      const glassMat = createFacetedCrystalMaterial(opts.emissiveHex, 0.32);
      for (const side of [-1, 1]) {
        const magCore = new THREE.Mesh(
          new THREE.BoxGeometry(0.032, 0.076, 0.0035),
          shaderMat
        );
        magCore.position.set(0.062 * len, -0.092, side * 0.0205);
        magCore.rotation.z = -0.12;
        magCore.userData.__ultraRole = 'shader_core';
        carapace.add(magCore);

        const magGlass = new THREE.Mesh(
          new THREE.BoxGeometry(0.036, 0.082, 0.002),
          glassMat
        );
        magGlass.position.set(0.062 * len, -0.092, side * 0.0225);
        magGlass.rotation.z = -0.12;
        carapace.add(magGlass);

        // 2 sculpted metallic magazine binding straps across the glowing window
        for (const strapY of [-0.072, -0.112]) {
          const strap = new THREE.Mesh(
            new THREE.BoxGeometry(0.042, 0.0055, 0.004),
            trimMat
          );
          strap.position.set(0.062 * len, strapY, side * 0.023);
          strap.rotation.z = -0.12;
          carapace.add(strap);
        }
      }
    }
  }

  // 8. Custom Lathe / Multi-Part Muzzle Brake or Suppressor Crown (x = +0.44 * len, y = +0.014)
  if (opts.muzzleStyle !== 'none') {
    const muzzleX = 0.43 * len;
    const muzzleY = 0.014;
    if (opts.muzzleStyle === 'suppressor') {
      const supp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.18 * len, 12),
        primaryMat
      );
      supp.rotation.z = Math.PI / 2;
      supp.position.set(muzzleX + 0.05 * len, muzzleY, 0);
      carapace.add(supp);

      for (let r = 0; r < 3; r++) {
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.025, 0.003, 8, 20),
          r === 1 ? glowMat : trimMat
        );
        ring.rotation.y = Math.PI / 2;
        ring.position.set(muzzleX + (r * 0.05) * len, muzzleY, 0);
        carapace.add(ring);
      }
    } else if (opts.muzzleStyle === 'rail_fork') {
      for (const forkY of [-0.014, 0.014]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(0.18 * len, 0.011, 0.026),
          secondaryMat
        );
        rail.position.set(muzzleX + 0.04 * len, muzzleY + forkY, 0);
        carapace.add(rail);
      }
      const arcCore = new THREE.Mesh(
        new THREE.BoxGeometry(0.15 * len, 0.008, 0.012),
        glowMat
      );
      arcCore.position.set(muzzleX + 0.04 * len, muzzleY, 0);
      arcCore.userData.__ultraRole = 'pulse_emissive';
      carapace.add(arcCore);
    } else {
      // Multi-chamber tactical compensator brake
      const brakeBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.019, 0.017, 0.085 * len, 10),
        trimMat
      );
      brakeBody.rotation.z = Math.PI / 2;
      brakeBody.position.set(muzzleX + 0.02 * len, muzzleY, 0);
      carapace.add(brakeBody);

      const muzzleCrown = new THREE.Mesh(
        new THREE.TorusGeometry(0.016, 0.0035, 8, 16),
        glowMat
      );
      muzzleCrown.rotation.y = Math.PI / 2;
      muzzleCrown.position.set(muzzleX + 0.062 * len, muzzleY, 0);
      muzzleCrown.userData.__ultraRole = 'pulse_emissive';
      carapace.add(muzzleCrown);
    }
  }

  group.add(carapace);
  return carapace;
}

// ============================================================================
// 2. INTERNAL MACHINERY BUILDERS (Turbines, Clockwork Gears, Orrery, Singularity)
// ============================================================================

/**
 * Builds a flush lateral 12-blade axial wind/plasma turbine inside the magazine side windows
 * (e.g. for M4A1 Cyber-Pegasus Aether Wing — Image 8) so it sits cleanly inside the 44mm magazine!
 */
export function buildFlushMagazineTurbineWindow(
  parent: THREE.Group,
  center: [number, number, number],
  opts: { trimHex: number; glowHex: number }
): THREE.Group {
  const unit = new THREE.Group();
  unit.position.set(center[0], center[1], center[2]);
  unit.rotation.z = -0.12;

  const trimMat = createRichPbrMaterial(opts.trimHex, {
    metalness: 0.92,
    roughness: 0.15,
    clearcoat: 0.85,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.glowHex),
    emissive: new THREE.Color(opts.glowHex),
    emissiveIntensity: 2.85,
    roughness: 0.1,
  });
  const glassMat = createFacetedCrystalMaterial(opts.glowHex, 0.34);

  for (const side of [-1, 1]) {
    // Circular turbine bezel on left & right faces of magazine (z = ±0.021)
    const bezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.018, 0.0026, 8, 24),
      trimMat
    );
    bezel.position.set(0, 0, side * 0.021);
    unit.add(bezel);

    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.0145, 0.0018, 8, 24),
      glowMat
    );
    glowRing.position.set(0, 0, side * 0.0215);
    glowRing.userData.__ultraRole = 'pulse_emissive';
    unit.add(glowRing);

    // 12-blade spinning axial turbine rotor facing outward on each side of the magazine
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, 0, side * 0.0205);
    rotorGroup.userData.__ultraRole = 'gear_mesh';
    rotorGroup.userData.__gearSpeed = side * 4.2;

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.004, 12),
      glowMat
    );
    hub.rotation.x = Math.PI / 2;
    rotorGroup.add(hub);

    for (let b = 0; b < 12; b++) {
      const ang = (b / 12) * Math.PI * 2;
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.0032, 0.002),
        b % 2 === 0 ? glowMat : trimMat
      );
      blade.position.set(Math.cos(ang) * 0.0085, Math.sin(ang) * 0.0085, 0);
      blade.rotation.set(0.35, 0, ang + 0.25);
      rotorGroup.add(blade);
    }
    unit.add(rotorGroup);

    // Protective sapphire glass window pane
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.023, 20), glassMat);
    pane.position.set(0, 0, side * 0.0235);
    if (side < 0) pane.rotation.y = Math.PI;
    unit.add(pane);
  }

  parent.add(unit);
  return unit;
}

/**
 * Builds a transparent sapphire chamber containing interlocking 3D Toothed Clockwork Gears
 * + dual counter-rotating singularities (e.g. AN94 Chrono-Shift Dual Singularity — Image 9, CheyTac M200, AUG).
 */
export function buildClockworkGearTrainChamber(
  parent: THREE.Group,
  center: [number, number, number],
  opts: {
    length?: number;
    radius?: number;
    gearHex: number;
    glowHex: number;
    secondaryGlowHex?: number;
    dualSingularity?: boolean;
  }
): THREE.Group {
  const chamber = new THREE.Group();
  chamber.position.set(center[0], center[1], center[2]);
  const length = opts.length ?? 0.21;
  const radius = opts.radius ?? 0.034;

  const brassMat = createRichPbrMaterial(opts.gearHex, {
    metalness: 0.95,
    roughness: 0.14,
    clearcoat: 0.85,
    pattern: 'royal_filigree',
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.glowHex),
    emissive: new THREE.Color(opts.glowHex),
    emissiveIntensity: 2.9,
    roughness: 0.1,
  });
  const glassMat = createFacetedCrystalMaterial(opts.glowHex, 0.28);

  // Dark obsidian recessed chamber backdrop so golden clockwork gears & singularities pop with high contrast
  const darkBackdropMat = createRichPbrMaterial(0x090712, {
    metalness: 0.75,
    roughness: 0.35,
    pattern: 'hex_honeycomb',
  });
  const backdropCore = new THREE.Mesh(
    new THREE.BoxGeometry(length * 0.88, radius * 1.45, 0.014),
    darkBackdropMat
  );
  chamber.add(backdropCore);

  // Outer cylindrical sapphire glass tube (kept below y = 0.038 in weapon space)
  const glassTube = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 20),
    glassMat
  );
  glassTube.rotation.z = Math.PI / 2;
  chamber.add(glassTube);

  // End-cap brass collars with 8 rivets
  for (const dir of [-1, 1]) {
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.12, radius * 1.12, 0.018, 16),
      brassMat
    );
    cap.rotation.z = Math.PI / 2;
    cap.position.x = dir * (length * 0.48);
    chamber.add(cap);
  }

  // Interlocking toothed 3D clockwork gears mounted at z = ±0.025 so every gear tooth is 100% visible!
  const gearSpecs = [
    { x: -0.022, y: 0.005, r: 0.017, teeth: 12, speed: 1.8 },
    { x: 0.004, y: -0.006, r: 0.014, teeth: 10, speed: -2.2 },
    { x: 0.026, y: 0.006, r: 0.013, teeth: 10, speed: 2.6 },
  ];

  for (const side of [-1, 1]) {
    for (const g of gearSpecs) {
      const gearWheel = new THREE.Group();
      gearWheel.position.set(g.x, g.y, side * 0.025);
      gearWheel.userData.__ultraRole = 'gear_mesh';
      gearWheel.userData.__gearSpeed = g.speed * side;

      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(g.r, g.r * 0.2, 8, 20),
        brassMat
      );
      gearWheel.add(rim);

      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(g.r * 0.34, g.r * 0.34, 0.005, 10),
        glowMat
      );
      hub.rotation.x = Math.PI / 2;
      gearWheel.add(hub);

      // 4 inner spokes
      for (let s = 0; s < 4; s++) {
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(g.r * 1.85, g.r * 0.16, 0.003),
          brassMat
        );
        spoke.rotation.z = (s * Math.PI) / 4;
        gearWheel.add(spoke);
      }

      // Real individual 3D gear teeth around the perimeter
      for (let t = 0; t < g.teeth; t++) {
        const ang = (t / g.teeth) * Math.PI * 2;
        const tooth = new THREE.Mesh(
          new THREE.BoxGeometry(g.r * 0.32, g.r * 0.24, 0.0045),
          brassMat
        );
        tooth.position.set(Math.cos(ang) * (g.r * 1.14), Math.sin(ang) * (g.r * 1.14), 0);
        tooth.rotation.z = ang;
        gearWheel.add(tooth);
      }

      chamber.add(gearWheel);
    }
  }

  // Dual Singularity Orbs or Single Reactor Core extending out to |z| = 0.027
  const shaderMat = createMasterReactorShaderMaterial(
    'singularity',
    opts.glowHex,
    opts.secondaryGlowHex ?? opts.gearHex
  );
  const corePositions = opts.dualSingularity ? [-length * 0.29, length * 0.29] : [0];
  for (const cx of corePositions) {
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.56, 2), shaderMat);
    orb.scale.set(1.0, 1.0, 1.48);
    orb.position.set(cx, 0, 0);
    orb.userData.__ultraRole = 'shader_core';
    chamber.add(orb);

    for (const side of [-1, 1]) {
      const accretionRing = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.62, 0.0036, 8, 24),
        glowMat
      );
      accretionRing.position.set(cx, 0, side * 0.024);
      accretionRing.rotation.set(0.25 * side, 0.2, 0);
      accretionRing.userData.__ultraRole = 'orbit_ring';
      accretionRing.userData.__ringIndex = cx < 0 ? 1 : 2;
      chamber.add(accretionRing);
    }
  }

  parent.add(chamber);
  return chamber;
}

/**
 * Builds a Celestial Planetary Orrery / Solar System Reactor inside a glass chamber
 * (blazing central star + 3 orbiting 3D planets on tilted armillary rings).
 */
export function buildPlanetaryOrreryChamber(
  parent: THREE.Group,
  center: [number, number, number],
  opts: {
    length?: number;
    radius?: number;
    starHex: number;
    planetHexes: [number, number, number];
    ringHex: number;
  }
): THREE.Group {
  const orrery = new THREE.Group();
  orrery.position.set(center[0], center[1], center[2]);
  const length = opts.length ?? 0.2;
  const radius = opts.radius ?? 0.034;

  const glassMat = createFacetedCrystalMaterial(opts.starHex, 0.24);
  const ringMat = createRichPbrMaterial(opts.ringHex, {
    metalness: 0.95,
    roughness: 0.14,
    clearcoat: 0.85,
  });

  const shell = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, length, 20),
    glassMat
  );
  shell.rotation.z = Math.PI / 2;
  orrery.add(shell);

  // Blazing central star extending out to |z| = 0.028 so it gleams brightly through the receiver window
  const starShader = createMasterReactorShaderMaterial('plasma', opts.starHex, opts.ringHex);
  const star = new THREE.Mesh(new THREE.IcosahedronGeometry(radius * 0.62, 2), starShader);
  star.scale.set(1.1, 1.0, 1.45);
  star.userData.__ultraRole = 'shader_core';
  orrery.add(star);

  // 3 tilted orbital rings with 3D planets orbiting at different radii
  for (let i = 0; i < 3; i++) {
    const orbitPivot = new THREE.Group();
    orbitPivot.position.x = (i - 1) * (length * 0.24);
    orbitPivot.rotation.set(0.32 * (i + 1), i * 0.7, 0.22 * (i - 1));
    orbitPivot.userData.__ultraRole = 'orbit_ring';
    orbitPivot.userData.__ringIndex = i + 1;

    const orbitRadius = radius * (0.68 + i * 0.1);
    const track = new THREE.Mesh(
      new THREE.TorusGeometry(orbitRadius, 0.0028, 8, 28),
      ringMat
    );
    orbitPivot.add(track);

    const pMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(opts.planetHexes[i]),
      emissive: new THREE.Color(opts.planetHexes[i]),
      emissiveIntensity: 1.85,
      metalness: 0.5,
      roughness: 0.2,
    });
    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(0.0068 - i * 0.0008, 12, 12),
      pMat
    );
    planet.position.set(0, 0, orbitRadius);
    orbitPivot.add(planet);

    orrery.add(orbitPivot);
  }

  parent.add(orrery);
  return orrery;
}

// ============================================================================
// 3. ANATOMICAL 3D CREATURE & MYTHOLOGICAL SCULPTORS
// ============================================================================

/**
 * Builds an anatomical 56-part 3D Dragon / Wyvern / Salamander / Demon Skull
 * that wraps around the barrel/handguard at `y ∈ [-0.032, +0.036]` in the center (`z = 0`)
 * while its compound-curved horns, orbital ridges, glowing eyes, and dorsal scales flare
 * out to `|z| >= 0.018` and rise up to `y = +0.115` so the ADS sight line (`|z| < 0.015, y > 0.038`)
 * passes cleanly between the horns!
 */
export function buildMasterDragonSkull(opts: {
  armorHex: number;
  trimHex: number;
  eyeHex: number;
  fangHex?: number;
  hornStyle?: 'curved_ram' | 'swept_dragon' | 'branched_antler';
  translucentJade?: boolean;
  scale?: number;
}): THREE.Group {
  const dragon = new THREE.Group();
  const s = opts.scale ?? 1.0;
  dragon.scale.setScalar(s);

  const skullMat = opts.translucentJade
    ? createFacetedCrystalMaterial(opts.armorHex, 0.84)
    : createRichPbrMaterial(opts.armorHex, {
        metalness: 0.86,
        roughness: 0.22,
        clearcoat: 0.72,
        pattern: 'dragon_scales',
        bumpScale: 0.018,
      });

  const trimMat = createRichPbrMaterial(opts.trimHex, {
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 0.85,
    pattern: 'royal_filigree',
  });

  const fangMat = createRichPbrMaterial(opts.fangHex ?? 0xf8fafc, {
    metalness: 0.82,
    roughness: 0.12,
    clearcoat: 0.9,
  });

  const eyeGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.eyeHex),
    emissive: new THREE.Color(opts.eyeHex),
    emissiveIntensity: 3.1,
    roughness: 0.1,
  });

  // 1. Central Maxilla / Snout Bridge (kept at y <= +0.034 so ADS line above y=0.038 is 100% clear)
  const maxillaRear = new THREE.Mesh(
    getBeveledArmorPlateGeometry(0.11, 0.036, 0.056),
    skullMat
  );
  maxillaRear.position.set(-0.01, 0.014, 0);
  dragon.add(maxillaRear);

  const snoutBridge = new THREE.Mesh(
    getBeveledArmorPlateGeometry(0.105, 0.028, 0.044),
    skullMat
  );
  snoutBridge.position.set(0.068, 0.012, 0);
  snoutBridge.rotation.z = -0.09;
  dragon.add(snoutBridge);

  // 2. Inner Throat Magma/Plasma Furnace Core (ShaderMaterial)
  const furnaceMat = createMasterReactorShaderMaterial('magma', opts.eyeHex, opts.trimHex);
  const furnaceCore = new THREE.Mesh(new THREE.IcosahedronGeometry(0.021, 2), furnaceMat);
  furnaceCore.position.set(0.038, 0.002, 0);
  furnaceCore.userData.__ultraRole = 'shader_core';
  dragon.add(furnaceCore);

  // 3. Hinged Articulated Lower Mandible + 8 Lower Fangs
  const jawGroup = new THREE.Group();
  jawGroup.position.set(-0.015, -0.012, 0);
  jawGroup.rotation.z = -0.34;
  jawGroup.userData.__ultraRole = 'articulated_jaw';
  jawGroup.userData.__baseJawRot = -0.34;

  const mandible = new THREE.Mesh(
    getBeveledArmorPlateGeometry(0.115, 0.02, 0.042),
    skullMat
  );
  mandible.position.set(0.058, -0.008, 0);
  jawGroup.add(mandible);

  const chinBeard = new THREE.Mesh(
    new THREE.ConeGeometry(0.012, 0.042, 6),
    trimMat
  );
  chinBeard.position.set(0.105, -0.018, 0);
  chinBeard.rotation.z = -Math.PI * 0.62;
  jawGroup.add(chinBeard);

  for (const side of [-1, 1]) {
    for (let t = 0; t < 4; t++) {
      const isCanine = t === 3;
      const toothH = isCanine ? 0.026 : 0.015;
      const tooth = new THREE.Mesh(
        new THREE.ConeGeometry(isCanine ? 0.0048 : 0.0034, toothH, 6),
        fangMat
      );
      tooth.position.set(0.035 + t * 0.021, 0.002 + toothH * 0.35, side * 0.019);
      tooth.rotation.z = -0.14;
      jawGroup.add(tooth);
    }
  }
  dragon.add(jawGroup);

  // 4. Left & Right Flank Anatomical Features (|z| >= 0.018 so they rise boldly up to y = +0.115!)
  const hornGeo = getCurvedHornGeometry(0.013, 0.115, 0.026);
  const featherScaleGeo = getSculptedFeatherBladeGeometry(0.068, 0.022, 0.005);

  for (const side of [-1, 1]) {
    // High sculpted Supraorbital Brow Crest (z = ±0.032, y = +0.048)
    const browCrest = new THREE.Mesh(featherScaleGeo, trimMat);
    browCrest.position.set(0.005, 0.046, side * 0.032);
    browCrest.rotation.set(side * 0.25, side * 0.18, 0.32);
    dragon.add(browCrest);

    // Blazing Slit-Pupil Dragon Eye (z = ±0.034, y = +0.032)
    const eyeOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.012, 1), eyeGlow);
    eyeOrb.scale.set(1.55, 0.72, 0.65);
    eyeOrb.position.set(0.016, 0.032, side * 0.034);
    eyeOrb.rotation.z = -0.18;
    eyeOrb.userData.__ultraRole = 'pulse_emissive';
    dragon.add(eyeOrb);

    // Sculpted Zygomatic Cheek Armor & Cheek Spikes (z = ±0.036)
    const cheekArmor = new THREE.Mesh(featherScaleGeo, skullMat);
    cheekArmor.position.set(-0.01, 0.014, side * 0.036);
    cheekArmor.rotation.set(side * -0.15, side * 0.22, 0.12);
    dragon.add(cheekArmor);

    // Glowing Nostril Vent (z = ±0.018)
    const nostril = new THREE.Mesh(new THREE.OctahedronGeometry(0.0065, 0), eyeGlow);
    nostril.position.set(0.105, 0.022, side * 0.018);
    nostril.userData.__ultraRole = 'pulse_emissive';
    dragon.add(nostril);

    // 6 Upper Curved Maxillary Fangs per side (12 upper teeth total)
    for (let u = 0; u < 5; u++) {
      const isSaber = u === 0 || u === 4;
      const uLen = isSaber ? 0.028 : 0.017;
      const uFang = new THREE.Mesh(
        new THREE.ConeGeometry(isSaber ? 0.0052 : 0.0036, uLen, 6),
        fangMat
      );
      uFang.position.set(0.024 + u * 0.02, -0.002 - uLen * 0.32, side * 0.022);
      uFang.rotation.z = Math.PI + 0.12;
      dragon.add(uFang);
    }

    // Compound-Curved Tapered Dragon Horn rising & sweeping backward from the skull (|z| >= 0.026)
    const hornPivot = new THREE.Group();
    hornPivot.position.set(-0.022, 0.036, side * 0.028);
    if (opts.hornStyle === 'curved_ram') {
      hornPivot.rotation.z = -0.18;
    }

    const sideHornGeo = getCurvedHornGeometry(0.013, 0.115, side * 0.022);
    const mainHorn = new THREE.Mesh(sideHornGeo, trimMat);
    hornPivot.add(mainHorn);

    // 3 Ridged Gold Horn Rings seated tightly around the horn curve
    for (let r = 0; r < 3; r++) {
      const rt = (r + 1) * 0.22;
      const hRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.012 * (1 - rt * 0.65), 0.0022, 6, 12),
        r === 2 ? eyeGlow : skullMat
      );
      hRing.position.set(
        -0.115 * rt * 1.02,
        0.115 * rt * 0.68,
        side * 0.022 * rt
      );
      hRing.rotation.set(0.25 * side, 1.1, 0.45);
      hornPivot.add(hRing);
    }
    dragon.add(hornPivot);

    // Secondary Lower Temple Horn
    const subHorn = new THREE.Mesh(
      getCurvedHornGeometry(0.0075, 0.068, side * 0.014),
      eyeGlow
    );
    subHorn.position.set(-0.032, 0.022, side * 0.034);
    subHorn.rotation.z = -0.15;
    dragon.add(subHorn);

    // 4 Overlapping Dorsal Neck Scales flanking the top rail (|z| = 0.024)
    for (let n = 0; n < 4; n++) {
      const neckScale = new THREE.Mesh(
        getSculptedFeatherBladeGeometry(0.052, 0.018, 0.004),
        n % 2 === 0 ? skullMat : trimMat
      );
      neckScale.position.set(-0.052 - n * 0.028, 0.036, side * 0.024);
      neckScale.rotation.set(side * 0.35, -side * 0.18, 0.36);
      dragon.add(neckScale);
    }
  }

  return dragon;
}

/**
 * Builds an articulated 3-tier Pair of Sculpted Metallic Feather Wings (54+ beveled feather blades)
 * that sweep HIGH UPWARD (`+Y` up to `+0.165`) and BACKWARD (`-X` to `-0.26`) from a sculpted
 * Alula shoulder crest on both flanks (`|z| >= 0.035`), matching Reference Images 5 & 8!
 */
export function buildMasterFeatheredWingPair(opts: {
  primaryHex: number;
  secondaryHex: number;
  glowHex: number;
  wingSpan?: number;
  elevationDeg?: number;
}): THREE.Group {
  const wingPair = new THREE.Group();
  const span = opts.wingSpan ?? 1.0;
  const basePitch = THREE.MathUtils.degToRad(opts.elevationDeg ?? 28);

  const primaryMat = createRichPbrMaterial(opts.primaryHex, {
    metalness: 0.9,
    roughness: 0.16,
    clearcoat: 0.88,
    pattern: 'royal_filigree',
  });
  const secondaryMat = createRichPbrMaterial(opts.secondaryHex, {
    metalness: 0.85,
    roughness: 0.18,
    clearcoat: 0.82,
    pattern: 'machined_titanium',
  });
  const glowMat = createRichPbrMaterial(opts.glowHex, {
    metalness: 0.78,
    roughness: 0.16,
    clearcoat: 0.92,
    emissiveHex: opts.glowHex,
    emissiveIntensity: 0.48,
    pattern: 'machined_titanium',
  });

  const primaryBladeGeo = getSculptedFeatherBladeGeometry(0.165 * span, 0.024, 0.0045);
  const secondaryBladeGeo = getSculptedFeatherBladeGeometry(0.11 * span, 0.019, 0.004);
  const covertBladeGeo = getSculptedFeatherBladeGeometry(0.068 * span, 0.016, 0.0038);

  for (const side of [-1, 1]) {
    const wingSide = new THREE.Group();
    wingSide.position.set(0.02, 0.022, side * 0.037);
    wingSide.userData.__ultraRole = 'wing_flap';
    wingSide.userData.__wingSide = side;
    wingSide.userData.__baseRotX = side * 0.16;

    // 1. Sculpted Alula Shoulder Crest sweeping upward from receiver flank
    const shoulderArch = new THREE.Mesh(
      getCurvedHornGeometry(0.011, 0.14 * span, side * 0.018),
      primaryMat
    );
    shoulderArch.position.set(0.02, -0.005, 0);
    shoulderArch.rotation.z = -0.22;
    wingSide.add(shoulderArch);

    // 2. Tier 1: 9 Long Primary Flight Feathers fanning HIGH UPWARD (+Y) and BACKWARD (-X)
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const blade = new THREE.Mesh(
        primaryBladeGeo,
        i % 3 === 0 ? glowMat : i % 2 === 0 ? primaryMat : secondaryMat
      );
      // Notice: as i increases, X goes backward (-X) and Y climbs UPWARD (+Y)!
      blade.position.set(
        -0.02 - i * 0.021 * span,
        0.018 + Math.sin(t * Math.PI * 0.75) * 0.092 * span,
        side * (0.004 + i * 0.0035)
      );
      // Negative Z rotation makes the (-X) tip of the feather point UPWARD (+Y) and BACKWARD (-X)!
      blade.rotation.set(
        side * (0.14 + t * 0.18),
        -side * (0.12 + t * 0.1),
        -(basePitch + 0.42 - t * 0.58)
      );
      if (i % 3 === 0) {
        blade.userData.__ultraRole = 'pulse_emissive';
        blade.userData.__phase = i * 0.35;
      }
      wingSide.add(blade);
    }

    // 3. Tier 2: 7 Secondary Mid-Layer Feathers overlapping the base of the primaries
    for (let j = 0; j < 7; j++) {
      const t = j / 6;
      const secBlade = new THREE.Mesh(
        secondaryBladeGeo,
        j % 2 === 0 ? secondaryMat : primaryMat
      );
      secBlade.position.set(
        -0.005 - j * 0.016 * span,
        0.008 + t * 0.048 * span,
        side * 0.008
      );
      secBlade.rotation.set(
        side * 0.12,
        -side * 0.08,
        -(basePitch + 0.25 - t * 0.45)
      );
      wingSide.add(secBlade);
    }

    // 4. Tier 3: 5 Lower Covert Plumes + Glowing Energy Filaments
    for (let k = 0; k < 5; k++) {
      const covBlade = new THREE.Mesh(
        covertBladeGeo,
        k % 2 === 0 ? glowMat : primaryMat
      );
      covBlade.position.set(
        0.005 - k * 0.014 * span,
        -0.006 - k * 0.005 * span,
        side * 0.011
      );
      covBlade.rotation.set(side * 0.1, 0, 0.18 + k * 0.12);
      wingSide.add(covBlade);
    }

    wingPair.add(wingSide);
  }

  return wingPair;
}

/**
 * Builds an anatomical 48-part Japanese Hannya / Oni Demon Mask with curved saber tusks,
 * scowling furrowed brows, slanted blazing eyes, segmented Oni horns, and silk tassels.
 */
export function buildMasterOniMask(opts: {
  maskHex: number;
  hornHex: number;
  eyeHex: number;
  scale?: number;
}): THREE.Group {
  const mask = new THREE.Group();
  mask.scale.setScalar(opts.scale ?? 1.0);

  const maskMat = createRichPbrMaterial(opts.maskHex, {
    metalness: 0.9,
    roughness: 0.16,
    clearcoat: 0.82,
    pattern: 'machined_titanium',
  });
  const hornMat = createRichPbrMaterial(opts.hornHex, {
    metalness: 0.92,
    roughness: 0.14,
    clearcoat: 0.88,
    pattern: 'royal_filigree',
  });
  const fangMat = createRichPbrMaterial(0xf8fafc, { metalness: 0.85, roughness: 0.12 });
  const eyeGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.eyeHex),
    emissive: new THREE.Color(opts.eyeHex),
    emissiveIntensity: 3.0,
    roughness: 0.1,
  });

  // Sculpted dome forehead, furrowed nasal bridge, snarling upper lip, and hinged menpo jaw
  const cranium = new THREE.Mesh(getBeveledArmorPlateGeometry(0.068, 0.036, 0.022), maskMat);
  cranium.position.set(0, 0.028, 0.004);
  mask.add(cranium);

  const thirdEye = new THREE.Mesh(new THREE.OctahedronGeometry(0.0085, 0), eyeGlow);
  thirdEye.position.set(0, 0.032, 0.017);
  thirdEye.userData.__ultraRole = 'pulse_emissive';
  mask.add(thirdEye);

  const nasal = new THREE.Mesh(getBeveledArmorPlateGeometry(0.022, 0.026, 0.024), maskMat);
  nasal.position.set(0, 0.008, 0.012);
  mask.add(nasal);

  const menpoJaw = new THREE.Mesh(getBeveledArmorPlateGeometry(0.056, 0.022, 0.022), hornMat);
  menpoJaw.position.set(0, -0.026, 0.01);
  mask.add(menpoJaw);

  for (const side of [-1, 1]) {
    const brow = new THREE.Mesh(
      getSculptedFeatherBladeGeometry(0.038, 0.012, 0.006),
      hornMat
    );
    brow.position.set(side * 0.018, 0.022, 0.016);
    brow.rotation.z = -side * 0.38;
    mask.add(brow);

    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 1), eyeGlow);
    eye.scale.set(1.45, 0.72, 0.65);
    eye.position.set(side * 0.019, 0.014, 0.018);
    eye.rotation.z = -side * 0.22;
    eye.userData.__ultraRole = 'pulse_emissive';
    mask.add(eye);

    const cheek = new THREE.Mesh(
      getBeveledArmorPlateGeometry(0.026, 0.034, 0.016),
      maskMat
    );
    cheek.position.set(side * 0.026, -0.004, 0.008);
    cheek.rotation.y = side * 0.32;
    mask.add(cheek);

    // Curved upward Oni horn (4 ringed segments)
    for (let seg = 0; seg < 4; seg++) {
      const hSeg = new THREE.Mesh(
        new THREE.ConeGeometry(0.0085 - seg * 0.0016, 0.024, 8),
        seg === 3 ? eyeGlow : hornMat
      );
      hSeg.position.set(
        side * (0.024 + seg * 0.007),
        0.044 + seg * 0.016,
        0.012 + seg * 0.005
      );
      hSeg.rotation.set(0.24, 0, -side * (0.28 - seg * 0.12));
      mask.add(hSeg);
    }

    // Long curved lower saber tusk + 3 upper fangs
    const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.0055, 0.028, 8), fangMat);
    tusk.position.set(side * 0.022, -0.012, 0.019);
    tusk.rotation.z = -side * 0.18;
    mask.add(tusk);

    for (let f = 0; f < 3; f++) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.0032, 0.014, 6), fangMat);
      fang.position.set(side * (0.005 + f * 0.006), -0.009, 0.018);
      fang.rotation.x = Math.PI;
      mask.add(fang);
    }
  }

  return mask;
}

/**
 * Builds an anatomical Kitsune Fox Mask (with tall pointed fox ears flanking the sight corridor
 * at `|z| = 0.025`) AND 9 undulating 3D plasma fox tails fanning from the buttstock!
 */
export function buildMasterKitsuneMaskAndNineTails(
  group: THREE.Group,
  opts: {
    maskHex: number;
    markingHex: number;
    tailGlowHex: number;
    secondaryGlowHex: number;
  }
): void {
  const porcelainMat = createRichPbrMaterial(0xffffff, {
    metalness: 0.22,
    roughness: 0.1,
    clearcoat: 0.98,
    emissiveHex: 0xffe4e6,
    emissiveIntensity: 0.24,
    pattern: 'royal_filigree',
  });
  const markingMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.markingHex),
    emissive: new THREE.Color(opts.markingHex),
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const tailGlowMat = createRichPbrMaterial(opts.tailGlowHex, {
    metalness: 0.35,
    roughness: 0.14,
    clearcoat: 0.95,
    emissiveHex: opts.tailGlowHex,
    emissiveIntensity: 0.55,
    pattern: 'royal_filigree',
  });
  const tailTipMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.secondaryGlowHex),
    emissive: new THREE.Color(opts.secondaryGlowHex),
    emissiveIntensity: 2.1,
    roughness: 0.12,
  });

  // 1. Forward Sculpted Kitsune Fox Mask mounted at front of carry-handle (x = +0.23, y = +0.020)
  // Central fox muzzle stays below y = 0.036; tall pointed fox ears sit at z = ±0.032 and soar up to y = +0.135!
  const maskGroup = new THREE.Group();
  maskGroup.position.set(0.23, 0.018, 0);

  const muzzle = new THREE.Mesh(
    getBeveledArmorPlateGeometry(0.115, 0.032, 0.052),
    porcelainMat
  );
  muzzle.position.set(0.032, 0.002, 0);
  muzzle.rotation.z = -0.16;
  maskGroup.add(muzzle);

  const noseTip = new THREE.Mesh(new THREE.OctahedronGeometry(0.009, 1), markingMat);
  noseTip.position.set(0.092, -0.004, 0);
  maskGroup.add(noseTip);

  for (const side of [-1, 1]) {
    // Sculpted white porcelain Fox Cranium Dome & Whisker Cheek Flank (|z| = 0.031)
    const craniumSide = new THREE.Mesh(
      getBeveledArmorPlateGeometry(0.078, 0.044, 0.016),
      porcelainMat
    );
    craniumSide.position.set(-0.008, 0.032, side * 0.028);
    craniumSide.rotation.set(side * 0.12, side * 0.18, -0.12);
    maskGroup.add(craniumSide);

    const cheek = new THREE.Mesh(
      getSculptedFeatherBladeGeometry(0.095, 0.032, 0.008),
      porcelainMat
    );
    cheek.position.set(0.004, 0.014, side * 0.034);
    cheek.rotation.set(side * 0.2, side * 0.22, 0.18);
    maskGroup.add(cheek);

    // Crimson Kitsune whisker stripe across cheek
    const whiskerStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.058, 0.0055, 0.004),
      markingMat
    );
    whiskerStripe.position.set(0.018, 0.012, side * 0.039);
    whiskerStripe.rotation.z = -0.18;
    maskGroup.add(whiskerStripe);

    // Narrow glowing Kitsune eye + crimson eye-liner marking (|z| = 0.037)
    const foxEye = new THREE.Mesh(new THREE.OctahedronGeometry(0.013, 1), markingMat);
    foxEye.scale.set(1.75, 0.62, 0.65);
    foxEye.position.set(0.012, 0.032, side * 0.037);
    foxEye.rotation.z = -0.26;
    foxEye.userData.__ultraRole = 'pulse_emissive';
    maskGroup.add(foxEye);

    // Tall Pointed Kitsune Fox Ear rising proudly to y = +0.135 (at |z| = 0.032 so ADS sight corridor is 100% clear!)
    const outerEar = new THREE.Mesh(
      new THREE.ConeGeometry(0.016, 0.094, 6),
      porcelainMat
    );
    outerEar.position.set(-0.024, 0.082, side * 0.032);
    outerEar.rotation.set(side * 0.12, 0, 0.16);
    maskGroup.add(outerEar);

    const innerEar = new THREE.Mesh(
      new THREE.ConeGeometry(0.01, 0.072, 6),
      markingMat
    );
    innerEar.position.set(-0.019, 0.078, side * 0.035);
    innerEar.rotation.set(side * 0.12, 0, 0.16);
    innerEar.userData.__ultraRole = 'pulse_emissive';
    maskGroup.add(innerEar);
  }
  group.add(maskGroup);

  // 2. Nine Undulating 3D S-Curve Fox Tails fanning out from the rear buttstock (x ∈ [-0.28, -0.58])
  const tailsGroup = new THREE.Group();
  tailsGroup.position.set(-0.26, 0.008, 0);

  for (let t = 0; t < 9; t++) {
    const angleSpread = ((t - 4) / 4) * 0.86;
    const zOffset = ((t % 3) - 1) * 0.026 + (t === 4 ? 0.02 : 0);
    const tailPivot = new THREE.Group();
    tailPivot.userData.__ultraRole = 'tail_sway';
    tailPivot.userData.__phase = t * 0.68;
    tailPivot.userData.__baseRotZ = angleSpread * 0.35;

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, zOffset * 0.5),
      new THREE.Vector3(-0.08, Math.sin(angleSpread) * 0.048, zOffset),
      new THREE.Vector3(-0.18, Math.sin(angleSpread) * 0.105 + 0.02, zOffset * 1.35),
      new THREE.Vector3(-0.28, Math.sin(angleSpread) * 0.148 - 0.014, zOffset * 1.5),
    ]);
    const tailGeo = new THREE.TubeGeometry(curve, 18, 0.0095, 8, false);
    const tailMesh = new THREE.Mesh(tailGeo, tailGlowMat);
    tailPivot.add(tailMesh);

    const tipFlame = new THREE.Mesh(
      getSculptedFeatherBladeGeometry(0.068, 0.019, 0.005),
      tailTipMat
    );
    tipFlame.position.set(-0.28, Math.sin(angleSpread) * 0.148 - 0.014, zOffset * 1.5);
    tipFlame.rotation.z = -angleSpread * 0.4;
    tailPivot.add(tipFlame);

    tailsGroup.add(tailPivot);
  }
  group.add(tailsGroup);
}

/**
 * Builds an anatomical 50-part Armored King Cobra / Viper Head with a flared 14-rib
 * Cobra Hood (`|z| >= 0.024`), twin hollow venom fangs, forked tongue, and diamond scales.
 */
export function buildMasterCobraOrViperHead(opts: {
  scaleHex: number;
  hoodTrimHex: number;
  venomHex: number;
  scale?: number;
}): THREE.Group {
  const cobra = new THREE.Group();
  cobra.scale.setScalar(opts.scale ?? 1.0);

  const scaleMat = createRichPbrMaterial(opts.scaleHex, {
    metalness: 0.85,
    roughness: 0.2,
    clearcoat: 0.78,
    pattern: 'dragon_scales',
    bumpScale: 0.018,
  });
  const trimMat = createRichPbrMaterial(opts.hoodTrimHex, {
    metalness: 0.92,
    roughness: 0.15,
    clearcoat: 0.85,
  });
  const venomGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.venomHex),
    emissive: new THREE.Color(opts.venomHex),
    emissiveIntensity: 3.0,
    roughness: 0.1,
  });
  const fangMat = createRichPbrMaterial(0xf8fafc, { metalness: 0.85, roughness: 0.12 });

  // Flat triangular viper cranium & snout bridge (y <= 0.034 at z = 0)
  const cranium = new THREE.Mesh(getBeveledArmorPlateGeometry(0.115, 0.028, 0.062), scaleMat);
  cranium.position.set(0.02, 0.016, 0);
  cobra.add(cranium);

  // Forked neon-venom tongue flicking forward
  for (const forkSide of [-1, 1]) {
    const tongueFork = new THREE.Mesh(
      new THREE.ConeGeometry(0.0025, 0.036, 5),
      venomGlow
    );
    tongueFork.position.set(0.095, 0.002, forkSide * 0.006);
    tongueFork.rotation.set(0, forkSide * 0.28, -Math.PI / 2);
    tongueFork.userData.__ultraRole = 'pulse_emissive';
    cobra.add(tongueFork);
  }

  for (const side of [-1, 1]) {
    // Slitted viper eye + supraorbital scale shield (|z| = 0.032)
    const eyeShield = new THREE.Mesh(
      getSculptedFeatherBladeGeometry(0.056, 0.016, 0.005),
      trimMat
    );
    eyeShield.position.set(0.025, 0.034, side * 0.031);
    eyeShield.rotation.set(side * 0.25, side * 0.15, -0.15);
    cobra.add(eyeShield);

    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.01, 1), venomGlow);
    eye.scale.set(1.5, 0.65, 0.65);
    eye.position.set(0.032, 0.024, side * 0.033);
    eye.userData.__ultraRole = 'pulse_emissive';
    cobra.add(eye);

    // Long curved hollow venom fang + glowing venom droplet at tip
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.0052, 0.034, 8), fangMat);
    fang.position.set(0.058, -0.008, side * 0.022);
    fang.rotation.z = Math.PI + 0.18;
    cobra.add(fang);

    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 8, 8), venomGlow);
    drop.position.set(0.054, -0.026, side * 0.022);
    drop.userData.__ultraRole = 'pulse_emissive';
    cobra.add(drop);

    // Flared 7-rib Armored Cobra Hood on each side (14 ribs total, |z| ∈ [0.026, 0.068])
    for (let h = 0; h < 7; h++) {
      const hoodSpan = Math.sin(((h + 1) / 8) * Math.PI);
      const hoodPlate = new THREE.Mesh(
        getSculptedFeatherBladeGeometry(0.062 * hoodSpan + 0.025, 0.018, 0.0045),
        h % 2 === 0 ? scaleMat : trimMat
      );
      hoodPlate.position.set(
        -0.01 - h * 0.022,
        0.032 + hoodSpan * 0.028 - h * 0.004,
        side * (0.028 + hoodSpan * 0.034)
      );
      hoodPlate.rotation.set(side * 0.42, -side * 0.25, 0.28);
      cobra.add(hoodPlate);
    }
  }

  return cobra;
}

/**
 * Builds 6 organic writhing 3D Kraken / Leviathan Tentacles with 36 glowing bioluminescent
 * suction-cup rings coiling around the barrel and receiver.
 */
export function buildMasterKrakenTentacles(
  group: THREE.Group,
  opts: {
    fleshHex: number;
    suckerGlowHex: number;
    count?: number;
  }
): void {
  const fleshMat = createRichPbrMaterial(opts.fleshHex, {
    metalness: 0.65,
    roughness: 0.24,
    clearcoat: 0.85,
    pattern: 'dragon_scales',
  });
  const suckerGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.suckerGlowHex),
    emissive: new THREE.Color(opts.suckerGlowHex),
    emissiveIntensity: 2.9,
    roughness: 0.12,
  });

  const tentacleCount = opts.count ?? 6;
  for (let t = 0; t < tentacleCount; t++) {
    const side = t % 2 === 0 ? 1 : -1;
    const idx = Math.floor(t / 2);
    const tentacleGroup = new THREE.Group();
    tentacleGroup.userData.__ultraRole = 'tentacle_writhe';
    tentacleGroup.userData.__phase = t * 0.85;

    const startX = -0.06 + idx * 0.12;
    const pts = [
      new THREE.Vector3(startX, 0.015, side * 0.032),
      new THREE.Vector3(startX + 0.06, 0.042 + idx * 0.008, side * 0.048),
      new THREE.Vector3(startX + 0.13, -0.012, side * 0.042),
      new THREE.Vector3(startX + 0.21, 0.028, side * 0.026),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.0095, 8, false);
    const mesh = new THREE.Mesh(tubeGeo, fleshMat);
    tentacleGroup.add(mesh);

    // 6 glowing bioluminescent suction cups along each tentacle
    for (let s = 1; s <= 6; s++) {
      const pt = curve.getPoint(s / 7);
      const sucker = new THREE.Mesh(
        new THREE.TorusGeometry(0.0055, 0.0018, 6, 12),
        suckerGlow
      );
      sucker.position.set(pt.x, pt.y - 0.004, pt.z + side * 0.006);
      sucker.rotation.y = Math.PI / 2;
      sucker.userData.__ultraRole = 'pulse_emissive';
      sucker.userData.__phase = s * 0.4;
      tentacleGroup.add(sucker);
    }

    group.add(tentacleGroup);
  }
}

/**
 * Builds an anatomical Sculpted Wolf / Fenrir / Cerberus Head with swept-back multi-plate
 * lupine ears (`|z| >= 0.026`), bared fangs, snapping mandible, and layered hackle plates.
 */
export function buildMasterWolfHead(opts: {
  armorHex: number;
  trimHex: number;
  eyeHex: number;
  scale?: number;
}): THREE.Group {
  const wolf = buildMasterDragonSkull({
    armorHex: opts.armorHex,
    trimHex: opts.trimHex,
    eyeHex: opts.eyeHex,
    scale: opts.scale ?? 1.0,
  });

  const earMat = createRichPbrMaterial(opts.armorHex, {
    metalness: 0.88,
    roughness: 0.18,
    clearcoat: 0.78,
    pattern: 'machined_titanium',
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.eyeHex),
    emissive: new THREE.Color(opts.eyeHex),
    emissiveIntensity: 2.9,
  });

  // Add swept-back pointed lupine wolf ears on both sides (|z| = 0.032)
  for (const side of [-1, 1]) {
    const outerEar = new THREE.Mesh(
      getSculptedFeatherBladeGeometry(0.088, 0.026, 0.006),
      earMat
    );
    outerEar.position.set(-0.045, 0.068, side * 0.032);
    outerEar.rotation.set(side * 0.2, -side * 0.15, -0.52);
    wolf.add(outerEar);

    const innerEar = new THREE.Mesh(
      getSculptedFeatherBladeGeometry(0.064, 0.014, 0.004),
      glowMat
    );
    innerEar.position.set(-0.042, 0.066, side * 0.035);
    innerEar.rotation.set(side * 0.2, -side * 0.15, -0.52);
    wolf.add(innerEar);
  }

  return wolf;
}

/**
 * Builds an Ancient Egyptian Anubis Jackal / Solar Lion / Mecha-Raptor Crest Head.
 */
export function buildMasterMythicCrestHead(opts: {
  archetype: 'anubis' | 'lion' | 'raptor';
  primaryHex: number;
  trimHex: number;
  eyeHex: number;
  scale?: number;
}): THREE.Group {
  const head = buildMasterDragonSkull({
    armorHex: opts.primaryHex,
    trimHex: opts.trimHex,
    eyeHex: opts.eyeHex,
    scale: opts.scale ?? 1.0,
  });

  const trimMat = createRichPbrMaterial(opts.trimHex, {
    metalness: 0.95,
    roughness: 0.13,
    clearcoat: 0.88,
    pattern: 'royal_filigree',
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(opts.eyeHex),
    emissive: new THREE.Color(opts.eyeHex),
    emissiveIntensity: 3.0,
  });

  if (opts.archetype === 'anubis') {
    // Tall upright Anubis Jackal Ears + Nemes royal headdress lappets (|z| >= 0.025)
    for (const side of [-1, 1]) {
      const jackalEar = new THREE.Mesh(
        new THREE.ConeGeometry(0.013, 0.092, 6),
        trimMat
      );
      jackalEar.position.set(-0.028, 0.078, side * 0.026);
      jackalEar.rotation.set(side * 0.12, 0, 0.12);
      head.add(jackalEar);

      // Floating Solar Ankh / Sun Disc ring on flank
      const sunRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.018, 0.0028, 8, 20),
        glowMat
      );
      sunRing.position.set(-0.015, 0.055, side * 0.038);
      sunRing.userData.__ultraRole = 'pulse_emissive';
      head.add(sunRing);
    }
  } else if (opts.archetype === 'lion') {
    // 14 Radiating Golden Solar Lion Mane Blades around the head (|z| >= 0.024)
    const maneGeo = getSculptedFeatherBladeGeometry(0.082, 0.024, 0.005);
    for (const side of [-1, 1]) {
      for (let m = 0; m < 7; m++) {
        const ang = (m / 6) * 1.35 - 0.35;
        const maneBlade = new THREE.Mesh(maneGeo, m % 2 === 0 ? trimMat : glowMat);
        maneBlade.position.set(
          -0.035 - Math.cos(ang) * 0.022,
          0.02 + Math.sin(ang) * 0.058,
          side * (0.032 + m * 0.003)
        );
        maneBlade.rotation.set(side * 0.32, -side * 0.2, -ang * 0.65);
        head.add(maneBlade);
      }
    }
  }

  return head;
}
