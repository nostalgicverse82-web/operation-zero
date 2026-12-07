import * as THREE from 'three';
import { TeamId } from '../../shared/constants';
import { getWeaponViewmodelScale, WEAPONS, WeaponId } from '../../shared/weapons';
import { createSignatureModel } from './SignatureWeapons';
import { createCatalogueWeaponModel } from './weapons';
import { installSightPicture } from './weaponSights';
import { applyWeaponEnvironment } from './weaponEnvironment';
import {
  applyWeaponSkinToGroup,
  SHARED_SKIN_TRIM_ATTACHMENT_NAME,
  ULTRA_LEGENDARY_ATTACHMENT_NAME,
} from './weaponSkinSystem';
import { buildArticulatedTacticalHand, calibrateWeaponRigHands } from './weaponGripSystem';
import { getSurfaceNormalTexture } from './ultraMaterialsAndTextures';
import { batchStaticGroupByMaterial, batchStaticWeaponAssemblies } from './geometryBatcher';
import {
  createSculptedTacticalPlateGeo,
  createVanguardOperatorMaterials,
  sculptedPelvisGeo,
  sculptedVanguardTorsoGeo,
  sharedBootLugSoleGeo,
  sharedBootUpperGeo as sharedSculptedBootUpperGeo,
  sharedCargoPocketGeo,
  sharedDeltoidPadGeo,
  sharedJpcFrontPlateGeo,
  sharedJpcRearPlateGeo,
  sharedLeftCalfGeo,
  sharedLeftForearmGeo,
  sharedLeftThighGeo,
  sharedLeftUpperArmGeo,
  sharedOpsCoreHelmetShellGeo,
  sharedRightCalfGeo,
  sharedRightForearmGeo,
  sharedRightThighGeo,
  sharedRightUpperArmGeo,
  sharedSculptedKneeCapGeo,
  sharedSculptedMandibleGeo,
} from './vanguardOperatorBuilder';
import {
  createVanguardSkinnedMaterials,
  getVanguardSkinnedGeometries,
  VANGUARD_BONE_WORLD_REST,
} from './vanguardSkinnedAsset';
import {
  createKuroOniSkinnedMaterials,
  getKuroOniSkinnedGeometries,
} from './kuroOniSkinnedAsset';
import {
  ACCESSORY_BONE_WORLD_REST,
  instantiateRemasteredOperatorSkinnedMeshes,
  isRemasteredOperatorChassis,
  REMASTERED_OPERATOR_CHASSIS_LIST,
  type RemasteredOperatorChassis,
  type RemasteredOperatorSkinnedRigParts,
} from './fiveOperatorsSkinnedAssets';
import {
  createOperatorHumanHeadRig,
  type OperatorHumanHeadRig,
} from './operatorHumanFaceRig';
import {
  PALETTE,
  attachCanonicalWeaponSockets,
  emissiveMat,
  opticGlassMat,
  flashCoreMat as sharedFlashCoreMat,
  flashOuterMat as sharedFlashOuterMat,
  octGeo,
  flashConeGeo,
} from './weaponParts';

// Shared PBR Material Palette (Zero per-frame allocations, normal-mapped via PALETTE)
const matGunmetalDark = PALETTE.steel;
const matAnodizedReceiver = PALETTE.receiver;
const matMattePolymer = PALETTE.polymer;
const matBrushedSteel = PALETTE.brushed;
const matGripRubber = PALETTE.rubber;
const matGloveArmor = PALETTE.glove;
const matSleeveFabric = PALETTE.sleeve;
const matBrassShell = PALETTE.brass;
const matShotgunHull = PALETTE.shellHull;

// Shared sculpted anatomical character limb geometries (zero boxy cubes)
const sharedUpperLegGeo = new THREE.CapsuleGeometry(0.086, 0.22, 10, 16);
const sharedLowerLegGeo = new THREE.CylinderGeometry(0.082, 0.064, 0.34, 10);
const sharedBootUpperGeo = new THREE.CylinderGeometry(0.078, 0.092, 0.11, 10);
const sharedBootSoleGeo = new THREE.BoxGeometry(0.165, 0.042, 0.265);
const sharedUpperArmGeo = new THREE.CapsuleGeometry(0.066, 0.19, 10, 14);
const sharedForearmGeo = new THREE.CylinderGeometry(0.066, 0.052, 0.28, 10);
const sharedHandGeo = new THREE.SphereGeometry(0.062, 12, 10);
const sharedNeckGeo = new THREE.CylinderGeometry(0.086, 0.105, 0.14, 12);
const sharedPouchGeo = new THREE.CylinderGeometry(0.046, 0.046, 0.135, 6);
const sharedHolsterGeo = new THREE.CylinderGeometry(0.052, 0.042, 0.21, 8);

export interface WeaponViewmodelRig {
  group: THREE.Group;
  /** Eye-line point (weapon local space) the camera aligns to while aiming down sights. Set by installSightPicture. */
  adsAnchor?: THREE.Object3D;
  /** Normalized per-archetype viewmodel scale for first-person container. */
  viewmodelScale?: number;
  muzzleFlash: THREE.Group;
  magazineMesh: THREE.Object3D;
  boltOrPumpMesh: THREE.Object3D;
  leftHandGroup: THREE.Group;
  baseMagPos: THREE.Vector3;
  baseBoltPos: THREE.Vector3;
  baseLeftHandPos: THREE.Vector3;
}

/**
 * Builds a high-detail, multi-part procedural first-person weapon viewmodel
 * across all 6 weapon archetypes (Rifles, SMGs, Snipers, Shotguns, Pistols, Experimental Energy).
 * Includes articulated first-person tactical hands/sleeves and movable magazine & bolt/slide/pump parts.
 */
function createWeaponModelRaw(weaponId: WeaponId): WeaponViewmodelRig {
  // Signature weapons use dedicated original builders; first-batch catalogue weapons use dedicated builders.
  const signature = createSignatureModel(weaponId);
  if (signature) return signature;
  const catalogueModel = createCatalogueWeaponModel(weaponId);
  if (catalogueModel) return catalogueModel;

  const group = new THREE.Group();
  group.name = `weapon_${weaponId}`;

  const wDef = WEAPONS[weaponId] || WEAPONS.assault_rifle;
  const arch = wDef.archetype || 'assault_rifle';
  const accentHex = wDef.tracerColor || 0x06b6d4;

  const matEmissiveAccent = emissiveMat(accentHex, 1.65);
  const matOpticGlass = opticGlassMat(accentHex);

  let magazineMesh: THREE.Object3D = new THREE.Group();
  let boltOrPumpMesh: THREE.Object3D = new THREE.Group();

  if (arch === 'pistol') {
    // === TACTICAL PISTOL / SIDEARM VIEWMODEL ===
    const lowerFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.036, 0.22),
      matMattePolymer
    );
    lowerFrame.position.set(0, -0.008, -0.04);
    group.add(lowerFrame);

    // Reciprocating Top Slide
    const slideGroup = new THREE.Group();
    slideGroup.position.set(0, 0.024, -0.04);
    const slideBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.046, 0.038, 0.23),
      wDef.bodyDamage >= 45 ? matBrushedSteel : matAnodizedReceiver
    );
    const frontSight = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.012, 0.014),
      matEmissiveAccent
    );
    frontSight.position.set(0, 0.022, -0.1);
    const rearSightL = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.012, 0.014),
      matGunmetalDark
    );
    rearSightL.position.set(-0.012, 0.022, 0.095);
    const rearSightR = rearSightL.clone();
    rearSightR.position.x = 0.012;
    slideGroup.add(slideBody, frontSight, rearSightL, rearSightR);
    group.add(slideGroup);
    boltOrPumpMesh = slideGroup;

    // Barrel + Optional Suppressor
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01, 0.01, 0.24, 10),
      matBrushedSteel
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.055);
    group.add(barrel);

    if (wDef.suppressed) {
      const can = new THREE.Mesh(
        new THREE.CylinderGeometry(0.019, 0.019, 0.16, 12),
        matGunmetalDark
      );
      can.rotation.x = Math.PI / 2;
      can.position.set(0, 0.02, -0.23);
      group.add(can);
    }

    // Pistol Grip & Detachable Magazine inside grip
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.058), matGripRubber);
    grip.position.set(0, -0.075, 0.035);
    grip.rotation.x = -0.24;
    group.add(grip);

    const magGroup = new THREE.Group();
    magGroup.position.set(0, -0.085, 0.038);
    magGroup.rotation.x = -0.24;
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.13, 0.046), matGunmetalDark);
    const magBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.044, 0.018, 0.056),
      matEmissiveAccent
    );
    magBase.position.set(0, -0.068, 0);
    magGroup.add(magBody, magBase);
    group.add(magGroup);
    magazineMesh = magGroup;
  } else if (arch === 'experimental') {
    // === EXPERIMENTAL DIRECTED-ENERGY / PLASMA WEAPON VIEWMODEL ===
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.076, 0.44),
      matAnodizedReceiver
    );
    chassis.position.set(0, 0.012, -0.04);
    group.add(chassis);

    // Dual Magnetic Accelerator Rails & Glowing Plasma Core
    const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.024, 0.38), matGunmetalDark);
    railTop.position.set(0, 0.038, -0.36);
    const railBot = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.024, 0.36), matMattePolymer);
    railBot.position.set(0, -0.018, -0.35);
    const plasmaCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.42, 12),
      matEmissiveAccent
    );
    plasmaCore.rotation.x = Math.PI / 2;
    plasmaCore.position.set(0, 0.01, -0.35);
    group.add(railTop, railBot, plasmaCore);

    // Energy Cell Battery Magazine
    const cellGroup = new THREE.Group();
    cellGroup.position.set(0, -0.1, -0.12);
    const cellHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.14, 0.088),
      matGunmetalDark
    );
    const cellGlow = new THREE.Mesh(
      new THREE.BoxGeometry(0.052, 0.09, 0.042),
      matEmissiveAccent
    );
    cellGroup.add(cellHousing, cellGlow);
    group.add(cellGroup);
    magazineMesh = cellGroup;

    // Reciprocating Cooling Vent Slider
    const ventSlider = new THREE.Mesh(
      new THREE.BoxGeometry(0.074, 0.026, 0.11),
      matBrushedSteel
    );
    ventSlider.position.set(0, 0.022, -0.06);
    group.add(ventSlider);
    boltOrPumpMesh = ventSlider;

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.13, 0.062), matGripRubber);
    grip.position.set(0, -0.092, 0.1);
    grip.rotation.x = -0.26;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.095, 0.22), matMattePolymer);
    stock.position.set(0, -0.008, 0.26);
    group.add(grip, stock);

    // Top Picatinny Rail & Dual Optic Mount Rings seated flush on chassis top (y = 0.050)
    const expRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.014, 0.34),
      matGunmetalDark
    );
    expRail.position.set(0, 0.052, -0.04);
    group.add(expRail);

    // Holo or Scoped Optic with physical mount rings
    const opticGroup = new THREE.Group();
    opticGroup.name = 'OPTIC';
    const mountRingF = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.032, 0.024),
      matGunmetalDark
    );
    mountRingF.position.set(0, 0.064, wDef.hasScope ? -0.1 : -0.06);
    const mountRingR = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.032, 0.024),
      matGunmetalDark
    );
    mountRingR.position.set(0, 0.064, wDef.hasScope ? 0.02 : -0.02);
    const optic = new THREE.Mesh(
      new THREE.BoxGeometry(0.046, 0.036, wDef.hasScope ? 0.22 : 0.09),
      matOpticGlass
    );
    optic.position.set(0, 0.075, -0.04);
    optic.name = 'OPTIC_PART';
    opticGroup.add(mountRingF, mountRingR, optic);
    group.add(opticGroup);
  } else if (arch === 'assault_rifle') {
    // === VX-47 PULSE RIFLE ===
    // 1. Upper & Lower Receiver Split
    const upperReceiver = new THREE.Mesh(
      new THREE.BoxGeometry(0.066, 0.062, 0.41),
      matAnodizedReceiver
    );
    upperReceiver.position.set(0, 0.018, -0.01);
    group.add(upperReceiver);

    const lowerReceiver = new THREE.Mesh(
      new THREE.BoxGeometry(0.062, 0.048, 0.34),
      matGunmetalDark
    );
    lowerReceiver.position.set(0, -0.032, 0.01);
    group.add(lowerReceiver);

    // Top Picatinny Rail
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.012, 0.56), matGunmetalDark);
    topRail.position.set(0, 0.053, -0.11);
    group.add(topRail);

    // 2. Vented M-LOK Handguard Shroud
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.074, 0.3), matMattePolymer);
    handguard.position.set(0, 0.008, -0.33);
    group.add(handguard);

    const handguardUnderRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.012, 0.24),
      matGunmetalDark
    );
    handguardUnderRail.position.set(0, -0.034, -0.33);
    group.add(handguardUnderRail);

    // 3. Fluted Barrel & Gas Block
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.015, 0.38, 12),
      matBrushedSteel
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.014, -0.5);
    group.add(barrel);

    const gasBlock = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.042, 0.045), matGunmetalDark);
    gasBlock.position.set(0, 0.022, -0.49);
    group.add(gasBlock);

    // 4. 3-Prong Muzzle Compensator
    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.021, 0.018, 0.072, 8),
      matGunmetalDark
    );
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.014, -0.68);
    group.add(muzzle);

    // 5. Detachable Curved Polymer Magazine with Ammo Window
    const magGroup = new THREE.Group();
    magGroup.position.set(0, -0.125, -0.095);
    magGroup.rotation.x = 0.22;
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.195, 0.082), matMattePolymer);
    const magFloorplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.048, 0.022, 0.088),
      matGripRubber
    );
    magFloorplate.position.set(0, -0.098, 0);
    const magWindow = new THREE.Mesh(
      new THREE.BoxGeometry(0.046, 0.11, 0.016),
      matEmissiveAccent
    );
    magWindow.position.set(0, 0.01, -0.01);
    magGroup.add(magBody, magFloorplate, magWindow);
    group.add(magGroup);
    magazineMesh = magGroup;

    // 6. Reciprocating Bolt Carrier & Side Charge Handle
    const boltGroup = new THREE.Group();
    boltGroup.position.set(0.034, 0.022, -0.05);
    const ejectionPort = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.024, 0.085),
      matBrushedSteel
    );
    const chargeKnob = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.012, 0.018),
      matGunmetalDark
    );
    chargeKnob.position.set(0.012, 0, -0.03);
    boltGroup.add(ejectionPort, chargeKnob);
    group.add(boltGroup);
    boltOrPumpMesh = boltGroup;

    // 7. Ergonomic Pistol Grip & Trigger Guard
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.135, 0.064), matGripRubber);
    grip.position.set(0, -0.098, 0.11);
    grip.rotation.x = -0.28;
    group.add(grip);

    const triggerGuard = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.012, 0.068),
      matGunmetalDark
    );
    triggerGuard.position.set(0, -0.065, 0.05);
    group.add(triggerGuard);

    // 8. Skeletonized Tactical Stock & Cheek Rest
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.098, 0.22), matMattePolymer);
    stock.position.set(0, -0.006, 0.27);
    group.add(stock);

    const buttPad = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.118, 0.028), matGripRubber);
    buttPad.position.set(0, -0.012, 0.385);
    group.add(buttPad);

    // 9. Holographic Reflex Sight (Hood + Base + Glass Lens + Reticle Dot)
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.092), matGunmetalDark);
    opticBase.position.set(0, 0.064, -0.03);
    const opticHoodL = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.042, 0.078), matGunmetalDark);
    opticHoodL.position.set(-0.023, 0.088, -0.03);
    const opticHoodR = opticHoodL.clone();
    opticHoodR.position.x = 0.023;
    const opticTop = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.007, 0.078), matGunmetalDark);
    opticTop.position.set(0, 0.108, -0.03);
    const opticLens = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.032, 0.006), matOpticGlass);
    opticLens.position.set(0, 0.086, -0.045);
    for (const part of [opticBase, opticHoodL, opticHoodR, opticTop, opticLens]) part.name = 'OPTIC_PART';
    group.add(opticBase, opticHoodL, opticHoodR, opticTop, opticLens);

    // 10. Restrained Pulse Telemetry Strip
    const trimL = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.009, 0.28), matEmissiveAccent);
    trimL.position.set(-0.034, 0.016, -0.16);
    const trimR = trimL.clone();
    trimR.position.x = 0.034;
    group.add(trimL, trimR);
  } else if (arch === 'smg') {
    // === K9-VECTOR SMG & SUBMACHINE ARCHETYPE ===
    // 1. Compact Upper Receiver & Downward Recoil Vector Housing
    const upperBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.062, 0.068, 0.3),
      matAnodizedReceiver
    );
    upperBody.position.set(0, 0.022, -0.02);
    group.add(upperBody);

    const vectorWell = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.135, 0.115), matMattePolymer);
    vectorWell.position.set(0, -0.032, -0.16);
    vectorWell.rotation.x = 0.14;
    group.add(vectorWell);

    // 2. Short Shrouded Barrel & Integrated Octagonal Compensator
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.013, 0.16, 10),
      matBrushedSteel
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.018, -0.25);
    group.add(barrel);

    const suppressor = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.052, wDef.suppressed ? 0.18 : 0.11),
      matGunmetalDark
    );
    suppressor.position.set(0, 0.016, wDef.suppressed ? -0.35 : -0.32);
    group.add(suppressor);

    // 3. Forward Vertical Tactical Grip
    const vertGrip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.095, 0.038), matGripRubber);
    vertGrip.position.set(0, -0.075, -0.24);
    group.add(vertGrip);

    // 4. Extended Forward-Angled Stick Magazine
    const magGroup = new THREE.Group();
    magGroup.position.set(0, -0.145, -0.155);
    magGroup.rotation.x = 0.3;
    const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.23, 0.048), matGunmetalDark);
    const magPad = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.025, 0.054), matGripRubber);
    magPad.position.set(0, -0.11, 0);
    const magAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.14, 0.01),
      matEmissiveAccent
    );
    magGroup.add(magBody, magPad, magAccent);
    group.add(magGroup);
    magazineMesh = magGroup;

    // 5. Side Folding Charging Slider
    const boltSlider = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.016, 0.055), matBrushedSteel);
    boltSlider.position.set(-0.036, 0.028, -0.12);
    group.add(boltSlider);
    boltOrPumpMesh = boltSlider;

    // 6. Pistol Grip & Connected Upper Bridge
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.125, 0.058), matGripRubber);
    grip.position.set(0, -0.072, 0.065);
    grip.rotation.x = -0.2;
    group.add(grip);

    // 7. Folding Skeleton Stock
    const stockStrutTop = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.022, 0.19),
      matBrushedSteel
    );
    stockStrutTop.position.set(0, 0.028, 0.21);
    const stockStrutBot = new THREE.Mesh(
      new THREE.BoxGeometry(0.026, 0.018, 0.18),
      matGunmetalDark
    );
    stockStrutBot.position.set(0, -0.012, 0.21);
    stockStrutBot.rotation.x = 0.16;
    const stockButt = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.095, 0.024), matGripRubber);
    stockButt.position.set(0, 0.005, 0.305);
    group.add(stockStrutTop, stockStrutBot, stockButt);

    // 8. Micro Red-Dot Reflex Sight
    const reflexBase = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.018, 0.065), matGunmetalDark);
    reflexBase.position.set(0, 0.064, -0.02);
    const reflexLens = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.028, 0.006), matOpticGlass);
    reflexLens.position.set(0, 0.082, -0.042);
    reflexBase.name = 'OPTIC_PART';
    reflexLens.name = 'OPTIC_PART';
    group.add(reflexBase, reflexLens);

    // 9. Vector Accent Line
    const neonBar = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.008, 0.2), matEmissiveAccent);
    neonBar.position.set(0, 0.028, -0.06);
    group.add(neonBar);
  } else if (arch === 'sniper_rifle') {
    // === SR-90 RAIL LANCE SNIPER RIFLE & MARKSMAN ARCHETYPE ===
    // 1. Machined Alloy Precision Chassis
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.088, 0.54),
      matAnodizedReceiver
    );
    chassis.position.set(0, 0.005, 0);
    group.add(chassis);

    // 2. 68cm Heavy Fluted Free-Float Barrel
    const longBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.021, 0.72, 12),
      matBrushedSteel
    );
    longBarrel.rotation.x = Math.PI / 2;
    longBarrel.position.set(0, 0.02, -0.58);
    group.add(longBarrel);

    // 3. Electromagnetic Rail Shroud & Folded Bipod Legs
    const railShroud = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.056, 0.48), matMattePolymer);
    railShroud.position.set(0, 0.014, -0.45);
    group.add(railShroud);

    const bipodLegL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8),
      matGunmetalDark
    );
    bipodLegL.rotation.x = Math.PI / 2;
    bipodLegL.position.set(-0.036, -0.024, -0.54);
    const bipodLegR = bipodLegL.clone();
    bipodLegR.position.x = 0.036;
    group.add(bipodLegL, bipodLegR);

    // 4. Dual-Baffle Arrowhead Muzzle Brake (or Heavy Suppressor)
    const muzzleBrake = new THREE.Mesh(
      new THREE.BoxGeometry(0.054, 0.044, wDef.suppressed ? 0.16 : 0.095),
      matGunmetalDark
    );
    muzzleBrake.position.set(0, 0.02, wDef.suppressed ? -0.97 : -0.94);
    group.add(muzzleBrake);

    // 5. High-Power Variable Telescopic Scope (Cantilever Rings + Tube + Objective Bell + Turrets)
    const ringF = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.048, 0.024), matGunmetalDark);
    ringF.position.set(0, 0.072, -0.13);
    const ringR = ringF.clone();
    ringR.position.z = 0.01;
    group.add(ringF, ringR);

    const scopeTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.019, 0.3, 14),
      matGunmetalDark
    );
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.098, -0.06);
    group.add(scopeTube);

    const scopeFrontBell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.021, 0.085, 14),
      matGunmetalDark
    );
    scopeFrontBell.rotation.x = Math.PI / 2;
    scopeFrontBell.position.set(0, 0.098, -0.23);
    group.add(scopeFrontBell);

    const scopeRearBell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.02, 0.055, 14),
      matGunmetalDark
    );
    scopeRearBell.rotation.x = Math.PI / 2;
    scopeRearBell.position.set(0, 0.098, 0.075);
    group.add(scopeRearBell);

    const elevationTurret = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.024, 10),
      matBrushedSteel
    );
    elevationTurret.position.set(0, 0.122, -0.06);
    group.add(elevationTurret);

    const scopeLens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 14), matOpticGlass);
    scopeLens.position.set(0, 0.098, 0.104);
    for (const part of [
      ringF,
      ringR,
      scopeTube,
      scopeFrontBell,
      scopeRearBell,
      elevationTurret,
      scopeLens,
    ]) {
      part.name = 'OPTIC_PART';
    }
    group.add(scopeLens);

    // 6. Heavy Box Magazine
    const magGroup = new THREE.Group();
    magGroup.position.set(0, -0.088, -0.085);
    const heavyMag = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.135, 0.125), matBrushedSteel);
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.024, 0.132), matGripRubber);
    magBase.position.set(0, -0.068, 0);
    magGroup.add(heavyMag, magBase);
    group.add(magGroup);
    magazineMesh = magGroup;

    // 7. Reciprocating Bolt Handle
    const boltHandle = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.045), matBrushedSteel);
    boltHandle.position.set(0.042, 0.022, 0.05);
    group.add(boltHandle);
    boltOrPumpMesh = boltHandle;

    // 8. Adjustable Precision Stock & Cheek Rest
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.105, 0.28), matMattePolymer);
    stock.position.set(0, -0.012, 0.34);
    const cheekRest = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.036, 0.16), matGripRubber);
    cheekRest.position.set(0, 0.046, 0.31);
    group.add(stock, cheekRest);

    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.135, 0.065), matGripRubber);
    grip.position.set(0, -0.098, 0.14);
    grip.rotation.x = -0.24;
    group.add(grip);

    // 9. Electromagnetic Capacitor Coils
    const railGlow = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.01, 0.42), matEmissiveAccent);
    railGlow.position.set(0, 0.018, -0.45);
    group.add(railGlow);
  } else {
    // === SG-12 BREACHER SHOTGUN ARCHETYPE ===
    // 1. Wide Reinforced Combat Receiver
    const receiver = new THREE.Mesh(
      new THREE.BoxGeometry(0.078, 0.102, 0.39),
      matAnodizedReceiver
    );
    group.add(receiver);

    // 2. Heavy Smoothbore Upper Barrel & Muzzle Breacher Standoff
    const upperBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.019, 0.019, 0.48, 12),
      matBrushedSteel
    );
    upperBarrel.rotation.x = Math.PI / 2;
    upperBarrel.position.set(0, 0.028, -0.42);
    group.add(upperBarrel);

    const breacherChoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.023, 0.021, 0.06, 8),
      matGunmetalDark
    );
    breacherChoke.rotation.x = Math.PI / 2;
    breacherChoke.position.set(0, 0.028, -0.66);
    group.add(breacherChoke);

    // 3. Under-Barrel Tubular Magazine
    const lowerMagTube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.017, 0.44, 12),
      matGunmetalDark
    );
    lowerMagTube.rotation.x = Math.PI / 2;
    lowerMagTube.position.set(0, -0.014, -0.4);
    group.add(lowerMagTube);

    // 4. Perforated Top Heat Shield & Ghost-Ring Sight
    const heatShield = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.014, 0.38), matMattePolymer);
    heatShield.position.set(0, 0.052, -0.36);
    const ghostRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.016, 0.0035, 8, 16),
      matGunmetalDark
    );
    ghostRing.position.set(0, 0.068, 0.08);
    const frontPost = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.022, 0.012),
      matEmissiveAccent
    );
    frontPost.position.set(0, 0.058, -0.62);
    group.add(heatShield, ghostRing, frontPost);

    // 5. Reciprocating Ribbed Pump Fore-End
    const pumpForend = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.06, 0.22), matGripRubber);
    pumpForend.position.set(0, -0.018, -0.33);
    group.add(pumpForend);
    boltOrPumpMesh = pumpForend;

    // 6. Side Shell-Carrier Saddle (4 visible 12-gauge shells with brass bases)
    const saddleGroup = new THREE.Group();
    saddleGroup.position.set(-0.042, 0.005, -0.04);
    const saddlePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.008, 0.068, 0.16),
      matMattePolymer
    );
    saddleGroup.add(saddlePlate);
    for (let s = 0; s < 4; s++) {
      const zOff = -0.052 + s * 0.035;
      const hull = new THREE.Mesh(
        new THREE.CylinderGeometry(0.01, 0.01, 0.048, 8),
        matShotgunHull
      );
      hull.position.set(-0.008, 0.006, zOff);
      const brass = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0105, 0.0105, 0.016, 8),
        matBrassShell
      );
      brass.position.set(-0.008, -0.022, zOff);
      saddleGroup.add(hull, brass);
    }
    group.add(saddleGroup);
    magazineMesh = saddleGroup;

    // 7. Pistol Grip & Shock-Absorbing Stock
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.135, 0.068), matGripRubber);
    grip.position.set(0, -0.098, 0.11);
    grip.rotation.x = -0.3;
    group.add(grip);

    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.24), matMattePolymer);
    stock.position.set(0, -0.015, 0.27);
    group.add(stock);

    const accentStrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.082, 0.01, 0.24),
      matEmissiveAccent
    );
    accentStrip.position.set(0, 0.014, -0.04);
    group.add(accentStrip);
  }

  // === ARTICULATED 5-FINGER FIRST-PERSON HANDS & TACTICAL SLEEVES ===
  const rightHandGroup = buildArticulatedTacticalHand(
    'right',
    new THREE.Vector3(0.008, -0.074, arch === 'pistol' ? 0.04 : 0.095),
    accentHex,
    arch === 'pistol' ? 'pistol_two_hand_cup' : 'c_clamp_handguard',
    true
  );
  group.add(rightHandGroup);

  const leftForendZ =
    arch === 'pistol' ? 0.02 : arch === 'smg' ? -0.22 : arch === 'experimental' ? -0.24 : -0.28;
  const leftHandGroup = buildArticulatedTacticalHand(
    'left',
    new THREE.Vector3(
      arch === 'pistol' ? -0.014 : -0.008,
      arch === 'pistol' ? -0.068 : -0.028,
      leftForendZ
    ),
    accentHex,
    arch === 'pistol'
      ? 'pistol_two_hand_cup'
      : arch === 'smg'
      ? 'vertical_foregrip'
      : arch === 'shotgun'
      ? 'pump_forend'
      : 'c_clamp_handguard',
    true
  );
  group.add(leftHandGroup);

  // === WEAPON-SPECIFIC MUZZLE FLASH ===
  const muzzleFlash = new THREE.Group();
  muzzleFlash.name = 'MUZZLE_EFFECT_ORIGIN';
  const flashCoreMat = sharedFlashCoreMat;
  const flashOuterMat = sharedFlashOuterMat(accentHex);

  const coreScale =
    arch === 'shotgun'
      ? 0.095
      : arch === 'sniper_rifle'
      ? 0.085
      : arch === 'experimental'
      ? 0.078
      : arch === 'pistol'
      ? 0.042
      : 0.058;
  const flashCore = new THREE.Mesh(octGeo(coreScale), flashCoreMat);
  const flashPlume = new THREE.Mesh(flashConeGeo(coreScale), flashOuterMat);
  flashPlume.rotation.x = -Math.PI / 2;
  flashPlume.position.z = -coreScale * 1.4;
  muzzleFlash.add(flashCore, flashPlume);

  const muzzleZ =
    arch === 'sniper_rifle'
      ? -0.99
      : arch === 'assault_rifle'
      ? -0.73
      : arch === 'shotgun'
      ? -0.7
      : arch === 'experimental'
      ? -0.62
      : arch === 'pistol'
      ? wDef.suppressed
        ? -0.34
        : -0.24
      : -0.39;
  muzzleFlash.position.set(0, 0.02, muzzleZ);
  muzzleFlash.visible = false;
  group.add(muzzleFlash);

  attachCanonicalWeaponSockets(group, weaponId, muzzleFlash, magazineMesh);

  return {
    group,
    muzzleFlash,
    magazineMesh,
    boltOrPumpMesh,
    leftHandGroup,
    baseMagPos: magazineMesh.position.clone(),
    baseBoltPos: boltOrPumpMesh.position.clone(),
    baseLeftHandPos: leftHandGroup.position.clone(),
  };
}

// Shared procedural micro-detail carbon/ballistic weave bump texture (works in both Browser WebGL & Node tests)
const sharedArmorMicroBumpTex = (() => {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const weave = ((x + y) % 4 < 2 ? 18 : -18) + (x % 8 === 0 || y % 8 === 0 ? -24 : 8);
      const hex = ((x ^ y) % 6 === 0) ? 14 : 0;
      const val = Math.max(0, Math.min(255, 128 + weave + hex));
      data[idx] = val;
      data[idx + 1] = val;
      data[idx + 2] = val;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.needsUpdate = true;
  return tex;
})();

const sharedHazardStripeTex = (() => {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const band = ((x + y) >> 4) & 1;
      if (band === 0) {
        data[idx] = 245;
        data[idx + 1] = 158;
        data[idx + 2] = 11;
      } else {
        data[idx] = 28;
        data[idx + 1] = 25;
        data[idx + 2] = 23;
      }
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
})();

// Shared panoramic reflective ballistic visor gradient texture (warm gold/amber horizon reflection -> smoked obsidian base)
const sharedVisorGradientTex = (() => {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / (size - 1); // 0 = bottom, 1 = top
    for (let x = 0; x < size; x++) {
      const u = x / (size - 1);
      const centerBoost = Math.max(0, 1 - Math.abs(u - 0.5) * 1.65);
      const horizonBand = Math.exp(-Math.pow((v - 0.62) / 0.16, 2));
      const upperGold = Math.max(0, Math.min(1, (v - 0.25) / 0.65));
      const diagonalGlint = Math.exp(-Math.pow((u * 0.7 + v * 0.5 - 0.64) / 0.075, 2)) * 0.55;
      const r = Math.min(
        255,
        Math.round(28 + upperGold * 185 + horizonBand * 52 + diagonalGlint * 95 + centerBoost * 24)
      );
      const g = Math.min(
        255,
        Math.round(20 + upperGold * 118 + horizonBand * 42 + diagonalGlint * 82 + centerBoost * 16)
      );
      const b = Math.min(
        255,
        Math.round(16 + upperGold * 24 + horizonBand * 18 + diagonalGlint * 58)
      );
      const idx = (y * size + x) * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
})();

// Shared anatomical human torso LatheGeometry (lean athletic V-taper: trim waist, sculpted chest, natural shoulders)
const sharedAnatomicalTorsoGeo = (() => {
  const pts = [
    new THREE.Vector2(0.052, 0.71),
    new THREE.Vector2(0.142, 0.75),
    new THREE.Vector2(0.148, 0.82),
    new THREE.Vector2(0.128, 0.91),
    new THREE.Vector2(0.138, 1.01),
    new THREE.Vector2(0.156, 1.12),
    new THREE.Vector2(0.168, 1.24),
    new THREE.Vector2(0.172, 1.32),
    new THREE.Vector2(0.144, 1.39),
    new THREE.Vector2(0.074, 1.43),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.scale(1.02, 1.0, 0.68);
  geo.computeVertexNormals();
  return geo;
})();

// Shared muscular thigh LatheGeometry (origin at hip joint y=0, tapering naturally to knee y=-0.36)
const sharedAnatomicalThighGeo = (() => {
  const pts = [
    new THREE.Vector2(0.044, 0.02),
    new THREE.Vector2(0.088, -0.02),
    new THREE.Vector2(0.094, -0.1),
    new THREE.Vector2(0.09, -0.18),
    new THREE.Vector2(0.082, -0.26),
    new THREE.Vector2(0.072, -0.33),
    new THREE.Vector2(0.062, -0.365),
  ];
  const geo = new THREE.LatheGeometry(pts, 22);
  geo.scale(0.98, 1.0, 1.06);
  geo.computeVertexNormals();
  return geo;
})();

// Shared anatomical calf & shin LatheGeometry (origin at knee y=0, gastrocnemius curve to ankle y=-0.31)
const sharedAnatomicalCalfGeo = (() => {
  const pts = [
    new THREE.Vector2(0.062, 0.01),
    new THREE.Vector2(0.072, -0.05),
    new THREE.Vector2(0.078, -0.11),
    new THREE.Vector2(0.07, -0.18),
    new THREE.Vector2(0.058, -0.25),
    new THREE.Vector2(0.052, -0.31),
    new THREE.Vector2(0.056, -0.335),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(0.95, 1.0, 1.05);
  geo.computeVertexNormals();
  return geo;
})();

/**
 * Generates a true 3D compound-curved, beveled armor shell with smooth specular vertex normals.
 * Unlike flat 2D ExtrudeGeometry (which has a flat front normal and looks like a cardboard cutout),
 * this sculpts a subdivided 3D mesh with parabolic X/Y wrap curvature (+Z bend) and 3D edge bevels.
 */
function createCurvedSculptedPlateGeo(opts: {
  widthTop: number;
  widthMid: number;
  widthBot: number;
  height: number;
  thickness: number;
  curveX: number;
  curveY: number;
  cornerCut?: number;
  archBot?: number;
  segsX?: number;
  segsY?: number;
}): THREE.BufferGeometry {
  const segsX = opts.segsX ?? 18;
  const segsY = opts.segsY ?? 18;
  const geo = new THREE.BoxGeometry(1, 1, opts.thickness, segsX, segsY, 3);
  const pos = geo.attributes.position;
  const cornerCut = opts.cornerCut ?? 0.18;
  const archBot = opts.archBot ?? 0;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i); // -0.5 .. +0.5
    const uy = pos.getY(i); // -0.5 .. +0.5
    const uz = pos.getZ(i); // -thickness/2 .. +thickness/2

    const nx = ux * 2; // -1 .. +1
    const ny = uy * 2; // -1 .. +1

    // Vertical width interpolation (top -> mid -> bottom)
    const halfW =
      ny >= 0
        ? THREE.MathUtils.lerp(opts.widthMid * 0.5, opts.widthTop * 0.5, ny)
        : THREE.MathUtils.lerp(opts.widthMid * 0.5, opts.widthBot * 0.5, -ny);

    // Smooth octagonal/hexagonal corner rounding
    const absX = Math.abs(nx);
    const absY = Math.abs(ny);
    const cornerOverlap = Math.max(0, absX + absY - (2 - cornerCut * 2));
    const cornerScale = 1 - cornerOverlap * 0.28;

    const x = nx * halfW * cornerScale;
    let y = ny * (opts.height * 0.5) * cornerScale;
    if (archBot !== 0 && ny < 0) {
      y += (1 - nx * nx) * archBot * (-ny);
    }

    // 3D edge beveling so outer perimeter tapers smoothly
    const radialEdge = Math.min(1, Math.hypot(nx * 0.88, ny * 0.88));
    const bevelFactor = 1 - Math.pow(Math.max(0, (radialEdge - 0.68) / 0.32), 1.6) * 0.58;

    // Compound parabolic wrap curvature (+Z bends back around the body, -Z is forward apex)
    const bendZ = nx * nx * opts.curveX + ny * ny * opts.curveY;
    // Slight dome bulge on the front (-Z) face for rich specular roll
    const frontBulge = uz < 0 ? -(1 - radialEdge * radialEdge) * opts.thickness * 0.28 : 0;
    const z = uz * bevelFactor + bendZ + frontBulge;

    pos.setXYZ(i, x, y, z);
  }

  geo.computeVertexNormals();
  return geo;
}

// Helper for upward-pointing 3D domed equilateral triangle emblem (Apex strictly at +Y)
function createUpwardTriangleGeo(radius: number, depth: number, bevel: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, radius); // Top apex pointing UP (+Y)
  shape.lineTo(-radius * 0.9, -radius * 0.68); // Bottom-left
  shape.lineTo(radius * 0.9, -radius * 0.68); // Bottom-right
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 3,
  });
  geo.center();
  geo.computeVertexNormals();
  return geo;
}

const sharedUpwardTriangleOuterGeo = createUpwardTriangleGeo(0.044, 0.014, 0.004);
const sharedUpwardTriangleDarkGeo = createUpwardTriangleGeo(0.032, 0.016, 0.002);
const sharedUpwardTriangleGlowGeo = createUpwardTriangleGeo(0.02, 0.018, 0.001);
const sharedUpwardTriangleCoreGeo = createUpwardTriangleGeo(0.01, 0.02, 0);

// 3D Compound-Curved Tactical Sternum/Chest Plate Carrier Shell
const sharedBeveledChestPlateGeo = createCurvedSculptedPlateGeo({
  widthTop: 0.145,
  widthMid: 0.255,
  widthBot: 0.185,
  height: 0.235,
  thickness: 0.028,
  curveX: 0.036,
  curveY: 0.018,
  cornerCut: 0.24,
});

// 3D Compound-Curved Anatomical Pectoral Plate
const sharedCurvedPecPlateGeo = createCurvedSculptedPlateGeo({
  widthTop: 0.095,
  widthMid: 0.118,
  widthBot: 0.104,
  height: 0.138,
  thickness: 0.024,
  curveX: 0.018,
  curveY: 0.014,
  cornerCut: 0.22,
});

// 3D Compound-Curved V-Shaped Pelvic Codpiece Armor Shell
const sharedPelvicCodpieceGeo = createCurvedSculptedPlateGeo({
  widthTop: 0.138,
  widthMid: 0.152,
  widthBot: 0.068,
  height: 0.132,
  thickness: 0.026,
  curveX: 0.024,
  curveY: 0.02,
  cornerCut: 0.22,
});

// 3D Compound-Curved Ballistic Knee Cap Dome
const sharedHexKneeCapGeo = createCurvedSculptedPlateGeo({
  widthTop: 0.082,
  widthMid: 0.098,
  widthBot: 0.076,
  height: 0.108,
  thickness: 0.026,
  curveX: 0.028,
  curveY: 0.022,
  cornerCut: 0.28,
});

// 3D Compound-Curved Shin Greave Armor Shell (wraps around anterior tibia)
const sharedShinGreavePlateGeo = createCurvedSculptedPlateGeo({
  widthTop: 0.096,
  widthMid: 0.088,
  widthBot: 0.072,
  height: 0.215,
  thickness: 0.022,
  curveX: 0.032,
  curveY: 0.012,
  cornerCut: 0.2,
});

// 3D Compound-Curved Forearm Vambrace Shell
const sharedCurvedVambraceGeo = createCurvedSculptedPlateGeo({
  widthTop: 0.084,
  widthMid: 0.078,
  widthBot: 0.066,
  height: 0.175,
  thickness: 0.018,
  curveX: 0.026,
  curveY: 0.008,
  cornerCut: 0.2,
});

export type CharacterChassisType =
  | 'vanguard'
  | 'kuro_oni'
  | 'foundry_hazard'
  | 'cobalt_spectre'
  | 'crimson_apex'
  | 'cyber_ronin'
  | 'bio_viper';

export interface CharacterModelRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  headMesh: THREE.Mesh;
  visorMesh: THREE.Mesh;
  leftLeg: THREE.Group;
  leftLowerLeg: THREE.Group;
  leftFoot?: THREE.Group;
  rightLeg: THREE.Group;
  rightLowerLeg: THREE.Group;
  rightFoot?: THREE.Group;
  leftArm: THREE.Group;
  leftForearm: THREE.Group;
  leftWrist?: THREE.Group;
  leftHand: THREE.Mesh;
  rightArm: THREE.Group;
  rightForearm: THREE.Group;
  rightWrist?: THREE.Group;
  rightHand: THREE.Mesh;
  hipsBone?: THREE.Group;
  spineBone?: THREE.Group;
  spine1Bone?: THREE.Group;
  spine2Bone?: THREE.Group;
  neckBone?: THREE.Group;
  leftClavicleBone?: THREE.Group;
  rightClavicleBone?: THREE.Group;
  leftToeBone?: THREE.Group;
  rightToeBone?: THREE.Group;
  tassetFrontBone?: THREE.Group;
  tassetLeftBone?: THREE.Group;
  tassetRightBone?: THREE.Group;
  tassetBackBone?: THREE.Group;
  extendedSkeleton?: THREE.Skeleton;
  gunProp: THREE.Group;
  chassisType?: CharacterChassisType;
  team?: TeamId;
  equippedWeaponId?: WeaponId;
  equippedWeaponSkin?: string;
  equippedCharacterSkin?: string;
  tpWeaponGroup?: THREE.Group;
  tpMuzzleFlash?: THREE.Group;
  tpMagazineMesh?: THREE.Object3D;
  tpBoltOrPumpMesh?: THREE.Object3D;
  tpBaseMagPos?: THREE.Vector3;
  tpBaseBoltPos?: THREE.Vector3;
  armorMat?: THREE.MeshStandardMaterial;
  secondaryPlateMat?: THREE.MeshStandardMaterial;
  visorMat?: THREE.MeshStandardMaterial;
  trimMetallicMat?: THREE.MeshStandardMaterial;
  suitMat?: THREE.MeshStandardMaterial;
  vanguardDetails?: THREE.Object3D[];
  kuroOniDetails?: THREE.Object3D[];
  suitDetailsByChassis?: Record<CharacterChassisType, THREE.Object3D[]>;
  remasteredEmissiveMats?: Partial<Record<RemasteredOperatorChassis, THREE.MeshPhysicalMaterial>>;
  remasteredPartsByChassis?: Partial<
    Record<
      CharacterChassisType,
      RemasteredOperatorSkinnedRigParts & { faceRig: OperatorHumanHeadRig }
    >
  >;
  helmetVisible?: boolean;
  visorVisible?: boolean;
  animatedEmissiveMeshes?: THREE.Mesh[];
  hitFlashMaterials: THREE.MeshStandardMaterial[];
}

export const CHARACTER_SKIN_PALETTES: Record<
  string,
  {
    primaryArmorHex: number;
    secondaryPlateHex: number;
    accentHex: number;
    trimHex: number;
    undersuitHex: number;
    chassisType: CharacterChassisType;
  }
> = {
  char_vanguard_default: {
    primaryArmorHex: 0x151922, // Deep Matte Bead-Blasted Carbon-Slate Ballistic Composite
    secondaryPlateHex: 0x2e3748, // Anodized Dark Gunmetal Structural Armor & Trim
    accentHex: 0x00f0ff, // Tactical Cyan Optical Telemetry & Insignia Core
    trimHex: 0xe5a93c, // Brushed Sovereign Gold (Insignia, Pauldron Borders, Knee Chevrons & Buckles)
    undersuitHex: 0x181d26, // Rich Dark Tactical Charcoal-Black Ripstop NyCo Combat Uniform Fabric
    chassisType: 'vanguard',
  },
  char_kuro_oni_omega: {
    primaryArmorHex: 0x160d1f, // Forged Obsidian Carbon-Black
    secondaryPlateHex: 0x9f1239, // Imperial Crimson Samurai Lacquer
    accentHex: 0xff1e56, // Blazing Neon Ruby-Crimson Plasma
    trimHex: 0xf59e0b, // Molten Sovereign Gold Crest & Trim
    undersuitHex: 0x09060e, // Shadow-Silk Shinobi Undersuit
    chassisType: 'kuro_oni',
  },
  char_foundry_hazard: {
    primaryArmorHex: 0x323740, // Weathered Industrial Gunmetal Steel
    secondaryPlateHex: 0xb85c26, // Burnt Rust-Orange Industrial Armor Plates
    accentHex: 0xf59e0b, // Warm Amber Respirator & Status Slits
    trimHex: 0x565e6b, // Machined Dark Steel Hardware
    undersuitHex: 0x17191e, // Heavy Matte Black Ripstop Undersuit
    chassisType: 'foundry_hazard',
  },
  char_cobalt_spectre: {
    primaryArmorHex: 0x1d2d52, // Deep Midnight-Navy Recon Armor
    secondaryPlateHex: 0x151922, // Matte Obsidian Pectoral Plates
    accentHex: 0x22d3ee, // Crisp Cyan Visor Cheek Slits
    trimHex: 0x5c7299, // Brushed Titanium-Blue Hardware
    undersuitHex: 0x11141c, // Stealth Matte Black Undersuit
    chassisType: 'cobalt_spectre',
  },
  char_crimson_apex: {
    primaryArmorHex: 0x23262e, // Matte Dark Carbon-Charcoal Chassis
    secondaryPlateHex: 0x9e1c26, // Apex Crimson V-Tapered Armor Plates
    accentHex: 0xc82333, // Apex Crimson Trim
    trimHex: 0x6d7380, // Brushed Dark Titanium Hardware
    undersuitHex: 0x14161b, // Dark Carbon-Weave Undersuit
    chassisType: 'crimson_apex',
  },
  char_cyber_ronin_99: {
    primaryArmorHex: 0x3a2768, // Deep Cyber-Violet Samurai Lacquer
    secondaryPlateHex: 0x38b2ac, // Turquoise-Cyan Metallic Piping & Gorget
    accentHex: 0xec4899, // Sharp Glowing Magenta V Optic Slit & Runes
    trimHex: 0xc4cddb, // Brushed Silver Crescent Maedate Crest
    undersuitHex: 0x181428, // Dark Indigo Hakama Tactical Cloth
    chassisType: 'cyber_ronin',
  },
  char_emerald_phantom: {
    primaryArmorHex: 0x184e34, // Deep Emerald Biomechanical Carapace
    secondaryPlateHex: 0x141e1a, // Dark Sinewy Chitin Channels
    accentHex: 0x65f048, // Bioluminescent Lime-Emerald Capillary Veins
    trimHex: 0x2a5a44, // Viridian Exoskeleton Joint Alloy
    undersuitHex: 0x0f1714, // Dark Organic Nanosuit Undersuit
    chassisType: 'bio_viper',
  },
};

export function resolveEffectiveCharacterSkinId(
  characterSkinId?: string,
  team: TeamId = 'none'
): string {
  if (!characterSkinId || characterSkinId === 'char_vanguard_default') {
    if (team === 'omega') {
      return 'char_kuro_oni_omega';
    }
    return 'char_vanguard_default';
  }
  return CHARACTER_SKIN_PALETTES[characterSkinId] ? characterSkinId : 'char_vanguard_default';
}

export function applyCharacterSkinToRig(
  rig: CharacterModelRig,
  characterSkinId?: string,
  team: TeamId = 'none'
): void {
  const effectiveSkinId = resolveEffectiveCharacterSkinId(characterSkinId, team);
  const pal =
    CHARACTER_SKIN_PALETTES[effectiveSkinId] || CHARACTER_SKIN_PALETTES.char_vanguard_default;

  rig.armorMat?.color.setHex(pal.primaryArmorHex);
  rig.secondaryPlateMat?.color.setHex(pal.secondaryPlateHex);
  if (rig.trimMetallicMat) {
    rig.trimMetallicMat.color.setHex(pal.trimHex);
    rig.trimMetallicMat.emissive.setHex(pal.trimHex);
  }
  rig.suitMat?.color.setHex(pal.undersuitHex);
  if (rig.visorMat) {
    rig.visorMat.color.setHex(pal.accentHex);
    rig.visorMat.emissive.setHex(pal.accentHex);
    rig.visorMat.emissiveIntensity =
      effectiveSkinId === 'char_cyber_ronin_99' || effectiveSkinId === 'char_emerald_phantom'
        ? 2.65
        : 2.15;
  }

  const targetChassis: CharacterChassisType = pal.chassisType;
  rig.chassisType = targetChassis;
  rig.team = team;
  rig.equippedCharacterSkin = effectiveSkinId;

  const nonVanguardBaseGroups = rig.root.userData.__nonVanguardBaseGroups as
    | THREE.Object3D[]
    | undefined;
  if (nonVanguardBaseGroups) {
    // All 7 OPERATION ZERO operators now use genuine 53/57-bone SkinnedMesh rigs;
    // hide legacy procedural primitive base meshes across every operator.
    const usesSkinnedRig =
      targetChassis === 'vanguard' ||
      targetChassis === 'kuro_oni' ||
      isRemasteredOperatorChassis(targetChassis);
    for (const obj of nonVanguardBaseGroups) {
      obj.visible = !usesSkinnedRig;
    }
  }

  // Lazy on-demand hydration of the 5 remastered 57-bone operator SkinnedMeshes + sculpted 3D human faces
  if (
    isRemasteredOperatorChassis(targetChassis) &&
    rig.extendedSkeleton &&
    rig.suitDetailsByChassis
  ) {
    const containerList = rig.suitDetailsByChassis[targetChassis];
    const container = containerList?.[0] as THREE.Group | undefined;
    if (container && container.children.length === 0) {
      const built = instantiateRemasteredOperatorSkinnedMeshes(
        targetChassis,
        rig.extendedSkeleton,
        container
      );
      const faceRig = createOperatorHumanHeadRig(targetChassis);
      rig.headGroup.add(faceRig.root);
      applyWeaponEnvironment(faceRig.root);

      rig.remasteredPartsByChassis = rig.remasteredPartsByChassis || {};
      rig.remasteredPartsByChassis[targetChassis] = {
        ...built,
        faceRig,
      };
      rig.hitFlashMaterials.push(built.bodyMat);
      if (built.emissiveMat) {
        rig.remasteredEmissiveMats = rig.remasteredEmissiveMats || {};
        rig.remasteredEmissiveMats[targetChassis] = built.emissiveMat;
      }
      applyWeaponEnvironment(container);
    }
  }

  if (rig.remasteredPartsByChassis) {
    for (const [chassisKey, parts] of Object.entries(rig.remasteredPartsByChassis)) {
      if (!parts) continue;
      parts.faceRig.root.visible = chassisKey === targetChassis;
    }
  }

  if (rig.suitDetailsByChassis) {
    for (const groupList of Object.values(rig.suitDetailsByChassis)) {
      for (const obj of groupList) {
        obj.visible = false;
      }
    }
    const activeList = rig.suitDetailsByChassis[targetChassis] || [];
    for (const obj of activeList) {
      obj.visible = true;
    }
  } else {
    if (rig.vanguardDetails) {
      for (const obj of rig.vanguardDetails) {
        obj.visible = targetChassis === 'vanguard';
      }
    }
    if (rig.kuroOniDetails) {
      for (const obj of rig.kuroOniDetails) {
        obj.visible = targetChassis === 'kuro_oni';
      }
    }
  }

  setCharacterHelmetVisorState(rig, {
    helmetVisible: rig.helmetVisible ?? true,
    visorVisible: rig.visorVisible ?? true,
  });
}

/**
 * Toggles real 3D helmet shell and visor/faceplate visibility across all 7 OPERATION ZERO
 * operators while preserving each operator's sculpted 3D human head underneath.
 */
export function setCharacterHelmetVisorState(
  rig: CharacterModelRig,
  state: { helmetVisible?: boolean; visorVisible?: boolean }
): void {
  const helmetVisible = state.helmetVisible ?? rig.helmetVisible ?? true;
  const visorVisible = state.visorVisible ?? rig.visorVisible ?? true;
  rig.helmetVisible = helmetVisible;
  rig.visorVisible = visorVisible;

  const activeChassis = rig.chassisType;
  if (!activeChassis) return;
  const parts = rig.remasteredPartsByChassis?.[activeChassis];
  if (!parts) return;

  if (parts.helmetMesh) {
    parts.helmetMesh.visible = helmetVisible;
  }
  if (parts.visorMesh) {
    parts.visorMesh.visible = helmetVisible && visorVisible;
  }
  if (parts.helmetEmissiveMesh) {
    // Cyber-Ronin's V-optic slit and Kuro-Oni's Oni visor optics hide when visor is toggled off
    parts.helmetEmissiveMesh.visible =
      activeChassis === 'cyber_ronin' || activeChassis === 'kuro_oni'
        ? helmetVisible && visorVisible
        : helmetVisible;
  }
  // The real 3D human head remains mounted beneath the helmet at all times
  parts.faceRig.root.visible = true;
}

/**
 * Updates animated emissive visors and neural conduits for [ANIMATED] operator suits
 * (`char_cyber_ronin_99` and `char_emerald_phantom`).
 */
export function updateAnimatedCharacterSuit(rig: CharacterModelRig, elapsedSec: number): void {
  const skinId = rig.equippedCharacterSkin || 'char_vanguard_default';
  if (skinId === 'char_cyber_ronin_99') {
    const wave = 0.5 + 0.5 * Math.sin(elapsedSec * 4.2);
    if (rig.visorMat) {
      rig.visorMat.emissiveIntensity = 1.9 + wave * 1.45;
    }
    const roninEmissive = rig.remasteredEmissiveMats?.cyber_ronin;
    if (roninEmissive) {
      // Controlled, restrained synth-magenta breathing pulse (no bloom washout)
      roninEmissive.emissiveIntensity = 1.35 + wave * 0.75;
    }
  } else if (skinId === 'char_emerald_phantom') {
    const pulse = 0.5 + 0.5 * Math.sin(elapsedSec * 3.4);
    if (rig.visorMat) {
      rig.visorMat.emissiveIntensity = 1.85 + pulse * 1.55;
    }
    const viperEmissive = rig.remasteredEmissiveMats?.bio_viper;
    if (viperEmissive) {
      // Organic bioluminescent capillary pulse along Bio-Viper veins
      viperEmissive.emissiveIntensity = 1.25 + pulse * 0.85;
    }
  }
}

/**
 * Builds 7 completely distinct, ultra-detailed, high-realism 3D operative suit architectures:
 *
 * 1. `vanguard` (`char_vanguard_default` — VANGUARD MK-IX AEGIS [TEAM 1])
 * 2. `kuro_oni` (`char_kuro_oni_omega` — KURO-ONI MK-X SHOGUN [TEAM 2])
 * 3. `foundry_hazard` (`char_foundry_hazard` — FOUNDRY HAZARD SPEC)
 * 4. `cobalt_spectre` (`char_cobalt_spectre` — COBALT SPECTRE)
 * 5. `crimson_apex` (`char_crimson_apex` — APEX STRIKER CHASSIS)
 * 6. `cyber_ronin` (`char_cyber_ronin_99` — CYBER-RONIN 1999 [ANIMATED])
 * 7. `bio_viper` (`char_emerald_phantom` — BIO-VIPER OPERATIVE [ANIMATED])
 */
export function createCharacterModel(
  team: TeamId,
  archetype: 'stationary' | 'strafer' | 'charger' | 'flanker' = 'strafer',
  characterSkinId?: string
): CharacterModelRig {
  const root = new THREE.Group();
  const effectiveSkinId = resolveEffectiveCharacterSkinId(characterSkinId, team);
  const pal =
    CHARACTER_SKIN_PALETTES[effectiveSkinId] || CHARACTER_SKIN_PALETTES.char_vanguard_default;

  const vgMats = createVanguardOperatorMaterials(pal);
  const {
    armorMat,
    secondaryPlateMat,
    trimMetallicMat,
    suitMat,
    vestPolymerMat,
    bootLeatherMat,
    rubberMat,
    gunmetalHardwareMat,
    visorGlassMat: reflectiveVisorGlassMat,
    visorHudEmissiveMat: visorMat,
    reactorCoreGlowMat,
  } = vgMats;

  const hazardStripeMat = new THREE.MeshStandardMaterial({
    map: sharedHazardStripeTex,
    roughness: 0.46,
    metalness: 0.42,
  });

  const suitDetailsByChassis: Record<CharacterChassisType, THREE.Object3D[]> = {
    vanguard: [],
    kuro_oni: [],
    foundry_hazard: [],
    cobalt_spectre: [],
    crimson_apex: [],
    cyber_ronin: [],
    bio_viper: [],
  };
  const vanguardDetails = suitDetailsByChassis.vanguard;
  const kuroOniDetails = suitDetailsByChassis.kuro_oni;
  const foundryDetails = suitDetailsByChassis.foundry_hazard;
  const spectreDetails = suitDetailsByChassis.cobalt_spectre;
  const apexDetails = suitDetailsByChassis.crimson_apex;
  const roninDetails = suitDetailsByChassis.cyber_ronin;
  const viperDetails = suitDetailsByChassis.bio_viper;

  const nonVanguardBaseGroups: THREE.Object3D[] = [];
  root.userData.__nonVanguardBaseGroups = nonVanguardBaseGroups;
  const addNonVanguardDetail = (...objs: THREE.Object3D[]) => {
    for (const obj of objs) {
      nonVanguardBaseGroups.push(obj);
    }
  };

  // 1. Contact shadow grounded at y = 0.015
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  root.add(shadowDisc);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 2 & 3. Articulated Left & Right Legs (Calibrated to VANGUARD_BONE_WORLD_REST for SkinnedMesh + Procedural Meshes for Other 6 Suits)
  const buildLegRig = (
    xOffset: number
  ): {
    hipGroup: THREE.Group;
    kneeGroup: THREE.Group;
    footGroup: THREE.Group;
    toeGroup: THREE.Group;
  } => {
    const isLeft = xOffset < 0;
    const sideSign = isLeft ? -1 : 1;
    const restHip = isLeft ? VANGUARD_BONE_WORLD_REST.leftLeg : VANGUARD_BONE_WORLD_REST.rightLeg;
    const restKnee = isLeft
      ? VANGUARD_BONE_WORLD_REST.leftLowerLeg
      : VANGUARD_BONE_WORLD_REST.rightLowerLeg;
    const restFoot = isLeft ? VANGUARD_BONE_WORLD_REST.leftFoot : VANGUARD_BONE_WORLD_REST.rightFoot;

    const hipGroup = new THREE.Group();
    hipGroup.position.set(restHip[0], restHip[1], restHip[2]);

    const hipBaseProcGroup = new THREE.Group();
    hipBaseProcGroup.position.set(0, 0.74 - restHip[1], 0);
    hipGroup.add(hipBaseProcGroup);
    addNonVanguardDetail(hipBaseProcGroup);

    const hipSocket = new THREE.Mesh(
      new THREE.SphereGeometry(0.086, 18, 14),
      suitMat
    );
    hipSocket.position.set(0, -0.01, 0);

    const upperLeg = new THREE.Mesh(
      isLeft ? sharedLeftThighGeo : sharedRightThighGeo,
      suitMat
    );
    upperLeg.position.set(0, 0, -0.004);

    const kneeStretchGusset = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.056, 0.044, 8, 12),
      rubberMat
    );
    kneeStretchGusset.scale.set(1.06, 0.75, 0.55);
    kneeStretchGusset.position.set(0, -0.31, -0.048);

    hipBaseProcGroup.add(hipSocket, upperLeg, kneeStretchGusset);

    // Note: Suit 2 (`kuro_oni`) uses its dedicated 53-bone SkinnedMesh (`KURO_ONI_SKINNED_BODY`)
    // with sculpted Kusazuri tassets, Haidate thigh armor, and Suneate greaves.

    // --- 3. FOUNDRY HAZARD THIGH DETAILS ---
    const fhThighGroup = new THREE.Group();
    fhThighGroup.position.set(0, 0.74 - restHip[1], 0);
    const fhThighCasing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.098, 0.086, 0.24, 12),
      armorMat
    );
    fhThighCasing.position.set(0, -0.155, -0.012);
    const fhHazardPanel = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.17, 0.032),
      hazardStripeMat
    );
    fhHazardPanel.position.set(0, -0.155, -0.088);
    const fhHeavyPiston = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.26, 10),
      trimMetallicMat
    );
    fhHeavyPiston.position.set(sideSign * 0.096, -0.16, 0);
    fhThighGroup.add(fhThighCasing, fhHazardPanel, fhHeavyPiston);
    hipGroup.add(fhThighGroup);
    foundryDetails.push(fhThighGroup);

    // --- 4. COBALT SPECTRE THIGH DETAILS ---
    const csThighGroup = new THREE.Group();
    csThighGroup.position.set(0, 0.74 - restHip[1], 0);
    const csThighPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.078, 0.24, 10),
      armorMat
    );
    csThighPlate.position.set(0, -0.155, -0.012);
    const csStealthFin = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.21, 0.095),
      secondaryPlateMat
    );
    csStealthFin.position.set(sideSign * 0.088, -0.155, -0.018);
    const csOpticTrace = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.006, 0.15, 4, 8),
      visorMat
    );
    csOpticTrace.position.set(0, -0.155, -0.09);
    csThighGroup.add(csThighPlate, csStealthFin, csOpticTrace);
    hipGroup.add(csThighGroup);
    spectreDetails.push(csThighGroup);

    // --- 5. APEX STRIKER THIGH DETAILS ---
    const apThighGroup = new THREE.Group();
    apThighGroup.position.set(0, 0.74 - restHip[1], 0);
    const apThighShell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.078, 0.24, 12),
      armorMat
    );
    apThighShell.position.set(0, -0.155, -0.012);
    const apSpeedBlade = new THREE.Mesh(
      new THREE.ConeGeometry(0.04, 0.24, 6),
      secondaryPlateMat
    );
    apSpeedBlade.position.set(sideSign * 0.09, -0.14, -0.032);
    apSpeedBlade.rotation.z = sideSign * -0.16;
    const apCrimsonStripe = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.008, 0.17, 6, 8),
      visorMat
    );
    apCrimsonStripe.position.set(0, -0.155, -0.09);
    apThighGroup.add(apThighShell, apSpeedBlade, apCrimsonStripe);
    hipGroup.add(apThighGroup);
    apexDetails.push(apThighGroup);

    // --- 6. CYBER-RONIN 1999 THIGH DETAILS ---
    const crThighGroup = new THREE.Group();
    crThighGroup.position.set(0, 0.74 - restHip[1], 0);
    const crThighPlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.094, 0.082, 0.23, 12),
      secondaryPlateMat
    );
    crThighPlate.position.set(0, -0.155, -0.012);
    for (let bar = 0; bar < 2; bar++) {
      const synthBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.088, 0.016, 0.03),
        visorMat
      );
      synthBar.position.set(0, -0.12 - bar * 0.065, -0.086);
      crThighGroup.add(synthBar);
    }
    hipGroup.add(crThighGroup);
    roninDetails.push(crThighGroup);

    // --- 7. BIO-VIPER THIGH DETAILS ---
    const bvThighGroup = new THREE.Group();
    bvThighGroup.position.set(0, 0.74 - restHip[1], 0);
    const bvThighCarapace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.092, 0.078, 0.24, 10),
      armorMat
    );
    bvThighCarapace.position.set(0, -0.155, -0.012);
    const bvConduitTube = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.011, 0.21, 6, 10),
      visorMat
    );
    bvConduitTube.position.set(sideSign * 0.084, -0.155, -0.05);
    bvConduitTube.rotation.z = sideSign * 0.12;
    bvThighGroup.add(bvThighCarapace, bvConduitTube);
    hipGroup.add(bvThighGroup);
    viperDetails.push(bvThighGroup);

    // Knee Joint, Crye AirFlex Combat Knee Pad, Sculpted Trouser Calf & Lowa Zephyr Combat Boot
    const kneeGroup = new THREE.Group();
    kneeGroup.position.set(
      restKnee[0] - restHip[0],
      restKnee[1] - restHip[1],
      restKnee[2] - restHip[2]
    );
    hipGroup.add(kneeGroup);

    const shinBaseProcGroup = new THREE.Group();
    shinBaseProcGroup.position.set(0, 0.38 - restKnee[1], 0);
    kneeGroup.add(shinBaseProcGroup);
    addNonVanguardDetail(shinBaseProcGroup);

    const kneeJointCyl = new THREE.Mesh(
      new THREE.SphereGeometry(0.058, 16, 12),
      suitMat
    );
    kneeJointCyl.position.set(0, 0, -0.004);

    const kneeFoamSurround = new THREE.Mesh(
      sharedSculptedKneeCapGeo,
      rubberMat
    );
    kneeFoamSurround.scale.set(1.12, 1.1, 0.85);
    kneeFoamSurround.position.set(0, 0.004, -0.056);

    const kneeRetentionStrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.066, 0.02, 18),
      rubberMat
    );
    kneeRetentionStrap.position.set(0, 0.002, 0.004);

    const lowerLeg = new THREE.Mesh(
      isLeft ? sharedLeftCalfGeo : sharedRightCalfGeo,
      suitMat
    );
    lowerLeg.position.set(0, 0, 0);

    shinBaseProcGroup.add(
      kneeJointCyl,
      kneeFoamSurround,
      kneeRetentionStrap,
      lowerLeg
    );

    // Detailed Lowa Zephyr / Salomon Forces Tactical Combat Boot (`footGroup`)
    const footGroup = new THREE.Group();
    footGroup.position.set(
      restFoot[0] - restKnee[0],
      restFoot[1] - restKnee[1],
      restFoot[2] - restKnee[2]
    );
    kneeGroup.add(footGroup);

    const bootBaseProcGroup = new THREE.Group();
    bootBaseProcGroup.position.set(0, 0.07 - restFoot[1], -restFoot[2]);
    footGroup.add(bootBaseProcGroup);
    addNonVanguardDetail(bootBaseProcGroup);

    const bootAnkleCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.060, 0.065, 0.086, 18),
      vestPolymerMat
    );
    bootAnkleCollar.scale.set(0.94, 1.0, 1.08);
    bootAnkleCollar.position.set(0, 0.042, -0.006);

    const bootUpper = new THREE.Mesh(
      sharedSculptedBootUpperGeo,
      bootLeatherMat
    );
    bootUpper.position.set(0, 0, 0);

    const bootSole = new THREE.Mesh(
      sharedBootLugSoleGeo,
      rubberMat
    );
    bootSole.position.set(0, 0, 0);

    const bootToeBumper = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 16, 12),
      rubberMat
    );
    bootToeBumper.scale.set(0.92, 0.56, 1.15);
    bootToeBumper.position.set(0, -0.024, -0.105);

    const bootHeelCounter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.046, 0.048, 14, 1, false, -Math.PI * 0.45, Math.PI * 0.9),
      rubberMat
    );
    bootHeelCounter.position.set(0, -0.016, 0.036);

    for (let b = 0; b < 4; b++) {
      const laceCross = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.0035, 0.036, 4, 8),
        rubberMat
      );
      laceCross.rotation.z = Math.PI / 2 + (b % 2 === 0 ? 0.16 : -0.16);
      laceCross.position.set(0, 0.022 - b * 0.013, -0.054 - b * 0.014);
      bootBaseProcGroup.add(laceCross);

      for (const eyeletSide of [-1, 1]) {
        const eyelet = new THREE.Mesh(
          new THREE.SphereGeometry(0.0042, 6, 6),
          b === 0 ? trimMetallicMat : gunmetalHardwareMat
        );
        eyelet.position.set(eyeletSide * 0.022, 0.022 - b * 0.013, -0.052 - b * 0.014);
        bootBaseProcGroup.add(eyelet);
      }
    }

    const bootHeelGoldTab = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.008, 0.006),
      trimMetallicMat
    );
    bootHeelGoldTab.position.set(0, 0.018, 0.058);

    bootBaseProcGroup.add(
      bootAnkleCollar,
      bootUpper,
      bootSole,
      bootToeBumper,
      bootHeelCounter,
      bootHeelGoldTab
    );

    // Spectre / Apex / Foundry / Viper Lower-Leg Specifics
    const vgShinGroup = new THREE.Group();
    vgShinGroup.position.set(0, 0.38 - restKnee[1], 0);
    const vgKneeCap = new THREE.Mesh(
      sharedSculptedKneeCapGeo,
      armorMat
    );
    vgKneeCap.scale.set(1.08, 1.08, 1.08);
    vgKneeCap.position.set(0, 0.004, -0.072);

    const vgShinGuard = new THREE.Mesh(
      sharedShinGreavePlateGeo,
      armorMat
    );
    vgShinGuard.scale.set(0.72, 0.74, 0.68);
    vgShinGuard.position.set(0, -0.148, -0.056);

    vgShinGroup.add(vgKneeCap, vgShinGuard);

    for (const otherArr of [spectreDetails, apexDetails, foundryDetails, viperDetails]) {
      const clonedShin = vgShinGroup.clone();
      kneeGroup.add(clonedShin);
      otherArr.push(clonedShin);
    }

    // Kuro-Oni & Cyber-Ronin Lower-Leg Specifics
    const oniShinGroup = new THREE.Group();
    oniShinGroup.position.set(0, 0.38 - restKnee[1], 0);
    const oniKneeCrest = new THREE.Mesh(
      new THREE.ConeGeometry(0.048, 0.12, 4),
      trimMetallicMat
    );
    oniKneeCrest.position.set(0, 0.032, -0.1);
    oniKneeCrest.rotation.x = -0.32;
    const oniSuneateCenter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.062, 0.048, 0.24, 8),
      secondaryPlateMat
    );
    oniSuneateCenter.scale.set(1.0, 1.0, 0.56);
    oniSuneateCenter.position.set(0, -0.165, -0.068);
    const oniSuneateGold = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.01, 0.21, 6, 8),
      trimMetallicMat
    );
    oniSuneateGold.position.set(0, -0.165, -0.092);
    const oniShinPlasmaL = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.007, 0.18, 6, 8),
      visorMat
    );
    oniShinPlasmaL.position.set(-0.034, -0.165, -0.088);
    const oniShinPlasmaR = oniShinPlasmaL.clone();
    oniShinPlasmaR.position.x = 0.034;
    oniShinGroup.add(
      oniKneeCrest,
      oniSuneateCenter,
      oniSuneateGold,
      oniShinPlasmaL,
      oniShinPlasmaR
    );
    const roninShinClone = oniShinGroup.clone();
    kneeGroup.add(roninShinClone);
    roninDetails.push(roninShinClone);

    const restToe = isLeft
      ? VANGUARD_BONE_WORLD_REST.leftToeBone
      : VANGUARD_BONE_WORLD_REST.rightToeBone;
    const toeGroup = new THREE.Group();
    toeGroup.position.set(
      restToe[0] - restFoot[0],
      restToe[1] - restFoot[1],
      restToe[2] - restFoot[2]
    );
    footGroup.add(toeGroup);

    return { hipGroup, kneeGroup, footGroup, toeGroup };
  };

  const leftLegBuilt = buildLegRig(-0.0978);
  const rightLegBuilt = buildLegRig(0.0978);
  const leftLeg = leftLegBuilt.hipGroup;
  const leftLowerLeg = leftLegBuilt.kneeGroup;
  const leftFoot = leftLegBuilt.footGroup;
  const leftToeBone = leftLegBuilt.toeGroup;
  const rightLeg = rightLegBuilt.hipGroup;
  const rightLowerLeg = rightLegBuilt.kneeGroup;
  const rightFoot = rightLegBuilt.footGroup;
  const rightToeBone = rightLegBuilt.toeGroup;
  bodyGroup.add(leftLeg, rightLeg);

  // Hierarchical Anatomical Pelvis, Lumbar/Thoracic Spine, Neck & Clavicles for 53-Bone Skeletal Rig
  const hipsRest = VANGUARD_BONE_WORLD_REST.hipsBone;
  const spineRest = VANGUARD_BONE_WORLD_REST.spineBone;
  const spine1Rest = VANGUARD_BONE_WORLD_REST.spine1Bone;
  const spine2Rest = VANGUARD_BONE_WORLD_REST.spine2Bone;
  const neckRest = VANGUARD_BONE_WORLD_REST.neckBone;
  const leftClavRest = VANGUARD_BONE_WORLD_REST.leftClavicleBone;
  const rightClavRest = VANGUARD_BONE_WORLD_REST.rightClavicleBone;

  const hipsBone = new THREE.Group();
  hipsBone.name = 'VANGUARD_HIPS_BONE';
  hipsBone.position.set(hipsRest[0], hipsRest[1], hipsRest[2]);
  bodyGroup.add(hipsBone);

  // 4 Articulated Accessory Bones parented to hipsBone (indices 53..56 on extendedSkeleton)
  // Drive hanging samurai Kusazuri waist/thigh tasset panels dynamically with zero thigh penetration
  const tassetFrontBone = new THREE.Group();
  tassetFrontBone.name = 'TASSET_FRONT_BONE';
  tassetFrontBone.position.set(
    ACCESSORY_BONE_WORLD_REST.tassetFrontBone[0] - hipsRest[0],
    ACCESSORY_BONE_WORLD_REST.tassetFrontBone[1] - hipsRest[1],
    ACCESSORY_BONE_WORLD_REST.tassetFrontBone[2] - hipsRest[2]
  );
  hipsBone.add(tassetFrontBone);

  const tassetLeftBone = new THREE.Group();
  tassetLeftBone.name = 'TASSET_LEFT_BONE';
  tassetLeftBone.position.set(
    ACCESSORY_BONE_WORLD_REST.tassetLeftBone[0] - hipsRest[0],
    ACCESSORY_BONE_WORLD_REST.tassetLeftBone[1] - hipsRest[1],
    ACCESSORY_BONE_WORLD_REST.tassetLeftBone[2] - hipsRest[2]
  );
  hipsBone.add(tassetLeftBone);

  const tassetRightBone = new THREE.Group();
  tassetRightBone.name = 'TASSET_RIGHT_BONE';
  tassetRightBone.position.set(
    ACCESSORY_BONE_WORLD_REST.tassetRightBone[0] - hipsRest[0],
    ACCESSORY_BONE_WORLD_REST.tassetRightBone[1] - hipsRest[1],
    ACCESSORY_BONE_WORLD_REST.tassetRightBone[2] - hipsRest[2]
  );
  hipsBone.add(tassetRightBone);

  const tassetBackBone = new THREE.Group();
  tassetBackBone.name = 'TASSET_BACK_BONE';
  tassetBackBone.position.set(
    ACCESSORY_BONE_WORLD_REST.tassetBackBone[0] - hipsRest[0],
    ACCESSORY_BONE_WORLD_REST.tassetBackBone[1] - hipsRest[1],
    ACCESSORY_BONE_WORLD_REST.tassetBackBone[2] - hipsRest[2]
  );
  hipsBone.add(tassetBackBone);

  const spineBone = new THREE.Group();
  spineBone.name = 'VANGUARD_SPINE_BONE';
  spineBone.position.set(
    spineRest[0] - hipsRest[0],
    spineRest[1] - hipsRest[1],
    spineRest[2] - hipsRest[2]
  );
  hipsBone.add(spineBone);

  const spine1Bone = new THREE.Group();
  spine1Bone.name = 'VANGUARD_SPINE1_BONE';
  spine1Bone.position.set(
    spine1Rest[0] - spineRest[0],
    spine1Rest[1] - spineRest[1],
    spine1Rest[2] - spineRest[2]
  );
  spineBone.add(spine1Bone);

  const spine2Bone = new THREE.Group();
  spine2Bone.name = 'VANGUARD_SPINE2_BONE';
  spine2Bone.position.set(
    spine2Rest[0] - spine1Rest[0],
    spine2Rest[1] - spine1Rest[1],
    spine2Rest[2] - spine1Rest[2]
  );
  spine1Bone.add(spine2Bone);

  const neckBone = new THREE.Group();
  neckBone.name = 'VANGUARD_NECK_BONE';
  neckBone.position.set(
    neckRest[0] - spine2Rest[0],
    neckRest[1] - spine2Rest[1],
    neckRest[2] - spine2Rest[2]
  );
  spine2Bone.add(neckBone);

  const leftClavicleBone = new THREE.Group();
  leftClavicleBone.name = 'VANGUARD_LEFT_CLAVICLE_BONE';
  leftClavicleBone.position.set(
    leftClavRest[0] - spine2Rest[0],
    leftClavRest[1] - spine2Rest[1],
    leftClavRest[2] - spine2Rest[2]
  );
  spine2Bone.add(leftClavicleBone);

  const rightClavicleBone = new THREE.Group();
  rightClavicleBone.name = 'VANGUARD_RIGHT_CLAVICLE_BONE';
  rightClavicleBone.position.set(
    rightClavRest[0] - spine2Rest[0],
    rightClavRest[1] - spine2Rest[1],
    rightClavRest[2] - spine2Rest[2]
  );
  spine2Bone.add(rightClavicleBone);

  // 4 & 5. Base Procedural Pelvis & Torso (Used ONLY by non-Vanguard cosmetic suits; hidden on Vanguard)
  const torsoWidth = archetype === 'charger' ? 0.39 : archetype === 'flanker' ? 0.34 : 0.365;
  const torsoDepth = archetype === 'charger' ? 0.25 : 0.22;
  const nonVgTorsoBaseGroup = new THREE.Group();
  bodyGroup.add(nonVgTorsoBaseGroup);
  addNonVanguardDetail(nonVgTorsoBaseGroup);

  const pelvis = new THREE.Mesh(sculptedPelvisGeo, suitMat);
  const innerBeltPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.162, 0.158, 0.056, 28),
    rubberMat
  );
  innerBeltPad.scale.set(1.04, 1.0, 0.73);
  innerBeltPad.position.set(0, 0.85, 0);

  const utilityBelt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.166, 0.163, 0.042, 28),
    vestPolymerMat
  );
  utilityBelt.scale.set(1.05, 1.0, 0.74);
  utilityBelt.position.set(0, 0.85, 0);

  const beltBuckleFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.058, 0.042, 0.02),
    trimMetallicMat
  );
  beltBuckleFrame.position.set(0, 0.85, -0.123);

  const upperRibcage = new THREE.Mesh(sculptedVanguardTorsoGeo, suitMat);
  const torsoWidthScale = torsoWidth / 0.365;
  upperRibcage.scale.set(torsoWidthScale, 1.0, 1.0);

  nonVgTorsoBaseGroup.add(pelvis, innerBeltPad, utilityBelt, beltBuckleFrame, upperRibcage);

  // ============================================================================
  // SUIT 1 (`vanguard` — VANGUARD MK-IX AEGIS):
  // ============================================================================
  // Flush 3D Sovereign Gold Upward-Pointing (△) Insignia on the Sculpted Chest Plate (mounted on spine2Bone)
  // ============================================================================
  const emblemLocalX = 0 - spine2Rest[0];
  const emblemLocalY = 1.348 - spine2Rest[1];
  const emblemLocalZ = -0.164 - spine2Rest[2];

  const vgReactorBezel = new THREE.Mesh(
    sharedUpwardTriangleOuterGeo,
    trimMetallicMat
  );
  vgReactorBezel.scale.set(0.72, 0.72, 0.45);
  vgReactorBezel.position.set(emblemLocalX, emblemLocalY, emblemLocalZ);
  vgReactorBezel.rotation.x = -0.08;

  const vgReactorDarkInlay = new THREE.Mesh(
    sharedUpwardTriangleDarkGeo,
    armorMat
  );
  vgReactorDarkInlay.scale.set(0.72, 0.72, 0.45);
  vgReactorDarkInlay.position.set(emblemLocalX, emblemLocalY, emblemLocalZ - 0.002);
  vgReactorDarkInlay.rotation.x = -0.08;

  const vgReactorGlow = new THREE.Mesh(
    sharedUpwardTriangleGlowGeo,
    visorMat
  );
  vgReactorGlow.scale.set(0.68, 0.68, 0.45);
  vgReactorGlow.position.set(emblemLocalX, emblemLocalY, emblemLocalZ - 0.004);
  vgReactorGlow.rotation.x = -0.08;

  const vgReactorInner = new THREE.Mesh(
    sharedUpwardTriangleCoreGeo,
    reactorCoreGlowMat
  );
  vgReactorInner.scale.set(0.64, 0.64, 0.45);
  vgReactorInner.position.set(emblemLocalX, emblemLocalY, emblemLocalZ - 0.006);
  vgReactorInner.rotation.x = -0.08;

  spine2Bone.add(vgReactorBezel, vgReactorDarkInlay, vgReactorGlow, vgReactorInner);
  vanguardDetails.push(vgReactorBezel, vgReactorDarkInlay, vgReactorGlow, vgReactorInner);


  // ============================================================================
  // SUIT 2 TORSO (`kuro_oni` — KURO-ONI MK-X SHOGUN uses 53-bone KURO_ONI_SKINNED_BODY)
  // ============================================================================

  // ============================================================================
  // SUIT 3 TORSO (`foundry_hazard` — FOUNDRY HAZARD SPEC: Heavy Blast Rig + Hazard Stripes + Furnace Core + Twin Air Tanks)
  // ============================================================================
  const fhTorsoGroup = new THREE.Group();
  const fhBlastVest = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoWidth * 0.55, torsoWidth * 0.45, 0.34, 12),
    armorMat
  );
  fhBlastVest.scale.set(1.06, 1.0, 0.72);
  fhBlastVest.position.set(0, 1.22, 0);

  const fhCollarShield = new THREE.Mesh(
    new THREE.CylinderGeometry(0.175, 0.215, 0.1, 14),
    secondaryPlateMat
  );
  fhCollarShield.scale.set(1.12, 1.0, 0.85);
  fhCollarShield.position.set(0, 1.385, -0.01);

  for (const hSide of [-1, 1]) {
    const hazardChestPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.112, 0.135, 0.044),
      hazardStripeMat
    );
    hazardChestPlate.position.set(hSide * 0.112, 1.255, -0.176);
    hazardChestPlate.rotation.y = hSide * -0.18;
    fhTorsoGroup.add(hazardChestPlate);
  }

  const fhFurnaceBezel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.074, 0.048, 12),
    secondaryPlateMat
  );
  fhFurnaceBezel.rotation.x = Math.PI / 2;
  fhFurnaceBezel.position.set(0, 1.24, -0.188);
  const fhFurnaceGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.048, 0.054, 14),
    visorMat
  );
  fhFurnaceGlow.rotation.x = Math.PI / 2;
  fhFurnaceGlow.position.set(0, 1.24, -0.194);

  for (let c = -1; c <= 1; c++) {
    const canister = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.038, 0.135, 12),
      secondaryPlateMat
    );
    canister.position.set(c * 0.098, 1.0, -0.178);
    const canisterCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.041, 0.041, 0.022, 12),
      trimMetallicMat
    );
    canisterCap.position.set(c * 0.098, 1.06, -0.178);
    fhTorsoGroup.add(canister, canisterCap);
  }

  for (const tSide of [-1, 1]) {
    const oxyTank = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.062, 0.24, 8, 12),
      armorMat
    );
    oxyTank.position.set(tSide * 0.098, 1.19, torsoDepth * 0.46 + 0.08);
    const oxyBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.066, 0.066, 0.042, 12),
      hazardStripeMat
    );
    oxyBand.position.set(tSide * 0.098, 1.235, torsoDepth * 0.46 + 0.08);
    fhTorsoGroup.add(oxyTank, oxyBand);
  }

  fhTorsoGroup.add(fhBlastVest, fhCollarShield, fhFurnaceBezel, fhFurnaceGlow);
  bodyGroup.add(fhTorsoGroup);
  foundryDetails.push(fhTorsoGroup);

  // ============================================================================
  // SUIT 4 TORSO (`cobalt_spectre` — COBALT SPECTRE: Faceted Stealth Angular Reconnaissance Armor)
  // ============================================================================
  const csTorsoGroup = new THREE.Group();
  const csStealthCarapace = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoWidth * 0.5, torsoWidth * 0.39, 0.32, 8),
    armorMat
  );
  csStealthCarapace.scale.set(1.05, 1.0, 0.67);
  csStealthCarapace.position.set(0, 1.23, 0);

  for (const sSide of [-1, 1]) {
    const stealthPec = new THREE.Mesh(
      new THREE.BoxGeometry(0.132, 0.14, 0.042),
      secondaryPlateMat
    );
    stealthPec.position.set(sSide * 0.102, 1.255, -0.174);
    stealthPec.rotation.y = sSide * -0.2;
    stealthPec.rotation.z = sSide * -0.15;
    csTorsoGroup.add(stealthPec);
  }

  const csSlitBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, 0.15, 0.042),
    trimMetallicMat
  );
  csSlitBezel.position.set(0, 1.24, -0.184);
  const csSlitGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.128, 0.048),
    visorMat
  );
  csSlitGlow.position.set(0, 1.24, -0.188);

  const csEcmPack = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.32, 0.095),
    armorMat
  );
  csEcmPack.position.set(0, 1.2, torsoDepth * 0.46 + 0.05);
  for (const fSide of [-1, 1]) {
    const ecmWing = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, 0.26, 0.13),
      secondaryPlateMat
    );
    ecmWing.position.set(fSide * 0.118, 1.235, torsoDepth * 0.46 + 0.088);
    ecmWing.rotation.z = fSide * -0.22;
    csTorsoGroup.add(ecmWing);
  }

  csTorsoGroup.add(csStealthCarapace, csSlitBezel, csSlitGlow, csEcmPack);
  bodyGroup.add(csTorsoGroup);
  spectreDetails.push(csTorsoGroup);

  // ============================================================================
  // SUIT 5 TORSO (`crimson_apex` — APEX STRIKER CHASSIS: Tournament Carbon-Crimson Speed Exosuit)
  // ============================================================================
  const apTorsoGroup = new THREE.Group();
  const apChestBase = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoWidth * 0.52, torsoWidth * 0.4, 0.32, 12),
    armorMat
  );
  apChestBase.scale.set(1.05, 1.0, 0.67);
  apChestBase.position.set(0, 1.23, 0);

  for (const aSide of [-1, 1]) {
    const crimsonWing = new THREE.Mesh(
      new THREE.BoxGeometry(0.128, 0.155, 0.044),
      secondaryPlateMat
    );
    crimsonWing.position.set(aSide * 0.104, 1.258, -0.175);
    crimsonWing.rotation.z = aSide * -0.22;
    crimsonWing.rotation.y = aSide * -0.16;
    const titaniumRib = new THREE.Mesh(
      new THREE.BoxGeometry(0.115, 0.02, 0.048),
      trimMetallicMat
    );
    titaniumRib.position.set(aSide * 0.104, 1.258, -0.179);
    titaniumRib.rotation.z = aSide * -0.22;
    apTorsoGroup.add(crimsonWing, titaniumRib);
  }

  const apTriangleOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.072, 0.046, 3),
    trimMetallicMat
  );
  apTriangleOuter.rotation.x = Math.PI / 2;
  apTriangleOuter.rotation.z = Math.PI;
  apTriangleOuter.position.set(0, 1.245, -0.186);
  const apTriangleGlow = new THREE.Mesh(
    new THREE.ConeGeometry(0.048, 0.052, 3),
    visorMat
  );
  apTriangleGlow.rotation.x = Math.PI / 2;
  apTriangleGlow.rotation.z = Math.PI;
  apTriangleGlow.position.set(0, 1.245, -0.192);

  for (const wSide of [-1, 1]) {
    const aeroFin = new THREE.Mesh(
      new THREE.ConeGeometry(0.05, 0.34, 4),
      secondaryPlateMat
    );
    aeroFin.scale.set(0.45, 1.0, 1.2);
    aeroFin.position.set(wSide * 0.118, 1.235, torsoDepth * 0.46 + 0.088);
    aeroFin.rotation.z = wSide * -0.22;
    aeroFin.rotation.x = 0.25;
    const finGlow = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.008, 0.24, 4, 8),
      visorMat
    );
    finGlow.position.set(wSide * 0.122, 1.235, torsoDepth * 0.46 + 0.125);
    finGlow.rotation.z = wSide * -0.22;
    apTorsoGroup.add(aeroFin, finGlow);
  }

  apTorsoGroup.add(apChestBase, apTriangleOuter, apTriangleGlow);
  bodyGroup.add(apTorsoGroup);
  apexDetails.push(apTorsoGroup);

  // ============================================================================
  // SUIT 6 TORSO (`cyber_ronin` — CYBER-RONIN 1999 [ANIMATED]: Street-Samurai Jacket Collar + Synthwave Grid + Dual Katanas)
  // ============================================================================
  const crTorsoGroup = new THREE.Group();
  const crChestArmor = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoWidth * 0.53, torsoWidth * 0.41, 0.32, 12),
    armorMat
  );
  crChestArmor.scale.set(1.05, 1.0, 0.68);
  crChestArmor.position.set(0, 1.23, 0);

  const crHighCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.195, 0.165, 0.125, 14),
    secondaryPlateMat
  );
  crHighCollar.scale.set(1.08, 1.0, 0.85);
  crHighCollar.position.set(0, 1.405, 0.02);
  const crCollarNeon = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.01, 8, 16),
    visorMat
  );
  crCollarNeon.rotation.x = Math.PI / 2 + 0.12;
  crCollarNeon.position.set(0, 1.465, 0.02);

  for (let bar = 0; bar < 3; bar++) {
    const eqBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.2 - bar * 0.032, 0.02, 0.044),
      bar === 1 ? trimMetallicMat : visorMat
    );
    eqBar.position.set(0, 1.28 - bar * 0.046, -0.18);
    crTorsoGroup.add(eqBar);
  }

  for (const kSide of [-1, 1]) {
    const crKatana = new THREE.Group();
    crKatana.position.set(0, 1.18, torsoDepth * 0.46 + 0.098 + (kSide > 0 ? 0.02 : 0));
    crKatana.rotation.z = kSide * 0.52;
    const saya = new THREE.Mesh(
      new THREE.CylinderGeometry(0.017, 0.013, 0.72, 8),
      armorMat
    );
    saya.position.set(0, -0.08, 0);
    const neonEdge = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.007, 0.68, 4, 8),
      visorMat
    );
    neonEdge.position.set(0, -0.08, 0.012);
    const hilt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.016, 0.22, 8),
      trimMetallicMat
    );
    hilt.position.set(0, 0.4, 0);
    crKatana.add(saya, neonEdge, hilt);
    crTorsoGroup.add(crKatana);
  }

  crTorsoGroup.add(crChestArmor, crHighCollar, crCollarNeon);
  bodyGroup.add(crTorsoGroup);
  roninDetails.push(crTorsoGroup);

  // ============================================================================
  // SUIT 7 TORSO (`bio_viper` — BIO-VIPER OPERATIVE [ANIMATED]: Venom-Jade Carapace + Glowing Acid-Lime Neural Conduits)
  // ============================================================================
  const bvTorsoGroup = new THREE.Group();
  const bvCarapace = new THREE.Mesh(
    new THREE.CylinderGeometry(torsoWidth * 0.52, torsoWidth * 0.4, 0.32, 12),
    armorMat
  );
  bvCarapace.scale.set(1.05, 1.0, 0.68);
  bvCarapace.position.set(0, 1.23, 0);

  for (let rib = 0; rib < 3; rib++) {
    for (const rSide of [-1, 1]) {
      const viperRib = new THREE.Mesh(
        new THREE.ConeGeometry(0.078, 0.15, 6),
        secondaryPlateMat
      );
      viperRib.scale.set(1.12, 1.0, 0.44);
      viperRib.position.set(rSide * (0.108 - rib * 0.011), 1.28 - rib * 0.068, -0.174);
      viperRib.rotation.z = rSide * -1.18;
      bvTorsoGroup.add(viperRib);
    }
  }

  const bvVenomCore = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.044, 0.048, 6),
    visorMat
  );
  bvVenomCore.rotation.x = Math.PI / 2;
  bvVenomCore.position.set(0, 1.24, -0.188);

  for (const cSide of [-1, 1]) {
    const conduitCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(cSide * 0.042, 1.24, -0.186),
      new THREE.Vector3(cSide * 0.155, 1.29, -0.145),
      new THREE.Vector3(cSide * 0.195, 1.34, -0.02),
      new THREE.Vector3(cSide * 0.105, 1.25, torsoDepth * 0.46 + 0.078),
    ]);
    const conduitTube = new THREE.Mesh(
      new THREE.TubeGeometry(conduitCurve, 16, 0.012, 8, false),
      visorMat
    );
    bvTorsoGroup.add(conduitTube);
  }

  for (let node = 0; node < 4; node++) {
    const spineNode = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042 - node * 0.004, 0.036 - node * 0.004, 0.042, 6),
      node % 2 === 0 ? visorMat : secondaryPlateMat
    );
    spineNode.rotation.x = Math.PI / 2;
    spineNode.position.set(0, 1.31 - node * 0.074, torsoDepth * 0.46 + 0.078);
    bvTorsoGroup.add(spineNode);
  }

  bvTorsoGroup.add(bvCarapace, bvVenomCore);
  bodyGroup.add(bvTorsoGroup);
  viperDetails.push(bvTorsoGroup);

  // 7 & 8. Articulated Left & Right Arms (Calibrated to VANGUARD_BONE_WORLD_REST for 44-bone SkinnedMesh)
  const buildArmRig = (
    isLeft: boolean
  ): {
    shoulderGroup: THREE.Group;
    elbowGroup: THREE.Group;
    wristGroup: THREE.Group;
    handMesh: THREE.Mesh;
  } => {
    const sideSign = isLeft ? -1 : 1;
    const armRest = isLeft ? VANGUARD_BONE_WORLD_REST.leftArm : VANGUARD_BONE_WORLD_REST.rightArm;
    const wristRest = isLeft ? VANGUARD_BONE_WORLD_REST.leftWrist : VANGUARD_BONE_WORLD_REST.rightWrist;
    const fingersRest = isLeft ? VANGUARD_BONE_WORLD_REST.leftFingers : VANGUARD_BONE_WORLD_REST.rightFingers;

    const shoulderGroup = new THREE.Group();
    shoulderGroup.position.set(armRest[0], armRest[1], armRest[2]);
    shoulderGroup.rotation.set(0, 0, 0);

    const deltoidSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.068, 18, 14),
      suitMat
    );
    deltoidSphere.position.set(0, -0.008, 0);

    // Non-cylindrical vertex-sculpted combat shirt upper arm (for non-Vanguard cosmetic suits)
    const upperArm = new THREE.Mesh(
      isLeft ? sharedLeftUpperArmGeo : sharedRightUpperArmGeo,
      suitMat
    );
    upperArm.position.set(0, 0, 0);

    const bicepStrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.061, 0.059, 0.018, 18),
      rubberMat
    );
    bicepStrap.position.set(0, -0.145, 0);

    const upperArmBaseGroup = new THREE.Group();
    upperArmBaseGroup.add(deltoidSphere, upperArm, bicepStrap);
    shoulderGroup.add(upperArmBaseGroup);
    addNonVanguardDetail(upperArmBaseGroup);

    // --- KURO-ONI & CYBER-RONIN SHOULDER SODE ---
    const oniSodeGroup = new THREE.Group();
    for (let s = 0; s < 3; s++) {
      const sodePlate = new THREE.Mesh(
        new THREE.CylinderGeometry(0.092, 0.102, 0.074, 10),
        s % 2 === 0 ? secondaryPlateMat : armorMat
      );
      sodePlate.scale.set(0.36, 1.0, 1.2);
      sodePlate.position.set(sideSign * (0.062 + s * 0.011), 0.052 - s * 0.062, 0);
      sodePlate.rotation.z = sideSign * -0.22;
      const sodeGoldRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.098, 0.104, 0.016, 10),
        s === 0 ? trimMetallicMat : visorMat
      );
      sodeGoldRim.scale.set(0.38, 1.0, 1.22);
      sodeGoldRim.position.set(sideSign * (0.064 + s * 0.011), 0.084 - s * 0.062, 0);
      sodeGoldRim.rotation.z = sideSign * -0.22;
      oniSodeGroup.add(sodePlate, sodeGoldRim);
    }
    const roninSodeClone = oniSodeGroup.clone();
    shoulderGroup.add(roninSodeClone);
    roninDetails.push(roninSodeClone);

    // --- FOUNDRY HAZARD PAULDRON ---
    const fhPauldronGroup = new THREE.Group();
    const fhDrumShield = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.098, 0.16, 12),
      armorMat
    );
    fhDrumShield.position.set(sideSign * 0.032, 0.005, 0);
    fhDrumShield.rotation.z = sideSign * -0.22;
    const fhHazardCap = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.12, 0.12),
      hazardStripeMat
    );
    fhHazardCap.position.set(sideSign * 0.096, 0.01, 0);
    fhHazardCap.rotation.z = sideSign * -0.22;
    fhPauldronGroup.add(fhDrumShield, fhHazardCap);
    shoulderGroup.add(fhPauldronGroup);
    foundryDetails.push(fhPauldronGroup);

    // --- COBALT SPECTRE & APEX STRIKER PAULDRON ---
    const apPauldronGroup = new THREE.Group();
    const apFinPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.084, 0.15, 0.12),
      secondaryPlateMat
    );
    apFinPlate.position.set(sideSign * 0.042, 0.022, 0);
    apFinPlate.rotation.z = sideSign * -0.3;
    const apEdgeGlow = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.009, 0.12, 4, 8),
      visorMat
    );
    apEdgeGlow.position.set(sideSign * 0.08, 0.028, -0.03);
    apEdgeGlow.rotation.z = sideSign * -0.3;
    apPauldronGroup.add(apFinPlate, apEdgeGlow);
    shoulderGroup.add(apPauldronGroup);
    spectreDetails.push(apPauldronGroup);
    const apexPauldronClone = apPauldronGroup.clone();
    shoulderGroup.add(apexPauldronClone);
    apexDetails.push(apexPauldronClone);

    // --- BIO-VIPER PAULDRON ---
    const bvPauldronGroup = new THREE.Group();
    const bvScaleDome = new THREE.Mesh(
      new THREE.ConeGeometry(0.094, 0.18, 10),
      armorMat
    );
    bvScaleDome.position.set(sideSign * 0.036, 0.022, 0);
    bvScaleDome.rotation.z = sideSign * -0.36;
    const bvArmTube = new THREE.Mesh(
      new THREE.TorusGeometry(0.08, 0.011, 8, 14),
      visorMat
    );
    bvArmTube.rotation.y = Math.PI / 2;
    bvArmTube.position.set(sideSign * 0.062, -0.02, 0);
    bvPauldronGroup.add(bvScaleDome, bvArmTube);
    shoulderGroup.add(bvPauldronGroup);
    viperDetails.push(bvPauldronGroup);

    // Elbow & Forearm Group (L1 = 0.2500m rest offset)
    const elbowGroup = new THREE.Group();
    elbowGroup.position.set(0, -0.2500, 0);
    elbowGroup.rotation.set(0, 0, 0);

    const elbowPad = new THREE.Mesh(
      new THREE.SphereGeometry(0.044, 16, 12),
      rubberMat
    );
    elbowPad.scale.set(0.92, 1.06, 0.88);
    elbowPad.position.set(0, -0.006, 0.008);

    const elbowHardCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 14, 10),
      armorMat
    );
    elbowHardCap.scale.set(0.9, 0.95, 0.65);
    elbowHardCap.position.set(0, -0.006, 0.022);

    const forearm = new THREE.Mesh(
      isLeft ? sharedLeftForearmGeo : sharedRightForearmGeo,
      suitMat
    );
    forearm.position.set(0, 0, -0.004);

    const wristCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.041, 0.038, 0.042, 18),
      rubberMat
    );
    wristCollar.position.set(0, -0.258, -0.012);

    const forearmBaseGroup = new THREE.Group();
    forearmBaseGroup.add(elbowPad, elbowHardCap, forearm, wristCollar);

    if (isLeft) {
      const tacWatchCase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, 0.009, 14),
        gunmetalHardwareMat
      );
      tacWatchCase.rotation.z = Math.PI / 2;
      tacWatchCase.position.set(-0.039, -0.242, -0.012);
      const tacWatchBezel = new THREE.Mesh(
        new THREE.TorusGeometry(0.014, 0.002, 6, 14),
        trimMetallicMat
      );
      tacWatchBezel.rotation.y = Math.PI / 2;
      tacWatchBezel.position.set(-0.043, -0.242, -0.012);
      forearmBaseGroup.add(tacWatchCase, tacWatchBezel);
    }

    elbowGroup.add(forearmBaseGroup);
    addNonVanguardDetail(forearmBaseGroup);

    // Dorsal Forearm Aegis Vambrace Protection for Vanguard & tactical suits
    const vgForearmTemplate = new THREE.Group();
    const vgVambracePlate = new THREE.Mesh(
      sharedCurvedVambraceGeo,
      armorMat
    );
    vgVambracePlate.scale.set(0.92, 0.94, 0.90);
    vgVambracePlate.rotation.y = sideSign * -Math.PI / 2;
    vgVambracePlate.position.set(sideSign * 0.044, -0.132, -0.006);

    for (const strapY of [-0.082, -0.182]) {
      const fStrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.049, 0.046, 0.016, 16),
        rubberMat
      );
      fStrap.position.set(0, strapY, -0.006);
      vgForearmTemplate.add(fStrap);
    }

    const vgForearmGoldTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.052, 0.050, 0.012, 16),
      trimMetallicMat
    );
    vgForearmGoldTop.position.set(0, -0.068, -0.006);

    const vgForearmGoldPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.042, 0.012, 16),
      trimMetallicMat
    );
    vgForearmGoldPin.position.set(0, -0.205, -0.006);

    const vgForearmGoldRail = new THREE.Mesh(
      new THREE.BoxGeometry(0.010, 0.145, 0.014),
      trimMetallicMat
    );
    vgForearmGoldRail.position.set(sideSign * 0.052, -0.136, -0.006);

    vgForearmTemplate.add(
      vgVambracePlate,
      vgForearmGoldTop,
      vgForearmGoldPin,
      vgForearmGoldRail
    );
    for (const otherForearmArr of [
      vanguardDetails,
      foundryDetails,
      spectreDetails,
      apexDetails,
      viperDetails,
    ]) {
      const clonedForearm = vgForearmTemplate.clone();
      elbowGroup.add(clonedForearm);
      otherForearmArr.push(clonedForearm);
    }

    // Kuro-Oni & Cyber-Ronin Forearm (4-Tier Laminar Oda-Gote Samurai Gauntlet + Swept Kote Side-Blades)
    const oniForearmGroup = new THREE.Group();
    const oniKotePlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.046, 0.21, 12),
      secondaryPlateMat
    );
    oniKotePlate.position.set(0, -0.142, -0.008);

    for (let lame = 0; lame < 4; lame++) {
      const lameY = -0.068 - lame * 0.046;
      const lameR = 0.058 - lame * 0.003;
      const lameBand = new THREE.Mesh(
        new THREE.CylinderGeometry(lameR, lameR * 0.96, 0.032, 10),
        lame % 2 === 0 ? secondaryPlateMat : armorMat
      );
      lameBand.position.set(0, lameY, -0.008);
      const lameGoldRim = new THREE.Mesh(
        new THREE.CylinderGeometry(lameR + 0.002, lameR + 0.001, 0.008, 10),
        trimMetallicMat
      );
      lameGoldRim.position.set(0, lameY - 0.014, -0.008);
      oniForearmGroup.add(lameBand, lameGoldRim);
    }

    const oniWristBlade = new THREE.Mesh(
      new THREE.ConeGeometry(0.018, 0.24, 4),
      visorMat
    );
    oniWristBlade.position.set(sideSign * 0.060, -0.142, -0.022);
    oniWristBlade.rotation.x = Math.PI - 0.12;
    const oniBladeMount = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.013, 0.17, 8),
      trimMetallicMat
    );
    oniBladeMount.position.set(sideSign * 0.052, -0.142, -0.016);
    oniForearmGroup.add(oniKotePlate, oniWristBlade, oniBladeMount);

    elbowGroup.add(oniForearmGroup);
    kuroOniDetails.push(oniForearmGroup);

    const roninForearmClone = oniForearmGroup.clone();
    elbowGroup.add(roninForearmClone);
    roninDetails.push(roninForearmClone);

    // Articulated Wrist Pivot & 3-Joint 5-Finger Hand (L2 = 0.3300m rest offset)
    const wristGroup = new THREE.Group();
    wristGroup.name = isLeft ? 'LEFT_HAND_WRIST' : 'RIGHT_HAND_WRIST';
    wristGroup.position.set(0, -0.3300, 0);
    wristGroup.rotation.set(0, 0, 0);

    const palmGroup = new THREE.Group();
    palmGroup.name = isLeft ? 'LEFT_HAND_PALM' : 'RIGHT_HAND_PALM';
    palmGroup.position.set(0, 0, 0);
    // Rotate right palmGroup +90 deg around Y at bind time so right-hand finger +X curl bends into the palm (-X world)
    palmGroup.rotation.set(0, isLeft ? 0 : Math.PI / 2, 0);
    wristGroup.add(palmGroup);

    const hand = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.025, 0.028, 10, 14),
      bootLeatherMat
    );
    hand.name = isLeft ? 'LEFT_HAND_MESH' : 'RIGHT_HAND_MESH';
    hand.scale.set(1.12, 1.0, 0.66);
    hand.position.set(0, -0.024, -0.004);

    const thenarMound = new THREE.Mesh(
      new THREE.SphereGeometry(0.017, 10, 8),
      bootLeatherMat
    );
    thenarMound.scale.set(0.9, 1.25, 0.78);
    thenarMound.position.set(-sideSign * 0.018, -0.018, -0.01);

    const palmGripPad = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.021, 0.02, 6, 10),
      rubberMat
    );
    palmGripPad.scale.set(1.1, 1.0, 0.42);
    palmGripPad.position.set(0, -0.025, -0.016);

    const dorsalArmorPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.044, 0.012),
      secondaryPlateMat
    );
    dorsalArmorPlate.position.set(0, -0.022, 0.014);

    const dorsalGoldCrest = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.034, 0.014),
      trimMetallicMat
    );
    dorsalGoldCrest.position.set(0, -0.022, 0.016);

    const knuckleDomes: THREE.Mesh[] = [];
    for (let k = 0; k < 4; k++) {
      const knuckleDome = new THREE.Mesh(
        new THREE.SphereGeometry(0.0072, 8, 8),
        trimMetallicMat
      );
      knuckleDome.scale.set(1.0, 0.85, 0.85);
      knuckleDome.position.set((-0.018 + k * 0.012) * -sideSign, -0.044, 0.014);
      knuckleDomes.push(knuckleDome);
    }

    const knuckleGoldAccent = new THREE.Mesh(
      new THREE.BoxGeometry(0.040, 0.007, 0.010),
      trimMetallicMat
    );
    knuckleGoldAccent.position.set(0, -0.040, 0.016);

    const palmArmorBaseGroup = new THREE.Group();
    palmArmorBaseGroup.add(
      thenarMound,
      palmGripPad,
      dorsalArmorPlate,
      dorsalGoldCrest,
      knuckleGoldAccent,
      ...knuckleDomes
    );
    palmGroup.add(palmArmorBaseGroup);
    addNonVanguardDetail(hand, palmArmorBaseGroup);

    const toPalmLocal = (dx: number, dy: number, dz: number): [number, number, number] =>
      isLeft ? [dx, dy, dz] : [-dz, dy, dx];

    const buildTpFingerChain = (
      fingerName: string,
      restPts: readonly (readonly [number, number, number])[],
      r: number,
      lProx: number,
      lMid: number,
      lDist: number
    ) => {
      const p0 = restPts[0];
      const p1 = restPts[1];
      const p2 = restPts.length >= 3 ? restPts[2] : ([p1[0], p1[1] - 0.015, p1[2]] as const);

      const [p0x, p0y, p0z] = toPalmLocal(
        p0[0] - wristRest[0],
        p0[1] - wristRest[1],
        p0[2] - wristRest[2]
      );
      const [p1x, p1y, p1z] = toPalmLocal(
        p1[0] - p0[0],
        p1[1] - p0[1],
        p1[2] - p0[2]
      );
      const [p2x, p2y, p2z] = toPalmLocal(
        p2[0] - p1[0],
        p2[1] - p1[1],
        p2[2] - p1[2]
      );

      const proximal = new THREE.Group();
      proximal.name = `${isLeft ? 'LEFT' : 'RIGHT'}_${fingerName}_PROXIMAL`;
      proximal.position.set(p0x, p0y, p0z);
      proximal.rotation.set(0, 0, 0);
      const proxSeg = new THREE.Mesh(
        new THREE.CapsuleGeometry(r, lProx, 6, 8),
        bootLeatherMat
      );
      proxSeg.position.set(0, -lProx * 0.45, 0);
      const tprRib = new THREE.Mesh(
        new THREE.BoxGeometry(r * 1.1, lProx * 0.65, r * 0.55),
        rubberMat
      );
      tprRib.position.set(0, -lProx * 0.45, r * 0.72);
      proximal.add(proxSeg, tprRib);

      const intermediate = new THREE.Group();
      intermediate.name = `${isLeft ? 'LEFT' : 'RIGHT'}_${fingerName}_INTERMEDIATE`;
      intermediate.position.set(p1x, p1y, p1z);
      intermediate.rotation.set(0, 0, 0);
      const midSeg = new THREE.Mesh(
        new THREE.CapsuleGeometry(r * 0.9, lMid, 6, 8),
        bootLeatherMat
      );
      midSeg.position.set(0, -lMid * 0.45, 0);
      intermediate.add(midSeg);
      proximal.add(intermediate);

      const distal = new THREE.Group();
      distal.name = `${isLeft ? 'LEFT' : 'RIGHT'}_${fingerName}_DISTAL`;
      distal.position.set(p2x, p2y, p2z);
      distal.rotation.set(0, 0, 0);
      const distSeg = new THREE.Mesh(
        new THREE.CapsuleGeometry(r * 0.82, lDist, 6, 8),
        rubberMat
      );
      distSeg.position.set(0, -lDist * 0.45, 0);
      distal.add(distSeg);
      intermediate.add(distal);

      addNonVanguardDetail(proxSeg, tprRib, midSeg, distSeg);

      palmGroup.add(proximal);
      return { proximal, intermediate, distal };
    };

    const thumbChain = buildTpFingerChain(
      'THUMB',
      fingersRest.thumb,
      0.0098,
      0.023,
      0.017,
      0.013
    );
    const indexChain = buildTpFingerChain(
      'INDEX',
      fingersRest.index,
      0.009,
      0.025,
      0.018,
      0.013
    );
    const middleChain = buildTpFingerChain(
      'MIDDLE',
      fingersRest.middle,
      0.0092,
      0.027,
      0.019,
      0.014
    );
    const ringChain = buildTpFingerChain(
      'RING',
      fingersRest.ring,
      0.0088,
      0.025,
      0.017,
      0.013
    );
    const pinkyChain = buildTpFingerChain(
      'PINKY',
      fingersRest.pinky,
      0.0082,
      0.021,
      0.015,
      0.011
    );

    palmGroup.add(hand);
    const tpHandJoints = {
      wrist: wristGroup,
      palm: palmGroup,
      fingers: {
        thumb: thumbChain,
        index: indexChain,
        middle: middleChain,
        ring: ringChain,
        pinky: pinkyChain,
      },
    };
    wristGroup.userData.handJoints = tpHandJoints;
    hand.userData.handJoints = tpHandJoints;

    elbowGroup.add(wristGroup);
    shoulderGroup.add(elbowGroup);
    return { shoulderGroup, elbowGroup, wristGroup, handMesh: hand };
  };

  const leftArmBuilt = buildArmRig(true);
  const rightArmBuilt = buildArmRig(false);
  const leftArm = leftArmBuilt.shoulderGroup;
  const leftForearm = leftArmBuilt.elbowGroup;
  const leftWrist = leftArmBuilt.wristGroup;
  const leftHand = leftArmBuilt.handMesh;
  const rightArm = rightArmBuilt.shoulderGroup;
  const rightForearm = rightArmBuilt.elbowGroup;
  const rightWrist = rightArmBuilt.wristGroup;
  const rightHand = rightArmBuilt.handMesh;
  bodyGroup.add(leftArm, rightArm);

  // 9. Equipped Full-Scale Two-Handed Third-Person Tactical Weapon Mount
  const gunProp = new THREE.Group();
  gunProp.position.set(0.028, 1.148, -0.232);
  gunProp.rotation.set(0, 0, 0);
  bodyGroup.add(gunProp);

  // 10. Head & Helmet Group (Calibrated to VANGUARD_BONE_WORLD_REST.headGroup)
  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.068, 0.125, 20),
    suitMat
  );
  neckMesh.position.set(0, 1.425, 0);
  bodyGroup.add(neckMesh);
  addNonVanguardDetail(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(
    VANGUARD_BONE_WORLD_REST.headGroup[0],
    VANGUARD_BONE_WORLD_REST.headGroup[1],
    VANGUARD_BONE_WORLD_REST.headGroup[2]
  );
  headGroup.rotation.set(0, 0, 0);
  headGroup.scale.set(1, 1, 1);
  bodyGroup.add(headGroup);

  // Internal balaclava cranium & visor for non-Vanguard cosmetic suits
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.116, 24, 20), suitMat);
  headGroup.add(headMesh);

  const visorFrame = new THREE.Mesh(
    new THREE.SphereGeometry(
      0.123,
      32,
      18,
      Math.PI * 1.19,
      Math.PI * 0.62,
      Math.PI * 0.39,
      Math.PI * 0.175
    ),
    reflectiveVisorGlassMat
  );
  visorFrame.scale.set(0.93, 1.0, 1.06);
  visorFrame.position.set(0, 0.012, -0.006);

  const visorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.0045, 0.014),
    visorMat
  );
  visorMesh.position.set(0, -0.012, -0.128);
  headGroup.add(visorFrame, visorMesh);
  addNonVanguardDetail(headMesh, visorFrame, visorMesh);

  // ============================================================================
  // SUIT 2 HEAD (`kuro_oni` — Kabuto, Kuwagata Horns, Shikoro & Oni Menpo baked in KURO_ONI_SKINNED_BODY)
  // ============================================================================

  // ============================================================================
  // SUIT 3 HEAD (`foundry_hazard` — Heavy Industrial Blast Dome + Dual Filtration Drums + Roof Beacon)
  // ============================================================================
  const fhHeadDetails = new THREE.Group();
  const fhBlastDome = new THREE.Mesh(
    new THREE.CylinderGeometry(0.148, 0.162, 0.195, 14),
    armorMat
  );
  fhBlastDome.position.set(0, 0.018, 0.008);
  const fhVisorCageBarTop = new THREE.Mesh(
    new THREE.TorusGeometry(0.148, 0.01, 8, 16, Math.PI),
    secondaryPlateMat
  );
  fhVisorCageBarTop.rotation.x = Math.PI / 2;
  fhVisorCageBarTop.rotation.z = Math.PI;
  fhVisorCageBarTop.position.set(0, 0.042, -0.015);
  const fhVisorCageBarBot = fhVisorCageBarTop.clone();
  fhVisorCageBarBot.position.y = -0.018;

  for (const rSide of [-1, 1]) {
    const filterDrum = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.038, 0.068, 12),
      secondaryPlateMat
    );
    filterDrum.position.set(rSide * 0.098, -0.052, -0.118);
    filterDrum.rotation.x = Math.PI / 2;
    filterDrum.rotation.z = rSide * 0.48;
    const drumStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.044, 0.044, 0.024, 12),
      hazardStripeMat
    );
    drumStripe.position.set(rSide * 0.098, -0.052, -0.118);
    drumStripe.rotation.x = Math.PI / 2;
    drumStripe.rotation.z = rSide * 0.48;
    fhHeadDetails.add(filterDrum, drumStripe);
  }

  const fhBeaconBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.044, 0.026, 10),
    secondaryPlateMat
  );
  fhBeaconBase.position.set(0, 0.125, 0);
  const fhBeaconLamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.032, 0.036, 10),
    visorMat
  );
  fhBeaconLamp.position.set(0, 0.15, 0);

  fhHeadDetails.add(fhBlastDome, fhVisorCageBarTop, fhVisorCageBarBot, fhBeaconBase, fhBeaconLamp);
  headGroup.add(fhHeadDetails);
  foundryDetails.push(fhHeadDetails);

  // ============================================================================
  // SUIT 4 HEAD (`cobalt_spectre` — Smooth Aerodynamic Stealth Recon Helmet + V-Shaped Brow Shield)
  // ============================================================================
  const csHeadDetails = new THREE.Group();
  const csAeroCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.152, 18, 14),
    armorMat
  );
  csAeroCrown.scale.set(0.95, 0.94, 1.1);
  csAeroCrown.position.set(0, 0.026, 0.014);

  const csStealthMandible = new THREE.Mesh(
    new THREE.CylinderGeometry(0.126, 0.098, 0.088, 8),
    secondaryPlateMat
  );
  csStealthMandible.position.set(0, -0.052, -0.026);

  const csCrestFin = new THREE.Mesh(
    new THREE.BoxGeometry(0.018, 0.068, 0.19),
    secondaryPlateMat
  );
  csCrestFin.position.set(0, 0.138, 0.024);
  csCrestFin.rotation.x = -0.18;

  csHeadDetails.add(csAeroCrown, csStealthMandible, csCrestFin);
  headGroup.add(csHeadDetails);
  spectreDetails.push(csHeadDetails);

  // ============================================================================
  // SUIT 5 HEAD (`crimson_apex` — Tournament Carbon-Crimson Speed Helmet + Swept Aero Ears)
  // ============================================================================
  const apHeadDetails = new THREE.Group();
  const apHelmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.154, 18, 14),
    armorMat
  );
  apHelmetShell.scale.set(0.96, 0.92, 1.1);
  apHelmetShell.position.set(0, 0.026, 0.012);

  const apCrimsonCrest = new THREE.Mesh(
    new THREE.ConeGeometry(0.038, 0.2, 4),
    secondaryPlateMat
  );
  apCrimsonCrest.rotation.x = -Math.PI / 2 - 0.2;
  apCrimsonCrest.position.set(0, 0.138, -0.015);

  const apJawGuard = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.096, 0.085, 10),
    secondaryPlateMat
  );
  apJawGuard.position.set(0, -0.052, -0.028);

  for (const wSide of [-1, 1]) {
    const aeroEarFin = new THREE.Mesh(
      new THREE.ConeGeometry(0.026, 0.16, 4),
      trimMetallicMat
    );
    aeroEarFin.position.set(wSide * 0.145, 0.038, 0.045);
    aeroEarFin.rotation.x = -0.85;
    aeroEarFin.rotation.z = wSide * -0.25;
    apHeadDetails.add(aeroEarFin);
  }

  apHeadDetails.add(apHelmetShell, apCrimsonCrest, apJawGuard);
  headGroup.add(apHeadDetails);
  apexDetails.push(apHeadDetails);

  // ============================================================================
  // SUIT 6 HEAD (`cyber_ronin` — Neo-Cyberia 1999 Street-Samurai Helmet + Cyber-Cat/Fox Antenna Ears + Synthwave Visor Shade)
  // ============================================================================
  const crHeadDetails = new THREE.Group();
  const crHelmetBowl = new THREE.Mesh(
    new THREE.SphereGeometry(0.154, 18, 14),
    armorMat
  );
  crHelmetBowl.scale.set(0.98, 0.94, 1.06);
  crHelmetBowl.position.set(0, 0.028, 0.012);

  const crVisorBrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.02, 0.1),
    trimMetallicMat
  );
  crVisorBrim.position.set(0, 0.055, -0.118);
  crVisorBrim.rotation.x = 0.18;

  for (const eSide of [-1, 1]) {
    const cyberEarOuter = new THREE.Mesh(
      new THREE.ConeGeometry(0.034, 0.14, 4),
      secondaryPlateMat
    );
    cyberEarOuter.position.set(eSide * 0.112, 0.152, -0.015);
    cyberEarOuter.rotation.z = eSide * -0.28;
    cyberEarOuter.rotation.x = -0.15;
    const cyberEarNeon = new THREE.Mesh(
      new THREE.ConeGeometry(0.02, 0.115, 4),
      visorMat
    );
    cyberEarNeon.position.set(eSide * 0.112, 0.152, -0.024);
    cyberEarNeon.rotation.z = eSide * -0.28;
    cyberEarNeon.rotation.x = -0.15;
    crHeadDetails.add(cyberEarOuter, cyberEarNeon);
  }

  const crChinMask = new THREE.Mesh(
    new THREE.CylinderGeometry(0.126, 0.098, 0.088, 10),
    secondaryPlateMat
  );
  crChinMask.position.set(0, -0.052, -0.026);

  crHeadDetails.add(crHelmetBowl, crVisorBrim, crChinMask);
  headGroup.add(crHeadDetails);
  roninDetails.push(crHeadDetails);

  // ============================================================================
  // SUIT 7 HEAD (`bio_viper` — Venom-Jade Viper Fang Helmet + Quad Acid-Lime Optical Sensors)
  // ============================================================================
  const bvHeadDetails = new THREE.Group();
  const bvViperHood = new THREE.Mesh(
    new THREE.SphereGeometry(0.156, 18, 14),
    armorMat
  );
  bvViperHood.scale.set(1.04, 0.92, 1.08);
  bvViperHood.position.set(0, 0.028, 0.012);

  for (const fSide of [-1, 1]) {
    const viperFang = new THREE.Mesh(
      new THREE.ConeGeometry(0.02, 0.088, 6),
      secondaryPlateMat
    );
    viperFang.position.set(fSide * 0.048, 0.032, -0.152);
    viperFang.rotation.x = Math.PI - 0.25;
    const viperEye = new THREE.Mesh(
      new THREE.SphereGeometry(0.016, 8, 8),
      visorMat
    );
    viperEye.position.set(fSide * 0.068, 0.035, -0.145);
    bvHeadDetails.add(viperFang, viperEye);
  }

  const bvMandible = new THREE.Mesh(
    new THREE.CylinderGeometry(0.126, 0.096, 0.088, 8),
    secondaryPlateMat
  );
  bvMandible.position.set(0, -0.054, -0.028);

  bvHeadDetails.add(bvViperHood, bvMandible);
  headGroup.add(bvHeadDetails);
  viperDetails.push(bvHeadDetails);

  // ============================================================================
  // SUIT 1 (`vanguard`) GENUINE ZBRUSH-SCULPTED SKINNED MESH & VISOR BINDING
  // ============================================================================
  const collectFingerBones = (wrist: THREE.Group): THREE.Object3D[] => {
    const hj = wrist.userData.handJoints;
    const out: THREE.Object3D[] = [];
    for (const fKey of ['thumb', 'index', 'middle', 'ring', 'pinky'] as const) {
      const chain = hj.fingers[fKey];
      out.push(chain.proximal, chain.intermediate, chain.distal);
    }
    return out;
  };

  const vanguardBoneNodes: THREE.Object3D[] = [
    bodyGroup,
    headGroup,
    leftLeg,
    leftLowerLeg,
    leftFoot,
    rightLeg,
    rightLowerLeg,
    rightFoot,
    leftArm,
    leftForearm,
    leftWrist,
    ...collectFingerBones(leftWrist),
    rightArm,
    rightForearm,
    rightWrist,
    ...collectFingerBones(rightWrist),
    hipsBone,
    spineBone,
    spine1Bone,
    spine2Bone,
    neckBone,
    leftClavicleBone,
    rightClavicleBone,
    leftToeBone,
    rightToeBone,
  ];

  // Update world matrices in exact bind pose before computing boneInverses
  root.updateMatrixWorld(true);
  // Keep 53-bone vanguardSkeleton 100% untouched for Vanguard & Kuro-Oni
  const vanguardSkeleton = new THREE.Skeleton(vanguardBoneNodes as unknown as THREE.Bone[]);
  vanguardSkeleton.calculateInverses();

  // Create shared 57-bone extendedSkeleton (exact same 53 live humanoid bone instances + 4 accessory bones)
  // used by the 5 remastered operators (`foundry_hazard`, `cobalt_spectre`, `crimson_apex`, `cyber_ronin`, `bio_viper`)
  const extendedBoneNodes: THREE.Object3D[] = [
    ...vanguardBoneNodes,
    tassetFrontBone,
    tassetLeftBone,
    tassetRightBone,
    tassetBackBone,
  ];
  const extendedSkeleton = new THREE.Skeleton(extendedBoneNodes as unknown as THREE.Bone[]);
  extendedSkeleton.calculateInverses();

  // Detach legacy primitive detail groups for the 5 remastered operators and replace with lazy 57-bone containers
  for (const remChassis of REMASTERED_OPERATOR_CHASSIS_LIST) {
    for (const legacyObj of suitDetailsByChassis[remChassis]) {
      legacyObj.visible = false;
      if (legacyObj.parent) {
        legacyObj.parent.remove(legacyObj);
      }
    }
    const lazySkinnedContainer = new THREE.Group();
    lazySkinnedContainer.name = `${remChassis.toUpperCase()}_SKINNED_RIG_CONTAINER`;
    lazySkinnedContainer.visible = false;
    bodyGroup.add(lazySkinnedContainer);
    suitDetailsByChassis[remChassis] = [lazySkinnedContainer];
  }

  const {
    bodyWithoutHelmetGeo: vgSkinnedBodyGeo,
    helmetGeo: vgSkinnedHelmetGeo,
    visorGeo: vgSkinnedVisorGeo,
  } = getVanguardSkinnedGeometries();
  const vgSkinnedMats = createVanguardSkinnedMaterials();

  const vanguardBodySkinnedMesh = new THREE.SkinnedMesh(vgSkinnedBodyGeo, vgSkinnedMats.bodyMat);
  vanguardBodySkinnedMesh.name = 'VANGUARD_SKINNED_BODY';
  vanguardBodySkinnedMesh.castShadow = true;
  vanguardBodySkinnedMesh.receiveShadow = true;
  vanguardBodySkinnedMesh.frustumCulled = false;
  vanguardBodySkinnedMesh.bind(vanguardSkeleton, new THREE.Matrix4());
  bodyGroup.add(vanguardBodySkinnedMesh);
  vanguardDetails.push(vanguardBodySkinnedMesh);

  const vanguardHelmetSkinnedMesh = new THREE.SkinnedMesh(vgSkinnedHelmetGeo, vgSkinnedMats.bodyMat);
  vanguardHelmetSkinnedMesh.name = 'VANGUARD_SKINNED_HELMET';
  vanguardHelmetSkinnedMesh.castShadow = true;
  vanguardHelmetSkinnedMesh.receiveShadow = true;
  vanguardHelmetSkinnedMesh.frustumCulled = false;
  vanguardHelmetSkinnedMesh.bind(vanguardSkeleton, new THREE.Matrix4());
  bodyGroup.add(vanguardHelmetSkinnedMesh);
  vanguardDetails.push(vanguardHelmetSkinnedMesh);

  const vanguardVisorMesh = new THREE.Mesh(vgSkinnedVisorGeo, vgSkinnedMats.visorMat);
  vanguardVisorMesh.name = 'VANGUARD_SKINNED_VISOR';
  vanguardVisorMesh.castShadow = true;
  vanguardVisorMesh.receiveShadow = true;
  headGroup.add(vanguardVisorMesh);
  vanguardDetails.push(vanguardVisorMesh);

  const vanguardFaceRig = createOperatorHumanHeadRig('vanguard');
  headGroup.add(vanguardFaceRig.root);

  // ============================================================================
  // SUIT 2 (`kuro_oni`) BESPOKE 53-BONE CYBER-SHOGUN SKINNED MESH & EMISSIVE RIG
  // ============================================================================
  const {
    bodyWithoutHelmetGeo: kuroSkinnedBodyGeo,
    helmetGeo: kuroSkinnedHelmetGeo,
    bodyEmissiveGeo: kuroSkinnedBodyEmissiveGeo,
    helmetEmissiveGeo: kuroSkinnedHelmetEmissiveGeo,
  } = getKuroOniSkinnedGeometries();
  const kuroSkinnedMats = createKuroOniSkinnedMaterials();

  const kuroOniBodySkinnedMesh = new THREE.SkinnedMesh(
    kuroSkinnedBodyGeo,
    kuroSkinnedMats.bodyMat
  );
  kuroOniBodySkinnedMesh.name = 'KURO_ONI_SKINNED_BODY';
  kuroOniBodySkinnedMesh.castShadow = true;
  kuroOniBodySkinnedMesh.receiveShadow = true;
  kuroOniBodySkinnedMesh.frustumCulled = false;
  kuroOniBodySkinnedMesh.bind(vanguardSkeleton, new THREE.Matrix4());
  bodyGroup.add(kuroOniBodySkinnedMesh);
  kuroOniDetails.push(kuroOniBodySkinnedMesh);

  const kuroOniHelmetSkinnedMesh = new THREE.SkinnedMesh(
    kuroSkinnedHelmetGeo,
    kuroSkinnedMats.bodyMat
  );
  kuroOniHelmetSkinnedMesh.name = 'KURO_ONI_SKINNED_HELMET';
  kuroOniHelmetSkinnedMesh.castShadow = true;
  kuroOniHelmetSkinnedMesh.receiveShadow = true;
  kuroOniHelmetSkinnedMesh.frustumCulled = false;
  kuroOniHelmetSkinnedMesh.bind(vanguardSkeleton, new THREE.Matrix4());
  bodyGroup.add(kuroOniHelmetSkinnedMesh);
  kuroOniDetails.push(kuroOniHelmetSkinnedMesh);

  const kuroOniEmissiveSkinnedMesh = new THREE.SkinnedMesh(
    kuroSkinnedBodyEmissiveGeo,
    kuroSkinnedMats.emissiveMat
  );
  kuroOniEmissiveSkinnedMesh.name = 'KURO_ONI_SKINNED_EMISSIVE';
  kuroOniEmissiveSkinnedMesh.castShadow = false;
  kuroOniEmissiveSkinnedMesh.receiveShadow = false;
  kuroOniEmissiveSkinnedMesh.frustumCulled = false;
  kuroOniEmissiveSkinnedMesh.bind(vanguardSkeleton, new THREE.Matrix4());
  bodyGroup.add(kuroOniEmissiveSkinnedMesh);
  kuroOniDetails.push(kuroOniEmissiveSkinnedMesh);

  const kuroOniHelmetEmissiveSkinnedMesh = new THREE.SkinnedMesh(
    kuroSkinnedHelmetEmissiveGeo,
    kuroSkinnedMats.emissiveMat
  );
  kuroOniHelmetEmissiveSkinnedMesh.name = 'KURO_ONI_SKINNED_HELMET_EMISSIVE';
  kuroOniHelmetEmissiveSkinnedMesh.castShadow = false;
  kuroOniHelmetEmissiveSkinnedMesh.receiveShadow = false;
  kuroOniHelmetEmissiveSkinnedMesh.frustumCulled = false;
  kuroOniHelmetEmissiveSkinnedMesh.bind(vanguardSkeleton, new THREE.Matrix4());
  bodyGroup.add(kuroOniHelmetEmissiveSkinnedMesh);
  kuroOniDetails.push(kuroOniHelmetEmissiveSkinnedMesh);

  const kuroOniFaceRig = createOperatorHumanHeadRig('kuro_oni');
  headGroup.add(kuroOniFaceRig.root);

  // Set initial two-handed tactical rifle ready pose after skeleton bind
  leftArm.rotation.set(0.95, -0.45, 0.32);
  leftForearm.rotation.set(0.55, 0, 0.16);
  rightArm.rotation.set(0.48, 0.14, -0.18);
  rightForearm.rotation.set(1.12, 0, -0.14);

  const applyInitialHandGrip = (wrist: THREE.Group, isLeftHand: boolean) => {
    const hj = wrist.userData.handJoints;
    if (!hj?.fingers) return;
    const s = isLeftHand ? -1 : 1;
    hj.fingers.thumb.proximal.rotation.set(0.45, s * 0.55, s * 0.35);
    hj.fingers.thumb.intermediate.rotation.set(0.42, 0, 0);
    hj.fingers.thumb.distal.rotation.set(0.35, 0, 0);
    hj.fingers.index.proximal.rotation.set(isLeftHand ? 1.15 : 0.58, 0, 0);
    hj.fingers.index.intermediate.rotation.set(isLeftHand ? 1.05 : 0.62, 0, 0);
    hj.fingers.index.distal.rotation.set(isLeftHand ? 0.75 : 0.45, 0, 0);
    for (const fk of ['middle', 'ring', 'pinky'] as const) {
      hj.fingers[fk].proximal.rotation.set(1.25, 0, 0);
      hj.fingers[fk].intermediate.rotation.set(1.15, 0, 0);
      hj.fingers[fk].distal.rotation.set(0.85, 0, 0);
    }
  };
  applyInitialHandGrip(leftWrist, true);
  applyInitialHandGrip(rightWrist, false);

  const builtRig: CharacterModelRig = {
    root,
    bodyGroup,
    headGroup,
    headMesh,
    visorMesh,
    leftLeg,
    leftLowerLeg,
    leftFoot,
    rightLeg,
    rightLowerLeg,
    rightFoot,
    leftArm,
    leftForearm,
    leftWrist,
    leftHand,
    rightArm,
    rightForearm,
    rightWrist,
    rightHand,
    hipsBone,
    spineBone,
    spine1Bone,
    spine2Bone,
    neckBone,
    leftClavicleBone,
    rightClavicleBone,
    leftToeBone,
    rightToeBone,
    tassetFrontBone,
    tassetLeftBone,
    tassetRightBone,
    tassetBackBone,
    extendedSkeleton,
    gunProp,
    chassisType: pal.chassisType,
    team,
    equippedCharacterSkin: effectiveSkinId,
    armorMat,
    secondaryPlateMat,
    visorMat,
    trimMetallicMat,
    suitMat,
    vanguardDetails,
    kuroOniDetails,
    suitDetailsByChassis,
    remasteredEmissiveMats: {},
    remasteredPartsByChassis: {
      vanguard: {
        meshes: [vanguardBodySkinnedMesh, vanguardHelmetSkinnedMesh],
        bodyMesh: vanguardBodySkinnedMesh,
        helmetMesh: vanguardHelmetSkinnedMesh,
        visorMesh: vanguardVisorMesh,
        bodyEmissiveMesh: null,
        helmetEmissiveMesh: null,
        bodyMat: vgSkinnedMats.bodyMat,
        emissiveMat: null,
        faceRig: vanguardFaceRig,
      },
      kuro_oni: {
        meshes: [
          kuroOniBodySkinnedMesh,
          kuroOniHelmetSkinnedMesh,
          kuroOniEmissiveSkinnedMesh,
          kuroOniHelmetEmissiveSkinnedMesh,
        ],
        bodyMesh: kuroOniBodySkinnedMesh,
        helmetMesh: kuroOniHelmetSkinnedMesh,
        visorMesh: null,
        bodyEmissiveMesh: kuroOniEmissiveSkinnedMesh,
        helmetEmissiveMesh: kuroOniHelmetEmissiveSkinnedMesh,
        bodyMat: kuroSkinnedMats.bodyMat,
        emissiveMat: kuroSkinnedMats.emissiveMat,
        faceRig: kuroOniFaceRig,
      },
    },
    helmetVisible: true,
    visorVisible: true,
    hitFlashMaterials: [
      armorMat,
      secondaryPlateMat,
      trimMetallicMat,
      vgSkinnedMats.bodyMat,
      kuroSkinnedMats.bodyMat,
    ],
  };

  // Batch static rigid sub-groups per material inside each procedural bone/suit container
  // (preserves SkinnedMeshes, bone transforms, hitFlashMaterials, visor animations, and skin switching 1:1)
  const batchSkipObj = (obj: THREE.Object3D) =>
    obj === gunProp ||
    obj === headMesh ||
    obj === visorMesh ||
    obj === vanguardBodySkinnedMesh ||
    obj === vanguardHelmetSkinnedMesh ||
    obj === vanguardVisorMesh ||
    obj === vanguardFaceRig.root ||
    obj === kuroOniBodySkinnedMesh ||
    obj === kuroOniHelmetSkinnedMesh ||
    obj === kuroOniEmissiveSkinnedMesh ||
    obj === kuroOniHelmetEmissiveSkinnedMesh ||
    obj === kuroOniFaceRig.root ||
    obj.name?.startsWith('OPERATOR_HUMAN_HEAD_') ||
    obj.name?.endsWith('_HUMAN_HEAD_RIG') ||
    Boolean(obj.userData?.handJoints);

  for (const grp of nonVanguardBaseGroups) {
    if (grp instanceof THREE.Group && grp.children.length >= 2) {
      batchStaticGroupByMaterial(grp, {
        skipInvisible: false,
        shouldSkipObject: batchSkipObj,
        namePrefix: 'CHAR_BASE_BATCH',
      });
    }
  }
  for (const grpList of Object.values(suitDetailsByChassis)) {
    for (const grp of grpList) {
      if (grp instanceof THREE.Group && grp.children.length >= 2) {
        batchStaticGroupByMaterial(grp, {
          skipInvisible: false,
          shouldSkipObject: batchSkipObj,
          namePrefix: 'CHAR_SUIT_BATCH',
        });
      }
    }
  }

  applyCharacterSkinToRig(builtRig, characterSkinId, team);
  updateCharacterWeaponProp(builtRig, 'assault_rifle');
  builtRig.root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (
      mesh.isMesh &&
      !(mesh as THREE.SkinnedMesh).isSkinnedMesh &&
      mesh !== shadowDisc &&
      mesh !== vanguardBodySkinnedMesh &&
      mesh !== vanguardHelmetSkinnedMesh &&
      mesh !== vanguardVisorMesh &&
      mesh !== kuroOniBodySkinnedMesh &&
      mesh !== kuroOniHelmetSkinnedMesh &&
      mesh !== kuroOniEmissiveSkinnedMesh &&
      mesh !== kuroOniHelmetEmissiveSkinnedMesh &&
      mesh.parent !== vanguardFaceRig.root &&
      mesh.parent !== kuroOniFaceRig.root
    ) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const geo = mesh.geometry as THREE.BufferGeometry | undefined;
      if (geo && geo.attributes.position && !geo.attributes.color) {
        const pos = geo.attributes.position as THREE.BufferAttribute;
        const nrm = geo.attributes.normal as THREE.BufferAttribute | undefined;
        geo.computeBoundingBox();
        const box = geo.boundingBox;
        const minY = box ? box.min.y : -0.1;
        const spanY = box ? Math.max(0.001, box.max.y - box.min.y) : 0.2;
        const colors = new Float32Array(pos.count * 3);
        for (let i = 0; i < pos.count; i++) {
          const yNorm = (pos.getY(i) - minY) / spanY;
          const ny = nrm ? nrm.getY(i) : 0.25;
          const ao = Math.max(0.56, Math.min(1.0, 0.82 + yNorm * 0.12 + ny * 0.08));
          colors[i * 3] = ao;
          colors[i * 3 + 1] = ao;
          colors[i * 3 + 2] = ao;
        }
        geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      }
    }
  });
  applyWeaponEnvironment(builtRig.root);
  return builtRig;
}

/**
 * Public entry point: builds the weapon rig, then installs the real see-through sight picture
 * (iron / reflex / holo) or marks the rig as scoped, records the ADS eye-line anchor, and calibrates
 * the 5-finger articulated hands against the weapon's grip and forend anchors.
 */
export function createWeaponModel(weaponId: WeaponId): WeaponViewmodelRig {
  const rig = createWeaponModelRaw(weaponId);
  const wDef = WEAPONS[weaponId] || WEAPONS.assault_rifle;
  rig.group.userData.__weaponId = weaponId;
  rig.viewmodelScale = getWeaponViewmodelScale(wDef);
  installSightPicture(rig, wDef);
  calibrateWeaponRigHands(weaponId, rig.group, rig.baseLeftHandPos);
  batchStaticWeaponAssemblies(rig.group, false);
  applyWeaponEnvironment(rig.group);
  return rig;
}

/**
 * Updates a third-person character rig's held weapon prop to match their equipped WeaponId.
 * Strips first-person floating sleeves/hands so the character's articulated 3D right & left hands
 * grip the full-scale weapon, and binds magazine, bolt/pump, and muzzle-flash groups for 3rd-person animations.
 */
interface CachedCharacterWeaponProp {
  group: THREE.Group;
  muzzleFlash: THREE.Group;
  magazineMesh: THREE.Object3D | null;
  boltOrPumpMesh: THREE.Object3D | null;
  baseMagPos: THREE.Vector3;
  baseBoltPos: THREE.Vector3;
  appliedSkinId?: string;
  cachedAnimNodes?: unknown;
}

export function updateCharacterWeaponProp(
  rig: CharacterModelRig,
  weaponId: WeaponId,
  weaponSkinId?: string
): void {
  const propCache = (rig.gunProp.userData.__propCache ??= new Map<
    WeaponId,
    CachedCharacterWeaponProp
  >()) as Map<WeaponId, CachedCharacterWeaponProp>;

  // Save current skin state on the outgoing cached entry before detaching
  const prevWeaponId = rig.equippedWeaponId;
  if (prevWeaponId && propCache.has(prevWeaponId)) {
    const prevEntry = propCache.get(prevWeaponId)!;
    prevEntry.appliedSkinId = rig.gunProp.userData.__appliedWeaponSkinId as string | undefined;
    prevEntry.cachedAnimNodes = rig.gunProp.userData.__cachedUltraAnimNodes;
  }

  while (rig.gunProp.children.length > 0) {
    rig.gunProp.remove(rig.gunProp.children[0]);
  }

  let entry = propCache.get(weaponId);
  if (!entry) {
    const wDef = WEAPONS[weaponId] || WEAPONS.assault_rifle;
    const wRig = createWeaponModelRaw(weaponId);
    wRig.group.userData.__weaponId = weaponId;
    installSightPicture(wRig, wDef);
    calibrateWeaponRigHands(weaponId, wRig.group, wRig.baseLeftHandPos);
    applyWeaponEnvironment(wRig.group);

    // Strip disembodied first-person hands & sleeves while keeping the 3D weapon hardware and muzzle flash
    for (const hideName of ['LEFT_HAND', 'RIGHT_HAND', 'RIGHT_FOREARM']) {
      const sub = wRig.group.getObjectByName(hideName);
      if (sub && sub.parent) sub.parent.remove(sub);
    }
    if (wRig.leftHandGroup && wRig.leftHandGroup.parent) {
      wRig.leftHandGroup.parent.remove(wRig.leftHandGroup);
    }
    const toRemove: THREE.Object3D[] = [];
    for (const child of wRig.group.children) {
      if (
        child instanceof THREE.Mesh &&
        (child.material === matSleeveFabric ||
          child.material === matGloveArmor ||
          child.material === PALETTE.sleeve ||
          child.material === PALETTE.glove)
      ) {
        toRemove.push(child);
      }
    }
    for (const ch of toRemove) {
      wRig.group.remove(ch);
    }

    // Batch all static third-person weapon meshes by material (collapses ~140 bot weapon draw calls down to ~8-12)
    batchStaticWeaponAssemblies(wRig.group, true);

    // Realistic military operator weapon proportions (matching reference M416-to-operator scale)
    const arch = wDef.archetype || 'assault_rifle';
    const tpScale =
      arch === 'pistol'
        ? 1.22
        : arch === 'sniper_rifle'
        ? 1.14
        : 1.18;
    wRig.group.scale.setScalar(tpScale);
    wRig.group.rotation.set(0, 0, 0);
    if (wRig.muzzleFlash) {
      wRig.muzzleFlash.visible = false;
    }
    wRig.group.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });

    entry = {
      group: wRig.group,
      muzzleFlash: wRig.muzzleFlash,
      magazineMesh: wRig.magazineMesh,
      boltOrPumpMesh: wRig.boltOrPumpMesh,
      baseMagPos: wRig.baseMagPos.clone(),
      baseBoltPos: wRig.baseBoltPos.clone(),
    };
    propCache.set(weaponId, entry);
  }

  rig.gunProp.userData.__weaponId = weaponId;
  rig.gunProp.userData.__appliedWeaponSkinId = entry.appliedSkinId;
  rig.gunProp.userData.__cachedUltraAnimNodes = entry.cachedAnimNodes;

  rig.gunProp.add(entry.group);
  rig.equippedWeaponId = weaponId;
  rig.tpWeaponGroup = entry.group;
  rig.tpMuzzleFlash = entry.muzzleFlash;
  rig.tpMagazineMesh = entry.magazineMesh ?? undefined;
  rig.tpBoltOrPumpMesh = entry.boltOrPumpMesh ?? undefined;
  rig.tpBaseMagPos = entry.baseMagPos.clone();
  rig.tpBaseBoltPos = entry.baseBoltPos.clone();

  if (weaponSkinId && rig.gunProp.userData.__appliedWeaponSkinId !== weaponSkinId) {
    applyWeaponSkinToGroup(rig.gunProp, weaponSkinId);
    for (const grpName of [ULTRA_LEGENDARY_ATTACHMENT_NAME, SHARED_SKIN_TRIM_ATTACHMENT_NAME]) {
      const attachGrp = rig.gunProp.getObjectByName(grpName);
      if (attachGrp && attachGrp instanceof THREE.Group && attachGrp.children.length >= 2) {
        batchStaticGroupByMaterial(attachGrp, {
          skipInvisible: false,
          shouldSkipObject: (obj) => {
            const role = obj.userData?.__ultraRole as string | undefined;
            return (
              (Boolean(role) && role !== 'pulse_emissive') ||
              obj instanceof THREE.Points ||
              obj instanceof THREE.Sprite
            );
          },
          namePrefix: 'TP_ULTRA_BATCH',
        });
      }
    }
    // Re-index animated ultra nodes cleanly after merging static decorative plates
    delete rig.gunProp.userData.__cachedUltraAnimNodes;
    entry.appliedSkinId = rig.gunProp.userData.__appliedWeaponSkinId as string | undefined;
    entry.cachedAnimNodes = rig.gunProp.userData.__cachedUltraAnimNodes;
  }
}

export function disposeCharacterRig(rig: CharacterModelRig): void {
  const propCache = rig.gunProp.userData.__propCache as
    | Map<WeaponId, { group: THREE.Group }>
    | undefined;
  if (propCache) {
    for (const entry of propCache.values()) {
      entry.group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose?.();
        }
      });
    }
    propCache.clear();
  }
  for (const mat of rig.hitFlashMaterials) {
    mat.dispose();
  }
}





