import * as THREE from 'three';
import {
  getWeaponOptic,
  getWeaponWorkshopModification,
  isScopedOptic,
  type MuzzleAttachmentKind,
  type OpticSpec,
} from '../../shared/weaponOptics';
import type { WeaponDefinition } from '../../shared/weapons';
import type { WeaponViewmodelRig } from './ProceduralModels';
import {
  MAT,
  PALETTE,
  createMuzzleBrake,
  createSuppressor,
  cylGeoX,
  emissiveMat,
  opticGlassMat,
} from './weaponParts';

/**
 * Sight-picture installer & optic-attachment verifier.
 *
 * Root causes addressed:
 *   1. Every weapon builder originally placed a solid box or thick torus called `OPTIC` / `OPTIC_PART`
 *      centered at x = 0 across the top of the receiver, and App.tsx used a single hard-coded ADS
 *      offset `(0, -0.068, -0.3)`. Aiming down sights moved that solid block onto the camera's
 *      line of sight — the "black block covering the screen" in the recording.
 *   2. Some scoped and non-scoped weapons had a vertical air gap between the receiver/rail top
 *      and the bottom of the scope rings, sight riser, or front sight post ("floating scope").
 *
 * Solution:
 *   - Scoped weapons (`magnified` / `sniper`): keep their 3D scope for hip-fire and 3D Armory preview,
 *     verify/install a physical Picatinny rail + dual scope ring bridge into `BODY` so zero vertical
 *     gap can ever exist, and hide the viewmodel while aiming (`weapon.hasScope = true`) so the clean
 *     HUD scope overlay takes over.
 *   - Non-scoped weapons (`iron` / `reflex` / `holo`): hide the solid `OPTIC` block and install a
 *     real see-through `SIGHT_PICTURE` + `SIGHT_RISER` parented to `BODY`. The sight's `ADS_ANCHOR`
 *      sits in the open window/notch; the riser embeds 5mm into the solid receiver top and overlaps
 *     2mm into the sight base plate; and iron front posts clamp to the actual barrel/handguard Z span
 *     with an integral barrel collar so no sight component ever floats in mid-air.
 */

const VIEWMODEL_SCALE = 0.76;
const ADS_EYE_Z = -0.3;

const _scratchBox = new THREE.Box3();

/** Highest Y of any visible non-hand, non-muzzle, non-sight mesh within [zCenter - zHalf, zCenter + zHalf] near x = 0. */
function topSurfaceY(root: THREE.Object3D, zCenter: number, zHalf = 0.05): number | null {
  root.updateMatrixWorld(true);
  let maxY: number | null = null;
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    for (let p: THREE.Object3D | null = obj; p; p = p.parent) {
      if (
        p.name === 'LEFT_HAND' ||
        p.name === 'RIGHT_HAND' ||
        p.name === 'MUZZLE_EFFECT_ORIGIN' ||
        p.name === 'SIGHT_PICTURE' ||
        p.name === 'SIGHT_RISER' ||
        p.name === 'SCOPE_MOUNT_BRIDGE' ||
        p.name === 'OPTIC' ||
        p.name === 'OPTIC_PART' ||
        p.name === 'ULTRA_LEGENDARY_ATTACHMENTS'
      ) {
        return;
      }
    }
    _scratchBox.setFromObject(obj);
    if (_scratchBox.max.z < zCenter - zHalf || _scratchBox.min.z > zCenter + zHalf) return;
    if (_scratchBox.max.x < -0.015 || _scratchBox.min.x > 0.015) return;
    if (maxY === null || _scratchBox.max.y > maxY) maxY = _scratchBox.max.y;
  });
  return maxY;
}

/**
 * Finds the reliable structural top surface Y of `BODY` / `BARREL_ASSEMBLY` at `zCenter` so a sight
 * riser or front post can embed into the solid receiver/barrel without being fooled by a tiny charging
 * knob or decorative fin at the edge of the Z window.
 */
function structuralSeatY(root: THREE.Object3D, zCenter: number, zHalf = 0.03): number {
  root.updateMatrixWorld(true);
  let bestSeatY: number | null = null;
  let fallbackY: number | null = null;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    let inBodyOrBarrel = false;
    for (let p: THREE.Object3D | null = obj; p; p = p.parent) {
      if (
        p.name === 'LEFT_HAND' ||
        p.name === 'RIGHT_HAND' ||
        p.name === 'MUZZLE_EFFECT_ORIGIN' ||
        p.name === 'SIGHT_PICTURE' ||
        p.name === 'SIGHT_RISER' ||
        p.name === 'SCOPE_MOUNT_BRIDGE' ||
        p.name === 'OPTIC' ||
        p.name === 'OPTIC_PART' ||
        p.name === 'MAGAZINE' ||
        p.name === 'BOLT_OR_PUMP' ||
        p.name === 'ULTRA_LEGENDARY_ATTACHMENTS'
      ) {
        return;
      }
      if (p.name === 'BODY' || p.name === 'BARREL_ASSEMBLY') {
        inBodyOrBarrel = true;
      }
    }
    _scratchBox.setFromObject(obj);
    if (_scratchBox.max.z < zCenter - zHalf || _scratchBox.min.z > zCenter + zHalf) return;
    if (_scratchBox.max.x < -0.012 || _scratchBox.min.x > 0.012) return;

    const widthX = _scratchBox.max.x - _scratchBox.min.x;
    const lenZ = _scratchBox.max.z - _scratchBox.min.z;
    if (fallbackY === null || _scratchBox.max.y > fallbackY) {
      fallbackY = _scratchBox.max.y;
    }
    // Prefer structural receiver/barrel/rail meshes that span across the centerline
    if ((inBodyOrBarrel || widthX >= 0.018) && lenZ >= 0.035) {
      if (bestSeatY === null || _scratchBox.max.y > bestSeatY) {
        bestSeatY = _scratchBox.max.y;
      }
    }
  });

  return bestSeatY ?? fallbackY ?? 0.032;
}

/** Returns the [minZ, maxZ] range of the weapon's barrel/receiver meshes along the centerline. */
function getWeaponStructuralZBounds(root: THREE.Object3D): { minZ: number; maxZ: number } {
  root.updateMatrixWorld(true);
  let minZ = -0.25;
  let maxZ = 0.12;
  let found = false;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    for (let p: THREE.Object3D | null = obj; p; p = p.parent) {
      if (
        p.name === 'LEFT_HAND' ||
        p.name === 'RIGHT_HAND' ||
        p.name === 'MUZZLE_EFFECT_ORIGIN' ||
        p.name === 'SIGHT_PICTURE' ||
        p.name === 'SIGHT_RISER' ||
        p.name === 'OPTIC' ||
        p.name === 'OPTIC_PART' ||
        p.name === 'ULTRA_LEGENDARY_ATTACHMENTS'
      ) {
        return;
      }
    }
    _scratchBox.setFromObject(obj);
    if (_scratchBox.max.x < -0.015 || _scratchBox.min.x > 0.015) return;
    if (!found) {
      minZ = _scratchBox.min.z;
      maxZ = _scratchBox.max.z;
      found = true;
    } else {
      if (_scratchBox.min.z < minZ) minZ = _scratchBox.min.z;
      if (_scratchBox.max.z > maxZ) maxZ = _scratchBox.max.z;
    }
  });

  return { minZ, maxZ };
}

function buildIron(
  rig: WeaponViewmodelRig,
  anchorY: number,
  anchorZ: number,
  frontPostZ: number,
  accentHex: number,
  compactPistol = false
): THREE.Group {
  const g = new THREE.Group();
  g.name = 'SIGHT_PICTURE';
  const y = anchorY;

  if (compactPistol) {
    // Low-profile combat 3-dot pistol dovetail iron sights (rear notch + slim front blade)
    const earGeo = new THREE.BoxGeometry(0.0052, 0.009, 0.011);
    const earL = new THREE.Mesh(earGeo, PALETTE.steelDark);
    earL.name = 'REAR_EAR_L';
    earL.position.set(-0.0075, y - 0.001, anchorZ);
    const earR = new THREE.Mesh(earGeo, PALETTE.steelDark);
    earR.name = 'REAR_EAR_R';
    earR.position.set(0.0075, y - 0.001, anchorZ);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.0045, 0.013), PALETTE.bluedSteel);
    plate.name = 'SIGHT_PLATE';
    plate.position.set(0, y - 0.0085, anchorZ);
    g.add(earL, earR, plate);

    const zBounds = getWeaponStructuralZBounds(rig.group);
    const clampedFrontZ = Math.max(
      zBounds.minZ + 0.016,
      Math.min(anchorZ - 0.08, frontPostZ)
    );
    const frontSeatY = structuralSeatY(rig.group, clampedFrontZ, 0.030);
    const postBottomY = Math.min(frontSeatY - 0.004, y - 0.008);
    const postH = Math.max(0.007, y - postBottomY);

    const frontBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.011, Math.min(0.008, postH * 0.45), 0.012),
      PALETTE.bluedSteel
    );
    frontBase.name = 'FRONT_SIGHT_BASE';
    frontBase.position.set(0, postBottomY + Math.min(0.008, postH * 0.45) * 0.5, clampedFrontZ);

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.0032, postH, 0.008), PALETTE.steelDark);
    post.name = 'FRONT_POST';
    post.position.set(0, y - 0.0012 - postH * 0.5, clampedFrontZ);

    const dot = new THREE.Mesh(
      new THREE.BoxGeometry(0.0036, 0.0026, 0.0084),
      emissiveMat(accentHex, 1.8)
    );
    dot.name = 'FRONT_GLASS_DOT';
    dot.position.set(0, y - 0.0022, clampedFrontZ);

    g.add(frontBase, post, dot);
    return g;
  }

  // Rear protective U-notch aperture with machined bevel ears & windage adjustment drum
  const earGeo = new THREE.BoxGeometry(0.007, 0.017, 0.018);
  const earL = new THREE.Mesh(earGeo, PALETTE.receiver);
  earL.name = 'REAR_EAR_L';
  earL.position.set(-0.0115, y - 0.001, anchorZ);
  const earR = new THREE.Mesh(earGeo, PALETTE.receiver);
  earR.name = 'REAR_EAR_R';
  earR.position.set(0.0115, y - 0.001, anchorZ);

  const windageDrum = new THREE.Mesh(cylGeoX(0.0046, 0.0046, 0.008), PALETTE.knurledSteel);
  windageDrum.position.set(0.0175, y - 0.012, anchorZ);

  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.008, 0.022), PALETTE.bluedSteel);
  plate.name = 'SIGHT_PLATE';
  plate.position.set(0, y - 0.016, anchorZ);
  g.add(earL, earR, windageDrum, plate);

  // Clamp frontPostZ so it always sits on the weapon's actual barrel/handguard and never floats ahead of the muzzle
  const zBounds = getWeaponStructuralZBounds(rig.group);
  const clampedFrontZ = Math.max(
    zBounds.minZ + 0.028,
    Math.min(anchorZ - 0.09, frontPostZ)
  );

  // Measure the structural barrel/handguard top at clampedFrontZ and anchor the front post + base collar into it
  const frontSeatY = structuralSeatY(rig.group, clampedFrontZ, 0.035);
  const postBottomY = Math.min(frontSeatY - 0.005, y - 0.012);
  const postH = Math.max(0.008, y - postBottomY);

  // Front sight base block / gas-block collar seated directly into the barrel/handguard
  const collarH = Math.max(0.01, Math.min(0.022, postH * 0.55));
  const frontBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.021, collarH, 0.024),
    PALETTE.bluedSteel
  );
  frontBase.name = 'FRONT_SIGHT_BASE';
  frontBase.position.set(0, postBottomY + collarH * 0.5, clampedFrontZ);

  // Protective side wings on the front sight tower
  const wingGeo = new THREE.BoxGeometry(0.0032, 0.013, 0.016);
  const wingL = new THREE.Mesh(wingGeo, PALETTE.receiver);
  wingL.position.set(-0.0088, y - 0.0035, clampedFrontZ);
  const wingR = new THREE.Mesh(wingGeo, PALETTE.receiver);
  wingR.position.set(0.0088, y - 0.0035, clampedFrontZ);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.0036, postH, 0.007), PALETTE.bluedSteel);
  post.name = 'FRONT_POST';
  post.position.set(0, y - 0.0015 - postH * 0.5, clampedFrontZ);

  const dot = new THREE.Mesh(
    new THREE.BoxGeometry(0.0044, 0.003, 0.0086),
    emissiveMat(accentHex, 2.0)
  );
  dot.name = 'FRONT_GLASS_DOT';
  dot.position.set(0, y - 0.003, clampedFrontZ);

  g.add(frontBase, wingL, wingR, post, dot);
  return g;
}

function buildReflex(anchorY: number, anchorZ: number, accentHex: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'SIGHT_PICTURE';
  const y = anchorY;

  // Machined aluminum reflex base with battery housing, knurled brightness dial & QD clamp
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.015, 0.056), PALETTE.receiver);
  plate.name = 'SIGHT_PLATE';
  plate.position.set(0, y - 0.017, anchorZ);

  const batteryCap = new THREE.Mesh(cylGeoX(0.0068, 0.0068, 0.007), PALETTE.knurledSteel);
  batteryCap.position.set(0.022, y - 0.016, anchorZ - 0.006);

  const qdLever = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.009, 0.026), PALETTE.bluedSteel);
  qdLever.position.set(-0.022, y - 0.018, anchorZ + 0.006);

  const emitterDeck = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.006, 0.018), PALETTE.bluedSteel);
  emitterDeck.position.set(0, y - 0.010, anchorZ + 0.014);

  const postGeo = new THREE.BoxGeometry(0.0042, 0.024, 0.016);
  const postL = new THREE.Mesh(postGeo, PALETTE.receiver);
  postL.position.set(-0.0175, y, anchorZ - 0.012);
  const postR = new THREE.Mesh(postGeo, PALETTE.receiver);
  postR.position.set(0.0175, y, anchorZ - 0.012);

  const topArc = new THREE.Mesh(new THREE.BoxGeometry(0.039, 0.0036, 0.016), PALETTE.receiver);
  topArc.position.set(0, y + 0.013, anchorZ - 0.012);

  // Subtle coated glass pane (`opacity <= 0.18` in opticGlassMat) + tiny glowing emitter dot at sight axis.
  const lens = new THREE.Mesh(
    new THREE.BoxGeometry(0.031, 0.022, 0.002),
    opticGlassMat(accentHex)
  );
  lens.name = 'REFLEX_GLASS';
  lens.position.set(0, y, anchorZ - 0.012);

  const dot = new THREE.Mesh(
    new THREE.BoxGeometry(0.0024, 0.0024, 0.003),
    emissiveMat(accentHex, 2.4)
  );
  dot.name = 'RETICLE_GLASS_DOT';
  dot.position.set(0, y, anchorZ - 0.011);

  g.add(plate, batteryCap, qdLever, emitterDeck, postL, postR, topArc, lens, dot);
  return g;
}

function buildHolo(anchorY: number, anchorZ: number, accentHex: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'SIGHT_PICTURE';
  const y = anchorY;

  // EOTech EXPS3-style rugged armored hood with forward battery pod, knurled battery cap & QD throw lever
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.015, 0.070), PALETTE.receiver);
  plate.name = 'SIGHT_PLATE';
  plate.position.set(0, y - 0.017, anchorZ);

  const battPod = new THREE.Mesh(cylGeoX(0.0082, 0.0082, 0.026), PALETTE.bluedSteel);
  battPod.position.set(0.002, y - 0.013, anchorZ - 0.024);
  const battCap = new THREE.Mesh(cylGeoX(0.0086, 0.0086, 0.006), PALETTE.knurledSteel);
  battCap.position.set(0.017, y - 0.013, anchorZ - 0.024);

  const qdLever = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.009, 0.028), PALETTE.knurledSteel);
  qdLever.position.set(-0.025, y - 0.018, anchorZ + 0.008);

  const wallGeo = new THREE.BoxGeometry(0.0048, 0.029, 0.056);
  const wallL = new THREE.Mesh(wallGeo, PALETTE.receiver);
  wallL.position.set(-0.0205, y + 0.001, anchorZ + 0.002);
  const wallR = new THREE.Mesh(wallGeo, PALETTE.receiver);
  wallR.position.set(0.0205, y + 0.001, anchorZ + 0.002);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.0046, 0.056), PALETTE.receiver);
  roof.position.set(0, y + 0.016, anchorZ + 0.002);

  const windageDial = new THREE.Mesh(cylGeoX(0.004, 0.004, 0.005), PALETTE.knurledSteel);
  windageDial.position.set(0.0245, y - 0.004, anchorZ + 0.012);

  const lens = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 0.024, 0.002),
    opticGlassMat(accentHex)
  );
  lens.name = 'HOLO_GLASS';
  lens.position.set(0, y, anchorZ - 0.01);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.0055, 0.0007, 6, 16),
    emissiveMat(accentHex, 2.1)
  );
  ring.name = 'RETICLE_GLASS_RING';
  ring.position.set(0, y, anchorZ - 0.009);

  const dot = new THREE.Mesh(
    new THREE.BoxGeometry(0.0022, 0.0022, 0.0025),
    emissiveMat(accentHex, 2.5)
  );
  dot.name = 'RETICLE_GLASS_DOT';
  dot.position.set(0, y, anchorZ - 0.009);

  g.add(plate, battPod, battCap, qdLever, wallL, wallR, roof, windageDial, lens, ring, dot);
  return g;
}

function installWorkshopMuzzleAttachment(
  rig: WeaponViewmodelRig,
  muzzleKind: MuzzleAttachmentKind,
  accentHex: number
): void {
  const prevMuzzle = rig.group.getObjectByName('WORKSHOP_MUZZLE');
  if (prevMuzzle?.parent) prevMuzzle.parent.remove(prevMuzzle);
  if (muzzleKind === 'factory') return;

  const barrelParent =
    rig.group.getObjectByName('BARREL_ASSEMBLY') ??
    rig.group.getObjectByName('BODY') ??
    rig.group;

  rig.group.updateMatrixWorld(true);
  const muzzleWorld = new THREE.Vector3();
  rig.muzzleFlash.getWorldPosition(muzzleWorld);
  const muzzleLocal = barrelParent.worldToLocal(muzzleWorld.clone());

  const g = new THREE.Group();
  g.name = 'WORKSHOP_MUZZLE';
  g.position.set(0, muzzleLocal.y, muzzleLocal.z + 0.02);

  if (muzzleKind === 'suppressor') {
    const sup = createSuppressor(0.0195, 0.145);
    sup.position.set(0, 0, -0.068);
    g.add(sup);
  } else if (muzzleKind === 'compensator') {
    const brake = createMuzzleBrake(PALETTE.bluedSteel);
    brake.position.set(0, 0, -0.026);
    g.add(brake);
  } else if (muzzleKind === 'flash_hider') {
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.0145, 0.052, 16),
      PALETTE.bluedSteel
    );
    base.rotation.x = Math.PI / 2;
    base.position.set(0, 0, -0.018);
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0155, 0.0155, 0.010, 16),
      PALETTE.knurledSteel
    );
    band.rotation.x = Math.PI / 2;
    band.position.set(0, 0, -0.002);
    // 3-prong birdcage slots around tip
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.0036, 0.0036, 0.024), PALETTE.bluedSteel);
      prong.position.set(Math.cos(ang) * 0.011, Math.sin(ang) * 0.011, -0.036);
      g.add(prong);
    }
    const microPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0152, 0.0152, 0.003, 14),
      emissiveMat(accentHex, 0.65)
    );
    microPin.rotation.x = Math.PI / 2;
    microPin.position.set(0, 0, -0.008);
    g.add(base, band, microPin);
  }

  barrelParent.add(g);
}

/**
 * Ensures any scoped weapon (`magnified` / `sniper`) has a solid physical mounting rail and dual
 * scope rings bridging from the receiver `BODY` top surface right into the scope tube at `x = 0`.
 */
function ensureScopedOpticPhysicalMount(
  rig: WeaponViewmodelRig,
  bodyParent: THREE.Object3D,
  accentHex: number
): number {
  const prevMount = rig.group.getObjectByName('SCOPE_MOUNT_BRIDGE');
  if (prevMount?.parent) prevMount.parent.remove(prevMount);

  rig.group.updateMatrixWorld(true);
  const opticBox = new THREE.Box3();
  let hasOpticMesh = false;
  let tubeCenterY = 0.092;

  rig.group.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
    let inOptic = obj.name === 'OPTIC' || obj.name === 'OPTIC_PART';
    for (let p: THREE.Object3D | null = obj.parent; p; p = p.parent) {
      if (p.name === 'OPTIC') {
        inOptic = true;
        break;
      }
    }
    if (!inOptic) return;
    _scratchBox.setFromObject(obj);
    opticBox.union(_scratchBox);
    hasOpticMesh = true;
  });

  const zCenter = hasOpticMesh
    ? Math.max(-0.12, Math.min(0.04, (opticBox.min.z + opticBox.max.z) * 0.5))
    : -0.02;
  const zSpan = hasOpticMesh
    ? Math.max(0.12, Math.min(0.24, (opticBox.max.z - opticBox.min.z) * 0.7))
    : 0.16;
  const receiverSeatMidY = structuralSeatY(rig.group, zCenter, 0.08);
  tubeCenterY = hasOpticMesh
    ? Math.max(0.068, Math.min(0.11, (opticBox.min.y + opticBox.max.y) * 0.5))
    : Math.max(0.072, receiverSeatMidY + 0.028);

  const ringZFront = zCenter - zSpan * 0.32;
  const ringZRear = zCenter + zSpan * 0.32;
  const receiverSeatFrontY = structuralSeatY(rig.group, ringZFront, 0.045);
  const receiverSeatRearY = structuralSeatY(rig.group, ringZRear, 0.045);
  const bridgeBottomY = Math.min(receiverSeatMidY, receiverSeatFrontY, receiverSeatRearY) - 0.005;
  const bridgeTopY = Math.max(bridgeBottomY + 0.012, tubeCenterY - 0.006);
  const bridgeH = bridgeTopY - bridgeBottomY;

  const mountBridge = new THREE.Group();
  mountBridge.name = 'SCOPE_MOUNT_BRIDGE';

  // Full-length Picatinny / dovetail rail base seated 5mm into the receiver top
  const railH = Math.min(0.014, Math.max(0.008, bridgeH * 0.45));
  const railMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.034, railH, zSpan),
    PALETTE.bluedSteel
  );
  railMesh.name = 'SCOPE_MOUNT_RAIL';
  railMesh.position.set(0, bridgeBottomY + railH * 0.5, zCenter);
  mountBridge.add(railMesh);

  // If upgraded to a magnified/sniper optic in the Workshop and no native scope tube was visible, build one
  if (!hasOpticMesh) {
    const scopeTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, zSpan * 1.05, 16),
      PALETTE.receiver
    );
    scopeTube.name = 'WORKSHOP_SCOPE_TUBE';
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, tubeCenterY, zCenter);
    mountBridge.add(scopeTube);
  }

  // Front and rear machined scope mount rings bridging from the rail into the scope tube + cross-bolts
  const ringGeo = new THREE.BoxGeometry(0.036, bridgeH, 0.022);
  const ringFront = new THREE.Mesh(ringGeo, PALETTE.receiver);
  ringFront.name = 'SCOPE_MOUNT_RING_F';
  ringFront.position.set(0, bridgeBottomY + bridgeH * 0.5, ringZFront);

  const ringRear = new THREE.Mesh(ringGeo, PALETTE.receiver);
  ringRear.name = 'SCOPE_MOUNT_RING_R';
  ringRear.position.set(0, bridgeBottomY + bridgeH * 0.5, ringZRear);

  for (const rz of [ringZFront, ringZRear]) {
    const clampNut = new THREE.Mesh(cylGeoX(0.0042, 0.0042, 0.042), PALETTE.knurledSteel);
    clampNut.position.set(0, bridgeBottomY + railH * 0.6, rz);
    mountBridge.add(clampNut);
  }

  // Illuminated ocular reticle on the rear eyepiece bell for 3D Armory ADS Sight Line preview
  const ocularZ = hasOpticMesh
    ? Math.min(0.16, opticBox.max.z + 0.003)
    : zCenter + zSpan * 0.54;
  const ocularLens = new THREE.Mesh(
    new THREE.BoxGeometry(0.026, 0.026, 0.002),
    opticGlassMat(accentHex)
  );
  ocularLens.name = 'SCOPE_EYEPIECE_GLASS';
  ocularLens.position.set(0, tubeCenterY, ocularZ);

  const crossH = new THREE.Mesh(
    new THREE.BoxGeometry(0.020, 0.0012, 0.0025),
    emissiveMat(accentHex, 2.4)
  );
  crossH.name = 'SCOPE_RETICLE_GLASS_H';
  crossH.position.set(0, tubeCenterY, ocularZ + 0.0005);

  const crossV = new THREE.Mesh(
    new THREE.BoxGeometry(0.0012, 0.020, 0.0025),
    emissiveMat(accentHex, 2.4)
  );
  crossV.name = 'SCOPE_RETICLE_GLASS_V';
  crossV.position.set(0, tubeCenterY, ocularZ + 0.0005);

  mountBridge.add(ringFront, ringRear, ocularLens, crossH, crossV);
  bodyParent.add(mountBridge);

  return tubeCenterY;
}

/**
 * Installs a see-through sight picture on non-scoped weapons and attaches an `ADS_ANCHOR`
 * object to `rig.group` (and `rig.adsAnchor`). Idempotent if called again on the same rig.
 */
export function installSightPicture(rig: WeaponViewmodelRig, weapon: WeaponDefinition): void {
  const optic = getWeaponOptic(weapon);
  const workshopMod = getWeaponWorkshopModification(weapon.id);
  const bodyParent = rig.group.getObjectByName('BODY') ?? rig.group;
  const accentHex = weapon.tracerColor || 0x22d3ee;

  const prevSight = rig.group.getObjectByName('SIGHT_PICTURE');
  if (prevSight?.parent) prevSight.parent.remove(prevSight);
  const prevRiser = rig.group.getObjectByName('SIGHT_RISER');
  if (prevRiser?.parent) prevRiser.parent.remove(prevRiser);
  const prevBridge = rig.group.getObjectByName('SCOPE_MOUNT_BRIDGE');
  if (prevBridge?.parent) prevBridge.parent.remove(prevBridge);
  const prevAnchor = rig.group.getObjectByName('ADS_ANCHOR');
  if (prevAnchor?.parent) prevAnchor.parent.remove(prevAnchor);

  // Restore native OPTIC visibility before applying scoped vs non-scoped rules
  rig.group.traverse((o) => {
    if (o.name === 'OPTIC' || o.name === 'OPTIC_PART') {
      o.visible = true;
    }
  });

  // Install any Workshop muzzle modification
  installWorkshopMuzzleAttachment(rig, workshopMod.muzzleKind, accentHex);

  if (isScopedOptic(optic)) {
    const scopeCenterY = ensureScopedOpticPhysicalMount(rig, bodyParent, accentHex);
    const a = new THREE.Object3D();
    a.name = 'ADS_ANCHOR';
    a.position.set(0, scopeCenterY, 0);
    bodyParent.add(a);
    rig.adsAnchor = a;
    return;
  }

  // Hide the solid `OPTIC` group / `OPTIC_PART` meshes that blocked the camera's sight line in ADS.
  rig.group.traverse((o) => {
    if (o.name === 'OPTIC' || o.name === 'OPTIC_PART') {
      o.visible = false;
    }
  });

  const isCompactPistolIron = weapon.category === 'Pistol' && optic.kind === 'iron';
  const anchorZ = isCompactPistolIron
    ? Math.max(optic.anchorZ ?? 0.032, 0.024)
    : (optic.anchorZ ?? -0.02);

  // Measure both the highest obstacle near anchorZ (for line-of-sight clearance) and the solid
  // structural receiver top surface (so the riser embeds into the receiver with zero air gap).
  const clearanceTop = topSurfaceY(rig.group, anchorZ, 0.05) ?? 0.04;
  const receiverSeatY = structuralSeatY(rig.group, anchorZ, 0.045);

  const lift = isCompactPistolIron ? 0.011 : optic.kind === 'iron' ? 0.02 : 0.025;
  let anchorY = Math.max(clearanceTop, receiverSeatY) + lift;

  // Make sure the sight axis clears any tall rear stock hump or front barrel shroud along the line of sight.
  const behind = topSurfaceY(rig.group, anchorZ + 0.16, 0.14);
  const front = topSurfaceY(rig.group, anchorZ - 0.18, 0.18);
  if (behind !== null) anchorY = Math.max(anchorY, behind + (isCompactPistolIron ? 0.008 : 0.014));
  if (front !== null) anchorY = Math.max(anchorY, front + (isCompactPistolIron ? 0.008 : 0.014));

  const frontPostZ = optic.frontPostZ ?? (isCompactPistolIron ? -0.15 : -0.36);
  const sight =
    optic.kind === 'reflex'
      ? buildReflex(anchorY, anchorZ, accentHex)
      : optic.kind === 'holo'
      ? buildHolo(anchorY, anchorZ, accentHex)
      : buildIron(rig, anchorY, anchorZ, frontPostZ, accentHex, isCompactPistolIron);

  // Parent SIGHT_PICTURE and SIGHT_RISER to BODY so they move coherently with the receiver.
  bodyParent.add(sight);

  // Build a continuous riser + rail clamp from 5mm inside the structural receiver seat up into SIGHT_PLATE.
  const plateBottomY = isCompactPistolIron
    ? anchorY - 0.011
    : optic.kind === 'iron'
      ? anchorY - 0.02
      : anchorY - 0.025;
  const riserBottomY = Math.min(receiverSeatY - 0.005, plateBottomY - 0.004);
  const riserTopY = plateBottomY + 0.003;
  const rh = Math.max(0.005, riserTopY - riserBottomY);

  const riserGroup = new THREE.Group();
  riserGroup.name = 'SIGHT_RISER';

  const riserBlock = new THREE.Mesh(
    new THREE.BoxGeometry(
      isCompactPistolIron ? 0.019 : optic.kind === 'iron' ? 0.028 : 0.036,
      rh,
      isCompactPistolIron ? 0.013 : optic.kind === 'holo' ? 0.064 : optic.kind === 'reflex' ? 0.052 : 0.026
    ),
    MAT.gunmetal
  );
  riserBlock.position.set(0, riserBottomY + rh * 0.5, anchorZ);

  const railClamp = new THREE.Mesh(
    new THREE.BoxGeometry(
      optic.kind === 'iron' ? 0.034 : 0.042,
      Math.min(0.01, rh * 0.5),
      optic.kind === 'holo' ? 0.072 : optic.kind === 'reflex' ? 0.058 : 0.034
    ),
    MAT.steelDark
  );
  railClamp.name = 'SIGHT_RAIL_CLAMP';
  railClamp.position.set(0, riserBottomY + Math.min(0.005, rh * 0.25), anchorZ);

  riserGroup.add(riserBlock, railClamp);
  bodyParent.add(riserGroup);

  const anchor = new THREE.Object3D();
  anchor.name = 'ADS_ANCHOR';
  anchor.position.set(0, anchorY, anchorZ);
  bodyParent.add(anchor);
  rig.adsAnchor = anchor;
}

/**
 * Computes the viewmodelContainer local position that places the weapon's `ADS_ANCHOR`
 * directly on the camera's forward axis `(0, 0, z)` when aiming down sights.
 */
export function computeAdsContainerPosition(
  rig: WeaponViewmodelRig,
  optic: OpticSpec
): { x: number; y: number; z: number } {
  const ax = rig.adsAnchor?.position.x ?? 0;
  const ay = rig.adsAnchor?.position.y ?? 0.075;
  const eyeZ = optic.eyeReliefZ ?? ADS_EYE_Z;
  const scale = rig.viewmodelScale ?? VIEWMODEL_SCALE;
  return {
    x: -ax * scale,
    y: -ay * scale,
    z: eyeZ,
  };
}
