import * as THREE from 'three';
import { type CrateVisualVariant } from '../../../shared/economy';

export interface CrateThemeSpec {
  chassisColor: number;
  armorTrimColor: number;
  lidColor: number;
  latchColor: number;
  coreEmissive: number;
  accentHex: string;
  metalness: number;
  roughness: number;
}

export const CRATE_THEMES: Record<CrateVisualVariant, CrateThemeSpec> = {
  standard_supply: {
    chassisColor: 0x24303c,
    armorTrimColor: 0x475569,
    lidColor: 0x1e293b,
    latchColor: 0x94a3b8,
    coreEmissive: 0x22c55e,
    accentHex: '#22c55e',
    metalness: 0.65,
    roughness: 0.42,
  },
  advanced_supply: {
    chassisColor: 0x122238,
    armorTrimColor: 0x1e3a5f,
    lidColor: 0x0f1c2e,
    latchColor: 0x38bdf8,
    coreEmissive: 0x06b6d4,
    accentHex: '#06b6d4',
    metalness: 0.78,
    roughness: 0.28,
  },
  five_weapon_vault: {
    chassisColor: 0x181512,
    armorTrimColor: 0xd97706,
    lidColor: 0x1e1a15,
    latchColor: 0xfacc15,
    coreEmissive: 0xffb703,
    accentHex: '#f59e0b',
    metalness: 0.88,
    roughness: 0.22,
  },
  operator_collection: {
    chassisColor: 0x162033,
    armorTrimColor: 0x2563eb,
    lidColor: 0x101829,
    latchColor: 0x60a5fa,
    coreEmissive: 0x38bdf8,
    accentHex: '#38bdf8',
    metalness: 0.82,
    roughness: 0.26,
  },
  limited_drop: {
    chassisColor: 0x1a1228,
    armorTrimColor: 0x9333ea,
    lidColor: 0x140d20,
    latchColor: 0xe879f9,
    coreEmissive: 0xc026d3,
    accentHex: '#a855f7',
    metalness: 0.86,
    roughness: 0.22,
  },
};

export interface ProceduralCrateRig {
  root: THREE.Group;
  lidPivot: THREE.Group;
  leftLatch: THREE.Mesh;
  rightLatch: THREE.Mesh;
  coreMesh: THREE.Mesh;
  lightBeam: THREE.Mesh;
  coreLight: THREE.PointLight;
  accentStrips: THREE.Mesh[];
  dispose: () => void;
}

/**
 * Builds a genuine multi-component 3D armored tactical supply crate / vault with:
 *  - Chamfered heavy lower chassis + reinforced corner armor brackets + structural side ribs
 *  - Recessed interior weapon/gear chamber with glowing energy core & volumetric light beam
 *  - Hinged upper lid pivot with armored top ribs, crest plate, and carry rails
 *  - Dual animated front mechanical locking clasps
 *  - Clean GPU resource disposal on unmount
 */
export function buildProceduralCrateModel(
  variant: CrateVisualVariant = 'five_weapon_vault',
  customAccentHex?: string
): ProceduralCrateRig {
  const theme = CRATE_THEMES[variant] || CRATE_THEMES.five_weapon_vault;
  const accentColor = customAccentHex ? new THREE.Color(customAccentHex) : new THREE.Color(theme.coreEmissive);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.chassisColor,
      metalness: theme.metalness,
      roughness: theme.roughness,
    })
  );
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.armorTrimColor,
      metalness: Math.min(0.95, theme.metalness + 0.1),
      roughness: Math.max(0.16, theme.roughness - 0.08),
    })
  );
  const lidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.lidColor,
      metalness: theme.metalness,
      roughness: theme.roughness,
    })
  );
  const latchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: theme.latchColor,
      metalness: 0.9,
      roughness: 0.2,
    })
  );
  const darkInnerMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x090d16,
      metalness: 0.4,
      roughness: 0.72,
    })
  );
  const emissiveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 1.6,
      metalness: 0.2,
      roughness: 0.15,
    })
  );

  const root = new THREE.Group();
  root.name = `supply_crate_${variant}`;

  // Lower Base Plinth (feet + recessed bottom)
  const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.76, 0.12, 1.08)), trimMat);
  plinth.position.set(0, 0.06, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  // Main Armored Lower Body (hollow shell built from walls so interior core is truly visible when opened)
  const wallThick = 0.1;
  const bodyH = 0.62;
  const bodyY = 0.12 + bodyH / 2;
  const bodyW = 1.66;
  const bodyD = 0.98;

  const floorMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bodyW - 0.04, 0.08, bodyD - 0.04)),
    darkInnerMat
  );
  floorMesh.position.set(0, 0.16, 0);
  root.add(floorMesh);

  const frontWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bodyW, bodyH, wallThick)),
    chassisMat
  );
  frontWall.position.set(0, bodyY, bodyD / 2 - wallThick / 2);
  frontWall.castShadow = true;
  root.add(frontWall);

  const backWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bodyW, bodyH, wallThick)),
    chassisMat
  );
  backWall.position.set(0, bodyY, -(bodyD / 2 - wallThick / 2));
  backWall.castShadow = true;
  root.add(backWall);

  const leftWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(wallThick, bodyH, bodyD - wallThick * 2)),
    chassisMat
  );
  leftWall.position.set(-(bodyW / 2 - wallThick / 2), bodyY, 0);
  leftWall.castShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(wallThick, bodyH, bodyD - wallThick * 2)),
    chassisMat
  );
  rightWall.position.set(bodyW / 2 - wallThick / 2, bodyY, 0);
  rightWall.castShadow = true;
  root.add(rightWall);

  // Corner Armor Brackets (4 heavy vertical bumpers)
  const cornerGeo = trackGeo(new THREE.BoxGeometry(0.18, bodyH + 0.06, 0.18));
  const corners: Array<[number, number]> = [
    [-bodyW / 2 + 0.04, bodyD / 2 - 0.04],
    [bodyW / 2 - 0.04, bodyD / 2 - 0.04],
    [-bodyW / 2 + 0.04, -bodyD / 2 + 0.04],
    [bodyW / 2 - 0.04, -bodyD / 2 + 0.04],
  ];
  for (const [cx, cz] of corners) {
    const corner = new THREE.Mesh(cornerGeo, trimMat);
    corner.position.set(cx, bodyY, cz);
    corner.castShadow = true;
    root.add(corner);
  }

  // Structural Front & Side Armor Ribs
  const frontRibGeo = trackGeo(new THREE.BoxGeometry(0.1, bodyH - 0.1, 0.06));
  for (const rx of [-0.46, 0, 0.46]) {
    const rib = new THREE.Mesh(frontRibGeo, trimMat);
    rib.position.set(rx, bodyY, bodyD / 2 + 0.02);
    root.add(rib);
  }

  // Side Tactical Carry Handles
  const handleBarGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.44, 10));
  handleBarGeo.rotateX(Math.PI / 2);
  for (const sx of [-1, 1]) {
    const handle = new THREE.Mesh(handleBarGeo, latchMat);
    handle.position.set(sx * (bodyW / 2 + 0.065), bodyY + 0.05, 0);
    root.add(handle);
    for (const hz of [-0.18, 0.18]) {
      const mount = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.06, 0.06)), trimMat);
      mount.position.set(sx * (bodyW / 2 + 0.03), bodyY + 0.05, hz);
      root.add(mount);
    }
  }

  // Glowing Horizontal Accent Strips along lower body seam
  const accentStrips: THREE.Mesh[] = [];
  const frontStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bodyW - 0.34, 0.035, 0.028)),
    emissiveMat
  );
  frontStrip.position.set(0, bodyY + 0.24, bodyD / 2 + 0.015);
  root.add(frontStrip);
  accentStrips.push(frontStrip);

  for (const sx of [-1, 1]) {
    const sideStrip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.028, 0.035, bodyD - 0.3)),
      emissiveMat
    );
    sideStrip.position.set(sx * (bodyW / 2 + 0.015), bodyY + 0.24, 0);
    root.add(sideStrip);
    accentStrips.push(sideStrip);
  }

  // Interior Glowing Energy Core + Reveal Light Cone
  const coreMesh = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(0.2, 1)),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 2.2,
        metalness: 0.15,
        roughness: 0.1,
      })
    )
  );
  coreMesh.position.set(0, 0.44, 0);
  root.add(coreMesh);

  const lightBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  const lightBeam = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.75, 1.85, 20, 1, true)),
    lightBeamMat
  );
  lightBeam.position.set(0, 1.38, 0);
  lightBeam.rotation.x = Math.PI; // Flare widens upward out of crate
  root.add(lightBeam);

  const coreLight = new THREE.PointLight(accentColor.getHex(), 0.8, 5.5, 1.8);
  coreLight.position.set(0, 0.62, 0);
  root.add(coreLight);

  // Articulated Hinged Lid Pivot (hinged at rear upper edge)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.12 + bodyH, -bodyD / 2);
  root.add(lidPivot);

  // Rear Heavy Hinge Barrels
  const hingeGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 12));
  hingeGeo.rotateZ(Math.PI / 2);
  for (const hx of [-0.52, 0.52]) {
    const hinge = new THREE.Mesh(hingeGeo, latchMat);
    hinge.position.set(hx, 0, 0);
    lidPivot.add(hinge);
  }

  // Lid Base Slab + Beveled Upper Crown
  const lidBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bodyW + 0.04, 0.14, bodyD + 0.04)),
    lidMat
  );
  lidBase.position.set(0, 0.07, bodyD / 2);
  lidBase.castShadow = true;
  lidPivot.add(lidBase);

  const lidCrown = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(bodyW - 0.2, 0.1, bodyD - 0.18)),
    trimMat
  );
  lidCrown.position.set(0, 0.18, bodyD / 2);
  lidCrown.castShadow = true;
  lidPivot.add(lidCrown);

  // Five-Weapon Vault signature 5 glowing weapon-slot pips on top crest
  if (variant === 'five_weapon_vault') {
    const pipGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.03, 0.24));
    for (let i = -2; i <= 2; i++) {
      const pip = new THREE.Mesh(pipGeo, emissiveMat);
      pip.position.set(i * 0.22, 0.245, bodyD / 2);
      lidPivot.add(pip);
      accentStrips.push(pip);
    }
  } else {
    const crestBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.68, 0.032, 0.14)),
      emissiveMat
    );
    crestBar.position.set(0, 0.245, bodyD / 2);
    lidPivot.add(crestBar);
    accentStrips.push(crestBar);
  }

  // Dual Top Armor Rails
  const railGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.06, bodyD - 0.06));
  for (const rx of [-0.62, 0.62]) {
    const rail = new THREE.Mesh(railGeo, trimMat);
    rail.position.set(rx, 0.19, bodyD / 2);
    lidPivot.add(rail);
  }

  // Front Animated Mechanical Locking Clasps
  const latchGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.24, 0.09));
  const leftLatch = new THREE.Mesh(latchGeo, latchMat);
  leftLatch.position.set(-0.46, 0.74, bodyD / 2 + 0.045);
  leftLatch.castShadow = true;
  root.add(leftLatch);

  const rightLatch = new THREE.Mesh(latchGeo, latchMat);
  rightLatch.position.set(0.46, 0.74, bodyD / 2 + 0.045);
  rightLatch.castShadow = true;
  root.add(rightLatch);

  // Center Crate Status Plate on front face
  const plate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.16, 0.04)),
    emissiveMat
  );
  plate.position.set(0, 0.44, bodyD / 2 + 0.04);
  root.add(plate);
  accentStrips.push(plate);

  // Center vertically so orbit pivot sits naturally at crate middle
  root.position.y = -0.45;

  const dispose = () => {
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
  };

  return {
    root,
    lidPivot,
    leftLatch,
    rightLatch,
    coreMesh,
    lightBeam,
    coreLight,
    accentStrips,
    dispose,
  };
}
