/**
 * OPERATION ZERO — weapon optics (single source of truth for sights and scopes).
 *
 * Every weapon gets a real, see-through sight picture so aiming down sights always has a usable
 * line of sight. Optic kinds:
 *   iron      front post + rear notch, no reticle overlay
 *   reflex    open-frame reflex sight, screen-centre dot reticle
 *   holo      open rectangular holo sight, screen-centre ring + dot reticle
 *   magnified 2x-6x optic: FOV zoom + ring scope overlay; the viewmodel is hidden while aiming
 *   sniper    8x-class scope: FOV zoom + full scope overlay; the viewmodel is hidden while aiming
 *
 * Pure data + a tiny resolver. No runtime imports from weapons.ts (avoids a circular import).
 */

export type OpticKind = 'iron' | 'reflex' | 'holo' | 'magnified' | 'sniper';

export interface OpticSpec {
  kind: OpticKind;
  /** Magnification steps for magnified/sniper optics (cycled with the zoom key). */
  zoomLevels?: number[];
  anchorZ?: number;
  frontPostZ?: number;
  eyeReliefZ?: number;
}

const iron: OpticSpec = { kind: 'iron' };
const reflex: OpticSpec = { kind: 'reflex' };
const holo: OpticSpec = { kind: 'holo' };
const mag = (...zoomLevels: number[]): OpticSpec => ({ kind: 'magnified', zoomLevels });
const snp = (...zoomLevels: number[]): OpticSpec => ({ kind: 'sniper', zoomLevels });

export const WEAPON_OPTIC_BY_ID: Record<string, OpticSpec> = {
  // ---- signature weapons ----
  assault_rifle: holo, // VX-47 Pulse Rifle
  smg: reflex, // K9 Vector
  sniper_rifle: snp(2, 4, 8), // SR-90 Rail Lance
  shotgun: iron, // SG-12 Breacher

  // ---- legacy registry IDs ----
  heavy_assault_rifle: iron,
  burst_rifle: reflex,
  precision_rifle: mag(3),
  heavy_rifle: iron,
  mp40_smg: iron,
  lightweight_smg: reflex,
  suppressed_smg: reflex,
  high_cap_smg: reflex,
  precision_bolt_sniper: snp(4, 8, 12),
  semi_auto_sniper: snp(2, 4, 6),
  heavy_marksman_rifle: mag(2, 4),
  compact_shotgun: iron,
  combat_shotgun: iron,
  tactical_shotgun: reflex,
  defensive_shotgun: iron,
  service_pistol: iron,
  heavy_pistol: iron,
  fast_draw_pistol: iron,
  suppressed_pistol: iron,
  plasma_rifle: holo,
  pulse_smg: holo,
  energy_marksman_rifle: mag(2, 4),
  pulse_sidearm: iron,

  // ---- catalogue A: assault / advanced rifle-class ----
  ak47: iron,
  an94: reflex,
  aug: mag(2), // integrated carry-handle optic
  famas: iron,
  g36: holo,
  groza: reflex,
  heatgun_plasma: holo,
  kingfisher: reflex,
  m4a1: reflex,
  m7: holo,
  parafal: iron,
  scar: holo,
  shield_gun: iron,
  treatment_laser_gun: holo,
  xm8: holo,

  // ---- catalogue B: SMG ----
  bizon: iron,
  cg15: reflex,
  mac10: iron,
  mp5: reflex,
  p90: holo,
  skorp: iron,
  thompson: iron,
  ump: reflex,
  vector: reflex,
  vss: mag(2, 4, 6),

  // ---- catalogue C: shotguns ----
  charge_buster: holo,
  m1014: reflex,
  m1887: iron,
  m590: iron,
  mag7: iron,
  spas12: iron,
  trogon: iron,

  // ---- catalogue D: snipers ----
  awm: snp(4, 8, 12),
  hawk: snp(4, 8),
  kar98k: snp(4, 8),
  m24: snp(4, 8, 12),
  m82b: snp(6, 10, 14),
  treatment_sniper: snp(4, 8),
  vsk94: mag(4),

  // ---- catalogue E: DMR (magnified optics) ----
  ac80: mag(4),
  m14: mag(3),
  sks: mag(2),
  svd_dragunov: mag(4),
  winchester: mag(3),
  woodpecker: mag(3, 5),

  // ---- catalogue F: LMG ----
  gatling: iron,
  kord: iron,
  m249: holo,
  m60: iron,
  rpk: iron,

  // ---- catalogue G: pistols / secondary ----
  desert_eagle: iron,
  flamethrower: iron,
  g18: iron,
  hand_cannon: iron,
  m1873: iron,
  m1917: iron,
  m500: iron,
  mini_uzi: iron,
  treatment_gun: iron,
  usp: iron,

  // ---- catalogue H: launchers / bows ----
  crossbow: reflex,
  fgl24: iron,
  m79: iron,
  mgl140: iron,
  rgs50: holo,
};

const DEFAULT_BY_ARCHETYPE: Record<string, OpticSpec> = {
  assault_rifle: reflex,
  smg: reflex,
  sniper_rifle: snp(2, 4, 8),
  shotgun: iron,
  pistol: iron,
  experimental: holo,
};

const WORKSHOP_OVERRIDES: Record<string, { opticKind?: OpticKind; muzzleKind?: MuzzleAttachmentKind }> = {};

export type MuzzleAttachmentKind = 'factory' | 'suppressor' | 'compensator' | 'flash_hider';

export interface WeaponWorkshopModification {
  opticKind: OpticKind;
  muzzleKind: MuzzleAttachmentKind;
  isFactoryDefault: boolean;
}

const SNIPER_IDS = new Set([
  'sniper_rifle',
  'precision_bolt_sniper',
  'semi_auto_sniper',
  'awm',
  'hawk',
  'kar98k',
  'm24',
  'm82b',
  'treatment_sniper',
  'vsk94',
]);

const DMR_IDS = new Set([
  'heavy_marksman_rifle',
  'energy_marksman_rifle',
  'precision_rifle',
  'ac80',
  'm14',
  'sks',
  'svd_dragunov',
  'winchester',
  'woodpecker',
  'vss',
]);

const PISTOL_IDS = new Set([
  'service_pistol',
  'heavy_pistol',
  'fast_draw_pistol',
  'suppressed_pistol',
  'pulse_sidearm',
  'desert_eagle',
  'flamethrower',
  'g18',
  'hand_cannon',
  'm1873',
  'm1917',
  'm500',
  'mini_uzi',
  'treatment_gun',
  'usp',
]);

const REVOLVER_IDS = new Set(['hand_cannon', 'm1873', 'm1917', 'm500', 'heavy_pistol']);

const LAUNCHER_AND_SPECIAL_IDS = new Set([
  'crossbow',
  'fgl24',
  'm79',
  'mgl140',
  'rgs50',
  'flamethrower',
  'heatgun_plasma',
  'shield_gun',
  'treatment_laser_gun',
  'treatment_gun',
  'gatling',
]);

const SHOTGUN_IDS = new Set([
  'shotgun',
  'compact_shotgun',
  'combat_shotgun',
  'tactical_shotgun',
  'defensive_shotgun',
  'charge_buster',
  'm1014',
  'm1887',
  'm590',
  'mag7',
  'spas12',
  'trogon',
]);

export function getCompatibleOpticsForWeapon(weaponId: string): OpticKind[] {
  if (LAUNCHER_AND_SPECIAL_IDS.has(weaponId)) {
    const defKind = (WEAPON_OPTIC_BY_ID[weaponId] ?? iron).kind;
    return Array.from(new Set<OpticKind>(['iron', 'reflex', defKind]));
  }
  if (SNIPER_IDS.has(weaponId)) {
    return ['sniper', 'magnified', 'holo', 'iron'];
  }
  if (DMR_IDS.has(weaponId)) {
    return ['magnified', 'sniper', 'holo', 'reflex', 'iron'];
  }
  if (PISTOL_IDS.has(weaponId)) {
    return ['iron', 'reflex'];
  }
  if (SHOTGUN_IDS.has(weaponId)) {
    return ['iron', 'reflex', 'holo'];
  }
  return ['iron', 'reflex', 'holo', 'magnified'];
}

export function getCompatibleMuzzlesForWeapon(weaponId: string): MuzzleAttachmentKind[] {
  if (LAUNCHER_AND_SPECIAL_IDS.has(weaponId)) {
    return ['factory'];
  }
  if (REVOLVER_IDS.has(weaponId)) {
    return ['factory', 'compensator'];
  }
  if (SHOTGUN_IDS.has(weaponId)) {
    return ['factory', 'compensator', 'suppressor'];
  }
  return ['factory', 'suppressor', 'compensator', 'flash_hider'];
}

export function isOpticCompatibleWithWeapon(weaponId: string, opticKind: OpticKind): boolean {
  return getCompatibleOpticsForWeapon(weaponId).includes(opticKind);
}

export function isMuzzleCompatibleWithWeapon(
  weaponId: string,
  muzzleKind: MuzzleAttachmentKind
): boolean {
  return getCompatibleMuzzlesForWeapon(weaponId).includes(muzzleKind);
}

export function getWeaponWorkshopModification(weaponId: string): WeaponWorkshopModification {
  const defaultOptic = (WEAPON_OPTIC_BY_ID[weaponId] ?? iron).kind;
  const ov = WORKSHOP_OVERRIDES[weaponId];
  const opticKind = ov?.opticKind ?? defaultOptic;
  const muzzleKind = ov?.muzzleKind ?? 'factory';
  return {
    opticKind,
    muzzleKind,
    isFactoryDefault: opticKind === defaultOptic && muzzleKind === 'factory',
  };
}

export function setWeaponWorkshopModification(
  weaponId: string,
  patch: { opticKind?: OpticKind; muzzleKind?: MuzzleAttachmentKind }
): boolean {
  if (patch.opticKind && !isOpticCompatibleWithWeapon(weaponId, patch.opticKind)) {
    return false;
  }
  if (patch.muzzleKind && !isMuzzleCompatibleWithWeapon(weaponId, patch.muzzleKind)) {
    return false;
  }
  const current = WORKSHOP_OVERRIDES[weaponId] ?? {};
  WORKSHOP_OVERRIDES[weaponId] = {
    ...current,
    ...patch,
  };
  return true;
}

export function resetWeaponWorkshopModification(weaponId?: string): void {
  if (weaponId) {
    delete WORKSHOP_OVERRIDES[weaponId];
  } else {
    for (const k of Object.keys(WORKSHOP_OVERRIDES)) {
      delete WORKSHOP_OVERRIDES[k];
    }
  }
}

function buildOpticSpecFromKind(kind: OpticKind, baseSpec: OpticSpec): OpticSpec {
  if (kind === baseSpec.kind) return baseSpec;
  if (kind === 'sniper') return snp(4, 8, 12);
  if (kind === 'magnified') return mag(2, 4);
  if (kind === 'holo') return holo;
  if (kind === 'reflex') return reflex;
  return iron;
}

/** Resolves the optic for a weapon: explicit table entry (with validated Workshop override) first, then an archetype default. */
export function getWeaponOptic(weapon: { id: string; archetype?: string }): OpticSpec {
  const base =
    WEAPON_OPTIC_BY_ID[weapon.id] ??
    DEFAULT_BY_ARCHETYPE[weapon.archetype ?? 'assault_rifle'] ??
    iron;
  const ov = WORKSHOP_OVERRIDES[weapon.id];
  if (ov?.opticKind && isOpticCompatibleWithWeapon(weapon.id, ov.opticKind)) {
    return buildOpticSpecFromKind(ov.opticKind, base);
  }
  return base;
}

/** True when the optic uses FOV zoom + scope overlay and hides the viewmodel while aiming. */
export function isScopedOptic(spec: OpticSpec): boolean {
  return spec.kind === 'magnified' || spec.kind === 'sniper';
}

/** UI helper returning optic kind, zoom levels, and effective initial zoom FOV for a weapon ID. */
export function getWeaponOpticConfig(weaponId: string): {
  kind: OpticKind;
  zoomLevels?: number[];
  zoomFov: number;
} {
  const spec = getWeaponOptic({ id: weaponId });
  const firstZoom =
    spec.zoomLevels?.[0] ?? (spec.kind === 'holo' || spec.kind === 'reflex' ? 1.25 : 1.15);
  return {
    kind: spec.kind,
    zoomLevels: spec.zoomLevels,
    zoomFov: Math.round(75 / firstZoom),
  };
}


