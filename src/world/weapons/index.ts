import type { WeaponId } from '../../../shared/weapons';
import type { WeaponViewmodelRig } from '../ProceduralModels';
import {
  buildAk47Rig,
  buildM4a1Rig,
  buildAn94Rig,
  buildFamasRig,
  buildMp5Rig,
  buildVssRig,
} from './riflesAndSmgs';
import {
  buildM1014Rig,
  buildChargeBusterRig,
  buildAwmRig,
  buildDesertEagleRig,
  buildUspRig,
} from './shotgunsSnipersPistols';
import {
  buildFlamethrowerRig,
  buildHeatgunPlasmaRig,
  buildTreatmentLaserGunRig,
  buildTreatmentGunRig,
  buildShieldGunRig,
  buildCrossbowRig,
  buildFgl24Rig,
} from './specialAndHeavy';
import {
  buildAugRig,
  buildG36Rig,
  buildGrozaRig,
  buildKingfisherRig,
  buildM7Rig,
  buildParafalRig,
  buildScarRig,
  buildXm8Rig,
  buildBizonRig,
  buildCg15Rig,
  buildMac10Rig,
  buildMp40Rig,
  buildP90Rig,
  buildSkorpRig,
  buildThompsonRig,
  buildUmpRig,
  buildVectorRig,
} from './batch2RiflesAndSmgs';
import {
  buildM1887Rig,
  buildM590Rig,
  buildMag7Rig,
  buildSpas12Rig,
  buildTrogonRig,
  buildHawkRig,
  buildKar98kRig,
  buildM24Rig,
  buildM82bRig,
  buildVsk94Rig,
  buildTreatmentSniperRig,
} from './batch3ShotgunsAndSnipers';
import {
  buildAc80Rig,
  buildM14Rig,
  buildSksRig,
  buildSvdDragunovRig,
  buildWinchesterRig,
  buildWoodpeckerRig,
  buildGatlingRig,
  buildKordRig,
  buildM249Rig,
  buildM60Rig,
  buildRpkRig,
} from './batch4DmrsAndLmgs';
import {
  buildG18Rig,
  buildHandCannonRig,
  buildM1873Rig,
  buildM1917Rig,
  buildM500Rig,
  buildMiniUziRig,
  buildM79Rig,
  buildMgl140Rig,
  buildRgs50Rig,
} from './batch5PistolsAndLaunchers';
import { LEGACY_WEAPON_BUILDERS } from './legacyWeapons';

const BUILDERS: Partial<Record<WeaponId, () => WeaponViewmodelRig>> = {
  // Batch 1 (18)
  ak47: buildAk47Rig,
  m4a1: buildM4a1Rig,
  an94: buildAn94Rig,
  famas: buildFamasRig,
  mp5: buildMp5Rig,
  vss: buildVssRig,
  m1014: buildM1014Rig,
  charge_buster: buildChargeBusterRig,
  awm: buildAwmRig,
  desert_eagle: buildDesertEagleRig,
  usp: buildUspRig,
  flamethrower: buildFlamethrowerRig,
  heatgun_plasma: buildHeatgunPlasmaRig,
  treatment_laser_gun: buildTreatmentLaserGunRig,
  treatment_gun: buildTreatmentGunRig,
  shield_gun: buildShieldGunRig,
  crossbow: buildCrossbowRig,
  fgl24: buildFgl24Rig,
  // Batch 2: Rifles & SMGs (17)
  aug: buildAugRig,
  g36: buildG36Rig,
  groza: buildGrozaRig,
  kingfisher: buildKingfisherRig,
  m7: buildM7Rig,
  parafal: buildParafalRig,
  scar: buildScarRig,
  xm8: buildXm8Rig,
  bizon: buildBizonRig,
  cg15: buildCg15Rig,
  mac10: buildMac10Rig,
  mp40_smg: buildMp40Rig,
  p90: buildP90Rig,
  skorp: buildSkorpRig,
  thompson: buildThompsonRig,
  ump: buildUmpRig,
  vector: buildVectorRig,
  // Batch 3: Shotguns & Snipers (11)
  m1887: buildM1887Rig,
  m590: buildM590Rig,
  mag7: buildMag7Rig,
  spas12: buildSpas12Rig,
  trogon: buildTrogonRig,
  hawk: buildHawkRig,
  kar98k: buildKar98kRig,
  m24: buildM24Rig,
  m82b: buildM82bRig,
  vsk94: buildVsk94Rig,
  treatment_sniper: buildTreatmentSniperRig,
  // Batch 4: DMRs & LMGs (11)
  ac80: buildAc80Rig,
  m14: buildM14Rig,
  sks: buildSksRig,
  svd_dragunov: buildSvdDragunovRig,
  winchester: buildWinchesterRig,
  woodpecker: buildWoodpeckerRig,
  gatling: buildGatlingRig,
  kord: buildKordRig,
  m249: buildM249Rig,
  m60: buildM60Rig,
  rpk: buildRpkRig,
  // Batch 5: Pistols & Launchers (9)
  g18: buildG18Rig,
  hand_cannon: buildHandCannonRig,
  m1873: buildM1873Rig,
  m1917: buildM1917Rig,
  m500: buildM500Rig,
  mini_uzi: buildMiniUziRig,
  m79: buildM79Rig,
  mgl140: buildMgl140Rig,
  rgs50: buildRgs50Rig,
  // Batch 6: 22 Legacy Archetype Variants with Dedicated Silhouettes (22)
  ...LEGACY_WEAPON_BUILDERS,
};

export const DEDICATED_MODEL_WEAPON_IDS = Object.keys(BUILDERS) as WeaponId[];

export function createCatalogueWeaponModel(weaponId: WeaponId): WeaponViewmodelRig | null {
  const builder = BUILDERS[weaponId];
  if (!builder) return null;
  const rig = builder();
  rig.group.name = `weapon_${weaponId}`;
  return rig;
}
