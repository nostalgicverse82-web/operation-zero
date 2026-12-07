import * as THREE from 'three';
import type { WeaponId } from '../../shared/weapons';
import {
  ULTRA_LEGENDARY_ATTACHMENT_NAME,
  populateUltraSkinAttachments,
} from './ultraSculptedBuilders';
import { applyWeaponEnvironment } from './weaponEnvironment';
import {
  getProceduralSurfaceTexture,
  getSurfaceNormalTexture,
  getSurfaceRoughnessTexture,
  type SurfacePatternType,
} from './ultraMaterialsAndTextures';

export type WeaponSkinRarity =
  | 'standard'
  | 'tactical'
  | 'prototype'
  | 'apex'
  | 'mythic'
  | 'ultra_legendary';

export interface WeaponSkinPalette {
  id: string;
  name: string;
  shortLabel: string;
  rarity: WeaponSkinRarity;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  previewPrimaryCss: string;
  previewSecondaryCss: string;
  previewAccentCss: string;
  emissiveHex: number;
  emissiveIntensity: number;
  metalnessBoost: number;
  roughnessOffset: number;
  animated?: boolean;
  pulseSpeed?: number;
  secondaryEmissiveHex?: number;
  ultraLegendary?: boolean;
  targetWeaponId?: WeaponId;
  targetWeaponLabel?: string;
  artworkUrl?: string;
  previewImageUrl?: string;
}

export { ULTRA_LEGENDARY_ATTACHMENT_NAME };
export const ULTRA_LEGENDARY_ATTACHMENT_GROUP_NAME = ULTRA_LEGENDARY_ATTACHMENT_NAME;
export const SHARED_SKIN_TRIM_ATTACHMENT_NAME = 'SHARED_SKIN_TRIM_ATTACHMENTS';

interface SharedSkinSurfaceTreatment {
  pattern: SurfacePatternType;
  metalness: number;
  roughness: number;
  bumpScale: number;
  clearcoat: number;
  clearcoatRoughness: number;
  envMapIntensity: number;
  trimStyle: 'hex_plate' | 'scale_plate' | 'filigree_plate' | 'cryo_vane' | 'tactical_rail';
}

const SHARED_SKIN_TREATMENTS: Record<string, SharedSkinSurfaceTreatment> = {
  wrap_hypernova_plasma: {
    pattern: 'hex_honeycomb',
    metalness: 0.84,
    roughness: 0.24,
    bumpScale: 0.011,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    envMapIntensity: 0.82,
    trimStyle: 'hex_plate',
  },
  wrap_emerald_viper: {
    pattern: 'dragon_scales',
    metalness: 0.56,
    roughness: 0.36,
    bumpScale: 0.013,
    clearcoat: 0.42,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.72,
    trimStyle: 'scale_plate',
  },
  wrap_dragonfire_magma: {
    pattern: 'obsidian_fracture',
    metalness: 0.72,
    roughness: 0.34,
    bumpScale: 0.014,
    clearcoat: 0.28,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.74,
    trimStyle: 'scale_plate',
  },
  wrap_void_phantom: {
    pattern: 'obsidian_fracture',
    metalness: 0.68,
    roughness: 0.28,
    bumpScale: 0.012,
    clearcoat: 0.55,
    clearcoatRoughness: 0.20,
    envMapIntensity: 0.78,
    trimStyle: 'hex_plate',
  },
  wrap_frostbyte_zero: {
    pattern: 'obsidian_fracture',
    metalness: 0.44,
    roughness: 0.22,
    bumpScale: 0.010,
    clearcoat: 0.78,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.86,
    trimStyle: 'cryo_vane',
  },
  wrap_bloodmoon_ronin: {
    pattern: 'damascus_steel',
    metalness: 0.82,
    roughness: 0.25,
    bumpScale: 0.012,
    clearcoat: 0.68,
    clearcoatRoughness: 0.14,
    envMapIntensity: 0.84,
    trimStyle: 'filigree_plate',
  },
  wrap_aurora_synth: {
    pattern: 'carbon_fiber',
    metalness: 0.76,
    roughness: 0.26,
    bumpScale: 0.010,
    clearcoat: 0.72,
    clearcoatRoughness: 0.15,
    envMapIntensity: 0.82,
    trimStyle: 'hex_plate',
  },
  wrap_neon_pulse: {
    pattern: 'carbon_fiber',
    metalness: 0.64,
    roughness: 0.34,
    bumpScale: 0.009,
    clearcoat: 0.35,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.74,
    trimStyle: 'tactical_rail',
  },
  wrap_violet_ion: {
    pattern: 'bead_blasted_alloy',
    metalness: 0.78,
    roughness: 0.28,
    bumpScale: 0.009,
    clearcoat: 0.52,
    clearcoatRoughness: 0.20,
    envMapIntensity: 0.80,
    trimStyle: 'cryo_vane',
  },
  wrap_solar_gold: {
    pattern: 'royal_filigree',
    metalness: 0.90,
    roughness: 0.20,
    bumpScale: 0.013,
    clearcoat: 0.76,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.92,
    trimStyle: 'filigree_plate',
  },
};

function toCssHex(num: number): string {
  return `#${num.toString(16).padStart(6, '0')}`;
}

interface RawPaletteDef {
  id: string;
  name: string;
  shortLabel: string;
  rarity: WeaponSkinRarity;
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  emissiveHex: number;
  emissiveIntensity: number;
  metalnessBoost: number;
  roughnessOffset: number;
  animated?: boolean;
  pulseSpeed?: number;
  secondaryEmissiveHex?: number;
  ultraLegendary?: boolean;
  targetWeaponId?: WeaponId;
  targetWeaponLabel?: string;
  artworkUrl?: string;
}

const RAW_PALETTES: RawPaletteDef[] = [
  {
    id: 'wrap_factory_slate',
    name: 'Factory Remastered',
    shortLabel: 'FACTORY',
    rarity: 'standard',
    primaryHex: 0x64748b,
    secondaryHex: 0x334155,
    accentHex: 0x38bdf8,
    emissiveHex: 0x000000,
    emissiveIntensity: 0,
    metalnessBoost: 0,
    roughnessOffset: 0,
    animated: false,
  },
  {
    id: 'wrap_hypernova_plasma',
    name: 'Hypernova Plasma [Animated]',
    shortLabel: 'HYPERNOVA',
    rarity: 'mythic',
    primaryHex: 0xec4899,
    secondaryHex: 0x312e81,
    accentHex: 0x06b6d4,
    emissiveHex: 0x06b6d4,
    emissiveIntensity: 0.95,
    metalnessBoost: 0.16,
    roughnessOffset: -0.18,
    animated: true,
    pulseSpeed: 3.4,
    secondaryEmissiveHex: 0xec4899,
  },
  {
    id: 'wrap_emerald_viper',
    name: 'Emerald Bio-Viper [Animated]',
    shortLabel: 'BIO-VIPER',
    rarity: 'mythic',
    primaryHex: 0x10b981,
    secondaryHex: 0x064e3b,
    accentHex: 0xa3e635,
    emissiveHex: 0x10b981,
    emissiveIntensity: 0.85,
    metalnessBoost: 0.14,
    roughnessOffset: -0.15,
    animated: true,
    pulseSpeed: 3.0,
    secondaryEmissiveHex: 0xa3e635,
  },
  {
    id: 'wrap_dragonfire_magma',
    name: 'Dragonfire Magma [Animated]',
    shortLabel: 'DRAGONFIRE',
    rarity: 'mythic',
    primaryHex: 0xef4444,
    secondaryHex: 0x450a0a,
    accentHex: 0xf97316,
    emissiveHex: 0xf97316,
    emissiveIntensity: 0.95,
    metalnessBoost: 0.15,
    roughnessOffset: -0.16,
    animated: true,
    pulseSpeed: 3.6,
    secondaryEmissiveHex: 0xef4444,
  },
  {
    id: 'wrap_void_phantom',
    name: 'Abyssal Void Phantom [Animated]',
    shortLabel: 'VOID PHANTOM',
    rarity: 'mythic',
    primaryHex: 0xa855f7,
    secondaryHex: 0x2e1065,
    accentHex: 0x38bdf8,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 0.9,
    metalnessBoost: 0.16,
    roughnessOffset: -0.18,
    animated: true,
    pulseSpeed: 2.8,
    secondaryEmissiveHex: 0x38bdf8,
  },
  {
    id: 'wrap_frostbyte_zero',
    name: 'Cryo Frostbyte Zero [Animated]',
    shortLabel: 'FROSTBYTE',
    rarity: 'apex',
    primaryHex: 0x38bdf8,
    secondaryHex: 0xe0f2fe,
    accentHex: 0x0284c7,
    emissiveHex: 0x38bdf8,
    emissiveIntensity: 0.75,
    metalnessBoost: 0.12,
    roughnessOffset: -0.14,
    animated: true,
    pulseSpeed: 2.6,
    secondaryEmissiveHex: 0xe0f2fe,
  },
  {
    id: 'wrap_bloodmoon_ronin',
    name: 'Bloodmoon Ronin [Animated]',
    shortLabel: 'BLOODMOON',
    rarity: 'apex',
    primaryHex: 0xdc2626,
    secondaryHex: 0xf8fafc,
    accentHex: 0x1e293b,
    emissiveHex: 0xdc2626,
    emissiveIntensity: 0.78,
    metalnessBoost: 0.15,
    roughnessOffset: -0.15,
    animated: true,
    pulseSpeed: 3.1,
    secondaryEmissiveHex: 0xf43f5e,
  },
  {
    id: 'wrap_aurora_synth',
    name: 'Synthwave 1999 [Animated]',
    shortLabel: 'SYNTH 99',
    rarity: 'mythic',
    primaryHex: 0x14b8a6,
    secondaryHex: 0x7c3aed,
    accentHex: 0xf43f5e,
    emissiveHex: 0x14b8a6,
    emissiveIntensity: 0.9,
    metalnessBoost: 0.16,
    roughnessOffset: -0.16,
    animated: true,
    pulseSpeed: 3.3,
    secondaryEmissiveHex: 0xf43f5e,
  },
  {
    id: 'wrap_neon_pulse',
    name: 'Cobalt Ion Pulse [Animated]',
    shortLabel: 'ION PULSE',
    rarity: 'tactical',
    primaryHex: 0x06b6d4,
    secondaryHex: 0x1e3a8a,
    accentHex: 0x22d3ee,
    emissiveHex: 0x22d3ee,
    emissiveIntensity: 0.7,
    metalnessBoost: 0.1,
    roughnessOffset: -0.12,
    animated: true,
    pulseSpeed: 2.9,
    secondaryEmissiveHex: 0x06b6d4,
  },
  {
    id: 'wrap_violet_ion',
    name: 'Nebula Amethyst [Animated]',
    shortLabel: 'NEBULA',
    rarity: 'prototype',
    primaryHex: 0xa855f7,
    secondaryHex: 0x581c87,
    accentHex: 0xe879f9,
    emissiveHex: 0xe879f9,
    emissiveIntensity: 0.8,
    metalnessBoost: 0.12,
    roughnessOffset: -0.14,
    animated: true,
    pulseSpeed: 2.7,
    secondaryEmissiveHex: 0xa855f7,
  },
  {
    id: 'wrap_solar_gold',
    name: 'Imperial Sovereign [Animated]',
    shortLabel: 'IMPERIAL',
    rarity: 'apex',
    primaryHex: 0x10b981,
    secondaryHex: 0x0f172a,
    accentHex: 0xeab308,
    emissiveHex: 0xeab308,
    emissiveIntensity: 0.85,
    metalnessBoost: 0.22,
    roughnessOffset: -0.18,
    animated: true,
    pulseSpeed: 3.0,
    secondaryEmissiveHex: 0x10b981,
  },
  // ==========================================================================
  // 27 WEAPON-EXCLUSIVE ULTRA LEGENDARY 3D ANIMATED SKINS (WEAPONS 1 TO 27)
  // ==========================================================================
  {
    id: 'ultra_m416_sovereign_plasma',
    name: 'M416 — Sovereign Plasma Core',
    shortLabel: 'SOVEREIGN PLASMA',
    rarity: 'ultra_legendary',
    primaryHex: 0x0d1017,
    secondaryHex: 0xd4af37,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.5,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.2,
    secondaryEmissiveHex: 0xffb703,
    ultraLegendary: true,
    targetWeaponId: 'assault_rifle',
    targetWeaponLabel: 'M416 VANGUARD',
    artworkUrl: '/assets/aistudio/5ff96360-d09c-4d11-b76a-e334c65d2fa3_7fdec29a.jpg',
  },
  {
    id: 'ultra_oden_abyssal_behemoth',
    name: 'ODEN-127 — Abyssal Void Behemoth',
    shortLabel: 'VOID BEHEMOTH',
    rarity: 'ultra_legendary',
    primaryHex: 0x160f29,
    secondaryHex: 0x6d28d9,
    accentHex: 0xf43f5e,
    emissiveHex: 0xd946ef,
    emissiveIntensity: 2.5,
    metalnessBoost: 0.26,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 3.8,
    secondaryEmissiveHex: 0x8b5cf6,
    ultraLegendary: true,
    targetWeaponId: 'heavy_assault_rifle',
    targetWeaponLabel: 'ODEN-127',
    artworkUrl: '/assets/aistudio/93d1ab54-2313-438a-b5ca-82fb9d941ef2_a751bcfe.jpg',
  },
  {
    id: 'ultra_m16a4_cyber_ronin',
    name: 'M16A4 — Cyber-Ronin Bloodline',
    shortLabel: 'CYBER-RONIN',
    rarity: 'ultra_legendary',
    primaryHex: 0x1b1e26,
    secondaryHex: 0xb91c1c,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.5,
    metalnessBoost: 0.26,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xef4444,
    ultraLegendary: true,
    targetWeaponId: 'burst_rifle',
    targetWeaponLabel: 'M16A4',
    artworkUrl: '/assets/aistudio/0f7e1381-9913-4262-96d1-138a66e9ca82_2b57c157.jpg',
  },
  {
    id: 'ultra_acr_solar_hypernova',
    name: 'ACR-6.8 — Solar Hypernova Reactor',
    shortLabel: 'SOLAR HYPERNOVA',
    rarity: 'ultra_legendary',
    primaryHex: 0xf1f5f9,
    secondaryHex: 0xd97706,
    accentHex: 0xffbe0b,
    emissiveHex: 0xff9e00,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.3,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xfef08a,
    ultraLegendary: true,
    targetWeaponId: 'precision_rifle',
    targetWeaponLabel: 'ACR-6.8',
    artworkUrl: '/assets/aistudio/e8b4f900-1d36-4417-953f-9a6503e292b8_8f4baf4d.jpg',
  },
  {
    id: 'ultra_fal_emerald_bioviper',
    name: 'FAL-PARA — Emerald Bio-Viper Apex',
    shortLabel: 'BIO-VIPER APEX',
    rarity: 'ultra_legendary',
    primaryHex: 0x0c1f17,
    secondaryHex: 0x047857,
    accentHex: 0x84cc16,
    emissiveHex: 0x10b981,
    emissiveIntensity: 2.5,
    metalnessBoost: 0.24,
    roughnessOffset: -0.2,
    animated: true,
    pulseSpeed: 3.9,
    secondaryEmissiveHex: 0xa3e635,
    ultraLegendary: true,
    targetWeaponId: 'heavy_rifle',
    targetWeaponLabel: 'FAL-PARA',
    artworkUrl: '/assets/aistudio/a95f6939-2a21-494f-9e57-3de72ec3efdb_d1236507.jpg',
  },
  {
    id: 'ultra_kriss_cryo_frostbite',
    name: 'KRISS K9 — Cryo-Frostbite Zero',
    shortLabel: 'CRYO-FROSTBITE',
    rarity: 'ultra_legendary',
    primaryHex: 0xe0f2fe,
    secondaryHex: 0x38bdf8,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.25,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.1,
    secondaryEmissiveHex: 0x60a5fa,
    ultraLegendary: true,
    targetWeaponId: 'smg',
    targetWeaponLabel: 'KRISS K9',
    artworkUrl: '/assets/aistudio/584f8736-fd53-41eb-aa1a-500150899ad3_d4b61582.jpg',
  },
  {
    id: 'ultra_mp40_dragonfire_overlord',
    name: 'MP40 — Dragonfire Magma Overlord',
    shortLabel: 'DRAGONFIRE OVERLORD',
    rarity: 'ultra_legendary',
    primaryHex: 0x18110f,
    secondaryHex: 0x9a3412,
    accentHex: 0xff6b00,
    emissiveHex: 0xff5400,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.24,
    roughnessOffset: -0.2,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'mp40_smg',
    targetWeaponLabel: 'MP40',
    artworkUrl: '/assets/aistudio/d9bfe7d2-bece-4fb2-8210-7181e9d49568_f3db1f87.jpg',
  },
  {
    id: 'ultra_mp7_raijin_overdrive',
    name: 'MP7A1 — Raijin Overdrive Arc',
    shortLabel: 'RAIJIN OVERDRIVE',
    rarity: 'ultra_legendary',
    primaryHex: 0x172554,
    secondaryHex: 0xeab308,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.5,
    metalnessBoost: 0.26,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 5.0,
    secondaryEmissiveHex: 0xfacc15,
    ultraLegendary: true,
    targetWeaponId: 'lightweight_smg',
    targetWeaponLabel: 'MP7A1',
    artworkUrl: '/assets/aistudio/e2aadb46-4db0-4529-bc89-69ade8f4d6ff_a0539e06.jpg',
  },
  {
    id: 'ultra_mp5sd_spectral_wraith',
    name: 'MP5-SD — Spectral Wraith Silencer',
    shortLabel: 'SPECTRAL WRAITH',
    rarity: 'ultra_legendary',
    primaryHex: 0x0b131e,
    secondaryHex: 0x0f766e,
    accentHex: 0x2dd4bf,
    emissiveHex: 0x2dd4bf,
    emissiveIntensity: 2.5,
    metalnessBoost: 0.24,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 3.7,
    secondaryEmissiveHex: 0x67e8f9,
    ultraLegendary: true,
    targetWeaponId: 'suppressed_smg',
    targetWeaponLabel: 'MP5-SD',
    artworkUrl: '/assets/aistudio/7ed257a0-56cc-4905-9750-713a332d6261_b2787bb3.jpg',
  },
  {
    id: 'ultra_pp90_quantum_helix',
    name: 'PP-90M1 — Quantum Helix Singularity',
    shortLabel: 'QUANTUM HELIX',
    rarity: 'ultra_legendary',
    primaryHex: 0x111827,
    secondaryHex: 0xec4899,
    accentHex: 0x00f5ff,
    emissiveHex: 0xec4899,
    emissiveIntensity: 2.5,
    metalnessBoost: 0.26,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.4,
    secondaryEmissiveHex: 0x00f5ff,
    ultraLegendary: true,
    targetWeaponId: 'high_cap_smg',
    targetWeaponLabel: 'PP-90M1',
    artworkUrl: '/assets/aistudio/3e6597af-ba95-4417-b860-ed80b1275ecc_369e7075.jpg',
  },
  {
    id: 'ultra_dsr50_astral_valkyrie',
    name: 'DSR-50 LANCE — Astral Railgun Valkyrie',
    shortLabel: 'ASTRAL VALKYRIE',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e3a8a,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.7,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xfacc15,
    ultraLegendary: true,
    targetWeaponId: 'sniper_rifle',
    targetWeaponLabel: 'DSR-50 LANCE',
    artworkUrl: '/assets/aistudio/watermarked_img_18239047662665493494_d80b1539.jpg',
  },
  {
    id: 'ultra_m200_chrono_reaper',
    name: 'CHEYTAC M200 — Chrono-Reaper Grim Horizon',
    shortLabel: 'CHRONO-REAPER',
    rarity: 'ultra_legendary',
    primaryHex: 0x0f0718,
    secondaryHex: 0xd6d3d1,
    accentHex: 0xf43f5e,
    emissiveHex: 0xd946ef,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.24,
    roughnessOffset: -0.2,
    animated: true,
    pulseSpeed: 3.9,
    secondaryEmissiveHex: 0xf43f5e,
    ultraLegendary: true,
    targetWeaponId: 'precision_bolt_sniper',
    targetWeaponLabel: 'CHEYTAC M200',
    artworkUrl: '/assets/aistudio/862e2c67-bdd9-4f05-9074-fe3904cf3241_fbe8cd5e.jpg',
  },
  {
    id: 'ultra_m110_jade_dragon',
    name: 'M110 SASS — Cyber-Emperor Jade Dragon',
    shortLabel: 'JADE DRAGON',
    rarity: 'ultra_legendary',
    primaryHex: 0x0b1512,
    secondaryHex: 0xd4af37,
    accentHex: 0x34d399,
    emissiveHex: 0x10b981,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.28,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.1,
    secondaryEmissiveHex: 0x34d399,
    ultraLegendary: true,
    targetWeaponId: 'semi_auto_sniper',
    targetWeaponLabel: 'M110 SASS',
    artworkUrl: '/assets/aistudio/a291379e-5101-459c-985a-d998ea3ed406_307e3581.jpg',
  },
  {
    id: 'ultra_mk14_mecha_titan',
    name: 'MK14 EBR — Mecha-Titan Overclock',
    shortLabel: 'MECHA-TITAN',
    rarity: 'ultra_legendary',
    primaryHex: 0x27272a,
    secondaryHex: 0xea580c,
    accentHex: 0xff6b00,
    emissiveHex: 0xff6b00,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.26,
    roughnessOffset: -0.2,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'heavy_marksman_rifle',
    targetWeaponLabel: 'MK14 EBR',
    artworkUrl: '/assets/aistudio/004a391b-2afe-4963-b3ad-070174e2ee51_d1290d6b.jpg',
  },
  {
    id: 'ultra_m870_hellfire_cerberus',
    name: 'M870 BREACHER — Hellfire Cerberus Breacher',
    shortLabel: 'HELLFIRE CERBERUS',
    rarity: 'ultra_legendary',
    primaryHex: 0x1c1210,
    secondaryHex: 0xc2410c,
    accentHex: 0xff5400,
    emissiveHex: 0xff5400,
    emissiveIntensity: 2.7,
    metalnessBoost: 0.25,
    roughnessOffset: -0.2,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xfacc15,
    ultraLegendary: true,
    targetWeaponId: 'shotgun',
    targetWeaponLabel: 'M870 BREACHER',
    artworkUrl: '/assets/aistudio/826bc6d7-5c9d-4173-a329-480e1b19be87_20265ec7.jpg',
  },
  {
    id: 'ultra_shorty_neon_piranha',
    name: 'SUPER-SHORTY — Neon Volt Piranha',
    shortLabel: 'VOLT PIRANHA',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e2536,
    secondaryHex: 0x00f5ff,
    accentHex: 0xff1493,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.26,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.4,
    secondaryEmissiveHex: 0xff1493,
    ultraLegendary: true,
    targetWeaponId: 'compact_shotgun',
    targetWeaponLabel: 'SUPER-SHORTY',
    artworkUrl: '/assets/aistudio/77daac36-388e-4886-af93-5f2770311b1d_bda0a073.jpg',
  },
  {
    id: 'ultra_aa12_leviathan_turbine',
    name: 'AA-12 DRUM — Doomsday Leviathan Turbine',
    shortLabel: 'LEVIATHAN TURBINE',
    rarity: 'ultra_legendary',
    primaryHex: 0x091526,
    secondaryHex: 0x0284c7,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.28,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 5.0,
    secondaryEmissiveHex: 0x38bdf8,
    ultraLegendary: true,
    targetWeaponId: 'combat_shotgun',
    targetWeaponLabel: 'AA-12 DRUM',
    artworkUrl: '/assets/aistudio/fa6ec006-dd13-412f-b264-aea3deda2f75_914c0183.jpg',
  },
  {
    id: 'ultra_ksg12_antimatter_nova',
    name: 'KSG-12 — Twin-Core Antimatter Nova',
    shortLabel: 'ANTIMATTER NOVA',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xa855f7,
    accentHex: 0xffbe0b,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'tactical_shotgun',
    targetWeaponLabel: 'KSG-12',
    artworkUrl: '/assets/aistudio/b6ea2848-6c4d-4c3a-bb25-ecf18d470cb3_caa2b2b2.jpg',
  },
  {
    id: 'ultra_saiga_bloodmoon_oni',
    name: 'SAIGA-12K — Bloodmoon Shogun Oni',
    shortLabel: 'BLOODMOON ONI',
    rarity: 'ultra_legendary',
    primaryHex: 0x1f2430,
    secondaryHex: 0x991b1b,
    accentHex: 0xff1e42,
    emissiveHex: 0xff1e42,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.26,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.3,
    secondaryEmissiveHex: 0xf59e0b,
    ultraLegendary: true,
    targetWeaponId: 'defensive_shotgun',
    targetWeaponLabel: 'SAIGA-12K',
    artworkUrl: '/assets/aistudio/cb898a2c-8266-4bf0-a2aa-13c28d7e5204_a2e1c94b.jpg',
  },
  {
    id: 'ultra_m9a3_celestial_seraphim',
    name: 'M9A3 BERETTA — Celestial Seraphim Wing',
    shortLabel: 'CELESTIAL SERAPHIM',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.3,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'service_pistol',
    targetWeaponLabel: 'M9A3 BERETTA',
    artworkUrl: '/assets/aistudio/be2176a4-ab71-4cfe-abb8-c5ba701613cd_06aeb0eb.jpg',
  },
  {
    id: 'ultra_python_hellhound_brimstone',
    name: 'PYTHON .357 — Hellhound Brimstone Six-Shooter',
    shortLabel: 'HELLHOUND BRIMSTONE',
    rarity: 'ultra_legendary',
    primaryHex: 0x180e0c,
    secondaryHex: 0xc2410c,
    accentHex: 0xffbe0b,
    emissiveHex: 0xff5400,
    emissiveIntensity: 2.7,
    metalnessBoost: 0.28,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'heavy_pistol',
    targetWeaponLabel: 'PYTHON .357',
    artworkUrl: '/assets/aistudio/3b0ec1d0-d0de-4738-a3ff-37223ad83f9f_351f0f9a.jpg',
  },
  {
    id: 'ultra_m93r_synthwave_valkyrie',
    name: 'M93R RAFICA — Synthwave Cyber-Valkyrie',
    shortLabel: 'CYBER-VALKYRIE',
    rarity: 'ultra_legendary',
    primaryHex: 0xe2e8f0,
    secondaryHex: 0xff1493,
    accentHex: 0x00f5ff,
    emissiveHex: 0xff1493,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0x00f5ff,
    ultraLegendary: true,
    targetWeaponId: 'fast_draw_pistol',
    targetWeaponLabel: 'M93R RAFICA',
    artworkUrl: '/assets/aistudio/442ed406-a5da-4f9c-a002-00a9795f5afb_f64f6bc7.jpg',
  },
  {
    id: 'ultra_mk23_phantom_eclipse',
    name: 'MK23 SOCOM — Phantom Eclipse Assassin',
    shortLabel: 'PHANTOM ECLIPSE',
    rarity: 'ultra_legendary',
    primaryHex: 0x090612,
    secondaryHex: 0x4c1d95,
    accentHex: 0xa855f7,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 2.5,
    metalnessBoost: 0.25,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 3.8,
    secondaryEmissiveHex: 0xe879f9,
    ultraLegendary: true,
    targetWeaponId: 'suppressed_pistol',
    targetWeaponLabel: 'MK23 SOCOM',
    artworkUrl: '/assets/aistudio/98bd1911-596a-4738-8a00-5739f24e259b_3e0c7338.jpg',
  },
  {
    id: 'ultra_hyperion_supernova_cannon',
    name: 'HYPERION-X — Supernova Singularity Cannon',
    shortLabel: 'SUPERNOVA CANNON',
    rarity: 'ultra_legendary',
    primaryHex: 0x0b0f19,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.7,
    metalnessBoost: 0.3,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'plasma_rifle',
    targetWeaponLabel: 'HYPERION-X',
    artworkUrl: '/assets/aistudio/4f9aeb6c-ef60-40b0-8294-266d588ca2de_13e7eaf8.jpg',
  },
  {
    id: 'ultra_volt_tesla_hurricane',
    name: 'VOLT-PDW — Tesla Overcharge Hurricane',
    shortLabel: 'TESLA HURRICANE',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e3a8a,
    secondaryHex: 0x3b82f6,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 5.0,
    secondaryEmissiveHex: 0x60a5fa,
    ultraLegendary: true,
    targetWeaponId: 'pulse_smg',
    targetWeaponLabel: 'VOLT-PDW',
    artworkUrl: '/assets/aistudio/c9554b8a-6764-4a72-8b1f-82caeb10962f_9af85810.jpg',
  },
  {
    id: 'ultra_arclight_astral_judicator',
    name: 'ARCLIGHT DMR — Astral Starlight Judicator',
    shortLabel: 'ASTRAL JUDICATOR',
    rarity: 'ultra_legendary',
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x1e1b4b,
    accentHex: 0x38bdf8,
    emissiveHex: 0x38bdf8,
    emissiveIntensity: 2.6,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.2,
    secondaryEmissiveHex: 0xe2e8f0,
    ultraLegendary: true,
    targetWeaponId: 'energy_marksman_rifle',
    targetWeaponLabel: 'ARCLIGHT DMR',
    artworkUrl: '/assets/aistudio/c05dcfc2-d86a-45ec-b235-861b450fbcee_d8bad153.jpg',
  },
  {
    id: 'ultra_iontalon_mecha_raptor',
    name: 'ION-TALON — Mecha-Raptor Plasma Claw',
    shortLabel: 'MECHA-RAPTOR',
    rarity: 'ultra_legendary',
    primaryHex: 0x14171f,
    secondaryHex: 0xd97706,
    accentHex: 0xff6b00,
    emissiveHex: 0xff6b00,
    emissiveIntensity: 2.7,
    metalnessBoost: 0.28,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'pulse_sidearm',
    targetWeaponLabel: 'ION-TALON',
    artworkUrl: '/assets/aistudio/b4c4bcbd-fb7e-4e30-bc88-23bd7da673b7_be639121.jpg',
  },
  // === WEAPONS 28 TO 54 (PROJECT 54 ULTRA LEGENDARY EVOLUTION) ===
  {
    id: 'ultra_ak47_molten_warlord',
    name: 'AK47 — Molten Warlord Behemoth',
    shortLabel: 'MOLTEN WARLORD',
    rarity: 'ultra_legendary',
    primaryHex: 0x161110,
    secondaryHex: 0xb45309,
    accentHex: 0xffbe0b,
    emissiveHex: 0xff5400,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'ak47',
    targetWeaponLabel: 'AK47',
    artworkUrl: '/assets/aistudio/3be96bc5-a48d-40bc-a159-4526b3543ea0_d1fcee55.jpg',
  },
  {
    id: 'ultra_m4a1_cyber_pegasus',
    name: 'M4A1 — Cyber-Pegasus Aether Wing',
    shortLabel: 'CYBER-PEGASUS',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0x0284c7,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0x38bdf8,
    ultraLegendary: true,
    targetWeaponId: 'm4a1',
    targetWeaponLabel: 'M4A1',
    artworkUrl: '/assets/aistudio/d0536827-12ad-4eee-aadf-40783d80de6f_76c3963d.jpg',
  },
  {
    id: 'ultra_an94_chrono_singularity',
    name: 'AN94 — Chrono-Shift Dual Singularity',
    shortLabel: 'CHRONO-SINGULARITY',
    rarity: 'ultra_legendary',
    primaryHex: 0x291d12,
    secondaryHex: 0xfbbf24,
    accentHex: 0xa855f7,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.32,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'an94',
    targetWeaponLabel: 'AN94',
    artworkUrl: '/assets/aistudio/watermarked_img_1368941772537900859_1748d787.jpg',
  },
  {
    id: 'ultra_famas_neon_kitsune',
    name: 'FAMAS — Neon Kitsune Nine-Tail',
    shortLabel: 'NEON KITSUNE',
    rarity: 'ultra_legendary',
    primaryHex: 0x0f0b1a,
    secondaryHex: 0xf8fafc,
    accentHex: 0xff1493,
    emissiveHex: 0xff1493,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0xd946ef,
    ultraLegendary: true,
    targetWeaponId: 'famas',
    targetWeaponLabel: 'FAMAS',
    artworkUrl: '/assets/aistudio/d7d8bf8e-b204-4a87-b55f-7ddffc0455d8_f71a7fcb.jpg',
  },
  {
    id: 'ultra_mp5_abyssal_manta',
    name: 'MP5 — Abyssal Manta Bio-Pulse',
    shortLabel: 'ABYSSAL MANTA',
    rarity: 'ultra_legendary',
    primaryHex: 0x081c38,
    secondaryHex: 0x0284c7,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.28,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.4,
    secondaryEmissiveHex: 0xa855f7,
    ultraLegendary: true,
    targetWeaponId: 'mp5',
    targetWeaponLabel: 'MP5',
    artworkUrl: '/assets/aistudio/42d98870-6571-4273-a320-08e324a4b042_381e2314.jpg',
  },
  {
    id: 'ultra_vss_shadow_necromancer',
    name: 'VSS — Shadow Necromancer Soul-Reaper',
    shortLabel: 'SOUL-REAPER',
    rarity: 'ultra_legendary',
    primaryHex: 0x111827,
    secondaryHex: 0xd6d3d1,
    accentHex: 0x10b981,
    emissiveHex: 0x10b981,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.26,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.2,
    secondaryEmissiveHex: 0x34d399,
    ultraLegendary: true,
    targetWeaponId: 'vss',
    targetWeaponLabel: 'VSS',
    artworkUrl: '/assets/aistudio/c8b76edb-3ec8-43b9-acb2-a448246f9b47_ad32ad2c.jpg',
  },
  {
    id: 'ultra_m1014_hellstorm_wyvern',
    name: 'M1014 — Hellstorm Wyvern Breath',
    shortLabel: 'HELLSTORM WYVERN',
    rarity: 'ultra_legendary',
    primaryHex: 0x18110e,
    secondaryHex: 0x92400e,
    accentHex: 0xff5400,
    emissiveHex: 0xff5400,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'm1014',
    targetWeaponLabel: 'M1014',
    artworkUrl: '/assets/aistudio/25a4dd50-c8ad-48df-821f-b77ae430415c_282f0c74.jpg',
  },
  {
    id: 'ultra_chargebuster_omega_collider',
    name: 'CHARGE BUSTER — Omega Rail-Collider',
    shortLabel: 'OMEGA COLLIDER',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e293b,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 5.0,
    secondaryEmissiveHex: 0xff1493,
    ultraLegendary: true,
    targetWeaponId: 'charge_buster',
    targetWeaponLabel: 'CHARGE BUSTER',
    artworkUrl: '/assets/aistudio/147ab5d8-90d4-4a28-8b5c-937eddb8eb5d_ab06d769.jpg',
  },
  {
    id: 'ultra_awm_voidstar_leviathan',
    name: 'AWM — Celestial Void-Star Leviathan',
    shortLabel: 'VOID-STAR LEVIATHAN',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e1b4b,
    secondaryHex: 0xfbbf24,
    accentHex: 0xa855f7,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.4,
    secondaryEmissiveHex: 0x00f5ff,
    ultraLegendary: true,
    targetWeaponId: 'awm',
    targetWeaponLabel: 'AWM',
    artworkUrl: '/assets/aistudio/fe6ee614-d5e1-4d76-a74a-5db9cf5870c8_43974b62.jpg',
  },
  {
    id: 'ultra_deagle_pharaoh_sungod',
    name: 'DESERT EAGLE — Sovereign Pharaoh Sun-God',
    shortLabel: 'PHARAOH SUN-GOD',
    rarity: 'ultra_legendary',
    primaryHex: 0x0f172a,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'desert_eagle',
    targetWeaponLabel: 'DESERT EAGLE',
    artworkUrl: '/assets/aistudio/eee11360-1573-4d81-8368-8c55d8d47c47_0142e912.jpg',
  },
  {
    id: 'ultra_usp_cyber_wraith',
    name: 'USP-2 — Cyber-Phantom Neon Wraith',
    shortLabel: 'NEON WRAITH',
    rarity: 'ultra_legendary',
    primaryHex: 0x111827,
    secondaryHex: 0xff1493,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 2.9,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xff1493,
    ultraLegendary: true,
    targetWeaponId: 'usp',
    targetWeaponLabel: 'USP-2',
    artworkUrl: '/assets/aistudio/6db51fba-0568-4a04-b962-4bf023990c97_45f539e7.jpg',
  },
  {
    id: 'ultra_flamethrower_infernal_salamander',
    name: 'FLAMETHROWER — Infernal Salamander Behemoth',
    shortLabel: 'INFERNAL SALAMANDER',
    rarity: 'ultra_legendary',
    primaryHex: 0x18110e,
    secondaryHex: 0xd97706,
    accentHex: 0xffbe0b,
    emissiveHex: 0xff5400,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'flamethrower',
    targetWeaponLabel: 'FLAMETHROWER',
    artworkUrl: '/assets/aistudio/318e32c6-0510-4050-b0da-85d4fa03981c_e320e67b.jpg',
  },
  {
    id: 'ultra_heatgun_starforge_core',
    name: 'HEATGUN / PLASMA — Superheated Star-Forge Core',
    shortLabel: 'STAR-FORGE CORE',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e1b2e,
    secondaryHex: 0xfbbf24,
    accentHex: 0xff5400,
    emissiveHex: 0xff5400,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.9,
    secondaryEmissiveHex: 0xa855f7,
    ultraLegendary: true,
    targetWeaponId: 'heatgun_plasma',
    targetWeaponLabel: 'HEATGUN / PLASMA',
    artworkUrl: '/assets/aistudio/d016cb9a-c289-468a-89ff-0e5bc49de0cf_d048fa64.jpg',
  },
  {
    id: 'ultra_treatmentlaser_valkyrie_caduceus',
    name: 'TREATMENT LASER GUN — Valkyrie Nano-Caduceus Ray',
    shortLabel: 'VALKYRIE CADUCEUS',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xfbbf24,
    accentHex: 0x10b981,
    emissiveHex: 0x10b981,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'treatment_laser_gun',
    targetWeaponLabel: 'TREATMENT LASER GUN',
    artworkUrl: '/assets/aistudio/0138c214-6ba9-4758-b249-934c1801aeb6_46d298ff.jpg',
  },
  {
    id: 'ultra_treatmentgun_lifeblood_injector',
    name: 'TREATMENT GUN — Aether-Pulse Lifeblood Injector',
    shortLabel: 'LIFEBLOOD INJECTOR',
    rarity: 'ultra_legendary',
    primaryHex: 0xf1f5f9,
    secondaryHex: 0x10b981,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0x10b981,
    ultraLegendary: true,
    targetWeaponId: 'treatment_gun',
    targetWeaponLabel: 'TREATMENT GUN',
    artworkUrl: '/assets/aistudio/25fcacc5-dedc-4936-a868-18f700cffdbc_6679472d.jpg',
  },
  {
    id: 'ultra_shieldgun_aegis_bastion',
    name: 'SHIELD GUN — Aegis Titan Bastion',
    shortLabel: 'AEGIS BASTION',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e3a8a,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.32,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.4,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'shield_gun',
    targetWeaponLabel: 'SHIELD GUN',
    artworkUrl: '/assets/aistudio/783496ec-4120-4542-8dae-ab20f3cd4070_094a9636.jpg',
  },
  {
    id: 'ultra_crossbow_astral_phoenix',
    name: 'CROSSBOW — Astral Phoenix Star-Bow',
    shortLabel: 'ASTRAL PHOENIX',
    rarity: 'ultra_legendary',
    primaryHex: 0x1c1018,
    secondaryHex: 0xfbbf24,
    accentHex: 0xff5400,
    emissiveHex: 0xff5400,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0x00f5ff,
    ultraLegendary: true,
    targetWeaponId: 'crossbow',
    targetWeaponLabel: 'CROSSBOW',
    artworkUrl: '/assets/aistudio/d804d450-8669-44ca-8775-96581b8f4e4b_f27ec4db.jpg',
  },
  {
    id: 'ultra_fgl24_voidstorm_hydra',
    name: 'FGL-24 — Void-Storm Hydra Launcher',
    shortLabel: 'VOID-STORM HYDRA',
    rarity: 'ultra_legendary',
    primaryHex: 0x160d29,
    secondaryHex: 0xa855f7,
    accentHex: 0xec4899,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xec4899,
    ultraLegendary: true,
    targetWeaponId: 'fgl24',
    targetWeaponLabel: 'FGL-24',
    artworkUrl: '/assets/aistudio/74218e96-eb16-49d3-82b7-cba37bd037b6_78c58edb.jpg',
  },
  {
    id: 'ultra_aug_valkyrie_chronocore',
    name: 'AUG — Cyber-Valkyrie Chrono-Core',
    shortLabel: 'VALKYRIE CHRONO',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'aug',
    targetWeaponLabel: 'AUG',
    artworkUrl: '/assets/aistudio/24b7f6aa-a5d9-4c00-ae97-c2765acfdfc6_aa5cb4a9.jpg',
  },
  {
    id: 'ultra_g36_infernal_hellrail',
    name: 'G36 — Infernal Behemoth Hell-Rail',
    shortLabel: 'INFERNAL HELL-RAIL',
    rarity: 'ultra_legendary',
    primaryHex: 0x171110,
    secondaryHex: 0xc2410c,
    accentHex: 0xffbe0b,
    emissiveHex: 0xff5400,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'g36',
    targetWeaponLabel: 'G36',
    artworkUrl: '/assets/aistudio/dfad82ce-0e9b-4eda-9807-bfcb5b7f69a5_f0afe8c8.jpg',
  },
  {
    id: 'ultra_groza_raijin_stormcore',
    name: 'GROZA — Thunder-God Raijin Storm-Core',
    shortLabel: 'RAIJIN STORM-CORE',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e3a8a,
    secondaryHex: 0xd97706,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 5.0,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'groza',
    targetWeaponLabel: 'GROZA',
    artworkUrl: '/assets/aistudio/17b31d78-058e-41aa-bb88-513f1d699d58_3a030521.jpg',
  },
  {
    id: 'ultra_kingfisher_halcyon_leviathan',
    name: 'KINGFISHER — Emerald Halcyon Leviathan',
    shortLabel: 'HALCYON LEVIATHAN',
    rarity: 'ultra_legendary',
    primaryHex: 0x047857,
    secondaryHex: 0xe2e8f0,
    accentHex: 0x00ffcc,
    emissiveHex: 0x00ffcc,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0x10b981,
    ultraLegendary: true,
    targetWeaponId: 'kingfisher',
    targetWeaponLabel: 'KINGFISHER',
    artworkUrl: '/assets/aistudio/bc55c9b9-fdd2-4509-bb1a-5d4a16ac5de5_1de3bea8.jpg',
  },
  {
    id: 'ultra_m7_astral_singularity',
    name: 'M7 — Astral Singularity Judicator',
    shortLabel: 'ASTRAL SINGULARITY',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e1035,
    secondaryHex: 0xfbbf24,
    accentHex: 0xa855f7,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'm7',
    targetWeaponLabel: 'M7',
    artworkUrl: '/assets/aistudio/5985bd33-f283-40b9-9ea8-8238dcad45ff_35e3ab33.jpg',
  },
  {
    id: 'ultra_parafal_bloodmoon_samurai',
    name: 'PARAFAL — Bloodmoon Crimson Samurai',
    shortLabel: 'BLOODMOON SAMURAI',
    rarity: 'ultra_legendary',
    primaryHex: 0x1f2937,
    secondaryHex: 0x991b1b,
    accentHex: 0xff1e42,
    emissiveHex: 0xff1e42,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'parafal',
    targetWeaponLabel: 'PARAFAL',
    artworkUrl: '/assets/aistudio/4fecb84b-242e-4d19-818a-77e9aaba3bf3_e3419a60.jpg',
  },
  {
    id: 'ultra_scar_solar_titan',
    name: 'SCAR — Solar Apex Golden Titan',
    shortLabel: 'SOLAR APEX TITAN',
    rarity: 'ultra_legendary',
    primaryHex: 0x111827,
    secondaryHex: 0xfbbf24,
    accentHex: 0xffbe0b,
    emissiveHex: 0xff6b00,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'scar',
    targetWeaponLabel: 'SCAR',
    artworkUrl: '/assets/aistudio/daa4ec5b-40e8-4fa7-b076-5ed1c97e370f_d0534025.jpg',
  },
  {
    id: 'ultra_xm8_abyssal_kraken',
    name: 'XM8 — Abyssal Kraken Bio-Shroud',
    shortLabel: 'ABYSSAL KRAKEN',
    rarity: 'ultra_legendary',
    primaryHex: 0x06283d,
    secondaryHex: 0x0d9488,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0x10b981,
    ultraLegendary: true,
    targetWeaponId: 'xm8',
    targetWeaponLabel: 'XM8',
    artworkUrl: '/assets/aistudio/6d4d9823-c8e7-490f-b60e-535e0c40b56d_181cbd50.jpg',
  },
  {
    id: 'ultra_bizon_venom_cobra',
    name: 'BIZON — Venom-Core Cyber-Cobra',
    shortLabel: 'VENOM CYBER-COBRA',
    rarity: 'ultra_legendary',
    primaryHex: 0x0b1712,
    secondaryHex: 0x15803d,
    accentHex: 0x39ff14,
    emissiveHex: 0x39ff14,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0x10b981,
    ultraLegendary: true,
    targetWeaponId: 'bizon',
    targetWeaponLabel: 'BIZON',
    artworkUrl: '/assets/aistudio/41c78752-25c9-49fa-ac15-ba80af37ac8d_126e1b61.jpg',
  },
  // ==========================================================================
  // 27 NEW WEAPON-EXCLUSIVE ULTRA LEGENDARY 3D SKINS (WEAPONS 55 TO 81)
  // ==========================================================================
  {
    id: 'ultra_cg15_quantum_matrix',
    name: 'CG15 — Cyber-Grid Quantum Matrix',
    shortLabel: 'QUANTUM MATRIX',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xd4af37,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xec4899,
    ultraLegendary: true,
    targetWeaponId: 'cg15',
    targetWeaponLabel: 'CG15',
    artworkUrl: '/assets/aistudio/3bb5419a-7506-48e7-9b0f-ad1bea2e470c_1c6a6150.png',
  },
  {
    id: 'ultra_mac10_neon_oni',
    name: 'MAC10 — Neon Oni Street-Drifter',
    shortLabel: 'NEON ONI DRIFTER',
    rarity: 'ultra_legendary',
    primaryHex: 0x18181b,
    secondaryHex: 0xa855f7,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xd946ef,
    ultraLegendary: true,
    targetWeaponId: 'mac10',
    targetWeaponLabel: 'MAC10',
    artworkUrl: '/assets/aistudio/036b3b4b-9d12-4dc8-9c9d-6d9bad23f8d2_222bbf9d.png',
  },
  {
    id: 'ultra_p90_astral_nebula',
    name: 'P90 — Astral Nebula Singularity',
    shortLabel: 'ASTRAL NEBULA',
    rarity: 'ultra_legendary',
    primaryHex: 0x0f172a,
    secondaryHex: 0xd4af37,
    accentHex: 0xa855f7,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0x00f5ff,
    ultraLegendary: true,
    targetWeaponId: 'p90',
    targetWeaponLabel: 'P90',
    artworkUrl: '/assets/aistudio/25df8fae-c3d6-41c8-8fe9-1aca8e5099ca_264119a4.png',
  },
  {
    id: 'ultra_skorp_mecha_scorpion',
    name: 'SKORP — Mecha-Scorpion Tail-Stinger',
    shortLabel: 'MECHA-SCORPION',
    rarity: 'ultra_legendary',
    primaryHex: 0x27272a,
    secondaryHex: 0xb45309,
    accentHex: 0x39ff14,
    emissiveHex: 0x39ff14,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0x10b981,
    ultraLegendary: true,
    targetWeaponId: 'skorp',
    targetWeaponLabel: 'SKORP',
    artworkUrl: '/assets/aistudio/92b7c93a-d5b6-4231-b973-7c34f2cd0548_5df411b9.png',
  },
  {
    id: 'ultra_thompson_hellfire_mafia',
    name: 'THOMPSON — Hellfire Mafia Brimstone Tommy',
    shortLabel: 'HELLFIRE MAFIA',
    rarity: 'ultra_legendary',
    primaryHex: 0x1c1917,
    secondaryHex: 0xd4af37,
    accentHex: 0xff5400,
    emissiveHex: 0xff5400,
    emissiveIntensity: 3.2,
    metalnessBoost: 0.32,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.9,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'thompson',
    targetWeaponLabel: 'THOMPSON',
    artworkUrl: '/assets/aistudio/b6a5420a-ab69-4deb-97fe-d2c74227b84f_2296bdc8.png',
  },
  {
    id: 'ultra_ump_cryo_valkyrie',
    name: 'UMP — Cryo-Valkyrie Glacial Core',
    shortLabel: 'CRYO-VALKYRIE',
    rarity: 'ultra_legendary',
    primaryHex: 0xe0f2fe,
    secondaryHex: 0x94a3b8,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.28,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.4,
    secondaryEmissiveHex: 0x38bdf8,
    ultraLegendary: true,
    targetWeaponId: 'ump',
    targetWeaponLabel: 'UMP',
    artworkUrl: '/assets/aistudio/40bf2de2-aa32-4ae3-9ac7-bfded9804093_de5fe0f2.png',
  },
  {
    id: 'ultra_vector_tachyon_overdrive',
    name: 'VECTOR — Hyper-Pulse Tachyon Overdrive',
    shortLabel: 'TACHYON OVERDRIVE',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0x18181b,
    accentHex: 0xff6b00,
    emissiveHex: 0xff6b00,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 5.2,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'vector',
    targetWeaponLabel: 'VECTOR',
    artworkUrl: '/assets/aistudio/8239d4ed-31ca-46eb-a00c-0c9421501d4a_900c1ece.png',
  },
  {
    id: 'ultra_m1887_hellhound_lever',
    name: 'M1887 — Dual-Core Hellhound Lever-Action',
    shortLabel: 'HELLHOUND LEVER',
    rarity: 'ultra_legendary',
    primaryHex: 0x1c1412,
    secondaryHex: 0x9a3412,
    accentHex: 0xff4500,
    emissiveHex: 0xff4500,
    emissiveIntensity: 3.2,
    metalnessBoost: 0.28,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'm1887',
    targetWeaponLabel: 'M1887',
    artworkUrl: '/assets/aistudio/dd6e3f1e-b91a-40bc-8205-24c527f94158_13d60982.png',
  },
  {
    id: 'ultra_m590_thunder_leviathan',
    name: 'M590 — Titan-Breaker Thunder Leviathan',
    shortLabel: 'THUNDER LEVIATHAN',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e3a8a,
    secondaryHex: 0xd4af37,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'm590',
    targetWeaponLabel: 'M590',
    artworkUrl: '/assets/aistudio/dd306cab-8b02-42b2-a19d-601d3ebc2cb8_3e8b6d89.png',
  },
  {
    id: 'ultra_mag7_supernova_dragon',
    name: 'MAG-7 — Astral Supernova Dragon-Core',
    shortLabel: 'SUPERNOVA DRAGON',
    rarity: 'ultra_legendary',
    primaryHex: 0x0f172a,
    secondaryHex: 0xd4af37,
    accentHex: 0x38bdf8,
    emissiveHex: 0x38bdf8,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'mag7',
    targetWeaponLabel: 'MAG-7',
    artworkUrl: '/assets/aistudio/8751d75e-9123-47dc-9554-52a5969a56cf_10fd2741.png',
  },
  {
    id: 'ultra_spas12_cyber_predator',
    name: 'SPAS12 — Cyber-Predator Bio-Claw',
    shortLabel: 'CYBER-PREDATOR',
    rarity: 'ultra_legendary',
    primaryHex: 0x1f2937,
    secondaryHex: 0x15803d,
    accentHex: 0x39ff14,
    emissiveHex: 0x39ff14,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0x10b981,
    ultraLegendary: true,
    targetWeaponId: 'spas12',
    targetWeaponLabel: 'SPAS12',
    artworkUrl: '/assets/aistudio/bbb3b0a3-d51a-48f1-9201-100c19be26f0_174cbf77.png',
  },
  {
    id: 'ultra_trogon_tristar_supernova',
    name: 'TROGON — Tri-Star Supernova Burst Cannon',
    shortLabel: 'TRI-STAR SUPERNOVA',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xd4af37,
    accentHex: 0xa855f7,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0x00f5ff,
    ultraLegendary: true,
    targetWeaponId: 'trogon',
    targetWeaponLabel: 'TROGON',
    artworkUrl: '/assets/aistudio/f9d90df0-0be5-4797-a385-61bf625ed017_53f8d082.png',
  },
  {
    id: 'ultra_hawk_solar_falcon',
    name: 'HAWK — Celestial Solar-Falcon Wing',
    shortLabel: 'SOLAR-FALCON WING',
    rarity: 'ultra_legendary',
    primaryHex: 0x0f172a,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.32,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'hawk',
    targetWeaponLabel: 'HAWK',
    artworkUrl: '/assets/aistudio/16ceb22a-aa6d-46a2-ba47-2cf7f78e9bdf_7f0d919b.png',
  },
  {
    id: 'ultra_kar98k_valkyrie_frostrune',
    name: 'KAR98K — Valkyrie Frost-Rune Sovereign',
    shortLabel: 'FROST-RUNE SOVEREIGN',
    rarity: 'ultra_legendary',
    primaryHex: 0x38bdf8,
    secondaryHex: 0xe2e8f0,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.4,
    secondaryEmissiveHex: 0x7dd3fc,
    ultraLegendary: true,
    targetWeaponId: 'kar98k',
    targetWeaponLabel: 'KAR98K',
    artworkUrl: '/assets/aistudio/c5275d3c-63dd-455c-9c50-c2b8195e79e6_9659db7c.png',
  },
  {
    id: 'ultra_m24_abyssal_wraith',
    name: 'M24 — Abyssal Void-Reaper Wraith',
    shortLabel: 'VOID-REAPER WRAITH',
    rarity: 'ultra_legendary',
    primaryHex: 0x18111a,
    secondaryHex: 0xd6d3d1,
    accentHex: 0xff1e42,
    emissiveHex: 0xff1e42,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.28,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xa855f7,
    ultraLegendary: true,
    targetWeaponId: 'm24',
    targetWeaponLabel: 'M24',
    artworkUrl: '/assets/aistudio/2cf2b2c9-2dc4-43e4-90cc-5e96cb971e49_19035e0e.png',
  },
  {
    id: 'ultra_m82b_omega_railtitan',
    name: 'M82B — Omega Rail-Titan Behemoth',
    shortLabel: 'OMEGA RAIL-TITAN',
    rarity: 'ultra_legendary',
    primaryHex: 0x1f2937,
    secondaryHex: 0xd4af37,
    accentHex: 0x38bdf8,
    emissiveHex: 0x38bdf8,
    emissiveIntensity: 3.2,
    metalnessBoost: 0.32,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.9,
    secondaryEmissiveHex: 0xfacc15,
    ultraLegendary: true,
    targetWeaponId: 'm82b',
    targetWeaponLabel: 'M82B',
    artworkUrl: '/assets/aistudio/f9c1e7ee-9f86-4331-9574-1e40192c3461_e9f0d177.png',
  },
  {
    id: 'ultra_vsk94_phantom_kitsune',
    name: 'VSK94 — Phantom Kitsune Shadow-Pulse',
    shortLabel: 'PHANTOM KITSUNE',
    rarity: 'ultra_legendary',
    primaryHex: 0x111827,
    secondaryHex: 0xec4899,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.28,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xec4899,
    ultraLegendary: true,
    targetWeaponId: 'vsk94',
    targetWeaponLabel: 'VSK94',
    artworkUrl: '/assets/aistudio/17fc8d36-7f47-4a63-b8ae-7041b15e9fe3_2383d8bb.png',
  },
  {
    id: 'ultra_treatmentsniper_seraphim_lifeblood',
    name: 'TREATMENT SNIPER — Seraphim Lifeblood Sanctuary',
    shortLabel: 'SERAPHIM LIFEBLOOD',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xd4af37,
    accentHex: 0x10b981,
    emissiveHex: 0x10b981,
    emissiveIntensity: 3.0,
    metalnessBoost: 0.3,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.4,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'treatment_sniper',
    targetWeaponLabel: 'TREATMENT SNIPER',
    artworkUrl: '/assets/aistudio/cd9194f0-71a3-4c71-92a6-22fe8d462af9_8e547cfd.png',
  },
  {
    id: 'ultra_ac80_thunder_valkyrie',
    name: 'AC80 — Thunder-Valkyrie Rail-Piercer',
    shortLabel: 'THUNDER-VALKYRIE',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xd4af37,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'ac80',
    targetWeaponLabel: 'AC80',
    artworkUrl: '/assets/aistudio/3c478c70-c8e3-4538-af57-0df6538fac19_48b95a73.png',
  },
  {
    id: 'ultra_m14_infernal_warlord',
    name: 'M14 — Infernal Warlord Hellfire',
    shortLabel: 'INFERNAL WARLORD',
    rarity: 'ultra_legendary',
    primaryHex: 0x1c1412,
    secondaryHex: 0xb45309,
    accentHex: 0xff5400,
    emissiveHex: 0xff5400,
    emissiveIntensity: 3.2,
    metalnessBoost: 0.28,
    roughnessOffset: -0.22,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0xffbe0b,
    ultraLegendary: true,
    targetWeaponId: 'm14',
    targetWeaponLabel: 'M14',
    artworkUrl: '/assets/aistudio/94600688-bbed-482f-8ab2-7fa716786c38_414e8ba2.png',
  },
  {
    id: 'ultra_sks_emerald_jadeserpent',
    name: 'SKS — Emerald Jade-Serpent Sovereign',
    shortLabel: 'JADE-SERPENT',
    rarity: 'ultra_legendary',
    primaryHex: 0x0b1712,
    secondaryHex: 0xd4af37,
    accentHex: 0x10b981,
    emissiveHex: 0x10b981,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.32,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0x39ff14,
    ultraLegendary: true,
    targetWeaponId: 'sks',
    targetWeaponLabel: 'SKS',
    artworkUrl: '/assets/aistudio/9fdf3936-eef1-4bae-8c2c-120ab417f949_39ecc1a5.png',
  },
  {
    id: 'ultra_svd_bloodmoon_eclipse',
    name: 'SVD / DRAGUNOV — Chrono-Reaper Bloodmoon Eclipse',
    shortLabel: 'BLOODMOON ECLIPSE',
    rarity: 'ultra_legendary',
    primaryHex: 0x181115,
    secondaryHex: 0x991b1b,
    accentHex: 0xff1e42,
    emissiveHex: 0xff1e42,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0xf8fafc,
    ultraLegendary: true,
    targetWeaponId: 'svd_dragunov',
    targetWeaponLabel: 'SVD / DRAGUNOV',
    artworkUrl: '/assets/aistudio/d5aa9f08-f875-42de-8c7f-ad8a888c8844_67b9c7fb.png',
  },
  {
    id: 'ultra_winchester_celestial_phoenix',
    name: 'WINCHESTER — Celestial Phoenix Lever-Action',
    shortLabel: 'CELESTIAL PHOENIX',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e1b4b,
    secondaryHex: 0xfbbf24,
    accentHex: 0xff6b00,
    emissiveHex: 0xff6b00,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.32,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'winchester',
    targetWeaponLabel: 'WINCHESTER',
    artworkUrl: '/assets/aistudio/11188117-f62e-49e6-9ac6-3c413067b079_643ce474.png',
  },
  {
    id: 'ultra_woodpecker_cyber_raptor',
    name: 'WOODPECKER — Cyber-Raptor Sonic-Beak',
    shortLabel: 'CYBER-RAPTOR',
    rarity: 'ultra_legendary',
    primaryHex: 0xe2e8f0,
    secondaryHex: 0xec4899,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xec4899,
    ultraLegendary: true,
    targetWeaponId: 'woodpecker',
    targetWeaponLabel: 'WOODPECKER',
    artworkUrl: '/assets/aistudio/acdd7149-a86b-481e-a0b6-0f38e61534b5_b241e115.png',
  },
  {
    id: 'ultra_gatling_omega_voidminigun',
    name: 'GATLING — Omega Behemoth Void-Minigun',
    shortLabel: 'VOID-MINIGUN',
    rarity: 'ultra_legendary',
    primaryHex: 0x0f071e,
    secondaryHex: 0xd4af37,
    accentHex: 0xa855f7,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 3.2,
    metalnessBoost: 0.32,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 5.0,
    secondaryEmissiveHex: 0xe879f9,
    ultraLegendary: true,
    targetWeaponId: 'gatling',
    targetWeaponLabel: 'GATLING',
    artworkUrl: '/assets/aistudio/5cbf1f52-8699-4d88-9f7c-64088a823009_a68ba1bf.png',
  },
  {
    id: 'ultra_kord_leviathan_kraken',
    name: 'KORD — Leviathan Kraken Heavy Machine Gun',
    shortLabel: 'LEVIATHAN KRAKEN',
    rarity: 'ultra_legendary',
    primaryHex: 0x06283d,
    secondaryHex: 0xb45309,
    accentHex: 0x00ffcc,
    emissiveHex: 0x00ffcc,
    emissiveIntensity: 3.1,
    metalnessBoost: 0.3,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0x0ea5e9,
    ultraLegendary: true,
    targetWeaponId: 'kord',
    targetWeaponLabel: 'KORD',
    artworkUrl: '/assets/aistudio/21565d4e-2b15-4995-9c9c-65443a2a3b76_fd00ae85.png',
  },
  {
    id: 'ultra_m249_solar_valkyrie',
    name: 'M249 — Solar Hypernova Valkyrie LMG',
    shortLabel: 'SOLAR VALKYRIE LMG',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xfbbf24,
    accentHex: 0xff6b00,
    emissiveHex: 0xff6b00,
    emissiveIntensity: 3.2,
    metalnessBoost: 0.32,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'm249',
    targetWeaponLabel: 'M249',
    artworkUrl: '/assets/aistudio/221fa50c-57f7-4aa5-9975-2e67dc042cc7_e1e5b35b.png',
  },
  // 82. M60 — Infernal Behemoth Hellfire LMG
  {
    id: 'ultra_m60_infernal_behemoth',
    name: 'M60 — Infernal Behemoth Hellfire LMG',
    shortLabel: 'INFERNAL BEHEMOTH M60',
    rarity: 'ultra_legendary',
    primaryHex: 0x18110e,
    secondaryHex: 0xfbbf24,
    accentHex: 0xff4500,
    emissiveHex: 0xff4500,
    emissiveIntensity: 3.3,
    metalnessBoost: 0.34,
    roughnessOffset: -0.24,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'm60',
    targetWeaponLabel: 'M60',
    artworkUrl: '/assets/aistudio/1793878340468_58e373b6.png',
  },
  // 83. RPK — Bloodmoon Shogun Oni LMG
  {
    id: 'ultra_rpk_bloodmoon_oni',
    name: 'RPK — Bloodmoon Shogun Oni LMG',
    shortLabel: 'BLOODMOON ONI RPK',
    rarity: 'ultra_legendary',
    primaryHex: 0x1c1018,
    secondaryHex: 0xdc2626,
    accentHex: 0xfbbf24,
    emissiveHex: 0xff1e42,
    emissiveIntensity: 3.2,
    metalnessBoost: 0.34,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.5,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'rpk',
    targetWeaponLabel: 'RPK',
    artworkUrl: '/assets/aistudio/1793878367086_57bee2e4.png',
  },
  // 84. G18 — Synthwave Cyber-Dragon Auto-Pistol
  {
    id: 'ultra_g18_synthwave_cyberdragon',
    name: 'G18 — Synthwave Cyber-Dragon Auto-Pistol',
    shortLabel: 'CYBER-DRAGON G18',
    rarity: 'ultra_legendary',
    primaryHex: 0xe2e8f0,
    secondaryHex: 0xff1493,
    accentHex: 0x00f5ff,
    emissiveHex: 0xff1493,
    emissiveIntensity: 3.4,
    metalnessBoost: 0.36,
    roughnessOffset: -0.28,
    animated: true,
    pulseSpeed: 5.2,
    secondaryEmissiveHex: 0x00f5ff,
    ultraLegendary: true,
    targetWeaponId: 'g18',
    targetWeaponLabel: 'G18',
    artworkUrl: '/assets/aistudio/1793878389689_a6036c53.png',
  },
  // 85. HAND-CANNON — Supernova Singularity Goliath
  {
    id: 'ultra_handcannon_supernova_goliath',
    name: 'HAND-CANNON — Supernova Singularity Goliath',
    shortLabel: 'SUPERNOVA GOLIATH',
    rarity: 'ultra_legendary',
    primaryHex: 0x0f172a,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.5,
    metalnessBoost: 0.36,
    roughnessOffset: -0.28,
    animated: true,
    pulseSpeed: 4.8,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'hand_cannon',
    targetWeaponLabel: 'HAND-CANNON',
    artworkUrl: '/assets/aistudio/1793878768774_7baf11c8.png',
  },
  // 86. M1873 — Hellhound Brimstone Dual-Barrel
  {
    id: 'ultra_m1873_hellhound_brimstone',
    name: 'M1873 — Hellhound Brimstone Dual-Barrel',
    shortLabel: 'HELLHOUND M1873',
    rarity: 'ultra_legendary',
    primaryHex: 0x18110e,
    secondaryHex: 0xfbbf24,
    accentHex: 0xff4500,
    emissiveHex: 0xff4500,
    emissiveIntensity: 3.3,
    metalnessBoost: 0.34,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.4,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'm1873',
    targetWeaponLabel: 'M1873',
    artworkUrl: '/assets/aistudio/1793878424584_e3228765.png',
  },
  // 87. M1917 — Chrono-Valkyrie Aether Revolver
  {
    id: 'ultra_m1917_chrono_valkyrie',
    name: 'M1917 — Chrono-Valkyrie Aether Revolver',
    shortLabel: 'CHRONO-VALKYRIE M1917',
    rarity: 'ultra_legendary',
    primaryHex: 0xf8fafc,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.3,
    metalnessBoost: 0.35,
    roughnessOffset: -0.28,
    animated: true,
    pulseSpeed: 4.7,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'm1917',
    targetWeaponLabel: 'M1917',
    artworkUrl: '/assets/aistudio/1793878444289_5bfccf53.png',
  },
  // 88. M500 — Astral Leviathan Scoped Magnum
  {
    id: 'ultra_m500_astral_leviathan',
    name: 'M500 — Astral Leviathan Scoped Magnum',
    shortLabel: 'ASTRAL LEVIATHAN M500',
    rarity: 'ultra_legendary',
    primaryHex: 0x2e1065,
    secondaryHex: 0xfbbf24,
    accentHex: 0xa855f7,
    emissiveHex: 0xa855f7,
    emissiveIntensity: 3.4,
    metalnessBoost: 0.35,
    roughnessOffset: -0.27,
    animated: true,
    pulseSpeed: 4.6,
    secondaryEmissiveHex: 0x00f5ff,
    ultraLegendary: true,
    targetWeaponId: 'm500',
    targetWeaponLabel: 'M500',
    artworkUrl: '/assets/aistudio/1793878467018_b6a4601e.png',
  },
  // 89. MINI UZI — Raijin Overdrive Volt-Storm
  {
    id: 'ultra_miniuzi_raijin_overdrive',
    name: 'MINI UZI — Raijin Overdrive Volt-Storm',
    shortLabel: 'RAIJIN VOLT-STORM UZI',
    rarity: 'ultra_legendary',
    primaryHex: 0x1e3a8a,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.4,
    metalnessBoost: 0.34,
    roughnessOffset: -0.26,
    animated: true,
    pulseSpeed: 5.4,
    secondaryEmissiveHex: 0xfbbf24,
    ultraLegendary: true,
    targetWeaponId: 'mini_uzi',
    targetWeaponLabel: 'MINI UZI',
    artworkUrl: '/assets/aistudio/1793878493198_f1ad04cf.png',
  },
  // 90. M79 — Emerald Bio-Viper Thumper
  {
    id: 'ultra_m79_emerald_bioviper',
    name: 'M79 — Emerald Bio-Viper Thumper',
    shortLabel: 'EMERALD BIO-VIPER M79',
    rarity: 'ultra_legendary',
    primaryHex: 0x064e3b,
    secondaryHex: 0xfbbf24,
    accentHex: 0x39ff14,
    emissiveHex: 0x39ff14,
    emissiveIntensity: 3.3,
    metalnessBoost: 0.33,
    roughnessOffset: -0.25,
    animated: true,
    pulseSpeed: 4.3,
    secondaryEmissiveHex: 0x10b981,
    ultraLegendary: true,
    targetWeaponId: 'm79',
    targetWeaponLabel: 'M79',
    artworkUrl: '/assets/aistudio/1793878516341_2c847ebf.png',
  },
  // 91. MGL140 — Celestial Void-Star Rotary Launcher
  {
    id: 'ultra_mgl140_celestial_voidstar',
    name: 'MGL140 — Celestial Void-Star Rotary Launcher',
    shortLabel: 'VOID-STAR MGL140',
    rarity: 'ultra_legendary',
    primaryHex: 0x3b0764,
    secondaryHex: 0xfbbf24,
    accentHex: 0xd946ef,
    emissiveHex: 0xd946ef,
    emissiveIntensity: 3.5,
    metalnessBoost: 0.35,
    roughnessOffset: -0.27,
    animated: true,
    pulseSpeed: 4.9,
    secondaryEmissiveHex: 0xa855f7,
    ultraLegendary: true,
    targetWeaponId: 'mgl140',
    targetWeaponLabel: 'MGL140',
    artworkUrl: '/assets/aistudio/1793878539375_38294cd3.png',
  },
  // 92. RGS50 — Omega Singularity Titan-Cannon
  {
    id: 'ultra_rgs50_omega_singularity',
    name: 'RGS50 — Omega Singularity Titan-Cannon',
    shortLabel: 'OMEGA SINGULARITY RGS50',
    rarity: 'ultra_legendary',
    primaryHex: 0x090b10,
    secondaryHex: 0xfbbf24,
    accentHex: 0x00f5ff,
    emissiveHex: 0x00f5ff,
    emissiveIntensity: 3.6,
    metalnessBoost: 0.36,
    roughnessOffset: -0.28,
    animated: true,
    pulseSpeed: 5.0,
    secondaryEmissiveHex: 0xa855f7,
    ultraLegendary: true,
    targetWeaponId: 'rgs50',
    targetWeaponLabel: 'RGS50',
    artworkUrl: '/assets/aistudio/1793879313817_663a6412.png',
  },
];

export const WEAPON_SKIN_PALETTES: WeaponSkinPalette[] = RAW_PALETTES.map((p) => ({
  ...p,
  previewPrimaryCss: toCssHex(p.primaryHex),
  previewSecondaryCss: toCssHex(p.secondaryHex),
  previewAccentCss: toCssHex(p.accentHex),
  previewImageUrl: p.artworkUrl,
}));

const PALETTE_BY_ID: Record<string, WeaponSkinPalette> = {};
for (const p of WEAPON_SKIN_PALETTES) {
  PALETTE_BY_ID[p.id] = p;
}

export const ULTRA_LEGENDARY_SKIN_IDS: string[] = WEAPON_SKIN_PALETTES
  .filter((p) => p.ultraLegendary)
  .map((p) => p.id);

export function getWeaponSkinPalette(skinId: string | undefined | null): WeaponSkinPalette {
  if (!skinId) return PALETTE_BY_ID.wrap_factory_slate;
  return PALETTE_BY_ID[skinId] || PALETTE_BY_ID.wrap_factory_slate;
}

export function getUltraLegendarySkinForWeapon(weaponId: WeaponId | string): string | undefined {
  return WEAPON_SKIN_PALETTES.find(
    (p) => p.ultraLegendary && p.targetWeaponId === weaponId
  )?.id;
}

/**
 * Strict 1-to-1 weapon-exclusive skin compatibility check.
 * - Universal camos (skins without a `targetWeaponId`) are compatible with all weapons.
 * - Ultra Legendary skins (which have a `targetWeaponId`) are ONLY compatible with their exact `targetWeaponId`.
 */
export function isSkinCompatibleWithWeapon(
  skinId: string | undefined | null,
  weaponId: WeaponId | string | undefined | null
): boolean {
  if (!skinId || skinId === 'wrap_factory_slate') return true;
  const palette = PALETTE_BY_ID[skinId];
  if (!palette) return false;
  if (!palette.targetWeaponId) return true;
  if (!weaponId) return false;
  return palette.targetWeaponId === weaponId;
}

const DYNAMIC_TRANSFORM_ROLES = new Set([
  'shader_core',
  'spin_core',
  'reactor_core',
  'orbit_ring',
  'rotor_ring',
  'articulated_jaw',
  'jaw_lower',
  'helix_spiral',
  'dna_helix',
  'turbine_spin',
  'whirlpool_spin',
  'SpinCylinder',
  'gatling_cluster',
  'hourglass_rotor',
  'sonic_ring',
  'floating_shard',
  'charm_sway',
  'gear_mesh',
  'wing_flap',
  'wing_left',
  'wing_right',
  'claw_left',
  'claw_right',
  'tail_sway',
  'tail_segment',
  'tentacle_writhe',
  'belt_feed',
  'core_light',
]);

function hasDynamicTransformAncestor(node: THREE.Object3D, stopRoot: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node;
  while (cur && cur !== stopRoot) {
    const role = cur.userData?.__ultraRole as string | undefined;
    if (role && DYNAMIC_TRANSFORM_ROLES.has(role)) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
}

/**
 * Merges static sub-meshes that share the exact same Material and Flank/Height zone
 * (never merging across left/right flanks or into the ADS sight corridor) in chunks of 10,
 * cutting per-weapon WebGL draw calls by ~85% while preserving 100% of the 3D geometry & normals.
 */
function batchUltraAttachmentMeshes(group: THREE.Group): void {
  group.updateMatrixWorld(true);
  const invGroupMat = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const relMat = new THREE.Matrix4();
  const tmpBox = new THREE.Box3();

  const buckets = new Map<string, { mat: THREE.Material; meshes: THREE.Mesh[] }>();
  const matIds = new Map<THREE.Material, number>();
  let nextMatId = 1;

  group.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (Array.isArray(child.material)) return;
    if (child.matrixWorld.determinant() < 0) return;
    if (hasDynamicTransformAncestor(child, group)) return;

    tmpBox.setFromObject(child);
    if (tmpBox.isEmpty()) return;

    // Partition strictly by weapon-space flank & height so merged AABBs never cross the central ADS corridor
    let zone = '';
    if (tmpBox.max.x <= -0.015) {
      zone = 'left';
    } else if (tmpBox.min.x >= 0.015) {
      zone = 'right';
    } else if (tmpBox.max.y <= 0.04) {
      zone = 'center_low';
    } else {
      return;
    }

    let mId = matIds.get(child.material);
    if (!mId) {
      mId = nextMatId++;
      matIds.set(child.material, mId);
    }
    const role = (child.userData.__ultraRole as string | undefined) ?? 'static';
    const key = `${mId}_${zone}_${role}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { mat: child.material, meshes: [] };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(child);
  });

  const CHUNK_SIZE = 10;
  for (const { mat, meshes } of buckets.values()) {
    if (meshes.length < 2) continue;
    for (let start = 0; start < meshes.length; start += CHUNK_SIZE) {
      const chunk = meshes.slice(start, start + CHUNK_SIZE);
      if (chunk.length < 2) continue;

      const geos: THREE.BufferGeometry[] = [];
      let totalVerts = 0;
      for (const m of chunk) {
        const src = m.geometry;
        const g = src.index ? src.toNonIndexed() : src.clone();
        relMat.multiplyMatrices(invGroupMat, m.matrixWorld);
        g.applyMatrix4(relMat);
        const pos = g.getAttribute('position');
        if (pos && pos.count > 0) {
          geos.push(g);
          totalVerts += pos.count;
        } else {
          g.dispose();
        }
      }

      if (geos.length < 2 || totalVerts === 0) {
        geos.forEach((g) => g.dispose());
        continue;
      }

      const mergedPos = new Float32Array(totalVerts * 3);
      const mergedNorm = new Float32Array(totalVerts * 3);
      const mergedUv = new Float32Array(totalVerts * 2);
      let vOffset = 0;

      for (const g of geos) {
        const pos = g.getAttribute('position') as THREE.BufferAttribute;
        const norm = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
        const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
        const count = pos.count;

        mergedPos.set(pos.array as Float32Array, vOffset * 3);
        if (norm && norm.array.length >= count * 3) {
          mergedNorm.set(norm.array as Float32Array, vOffset * 3);
        }
        if (uv && uv.array.length >= count * 2) {
          mergedUv.set(uv.array as Float32Array, vOffset * 2);
        }
        vOffset += count;
        g.dispose();
      }

      const mergedGeo = new THREE.BufferGeometry();
      mergedGeo.setAttribute('position', new THREE.BufferAttribute(mergedPos, 3));
      mergedGeo.setAttribute('normal', new THREE.BufferAttribute(mergedNorm, 3));
      mergedGeo.setAttribute('uv', new THREE.BufferAttribute(mergedUv, 2));

      const mergedMesh = new THREE.Mesh(mergedGeo, mat);
      if (chunk[0].userData.__ultraRole) {
        mergedMesh.userData.__ultraRole = chunk[0].userData.__ultraRole;
      }
      if (chunk[0].userData.__phase !== undefined) {
        mergedMesh.userData.__phase = chunk[0].userData.__phase;
      }
      group.add(mergedMesh);

      for (const m of chunk) {
        if (m.geometry && !m.geometry.userData?.__sharedUltraGeo) {
          m.geometry.dispose();
        }
        if (m.parent) {
          m.parent.remove(m);
        }
      }
    }
  }
}

export function buildUltraLegendaryAttachmentGroup(skinId: string): THREE.Group | null {
  const palette = getWeaponSkinPalette(skinId);
  if (!palette.ultraLegendary) return null;

  const group = new THREE.Group();
  group.name = ULTRA_LEGENDARY_ATTACHMENT_NAME;
  group.userData.__ultraSkinId = skinId;
  group.userData.__targetWeaponId = palette.targetWeaponId;
  // Align builder +X (muzzle) / -X (buttstock) / +Z (right side) with weapon -Z (muzzle) / +Z (buttstock) / +X (right side)
  group.rotation.y = Math.PI / 2;

  populateUltraSkinAttachments(skinId, group);
  batchUltraAttachmentMeshes(group);
  applyWeaponEnvironment(group);

  // Build structured animNodes summary for inspection & deterministic animation testing
  const emissiveMaterials: Array<{ mat: THREE.MeshStandardMaterial; baseIntensity: number }> = [];
  const particles: Array<{ mesh: THREE.Object3D; basePos: THREE.Vector3 }> = [];
  group.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshStandardMaterial) {
      const hasEmissive = child.material.emissive.getHex() !== 0x000000;
      if (hasEmissive && child.material.emissiveIntensity >= 1.1) {
        child.material.userData.__isUltraAttachmentEmissive = true;
        child.material.userData.__baseEmissiveIntensity = child.material.emissiveIntensity;
        emissiveMaterials.push({
          mat: child.material,
          baseIntensity: child.material.emissiveIntensity,
        });
      } else if (hasEmissive && child.material.emissiveIntensity > 0) {
        // Subtle dark armor ember/undertone: keep low so dark obsidian/void armor stays dark and rich
        child.material.userData.__baseEmissiveIntensity = child.material.emissiveIntensity;
      }
    }
    if (child instanceof THREE.Points) {
      particles.push({ mesh: child, basePos: child.position.clone() });
    }
  });
  group.userData.animNodes = {
    emissiveMaterials,
    particles,
  };

  return group;
}

export function removeUltraLegendaryAttachmentGroup(rootGroup: THREE.Object3D): void {
  rootGroup.userData.__cachedUltraAnimNodes = undefined;
  const toRemove: THREE.Object3D[] = [];
  rootGroup.traverse((child) => {
    if (
      child.name === ULTRA_LEGENDARY_ATTACHMENT_NAME ||
      child.name === SHARED_SKIN_TRIM_ATTACHMENT_NAME
    ) {
      toRemove.push(child);
    }
  });
  for (const child of toRemove) {
    child.traverse((node) => {
      if (node instanceof THREE.Mesh || node instanceof THREE.Points) {
        if (node.geometry && !node.geometry.userData?.__sharedUltraGeo) {
          node.geometry.dispose();
        }
        if (Array.isArray(node.material)) {
          node.material.forEach((m) => {
            if (!m.userData?.__sharedUltraMat) m.dispose();
          });
        } else if (node.material && !node.material.userData?.__sharedUltraMat) {
          node.material.dispose();
        }
      }
    });
    if (child.parent) {
      child.parent.remove(child);
    }
  }
}

/**
 * Builds precision-machined, non-obstructive side receiver trim plates & accents
 * tailored to each of the 10 shared non-Factory skins. Positioned strictly outside
 * the ADS sight corridor (|x| >= 0.022, y <= 0.024) and scaled to the actual weapon BODY.
 */
function buildSharedSkinTrimGroup(
  skinId: string,
  rootGroup: THREE.Object3D,
  palette: WeaponSkinPalette,
  treatment: SharedSkinSurfaceTreatment
): THREE.Group | null {
  const bodyObj = rootGroup.getObjectByName('BODY') || rootGroup;
  bodyObj.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();
  const bodyBox = new THREE.Box3();
  let foundMesh = false;
  bodyObj.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (isHandOrMuzzleNode(node)) return;
    if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
    if (!node.geometry.boundingBox) return;
    const tmp = node.geometry.boundingBox.clone();
    tmp.applyMatrix4(node.matrixWorld);
    tmp.applyMatrix4(rootInv);
    bodyBox.union(tmp);
    foundMesh = true;
  });
  if (!foundMesh || bodyBox.isEmpty()) return null;

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  bodyBox.getSize(size);
  bodyBox.getCenter(center);

  // Measure safe side-plate dimensions proportional to pistol vs rifle receivers
  const halfW = THREE.MathUtils.clamp(size.x * 0.5, 0.017, 0.044);
  const plateLen = THREE.MathUtils.clamp(size.z * 0.44, 0.075, 0.195);
  const plateH = THREE.MathUtils.clamp(size.y * 0.18, 0.011, 0.020);
  const plateY = THREE.MathUtils.clamp(center.y + size.y * 0.08, -0.008, 0.022);
  const plateZ = THREE.MathUtils.clamp(center.z, -0.14, 0.02);

  const trimGroup = new THREE.Group();
  trimGroup.name = SHARED_SKIN_TRIM_ATTACHMENT_NAME;
  trimGroup.userData.__sharedSkinTrimId = skinId;

  const trimMetalMat = new THREE.MeshPhysicalMaterial({
    color: palette.secondaryHex,
    metalness: Math.min(0.92, treatment.metalness + 0.08),
    roughness: Math.max(0.16, treatment.roughness - 0.04),
    clearcoat: treatment.clearcoat,
    clearcoatRoughness: treatment.clearcoatRoughness,
    envMapIntensity: treatment.envMapIntensity,
    bumpMap: getProceduralSurfaceTexture(treatment.pattern),
    bumpScale: treatment.bumpScale,
    normalMap: getSurfaceNormalTexture(treatment.pattern),
    roughnessMap: getSurfaceRoughnessTexture(treatment.pattern),
  });

  const trimGlowMat = new THREE.MeshStandardMaterial({
    color: palette.accentHex,
    emissive: palette.emissiveHex,
    emissiveIntensity: Math.min(1.15, palette.emissiveIntensity * 0.95),
    metalness: 0.45,
    roughness: 0.22,
    envMapIntensity: 0.72,
  });
  trimGlowMat.userData.__isSkinAccent = true;

  const plateGeo = new THREE.BoxGeometry(0.0045, plateH, plateLen);
  const channelGeo = new THREE.BoxGeometry(0.0055, plateH * 0.28, plateLen * 0.76);
  const lugGeo = new THREE.BoxGeometry(0.006, plateH * 0.65, 0.012);

  for (const side of [-1, 1]) {
    const xPos = side * (halfW + 0.0018);

    // Machined beveled receiver side accent shroud
    const plate = new THREE.Mesh(plateGeo, trimMetalMat);
    plate.name = `SHARED_TRIM_PLATE_${side < 0 ? 'L' : 'R'}`;
    plate.position.set(xPos, plateY, plateZ);
    trimGroup.add(plate);

    // Fine inlaid luminous seam channel (restrained height — crisp weapon craft)
    const channel = new THREE.Mesh(channelGeo, trimGlowMat);
    channel.name = `SHARED_TRIM_CHANNEL_${side < 0 ? 'L' : 'R'}`;
    channel.position.set(xPos + side * 0.0008, plateY, plateZ);
    trimGroup.add(channel);

    // Style-specific machined fasteners / chevron lugs along side plate
    const lugCount = treatment.trimStyle === 'filigree_plate' || treatment.trimStyle === 'scale_plate' ? 4 : 3;
    for (let i = 0; i < lugCount; i++) {
      const t = i / (lugCount - 1) - 0.5;
      const lug = new THREE.Mesh(lugGeo, trimMetalMat);
      lug.name = `SHARED_TRIM_LUG_${side < 0 ? 'L' : 'R'}_${i}`;
      lug.position.set(xPos + side * 0.0012, plateY, plateZ + t * (plateLen * 0.78));
      if (treatment.trimStyle === 'cryo_vane' || treatment.trimStyle === 'scale_plate') {
        lug.rotation.x = side * 0.35;
      }
      trimGroup.add(lug);
    }
  }

  return trimGroup;
}

interface CachedUltraAnimLists {
  shaderCores: Array<{ mesh: THREE.Mesh; uTime?: { value: number } }>;
  transformNodes: Array<{ node: THREE.Object3D; role: string }>;
  emissiveEntries: Array<{
    mat: THREE.MeshStandardMaterial;
    role: string | undefined;
    phase: number;
    idx: number;
  }>;
  particlePoints: THREE.Points[];
}

function compileCachedUltraAnimNodes(rootGroup: THREE.Object3D): CachedUltraAnimLists {
  const shaderCores: CachedUltraAnimLists['shaderCores'] = [];
  const transformNodes: CachedUltraAnimLists['transformNodes'] = [];
  const emissiveEntries: CachedUltraAnimLists['emissiveEntries'] = [];
  const particlePoints: THREE.Points[] = [];
  const seenMaterials = new Set<THREE.MeshStandardMaterial>();

  let idx = 0;
  rootGroup.traverse((child) => {
    const role = child.userData.__ultraRole as string | undefined;

    if (role === 'shader_core' && child instanceof THREE.Mesh) {
      const mat = child.material;
      const uTime =
        mat instanceof THREE.ShaderMaterial && mat.uniforms?.uTime
          ? mat.uniforms.uTime
          : undefined;
      shaderCores.push({ mesh: child, uTime });
      return;
    }

    if (role === 'particles' && child instanceof THREE.Points) {
      particlePoints.push(child);
      return;
    }

    if (role && DYNAMIC_TRANSFORM_ROLES.has(role) && role !== 'shader_core') {
      transformNodes.push({ node: child, role });
    }

    if (!(child instanceof THREE.Mesh)) return;
    const mat = child.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;

    if (
      role === 'electric_arc' ||
      role === 'pulse_emissive' ||
      mat.userData?.__isSkinAccent ||
      mat.userData?.__isUltraAttachmentEmissive
    ) {
      if (!seenMaterials.has(mat)) {
        seenMaterials.add(mat);
        const phase = (child.userData.__phase as number) || idx * 0.45;
        emissiveEntries.push({ mat, role, phase, idx });
      }
      idx++;
    }
  });

  const cached: CachedUltraAnimLists = {
    shaderCores,
    transformNodes,
    emissiveEntries,
    particlePoints,
  };
  rootGroup.userData.__cachedUltraAnimNodes = cached;
  return cached;
}

function isHandOrMuzzleNode(node: THREE.Object3D): boolean {
  let cur: THREE.Object3D | null = node;
  while (cur) {
    if (
      cur.name === 'LEFT_HAND' ||
      cur.name === 'RIGHT_HAND' ||
      cur.name === 'MUZZLE_FLASH' ||
      cur.name === 'MUZZLE_BORE_CAVITY' ||
      cur.name === ULTRA_LEGENDARY_ATTACHMENT_NAME ||
      cur.name === SHARED_SKIN_TRIM_ATTACHMENT_NAME
    ) {
      return true;
    }
    cur = cur.parent;
  }
  return false;
}

const OPTIC_GLASS_NAMES = new Set(['REFLEX_GLASS', 'HOLO_GLASS', 'SCOPE_EYEPIECE_GLASS']);
const OPTIC_RETICLE_NAMES = new Set([
  'RETICLE_GLASS_DOT',
  'RETICLE_GLASS_RING',
  'FRONT_GLASS_DOT',
  'SCOPE_RETICLE_GLASS_H',
  'SCOPE_RETICLE_GLASS_V',
]);

// Module-scoped scratch colors for zero-GC per-frame skin animation
const _animC1 = new THREE.Color();
const _animC2 = new THREE.Color();
const _animBlended = new THREE.Color();
const _animLocalColor = new THREE.Color();
const _origTempColor = new THREE.Color();

export function applyWeaponSkinToGroup(
  rootGroup: THREE.Object3D,
  skinId: string | undefined | null
): void {
  const requestedId = skinId && PALETTE_BY_ID[skinId] ? skinId : 'wrap_factory_slate';
  const groupWeaponId = rootGroup.userData?.__weaponId as string | undefined;

  // Enforce strict weapon-exclusive skin binding: never allow another weapon's Ultra Legendary skin to bleed onto this weapon group
  const effectiveId =
    groupWeaponId && !isSkinCompatibleWithWeapon(requestedId, groupWeaponId)
      ? 'wrap_factory_slate'
      : requestedId;

  const palette = getWeaponSkinPalette(effectiveId);

  // Always clear & dispose any existing Ultra Legendary attachment sub-meshes first
  removeUltraLegendaryAttachmentGroup(rootGroup);

  let meshIndex = 0;
  rootGroup.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (isHandOrMuzzleNode(child)) return;
    const mat = child.material;
    if (!(mat instanceof THREE.MeshStandardMaterial)) return;

    if (!child.userData.__skinClonedMat) {
      child.material = mat.clone();
      child.userData.__skinClonedMat = true;
    }
    const targetMat = child.material as THREE.MeshStandardMaterial;

    const physMat = targetMat instanceof THREE.MeshPhysicalMaterial ? targetMat : null;

    if (!child.userData.__origSkinState) {
      child.userData.__origSkinState = {
        colorHex: targetMat.color.getHex(),
        emissiveHex: targetMat.emissive.getHex(),
        emissiveIntensity: targetMat.emissiveIntensity,
        metalness: targetMat.metalness,
        roughness: targetMat.roughness,
        envMapIntensity: targetMat.envMapIntensity ?? 0.78,
        transparent: targetMat.transparent,
        opacity: targetMat.opacity,
        depthWrite: targetMat.depthWrite,
        map: targetMat.map,
        bumpMap: targetMat.bumpMap,
        bumpScale: targetMat.bumpScale,
        normalMap: targetMat.normalMap,
        normalScaleX: targetMat.normalScale ? targetMat.normalScale.x : 1,
        normalScaleY: targetMat.normalScale ? targetMat.normalScale.y : 1,
        roughnessMap: targetMat.roughnessMap,
        clearcoat: physMat ? physMat.clearcoat : 0,
        clearcoatRoughness: physMat ? physMat.clearcoatRoughness : 0,
        anisotropy: physMat ? physMat.anisotropy : 0,
        iridescence: physMat ? physMat.iridescence : 0,
        materialZone: (mat.userData?.__materialZone as string | undefined) || undefined,
      };
    }

    const orig = child.userData.__origSkinState as {
      colorHex: number;
      emissiveHex: number;
      emissiveIntensity: number;
      metalness: number;
      roughness: number;
      envMapIntensity: number;
      transparent: boolean;
      opacity: number;
      depthWrite: boolean;
      map: THREE.Texture | null;
      bumpMap: THREE.Texture | null;
      bumpScale: number;
      normalMap: THREE.Texture | null;
      normalScaleX: number;
      normalScaleY: number;
      roughnessMap: THREE.Texture | null;
      clearcoat: number;
      clearcoatRoughness: number;
      anisotropy: number;
      iridescence: number;
      materialZone?: string;
    };

    // Preserve real gleaming brass casings and copper FMJ projectiles inside windowed/translucent magazines (even when batched)
    if (
      child.name.startsWith('CartridgeCase_') ||
      child.name.startsWith('CartridgeTip_') ||
      orig.materialZone === 'cartridge_brass' ||
      orig.materialZone === 'cartridge_copper'
    ) {
      targetMat.userData.__isSkinAccent = false;
      return;
    }

    // Preserve see-through optical scope/reflex/holo glass lenses so ADS sight picture is never opaque
    if (OPTIC_GLASS_NAMES.has(child.name) || orig.materialZone === 'optic_glass') {
      const glassTint = effectiveId === 'wrap_factory_slate' ? orig.colorHex : palette.accentHex;
      targetMat.color.setHex(glassTint);
      targetMat.emissive.setHex(glassTint);
      targetMat.emissiveIntensity = effectiveId === 'wrap_factory_slate' ? orig.emissiveIntensity : 0.22;
      targetMat.transparent = true;
      targetMat.opacity = OPTIC_GLASS_NAMES.has(child.name) ? 0.14 : Math.min(orig.opacity, 0.34);
      targetMat.depthWrite = false;
      targetMat.roughness = 0.05;
      targetMat.metalness = 0.12;
      if (physMat) {
        physMat.clearcoat = orig.clearcoat;
        physMat.iridescence = orig.iridescence;
      }
      targetMat.userData.__isSkinAccent = false;
      return;
    }

    // Keep optical reticle dots/rings glowing crisply in the skin's emissive color
    if (OPTIC_RETICLE_NAMES.has(child.name)) {
      const reticleHex =
        effectiveId === 'wrap_factory_slate' ? orig.emissiveHex || orig.colorHex : palette.emissiveHex;
      targetMat.color.setHex(reticleHex);
      targetMat.emissive.setHex(reticleHex);
      targetMat.emissiveIntensity = effectiveId === 'wrap_factory_slate' ? orig.emissiveIntensity : 2.6;
      targetMat.userData.__isSkinAccent = true;
      return;
    }

    if (child.userData.__origScaleX === undefined) {
      child.userData.__origScaleX = child.scale.x;
    }
    const origScaleX = child.userData.__origScaleX as number;

    if (effectiveId === 'wrap_factory_slate') {
      child.scale.x = origScaleX;
      const upperFactoryName = `${child.name} ${child.parent?.name || ''}`.toUpperCase();
      const isFactoryIronSightDot =
        upperFactoryName.includes('FRONT_POST') ||
        upperFactoryName.includes('BEAD_SIGHT') ||
        upperFactoryName.includes('SIGHT_DOT') ||
        upperFactoryName.includes('TRITIUM');
      const isDecorativeFactoryEmissive =
        orig.emissiveHex !== 0x000000 && orig.emissiveIntensity > 0.15;

      if (isDecorativeFactoryEmissive && !isFactoryIronSightDot) {
        // Factory standard firearms are authentic military/service weapons — strip decorative glowing neon strips
        targetMat.color.setHex(0x232933);
        targetMat.emissive.setHex(0x000000);
        targetMat.emissiveIntensity = 0;
        targetMat.metalness = 0.72;
        targetMat.roughness = 0.44;
        targetMat.envMapIntensity = 0.58;
      } else if (isDecorativeFactoryEmissive && isFactoryIronSightDot) {
        // Restrained painted/tritium front iron sight bead (readable without glowing neon)
        targetMat.color.setHex(0xd9e2ec);
        targetMat.emissive.setHex(0x2d4a3e);
        targetMat.emissiveIntensity = 0.14;
        targetMat.metalness = 0.15;
        targetMat.roughness = 0.55;
        targetMat.envMapIntensity = 0.35;
      } else {
        targetMat.color.setHex(orig.colorHex);
        targetMat.emissive.setHex(orig.emissiveHex);
        targetMat.emissiveIntensity = Math.min(orig.emissiveIntensity, 0.12);
        targetMat.metalness = orig.metalness;
        targetMat.roughness = orig.roughness;
        targetMat.envMapIntensity = orig.envMapIntensity;
      }
      targetMat.transparent = orig.transparent;
      targetMat.opacity = orig.opacity;
      targetMat.depthWrite = orig.depthWrite;
      const textureSlotsChanged =
        targetMat.map !== orig.map ||
        targetMat.bumpMap !== orig.bumpMap ||
        targetMat.normalMap !== orig.normalMap ||
        targetMat.roughnessMap !== orig.roughnessMap;
      if (textureSlotsChanged) {
        targetMat.map = orig.map;
        targetMat.bumpMap = orig.bumpMap;
        targetMat.bumpScale = orig.bumpScale;
        targetMat.normalMap = orig.normalMap;
        targetMat.roughnessMap = orig.roughnessMap;
        targetMat.needsUpdate = true;
      }
      if (targetMat.normalScale) {
        targetMat.normalScale.set(orig.normalScaleX, orig.normalScaleY);
      }
      if (physMat) {
        physMat.clearcoat = orig.clearcoat;
        physMat.clearcoatRoughness = orig.clearcoatRoughness;
        physMat.anisotropy = orig.anisotropy;
        physMat.iridescence = orig.iridescence;
      }
      targetMat.userData.__isSkinAccent = false;
      meshIndex++;
      return;
    }

    const isTranslucentGlass =
      orig.materialZone === 'optic_glass' ||
      (targetMat.transparent && targetMat.opacity < 0.85);

    if (isTranslucentGlass) {
      // Preserve dark smoked/amber translucent polymer magazines and multi-coated optical lenses intact!
      child.scale.x = origScaleX;
      meshIndex++;
      return;
    }

    // Clear factory procedural sRGB albedo map on opaque painted/Ultra skins so wood/FDE/OD albedo never muddies the skin finish
    if (targetMat.map !== null) {
      targetMat.map = null;
      targetMat.needsUpdate = true;
    }

    // Infer semantic firearm zone so polymer grips, rubber buttpads, and steel barrels NEVER look like uniform glossy plastic
    const upperName = `${child.name} ${child.parent?.name || ''}`.toUpperCase();
    const isRubberOrGrip =
      orig.materialZone === 'rubber' ||
      (orig.materialZone === 'polymer' &&
        (upperName.includes('GRIP') ||
          upperName.includes('BUTT') ||
          upperName.includes('PAD') ||
          upperName.includes('CHEEK') ||
          upperName.includes('VENT') ||
          upperName.includes('SLOT')));
    const isBarrelOrActionMetal =
      upperName.includes('TRIGGER') ||
      (orig.materialZone === 'barrel_steel' &&
        (upperName.includes('BARREL') ||
          upperName.includes('BOLT') ||
          upperName.includes('BRAKE') ||
          upperName.includes('MUZZLE') ||
          upperName.includes('RAIL') ||
          upperName.includes('TURRET') ||
          upperName.includes('PIN')));
    const isOpticOrSightFrame =
      upperName.includes('OPTIC') ||
      upperName.includes('SIGHT') ||
      upperName.includes('SCOPE') ||
      upperName.includes('REFLEX') ||
      upperName.includes('HOLO');

    _origTempColor.setHex(orig.colorHex);
    const luma = _origTempColor.r * 0.299 + _origTempColor.g * 0.587 + _origTempColor.b * 0.114;
    const isOriginallyEmissive = orig.emissiveHex !== 0x000000 && orig.emissiveIntensity > 0.25;

    if (!child.geometry.boundingBox) {
      child.geometry.computeBoundingBox();
    }
    const bb = child.geometry.boundingBox;
    const maxDim = bb
      ? Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z)
      : 0.1;
    const isSmallDetailMesh = maxDim < 0.048;

    // Pick distinctive micro-surface texture pattern per skin family & rarity tier
    const skinSurfacePattern: SurfacePatternType =
      effectiveId.includes('dragon') || effectiveId.includes('viper') || effectiveId.includes('kraken')
        ? 'dragon_scales'
        : effectiveId.includes('bloodmoon') ||
            effectiveId.includes('ronin') ||
            effectiveId.includes('imperial') ||
            effectiveId.includes('solar') ||
            effectiveId.includes('valkyrie') ||
            effectiveId.includes('kitsune') ||
            effectiveId.includes('chrono')
          ? 'royal_filigree'
          : effectiveId.includes('void') ||
              effectiveId.includes('frost') ||
              effectiveId.includes('molten') ||
              effectiveId.includes('infernal')
            ? 'obsidian_fracture'
            : effectiveId.includes('hypernova') ||
                effectiveId.includes('synth') ||
                effectiveId.includes('neon') ||
                effectiveId.includes('pegasus') ||
                effectiveId.includes('raijin')
              ? 'hex_honeycomb'
              : palette.ultraLegendary
                ? meshIndex % 2 === 0
                  ? 'carbon_fiber'
                  : 'damascus_steel'
                : 'bead_blasted_alloy';


    // =========================================================================
    // SIGNATURE 11 RIFLES — CONCEPT-ART-FAITHFUL SEMANTIC ZONE PBR RECIPES
    // Eliminates the white-static secondaryHex flood caused by textured Factory
    // materials having color=0xffffff (luma=1.0), and restores authentic multi-zone
    // material separation (ceramic, anodized alloy, Damascus steel, gold, lacquer, rubber).
    // =========================================================================
    type UltraZoneSpec = {
      color: number;
      metalness: number;
      roughness: number;
      env?: number;
      clearcoat?: number;
      clearcoatRoughness?: number;
      normalScale?: number;
      emissive?: number;
      emissiveIntensity?: number;
    };
    type UltraWeaponRecipe = {
      upper: UltraZoneSpec;
      lower: UltraZoneSpec;
      handguard: UltraZoneSpec;
      stock: UltraZoneSpec;
      magazine: UltraZoneSpec;
      barrel: UltraZoneSpec;
      grip: UltraZoneSpec;
      optic: UltraZoneSpec;
    };

    const ULTRA_ELEVEN_RECIPES: Record<string, UltraWeaponRecipe> = {
      ultra_m4a1_cyber_pegasus: {
        upper: { color: 0x0d7c94, metalness: 0.84, roughness: 0.24, env: 1.12, clearcoat: 0.65, clearcoatRoughness: 0.14, normalScale: 0.10 },
        lower: { color: 0xeaf2f8, metalness: 0.16, roughness: 0.24, env: 0.92, clearcoat: 0.74, clearcoatRoughness: 0.12, normalScale: 0.08 },
        handguard: { color: 0xe4eef6, metalness: 0.18, roughness: 0.25, env: 0.92, clearcoat: 0.72, clearcoatRoughness: 0.12, normalScale: 0.09 },
        stock: { color: 0xe2ecf4, metalness: 0.14, roughness: 0.28, env: 0.86, clearcoat: 0.56, clearcoatRoughness: 0.18, normalScale: 0.08 },
        magazine: { color: 0x165268, metalness: 0.24, roughness: 0.26, env: 0.88, clearcoat: 0.52, normalScale: 0.10 },
        barrel: { color: 0x94a3b8, metalness: 0.90, roughness: 0.22, env: 1.05, clearcoat: 0.25, normalScale: 0.10 },
        grip: { color: 0x1a2330, metalness: 0.05, roughness: 0.84, env: 0.30, clearcoat: 0.0, normalScale: 0.14 },
        optic: { color: 0x0e7490, metalness: 0.82, roughness: 0.24, env: 1.05, clearcoat: 0.60, normalScale: 0.10 },
      },
      ultra_ak47_molten_warlord: {
        upper: { color: 0x1c1e26, metalness: 0.88, roughness: 0.28, env: 1.05, clearcoat: 0.38, normalScale: 0.14 },
        lower: { color: 0x15171d, metalness: 0.84, roughness: 0.34, env: 0.95, clearcoat: 0.28, normalScale: 0.14 },
        handguard: { color: 0x1a1518, metalness: 0.44, roughness: 0.54, env: 0.62, clearcoat: 0.20, normalScale: 0.18, emissive: 0x3b1004, emissiveIntensity: 0.22 },
        stock: { color: 0x261a16, metalness: 0.22, roughness: 0.62, env: 0.45, clearcoat: 0.12, normalScale: 0.16 },
        magazine: { color: 0x3b130a, metalness: 0.48, roughness: 0.30, env: 0.78, clearcoat: 0.45, normalScale: 0.14, emissive: 0xff4800, emissiveIntensity: 0.48 },
        barrel: { color: 0x262932, metalness: 0.90, roughness: 0.26, env: 0.95, clearcoat: 0.18, normalScale: 0.10 },
        grip: { color: 0x221815, metalness: 0.06, roughness: 0.82, env: 0.28, clearcoat: 0.0, normalScale: 0.16 },
        optic: { color: 0x1c1d24, metalness: 0.84, roughness: 0.30, env: 0.95, clearcoat: 0.32, normalScale: 0.12 },
      },
      ultra_scar_solar_titan: {
        upper: { color: 0xd4a336, metalness: 0.94, roughness: 0.20, env: 1.18, clearcoat: 0.64, clearcoatRoughness: 0.12, normalScale: 0.10 },
        lower: { color: 0x151820, metalness: 0.38, roughness: 0.46, env: 0.65, clearcoat: 0.28, normalScale: 0.12 },
        handguard: { color: 0xca972c, metalness: 0.92, roughness: 0.22, env: 1.14, clearcoat: 0.60, normalScale: 0.10 },
        stock: { color: 0x191d27, metalness: 0.34, roughness: 0.46, env: 0.62, clearcoat: 0.25, normalScale: 0.12 },
        magazine: { color: 0xbe8d29, metalness: 0.90, roughness: 0.24, env: 1.08, clearcoat: 0.50, normalScale: 0.10 },
        barrel: { color: 0x2c323e, metalness: 0.90, roughness: 0.24, env: 0.96, clearcoat: 0.20, normalScale: 0.10 },
        grip: { color: 0x13161d, metalness: 0.05, roughness: 0.86, env: 0.28, clearcoat: 0.0, normalScale: 0.14 },
        optic: { color: 0xd4a336, metalness: 0.92, roughness: 0.20, env: 1.14, clearcoat: 0.60, normalScale: 0.10 },
      },
      ultra_groza_raijin_stormcore: {
        upper: { color: 0x143a7e, metalness: 0.86, roughness: 0.24, env: 1.10, clearcoat: 0.68, clearcoatRoughness: 0.14, normalScale: 0.12 },
        lower: { color: 0x0f2756, metalness: 0.82, roughness: 0.28, env: 1.00, clearcoat: 0.54, normalScale: 0.12 },
        handguard: { color: 0x184490, metalness: 0.84, roughness: 0.24, env: 1.08, clearcoat: 0.65, normalScale: 0.12 },
        stock: { color: 0x102247, metalness: 0.72, roughness: 0.34, env: 0.88, clearcoat: 0.42, normalScale: 0.12 },
        magazine: { color: 0xc8962e, metalness: 0.90, roughness: 0.24, env: 1.08, clearcoat: 0.48, normalScale: 0.10 },
        barrel: { color: 0x8e5d3a, metalness: 0.92, roughness: 0.24, env: 1.06, clearcoat: 0.26, normalScale: 0.10 },
        grip: { color: 0x141b29, metalness: 0.06, roughness: 0.84, env: 0.28, clearcoat: 0.0, normalScale: 0.14 },
        optic: { color: 0x164088, metalness: 0.84, roughness: 0.24, env: 1.06, clearcoat: 0.62, normalScale: 0.10 },
      },
      ultra_famas_neon_kitsune: {
        upper: { color: 0x1b1428, metalness: 0.48, roughness: 0.34, env: 0.86, clearcoat: 0.56, clearcoatRoughness: 0.16, normalScale: 0.10 },
        lower: { color: 0x150f21, metalness: 0.42, roughness: 0.38, env: 0.78, clearcoat: 0.46, normalScale: 0.10 },
        handguard: { color: 0x221734, metalness: 0.52, roughness: 0.32, env: 0.88, clearcoat: 0.56, normalScale: 0.10 },
        stock: { color: 0x191226, metalness: 0.44, roughness: 0.36, env: 0.82, clearcoat: 0.50, normalScale: 0.10 },
        magazine: { color: 0xf2edf7, metalness: 0.14, roughness: 0.24, env: 0.92, clearcoat: 0.76, normalScale: 0.08 },
        barrel: { color: 0x2d243c, metalness: 0.88, roughness: 0.24, env: 0.96, clearcoat: 0.22, normalScale: 0.10 },
        grip: { color: 0x14101d, metalness: 0.05, roughness: 0.86, env: 0.28, clearcoat: 0.0, normalScale: 0.14 },
        optic: { color: 0xf2ecf7, metalness: 0.16, roughness: 0.22, env: 0.94, clearcoat: 0.78, normalScale: 0.08 },
      },
      ultra_xm8_abyssal_kraken: {
        upper: { color: 0x1a323b, metalness: 0.78, roughness: 0.32, env: 0.96, clearcoat: 0.44, normalScale: 0.14 },
        lower: { color: 0x14242b, metalness: 0.74, roughness: 0.38, env: 0.88, clearcoat: 0.34, normalScale: 0.14 },
        handguard: { color: 0x1e3c45, metalness: 0.78, roughness: 0.30, env: 0.98, clearcoat: 0.48, normalScale: 0.14 },
        stock: { color: 0x172b33, metalness: 0.68, roughness: 0.38, env: 0.84, clearcoat: 0.36, normalScale: 0.14 },
        magazine: { color: 0x0e5060, metalness: 0.52, roughness: 0.26, env: 0.92, clearcoat: 0.66, normalScale: 0.12, emissive: 0x064e5a, emissiveIntensity: 0.28 },
        barrel: { color: 0x2b3f47, metalness: 0.88, roughness: 0.28, env: 0.96, clearcoat: 0.22, normalScale: 0.10 },
        grip: { color: 0x101c22, metalness: 0.05, roughness: 0.86, env: 0.28, clearcoat: 0.0, normalScale: 0.14 },
        optic: { color: 0x1a343d, metalness: 0.78, roughness: 0.30, env: 0.96, clearcoat: 0.44, normalScale: 0.12 },
      },
      ultra_an94_chrono_singularity: {
        upper: { color: 0x6d4e30, metalness: 0.90, roughness: 0.26, env: 1.08, clearcoat: 0.44, normalScale: 0.12 },
        lower: { color: 0x28211c, metalness: 0.84, roughness: 0.32, env: 0.94, clearcoat: 0.32, normalScale: 0.12 },
        handguard: { color: 0x916d3b, metalness: 0.92, roughness: 0.24, env: 1.12, clearcoat: 0.48, normalScale: 0.12 },
        stock: { color: 0x3a2a1d, metalness: 0.74, roughness: 0.36, env: 0.86, clearcoat: 0.30, normalScale: 0.12 },
        magazine: { color: 0x4f3823, metalness: 0.86, roughness: 0.28, env: 0.98, clearcoat: 0.38, normalScale: 0.12 },
        barrel: { color: 0xc59b3b, metalness: 0.94, roughness: 0.20, env: 1.16, clearcoat: 0.35, normalScale: 0.10 },
        grip: { color: 0x1f1814, metalness: 0.06, roughness: 0.82, env: 0.28, clearcoat: 0.0, normalScale: 0.14 },
        optic: { color: 0x7b5834, metalness: 0.90, roughness: 0.24, env: 1.08, clearcoat: 0.45, normalScale: 0.10 },
      },
      ultra_aug_valkyrie_chronocore: {
        upper: { color: 0xeef3f7, metalness: 0.16, roughness: 0.22, env: 0.94, clearcoat: 0.80, clearcoatRoughness: 0.10, normalScale: 0.08 },
        lower: { color: 0xe9eef4, metalness: 0.16, roughness: 0.24, env: 0.92, clearcoat: 0.78, clearcoatRoughness: 0.12, normalScale: 0.08 },
        handguard: { color: 0xeef3f7, metalness: 0.16, roughness: 0.22, env: 0.94, clearcoat: 0.80, normalScale: 0.08 },
        stock: { color: 0xebf0f6, metalness: 0.16, roughness: 0.24, env: 0.92, clearcoat: 0.78, normalScale: 0.08 },
        magazine: { color: 0x1d4d5f, metalness: 0.36, roughness: 0.26, env: 0.88, clearcoat: 0.60, normalScale: 0.10 },
        barrel: { color: 0xd4a43a, metalness: 0.94, roughness: 0.20, env: 1.16, clearcoat: 0.42, normalScale: 0.10 },
        grip: { color: 0x252d39, metalness: 0.06, roughness: 0.80, env: 0.32, clearcoat: 0.0, normalScale: 0.14 },
        optic: { color: 0xd4a43a, metalness: 0.94, roughness: 0.20, env: 1.16, clearcoat: 0.62, normalScale: 0.10 },
      },
      ultra_g36_infernal_hellrail: {
        upper: { color: 0x191518, metalness: 0.64, roughness: 0.46, env: 0.76, clearcoat: 0.24, normalScale: 0.18 },
        lower: { color: 0x141215, metalness: 0.74, roughness: 0.42, env: 0.80, clearcoat: 0.20, normalScale: 0.16 },
        handguard: { color: 0x1c1719, metalness: 0.62, roughness: 0.48, env: 0.74, clearcoat: 0.22, normalScale: 0.18, emissive: 0x3d0f04, emissiveIntensity: 0.22 },
        stock: { color: 0x171418, metalness: 0.72, roughness: 0.42, env: 0.78, clearcoat: 0.20, normalScale: 0.16 },
        magazine: { color: 0x451309, metalness: 0.50, roughness: 0.30, env: 0.82, clearcoat: 0.46, normalScale: 0.14, emissive: 0xff3d00, emissiveIntensity: 0.52 },
        barrel: { color: 0x242026, metalness: 0.88, roughness: 0.28, env: 0.94, clearcoat: 0.18, normalScale: 0.10 },
        grip: { color: 0x141215, metalness: 0.05, roughness: 0.86, env: 0.28, clearcoat: 0.0, normalScale: 0.14 },
        optic: { color: 0x1d181c, metalness: 0.74, roughness: 0.38, env: 0.84, clearcoat: 0.26, normalScale: 0.14 },
      },
      ultra_parafal_bloodmoon_samurai: {
        upper: { color: 0x1c1e26, metalness: 0.88, roughness: 0.26, env: 1.06, clearcoat: 0.48, normalScale: 0.12 },
        lower: { color: 0x15171e, metalness: 0.84, roughness: 0.32, env: 0.96, clearcoat: 0.36, normalScale: 0.12 },
        handguard: { color: 0x911220, metalness: 0.42, roughness: 0.20, env: 1.02, clearcoat: 0.86, clearcoatRoughness: 0.10, normalScale: 0.10 },
        stock: { color: 0x25171d, metalness: 0.80, roughness: 0.30, env: 0.94, clearcoat: 0.42, normalScale: 0.12 },
        magazine: { color: 0x22242d, metalness: 0.86, roughness: 0.28, env: 0.98, clearcoat: 0.36, normalScale: 0.12 },
        barrel: { color: 0x272a33, metalness: 0.90, roughness: 0.24, env: 1.00, clearcoat: 0.20, normalScale: 0.10 },
        grip: { color: 0x62121b, metalness: 0.08, roughness: 0.76, env: 0.34, clearcoat: 0.08, normalScale: 0.16 },
        optic: { color: 0x1e2029, metalness: 0.86, roughness: 0.26, env: 1.02, clearcoat: 0.44, normalScale: 0.10 },
      },
      ultra_kingfisher_halcyon_leviathan: {
        upper: { color: 0x1b252d, metalness: 0.86, roughness: 0.26, env: 1.06, clearcoat: 0.46, clearcoatRoughness: 0.16, normalScale: 0.10 },
        lower: { color: 0x161f26, metalness: 0.84, roughness: 0.30, env: 0.96, clearcoat: 0.38, clearcoatRoughness: 0.18, normalScale: 0.10 },
        handguard: { color: 0x096e5b, metalness: 0.84, roughness: 0.22, env: 1.12, clearcoat: 0.76, clearcoatRoughness: 0.12, normalScale: 0.10 },
        stock: { color: 0x1c262e, metalness: 0.82, roughness: 0.28, env: 0.98, clearcoat: 0.42, normalScale: 0.10 },
        magazine: { color: 0x1a232b, metalness: 0.80, roughness: 0.30, env: 0.94, clearcoat: 0.40, normalScale: 0.10 },
        barrel: { color: 0xa4b8c2, metalness: 0.92, roughness: 0.20, env: 1.12, clearcoat: 0.34, normalScale: 0.09 },
        grip: { color: 0x13191f, metalness: 0.05, roughness: 0.86, env: 0.28, clearcoat: 0.0, normalScale: 0.14 },
        optic: { color: 0x0b5f50, metalness: 0.84, roughness: 0.22, env: 1.08, clearcoat: 0.70, normalScale: 0.10 },
      },
    };

    const ultraElevenRecipe = palette.ultraLegendary ? ULTRA_ELEVEN_RECIPES[effectiveId] : undefined;

    if (ultraElevenRecipe && !isOriginallyEmissive) {
      const batchZone = child.userData?.__skinZone as keyof UltraWeaponRecipe | undefined;
      const isMagZone =
        batchZone === 'magazine' ||
        (upperName.includes('MAG') && !upperName.includes('WELL') && !upperName.includes('RELEASE'));
      const isStockZone =
        batchZone === 'stock' ||
        upperName.includes('STOCK') ||
        upperName.includes('CHEEK') ||
        upperName.includes('PDW') ||
        upperName.includes('UGG') ||
        upperName.includes('BUFFER');
      const isHandguardZone =
        batchZone === 'handguard' ||
        upperName.includes('HANDGUARD') ||
        upperName.includes('FOREND') ||
        upperName.includes('BEAK') ||
        upperName.includes('SHROUD') ||
        upperName.includes('WOOD') ||
        upperName.includes('QUADRAIL') ||
        upperName.includes('HEATSHIELD') ||
        upperName.includes('RIS');
      const isLowerZone =
        batchZone === 'lower' ||
        upperName.includes('LOWER') ||
        upperName.includes('MAGWELL') ||
        upperName.includes('FLAREDMAG') ||
        upperName.includes('TRIGGERGUARD');

      let zoneSpec: UltraZoneSpec;
      if (isRubberOrGrip || batchZone === 'grip') {
        zoneSpec = ultraElevenRecipe.grip;
      } else if (isOpticOrSightFrame || batchZone === 'optic') {
        zoneSpec = ultraElevenRecipe.optic;
      } else if (isBarrelOrActionMetal || batchZone === 'barrel') {
        zoneSpec = ultraElevenRecipe.barrel;
      } else if (isMagZone) {
        zoneSpec = ultraElevenRecipe.magazine;
      } else if (isStockZone) {
        zoneSpec = ultraElevenRecipe.stock;
      } else if (isHandguardZone) {
        zoneSpec = ultraElevenRecipe.handguard;
      } else if (isLowerZone) {
        zoneSpec = ultraElevenRecipe.lower;
      } else {
        zoneSpec = ultraElevenRecipe.upper;
      }

      targetMat.color.setHex(zoneSpec.color);
      targetMat.emissive.setHex(zoneSpec.emissive ?? 0x000000);
      targetMat.emissiveIntensity = zoneSpec.emissiveIntensity ?? 0;
      targetMat.metalness = zoneSpec.metalness;
      targetMat.roughness = zoneSpec.roughness;
      targetMat.envMapIntensity = zoneSpec.env ?? 0.96;
      targetMat.userData.__isSkinAccent = false;
      // Preserve clean full-width 3D sculpted silhouettes on our reconstructed signature rifles
      child.scale.x = origScaleX;

      const normTex = getSurfaceNormalTexture(skinSurfacePattern);
      const ns = zoneSpec.normalScale ?? 0.11;
      if (targetMat.normalMap !== normTex || targetMat.bumpMap !== null || targetMat.roughnessMap !== null) {
        targetMat.bumpMap = null;
        targetMat.bumpScale = 0;
        // Clean smooth micro-normal only (no speckled roughnessMap TV-static noise)
        targetMat.normalMap = normTex;
        targetMat.roughnessMap = null;
        targetMat.needsUpdate = true;
      }
      if (targetMat.normalScale) {
        targetMat.normalScale.set(ns, ns);
      }
      if (physMat) {
        physMat.clearcoat = zoneSpec.clearcoat ?? 0.42;
        physMat.clearcoatRoughness = zoneSpec.clearcoatRoughness ?? 0.16;
      }
      meshIndex++;
      return;
    }

    if (isOriginallyEmissive || (!palette.ultraLegendary && !isRubberOrGrip && isSmallDetailMesh && meshIndex % 6 === 3)) {
      targetMat.color.setHex(palette.accentHex);
      targetMat.emissive.setHex(palette.emissiveHex);
      targetMat.emissiveIntensity = palette.ultraLegendary
        ? 0.85
        : Math.max(orig.emissiveIntensity, palette.emissiveIntensity * 0.68);
      targetMat.userData.__isSkinAccent = true;
    } else if (isRubberOrGrip) {
      // Tactical matte charcoal tinted very subtly toward skin tone — keeps grips believably matte elastomer!
      _animLocalColor.setHex(0x13171f).lerp(_animC2.setHex(palette.secondaryHex), 0.08);
      targetMat.color.copy(_animLocalColor);
      targetMat.emissive.setHex(0x000000);
      targetMat.emissiveIntensity = 0;
      targetMat.metalness = 0.05;
      targetMat.roughness = orig.materialZone === 'rubber' ? 0.88 : 0.80;
      targetMat.envMapIntensity = 0.32;
      targetMat.userData.__isSkinAccent = false;
    } else if (isBarrelOrActionMetal) {
      // Cold-hammer-forged steel / bronze / titanium barrel & controls tinted subtly to harmonize with skin
      _animLocalColor.setHex(0x202733).lerp(_animC2.setHex(palette.secondaryHex), palette.ultraLegendary ? 0.42 : 0.26);
      targetMat.color.copy(_animLocalColor);
      targetMat.emissive.setHex(0x000000);
      targetMat.emissiveIntensity = 0;
      targetMat.metalness = 0.90;
      targetMat.roughness = 0.26;
      targetMat.envMapIntensity = 0.86;
      targetMat.userData.__isSkinAccent = false;
    } else if (!palette.ultraLegendary && orig.materialZone === 'wood') {
      // Custom-stained tactical laminate furniture on shared skins: deep primary-tinted obsidian/ebony satin instead of neon-washed wood
      _animLocalColor.setHex(0x161418).lerp(_animC2.setHex(palette.primaryHex), 0.45);
      targetMat.color.copy(_animLocalColor);
      targetMat.emissive.setHex(0x000000);
      targetMat.emissiveIntensity = 0;
      targetMat.metalness = 0.14;
      targetMat.roughness = 0.58;
      targetMat.envMapIntensity = 0.48;
      targetMat.userData.__isSkinAccent = false;
    } else if (
      palette.ultraLegendary
        ? isSmallDetailMesh || luma > 0.52
        : luma > 0.48 || meshIndex % 4 === 1
    ) {
      targetMat.color.setHex(palette.secondaryHex);
      targetMat.emissive.setHex(0x000000);
      targetMat.emissiveIntensity = 0;
      targetMat.userData.__isSkinAccent = false;
    } else {
      targetMat.color.setHex(palette.primaryHex);
      targetMat.emissive.setHex(0x000000);
      targetMat.emissiveIntensity = 0;
      targetMat.userData.__isSkinAccent = false;
    }

    if (palette.ultraLegendary) {
      // Gently slim only wide central receiver slabs laterally (never grips, barrels, rails, stocks, triggers, or optics) so sculpted Ultra Legendary carapace & glass reactor chambers seat flush without squashing AAA gunsmith components
      const sizeX = bb ? bb.max.x - bb.min.x : 0.04;
      if (
        !isRubberOrGrip &&
        !isBarrelOrActionMetal &&
        !isOpticOrSightFrame &&
        maxDim > 0.115 &&
        sizeX > 0.032 &&
        child.position.y > -0.034 &&
        child.position.y < 0.030 &&
        child.position.z > -0.22 &&
        child.position.z < 0.15
      ) {
        child.scale.x = origScaleX * 0.72;
      } else {
        child.scale.x = origScaleX;
      }
      if (!isRubberOrGrip && !isBarrelOrActionMetal) {
        targetMat.metalness = 0.86;
        targetMat.roughness = 0.24;
        targetMat.envMapIntensity = 1.24;
        const normTex = getSurfaceNormalTexture(skinSurfacePattern);
        if (targetMat.normalMap !== normTex || targetMat.bumpMap !== null) {
          // Use clean tangent-space normalMap alone (no double bumpMap+normalMap interference that causes pixelated sparkle)
          targetMat.bumpMap = null;
          targetMat.bumpScale = 0;
          targetMat.normalMap = normTex;
          targetMat.normalScale.set(0.22, 0.22);
          targetMat.roughnessMap = getSurfaceRoughnessTexture(skinSurfacePattern);
          targetMat.needsUpdate = true;
        }
      }
      if (physMat) {
        physMat.clearcoat = isRubberOrGrip ? 0.0 : 0.72;
        physMat.clearcoatRoughness = 0.14;
      }
    } else {
      child.scale.x = origScaleX;
      if (!isRubberOrGrip && !isBarrelOrActionMetal) {
        const sharedTreatment = SHARED_SKIN_TREATMENTS[effectiveId];
        if (sharedTreatment) {
          targetMat.metalness = sharedTreatment.metalness;
          targetMat.roughness = sharedTreatment.roughness;
          targetMat.envMapIntensity = sharedTreatment.envMapIntensity;
          const normTex = getSurfaceNormalTexture(sharedTreatment.pattern);
          if (targetMat.normalMap !== normTex || targetMat.bumpMap !== null) {
            targetMat.bumpMap = null;
            targetMat.bumpScale = 0;
            targetMat.normalMap = normTex;
            targetMat.normalScale.set(0.24, 0.24);
            targetMat.roughnessMap = getSurfaceRoughnessTexture(sharedTreatment.pattern);
            targetMat.needsUpdate = true;
          }
          if (physMat) {
            physMat.clearcoat = sharedTreatment.clearcoat;
            physMat.clearcoatRoughness = sharedTreatment.clearcoatRoughness;
          }
        } else {
          targetMat.metalness = THREE.MathUtils.clamp(orig.metalness + palette.metalnessBoost * 0.85, 0.14, 0.90);
          targetMat.roughness = THREE.MathUtils.clamp(orig.roughness + palette.roughnessOffset * 0.75, 0.22, 0.86);
          targetMat.envMapIntensity = 0.72;
          const normTex = getSurfaceNormalTexture(skinSurfacePattern);
          if (targetMat.normalMap !== normTex || targetMat.bumpMap !== null) {
            targetMat.bumpMap = null;
            targetMat.bumpScale = 0;
            targetMat.normalMap = normTex;
            targetMat.normalScale.set(0.22, 0.22);
            targetMat.roughnessMap = getSurfaceRoughnessTexture(skinSurfacePattern);
            targetMat.needsUpdate = true;
          }
        }
      }
    }
    meshIndex++;
  });

  const innerWeaponGroup = rootGroup.children.find(
    (c) => c instanceof THREE.Group && c.name.startsWith('weapon_')
  ) as THREE.Group | undefined;

  if (palette.ultraLegendary) {
    const ultraAttachment = buildUltraLegendaryAttachmentGroup(effectiveId);
    if (ultraAttachment) {
      (innerWeaponGroup || rootGroup).add(ultraAttachment);
    }
  } else if (effectiveId !== 'wrap_factory_slate') {
    const sharedTreatment = SHARED_SKIN_TREATMENTS[effectiveId];
    if (sharedTreatment) {
      const trimAttachment = buildSharedSkinTrimGroup(
        effectiveId,
        innerWeaponGroup || rootGroup,
        palette,
        sharedTreatment
      );
      if (trimAttachment) {
        (innerWeaponGroup || rootGroup).add(trimAttachment);
      }
    }
  }

  rootGroup.userData.__appliedWeaponSkinId = effectiveId;
  if (palette.animated) {
    compileCachedUltraAnimNodes(rootGroup);
  }
}

export function updateAnimatedWeaponSkinOnGroup(
  rootGroup: THREE.Object3D,
  skinId: string | undefined | null,
  clockSec: number
): void {
  const requestedId = skinId && PALETTE_BY_ID[skinId] ? skinId : 'wrap_factory_slate';
  const groupWeaponId = rootGroup.userData?.__weaponId as string | undefined;
  const effectiveSkinId =
    groupWeaponId && !isSkinCompatibleWithWeapon(requestedId, groupWeaponId)
      ? 'wrap_factory_slate'
      : requestedId;

  if (rootGroup.userData.__appliedWeaponSkinId !== effectiveSkinId) {
    applyWeaponSkinToGroup(rootGroup, effectiveSkinId);
  }

  const palette = getWeaponSkinPalette(effectiveSkinId);
  if (!palette.animated) return;

  const cached: CachedUltraAnimLists =
    (rootGroup.userData.__cachedUltraAnimNodes as CachedUltraAnimLists | undefined) ??
    compileCachedUltraAnimNodes(rootGroup);

  const speed = palette.pulseSpeed || 3.0;
  const wave = 0.5 + 0.5 * Math.sin(clockSec * speed);
  _animC1.setHex(palette.emissiveHex);
  _animC2.setHex(palette.secondaryEmissiveHex ?? palette.accentHex);
  _animBlended.copy(_animC1).lerp(_animC2, wave);

  // 1. Update ShaderMaterial reactor cores (zero scene-graph traversal)
  for (let i = 0; i < cached.shaderCores.length; i++) {
    const sc = cached.shaderCores[i];
    if (sc.uTime) {
      sc.uTime.value = clockSec;
    }
    sc.mesh.rotation.y = clockSec * 1.8;
    sc.mesh.rotation.x = clockSec * 1.2;
  }

  // 2. Update mechanical / anatomical transform nodes
  for (let i = 0; i < cached.transformNodes.length; i++) {
    const { node: child, role } = cached.transformNodes[i];
    if (role === 'spin_core' || role === 'reactor_core') {
      const spinSpeed = (child.userData.__spinSpeed as number) || 2.4;
      child.rotation.x = clockSec * spinSpeed;
      child.rotation.y = clockSec * spinSpeed * 1.3;
      const scalePulse = 1 + Math.sin(clockSec * speed * 1.5) * 0.08;
      child.scale.setScalar(scalePulse);
    } else if (role === 'orbit_ring' || role === 'rotor_ring') {
      const ringIdx = (child.userData.__ringIndex as number) || (i % 3) + 1;
      child.rotation.x = clockSec * (1.8 + ringIdx * 0.55) * (ringIdx % 2 === 0 ? 1 : -1);
      child.rotation.y = clockSec * (2.2 + ringIdx * 0.45);
      child.rotation.z = clockSec * 1.3;
    } else if (role === 'articulated_jaw' || role === 'jaw_lower') {
      const baseRot = (child.userData.__baseJawRot as number) ?? -0.22;
      child.rotation.z = baseRot + Math.sin(clockSec * 3.2) * 0.065;
    } else if (role === 'helix_spiral' || role === 'dna_helix') {
      child.rotation.x = clockSec * 3.4;
    } else if (role === 'turbine_spin' || role === 'gatling_cluster') {
      const spinSpeed = (child.userData.__spinSpeed as number) || 5.2;
      child.rotation.x = clockSec * spinSpeed;
    } else if (role === 'whirlpool_spin' || role === 'hourglass_rotor') {
      const spinSpeed = (child.userData.__spinSpeed as number) || 4.2;
      child.rotation.z = clockSec * spinSpeed;
    } else if (role === 'SpinCylinder') {
      child.rotation.x = clockSec * 2.8;
    } else if (role === 'sonic_ring' || role === 'floating_shard') {
      const rIdx = (child.userData.__ringIndex as number) || (i % 4);
      if (child.userData.__baseX === undefined) {
        child.userData.__baseX = child.position.x;
      }
      const baseX = child.userData.__baseX as number;
      const sWave = 0.5 + 0.5 * Math.sin(clockSec * 5.2 - rIdx * 0.9);
      child.scale.setScalar(0.92 + sWave * 0.18);
      child.position.x = baseX + Math.sin(clockSec * 4.0 + rIdx) * 0.008;
    } else if (role === 'charm_sway') {
      child.rotation.z = Math.sin(clockSec * 3.6) * 0.22;
      child.rotation.x = Math.cos(clockSec * 2.7) * 0.14;
    } else if (role === 'gear_mesh') {
      const gearSpeed = (child.userData.__gearSpeed as number) || (i % 2 === 0 ? 2.5 : -2.5);
      child.rotation.z = clockSec * gearSpeed;
    } else if (role === 'wing_flap' || role === 'wing_left' || role === 'wing_right') {
      const wingSide =
        role === 'wing_left' ? -1 : role === 'wing_right' ? 1 : (child.userData.__wingSide as number) || 1;
      const baseRotX = (child.userData.__baseRotX as number) || 0;
      child.rotation.x = baseRotX + wingSide * Math.sin(clockSec * 2.6) * 0.085;
      child.rotation.z = Math.sin(clockSec * 2.6) * 0.045;
    } else if (role === 'claw_left' || role === 'claw_right') {
      const clawSide = role === 'claw_left' ? -1 : 1;
      child.rotation.y = clawSide * Math.sin(clockSec * 3.0) * 0.09;
    } else if (role === 'tail_sway' || role === 'tail_segment') {
      const phase = (child.userData.__phase as number) || i * 0.4;
      const baseRotZ = (child.userData.__baseRotZ as number) || 0;
      child.rotation.z = baseRotZ + Math.sin(clockSec * 3.1 + phase) * 0.095;
      child.rotation.y = Math.cos(clockSec * 2.4 + phase) * 0.08;
    } else if (role === 'tentacle_writhe') {
      const phase = (child.userData.__phase as number) || i * 0.5;
      child.rotation.x = Math.sin(clockSec * 2.8 + phase) * 0.075;
      child.rotation.z = Math.cos(clockSec * 2.2 + phase) * 0.055;
    } else if (role === 'belt_feed') {
      if (child.userData.__baseY === undefined) {
        child.userData.__baseY = child.position.y;
      }
      const baseY = child.userData.__baseY as number;
      child.position.y = baseY + Math.sin(clockSec * 9.0 + i * 0.7) * 0.0035;
    } else if (role === 'core_light') {
      if (child instanceof THREE.PointLight) {
        child.intensity = 0.08 + wave * 0.08;
      } else if (child instanceof THREE.Mesh) {
        child.scale.setScalar(0.92 + wave * 0.14);
        if (child.material instanceof THREE.MeshBasicMaterial) {
          child.material.opacity = 0.22 + wave * 0.14;
        }
      }
    }
  }

  // 3. Update particle systems via zero-upload object transforms (eliminates 540 GPU gl.bufferSubData stalls/sec!)
  for (let i = 0; i < cached.particlePoints.length; i++) {
    const pts = cached.particlePoints[i];
    pts.position.y = Math.sin(clockSec * 2.4 + i) * 0.008;
    pts.position.z = Math.cos(clockSec * 2.1 + i) * 0.005;
    pts.rotation.x = Math.sin(clockSec * 1.8 + i) * 0.06;
  }

  // 4. Update deduplicated emissive materials (zero THREE.Color allocations)
  for (let i = 0; i < cached.emissiveEntries.length; i++) {
    const { mat, role, phase, idx } = cached.emissiveEntries[i];
    if (role === 'electric_arc') {
      const flicker = 0.55 + 0.45 * Math.sin(clockSec * 18.0 + idx * 1.9);
      mat.emissive.copy(_animBlended);
      mat.emissiveIntensity = Math.min(2.25, palette.emissiveIntensity * (0.72 + flicker * 0.45));
    } else if (role === 'pulse_emissive') {
      const localPulse = 0.5 + 0.5 * Math.sin(clockSec * speed * 1.3 + phase);
      const baseInt = Math.min(2.0, (mat.userData?.__baseEmissiveIntensity as number) ?? palette.emissiveIntensity);
      _animLocalColor.copy(_animC1).lerp(_animC2, localPulse);
      mat.emissive.copy(_animLocalColor);
      mat.emissiveIntensity = Math.min(2.25, baseInt * (0.72 + localPulse * 0.36));
    } else if (mat.userData?.__isSkinAccent) {
      const localWave = 0.5 + 0.5 * Math.sin(clockSec * speed + idx * 0.55);
      mat.emissive.copy(_animBlended);
      mat.emissiveIntensity = palette.ultraLegendary
        ? 0.55 + localWave * 0.42
        : Math.min(1.65, palette.emissiveIntensity * (0.72 + localWave * 0.38));
    } else if (mat.userData?.__isUltraAttachmentEmissive) {
      const localWave = 0.5 + 0.5 * Math.sin(clockSec * speed + idx * 0.55);
      const baseInt = Math.min(2.0, (mat.userData?.__baseEmissiveIntensity as number) ?? palette.emissiveIntensity);
      mat.emissive.copy(_animBlended);
      mat.emissiveIntensity = Math.min(2.25, baseInt * (0.74 + localWave * 0.34));
    }
  }
}

