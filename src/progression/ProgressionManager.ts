import { GameMode } from '../../shared/constants.ts';
import { WEAPONS, type WeaponId } from '../../shared/weapons.ts';
import {
  computeDefaultSpecialSkinDiamondPrice,
  computeEquivalentDiamondPrice,
} from '../../shared/economy.ts';

export type CosmeticCategory = 'character_skin' | 'weapon_skin' | 'emblem' | 'banner';
export type PurchaseCurrency = 'coins' | 'diamonds';

export interface CosmeticItem {
  id: string;
  name: string;
  category: CosmeticCategory;
  rarity: 'standard' | 'tactical' | 'prototype' | 'apex' | 'mythic' | 'ultra_legendary';
  primaryHex: string;
  secondaryHex?: string;
  accentHex: string;
  animated?: boolean;
  unlockRule: string;
  creditCost: number;
  diamondCost: number;
  currencyMode?: 'coins' | 'diamonds' | 'both' | 'preview_only';
  requiredLevel: number;
  description: string;
  targetWeaponId?: WeaponId;
  targetWeaponIds?: WeaponId[];
  targetWeaponLabel?: string;
  previewImageUrl?: string;
  archived?: boolean;
  finishTier?: 'factory' | 'special' | 'archived_legacy';
}

export interface MarketplaceSupplyBundle {
  id: string;
  name: string;
  tag: string;
  categoryType?: 'crate' | 'special_offer' | 'exchange';
  primaryHex: string;
  accentHex: string;
  costType: 'coins' | 'diamonds';
  costAmount: number;
  rewardCoins: number;
  rewardDiamonds: number;
  rewardXp: number;
  bonusCosmeticId?: string;
  bonusSecondaryCosmeticId?: string;
  oneTimeOnly?: boolean;
  description: string;
}

export const MARKETPLACE_SUPPLY_BUNDLES: MarketplaceSupplyBundle[] = [
  {
    id: 'bundle_ncoin_vault',
    name: '10,000 N-Coin Treasury Vault',
    tag: 'ONE-WAY EXCHANGE',
    categoryType: 'exchange',
    primaryHex: '#f59e0b',
    accentHex: '#fef08a',
    costType: 'diamonds',
    costAmount: 3800,
    rewardCoins: 10000,
    rewardDiamonds: 0,
    rewardXp: 0,
    oneTimeOnly: false,
    description: 'One-way Reserve Exchange: Convert 3,800 Diamonds into 10,000 N-Coins (Aligned to 700 Diamonds ≡ 1,800 N-Coins value ratio; no reverse conversion).',
  },
  {
    id: 'bundle_cyberia_mythic_pack',
    name: 'Neo-Cyberia 1999 Mythic Crate',
    tag: 'SUPPLY CRATE · 1X CLAIM',
    categoryType: 'crate',
    primaryHex: '#0d9488',
    accentHex: '#f43f5e',
    costType: 'diamonds',
    costAmount: 1400,
    rewardCoins: 1800,
    rewardDiamonds: 0,
    rewardXp: 1200,
    bonusCosmeticId: 'wrap_aurora_synth',
    oneTimeOnly: true,
    description: 'Unlocks Synthwave 1999 [Animated] Weapon Finish + 1,800 N-Coins + 1,200 Career XP. Limited to 1 claim per account.',
  },
  {
    id: 'bundle_hypernova_armory',
    name: 'Hypernova Plasma Armory Drop',
    tag: 'SUPPLY CRATE · 1X CLAIM',
    categoryType: 'crate',
    primaryHex: '#312e81',
    accentHex: '#ec4899',
    costType: 'diamonds',
    costAmount: 1600,
    rewardCoins: 2200,
    rewardDiamonds: 0,
    rewardXp: 1500,
    bonusCosmeticId: 'wrap_hypernova_plasma',
    oneTimeOnly: true,
    description: 'Unlocks Hypernova Plasma [Animated] Finish + 2,200 N-Coins + 1,500 Career XP. Limited to 1 claim per account.',
  },
  {
    id: 'bundle_ronin_overdrive_pack',
    name: 'Cyber-Ronin 1999 Syndicate Bundle',
    tag: 'SPECIAL OFFER · 1X CLAIM',
    categoryType: 'special_offer',
    primaryHex: '#7c3aed',
    accentHex: '#00f0ff',
    costType: 'diamonds',
    costAmount: 2200,
    rewardCoins: 2000,
    rewardDiamonds: 0,
    rewardXp: 1500,
    bonusCosmeticId: 'char_cyber_ronin_99',
    bonusSecondaryCosmeticId: 'wrap_bloodmoon_ronin',
    oneTimeOnly: true,
    description: 'Unlocks Cyber-Ronin 1999 [Animated] Operator Suit + Bloodmoon Ronin [Animated] Finish + 2,000 N-Coins.',
  },
  {
    id: 'bundle_tactical_starter_crate',
    name: 'Vanguard Tactical Recon Crate',
    tag: 'SPECIAL OFFER · 1X CLAIM',
    categoryType: 'special_offer',
    primaryHex: '#0284c7',
    accentHex: '#38bdf8',
    costType: 'coins',
    costAmount: 1800,
    rewardCoins: 0,
    rewardDiamonds: 0,
    rewardXp: 450,
    bonusCosmeticId: 'char_foundry_hazard',
    bonusSecondaryCosmeticId: 'wrap_neon_pulse',
    oneTimeOnly: true,
    description: 'Unlocks Foundry Hazard Operator Suit + Cobalt Ion Pulse [Animated] Finish + 450 XP. One-time tactical deployment pack.',
  },
];

export const COSMETIC_CATALOG: CosmeticItem[] = [
  // Character Armor Skins
  {
    id: 'char_vanguard_default',
    name: 'Vanguard Mk-IX Aegis [Team 1]',
    category: 'character_skin',
    rarity: 'mythic',
    primaryHex: '#141822',
    secondaryHex: '#d99b22',
    accentHex: '#f5b427',
    animated: true,
    unlockRule: 'Default Team 1 (Alpha) Exosuit',
    creditCost: 0,
    diamondCost: 0,
    requiredLevel: 1,
    description: 'Ultra-detailed Obsidian & Sovereign Gold Aegis Exosuit with glowing amber ballistic visor, tactical neck cowl, and gold-trimmed mantle.',
  },
  {
    id: 'char_kuro_oni_omega',
    name: 'Kuro-Oni Mk-X Shogun [Team 2]',
    category: 'character_skin',
    rarity: 'mythic',
    primaryHex: '#140c1c',
    secondaryHex: '#9f1239',
    accentHex: '#ff1e56',
    animated: true,
    unlockRule: 'Default Team 2 (Omega) Cyber-Samurai',
    creditCost: 0,
    diamondCost: 0,
    requiredLevel: 1,
    description: 'Obsidian & Imperial Crimson Cyber-Shogun armor with horned Kabuto helmet, Oni Menpo mask, Sode shoulder shields, and dual dorsal plasma katanas.',
  },
  {
    id: 'char_foundry_hazard',
    name: 'Foundry Hazard Spec',
    category: 'character_skin',
    rarity: 'tactical',
    primaryHex: '#27272a',
    secondaryHex: '#451a03',
    accentHex: '#f59e0b',
    unlockRule: '1,200 N-Coins or 450 Diamonds',
    creditCost: 1200,
    diamondCost: 450,
    currencyMode: 'both',
    requiredLevel: 2,
    description: 'High-temperature industrial plating with amber reactor warning accents.',
  },
  {
    id: 'char_cobalt_spectre',
    name: 'Cobalt Spectre',
    category: 'character_skin',
    rarity: 'prototype',
    primaryHex: '#0f172a',
    secondaryHex: '#1e3a8a',
    accentHex: '#38bdf8',
    unlockRule: '1,800 N-Coins or 700 Diamonds',
    creditCost: 1800,
    diamondCost: 700,
    currencyMode: 'both',
    requiredLevel: 3,
    description: 'Low-observable night operations rig with ionized cobalt visor.',
  },
  {
    id: 'char_crimson_apex',
    name: 'Apex Striker Chassis',
    category: 'character_skin',
    rarity: 'apex',
    primaryHex: '#18181b',
    secondaryHex: '#7f1d1d',
    accentHex: '#f43f5e',
    unlockRule: '2,600 N-Coins or 1,000 Diamonds (or Challenge: 15 Eliminations)',
    creditCost: 2600,
    diamondCost: 1000,
    currencyMode: 'both',
    requiredLevel: 4,
    description: 'Carbon-titanium tournament chassis with crimson optical emitter.',
  },
  {
    id: 'char_cyber_ronin_99',
    name: 'Cyber-Ronin 1999 [Animated]',
    category: 'character_skin',
    rarity: 'mythic',
    primaryHex: '#3b0764',
    secondaryHex: '#0d9488',
    accentHex: '#f43f5e',
    animated: true,
    unlockRule: 'Marketplace Exclusive: 4,500 N-Coins or 1,750 Diamonds',
    creditCost: 4500,
    diamondCost: 1750,
    currencyMode: 'both',
    requiredLevel: 6,
    description: 'Neo-Cyberia 1999 street-samurai exo-armor with pulsing synthwave visor.',
  },
  {
    id: 'char_emerald_phantom',
    name: 'Bio-Viper Operative [Animated]',
    category: 'character_skin',
    rarity: 'mythic',
    primaryHex: '#064e3b',
    secondaryHex: '#022c22',
    accentHex: '#a3e635',
    animated: true,
    unlockRule: 'Marketplace Exclusive: 4,800 N-Coins or 1,850 Diamonds',
    creditCost: 4800,
    diamondCost: 1850,
    currencyMode: 'both',
    requiredLevel: 7,
    description: 'Venom-jade stealth armor lined with glowing acid-lime neural conduits.',
  },

  // Weapon Skins / Wraps (Preserves Factory Default + 9 Weapon-Specific Ultra Legendaries + 10 Multi-Color Animated Skins)
  {
    id: 'wrap_factory_slate',
    name: 'Factory Remastered',
    category: 'weapon_skin',
    rarity: 'standard',
    primaryHex: '#64748b',
    secondaryHex: '#334155',
    accentHex: '#38bdf8',
    animated: false,
    unlockRule: 'Default Remastered Finish',
    creditCost: 0,
    diamondCost: 0,
    requiredLevel: 1,
    finishTier: 'factory',
    description: 'Original custom-remastered multi-tone factory finish unique to each weapon.',
  },
  {
    id: 'ultra_m416_sovereign_plasma',
    name: 'M416 VANGUARD — Sovereign Plasma Core [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#10141d',
    secondaryHex: '#f59e0b',
    accentHex: '#00f0ff',
    animated: true,
    targetWeaponId: 'assault_rifle',
    targetWeaponIds: ['assault_rifle'],
    targetWeaponLabel: 'M416 VANGUARD',
    previewImageUrl: '/assets/aistudio/5ff96360-d09c-4d11-b76a-e334c65d2fa3_7fdec29a.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,800 N-Coins or 5,800 Diamonds',
    creditCost: 2800,
    diamondCost: 5800,
    requiredLevel: 1,
    description:
      'Matte carbon-black & gold chevron plates, 14 jagged obsidian crystal shards along the top rail, transparent receiver housing a rotating gold-cyan plasma sphere, and recessed cyan neon conduits.',
  },
  {
    id: 'ultra_oden_abyssal_behemoth',
    name: 'ODEN-127 — Abyssal Void Behemoth [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#2e1065',
    secondaryHex: '#a855f7',
    accentHex: '#f0abfc',
    animated: true,
    targetWeaponId: 'heavy_assault_rifle',
    targetWeaponIds: ['heavy_assault_rifle'],
    targetWeaponLabel: 'ODEN-127',
    previewImageUrl: '/assets/aistudio/93d1ab54-2313-438a-b5ca-82fb9d941ef2_a751bcfe.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,900 N-Coins or 6,000 Diamonds',
    creditCost: 2900,
    diamondCost: 6000,
    requiredLevel: 1,
    description:
      'Dark-matter purple bullpup armor, massive rectangular vented suppressor with glowing magenta internal baffles, and a violet singularity core with braided purple power cables.',
  },
  {
    id: 'ultra_m16a4_cyber_ronin',
    name: 'M16A4 — Cyber-Ronin Bloodline [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#be123c',
    secondaryHex: '#1e293b',
    accentHex: '#00f0ff',
    animated: true,
    targetWeaponId: 'burst_rifle',
    targetWeaponIds: ['burst_rifle'],
    targetWeaponLabel: 'M16A4',
    previewImageUrl: '/assets/aistudio/0f7e1381-9913-4262-96d1-138a66e9ca82_2b57c157.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,750 N-Coins or 5,600 Diamonds',
    creditCost: 2750,
    diamondCost: 5600,
    requiredLevel: 1,
    description:
      'Metallic crimson/black samurai armor, multi-part sculpted 3D silver Oni demon mask (curved horns, fangs, glowing cyan eyes) on the magwell, cyan lightning veins on the handguard, and windowed cyan energy cell magazine.',
  },
  {
    id: 'ultra_acr_solar_hypernova',
    name: 'ACR-6.8 — Solar Hypernova Reactor [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#f59e0b',
    accentHex: '#ff6b00',
    animated: true,
    targetWeaponId: 'precision_rifle',
    targetWeaponIds: ['precision_rifle'],
    targetWeaponLabel: 'ACR-6.8',
    previewImageUrl: '/assets/aistudio/e8b4f900-1d36-4417-953f-9a6503e292b8_8f4baf4d.jpg',
    unlockRule: 'Ultra Legendary Vault: 3,000 N-Coins or 6,200 Diamonds',
    creditCost: 3000,
    diamondCost: 6200,
    requiredLevel: 1,
    description:
      'Pearl-white & gold filigree frame, glass receiver chamber with a blazing 3D golden sun and 3 tilted rotating orbital rings, plus glowing orange heat-sink slots.',
  },
  {
    id: 'ultra_fal_emerald_bioviper',
    name: 'FAL-PARA — Emerald Bio-Viper Apex [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0b261c',
    secondaryHex: '#15803d',
    accentHex: '#39ff14',
    animated: true,
    targetWeaponId: 'heavy_rifle',
    targetWeaponIds: ['heavy_rifle'],
    targetWeaponLabel: 'FAL-PARA',
    previewImageUrl: '/assets/aistudio/a95f6939-2a21-494f-9e57-3de72ec3efdb_d1236507.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,850 N-Coins or 5,900 Diamonds',
    creditCost: 2850,
    diamondCost: 5900,
    requiredLevel: 1,
    description:
      'Multi-faceted dark emerald viper head sculpted over the receiver with fangs biting the barrel, skeletal ribcage handguard enclosing dual spiraling neon-green venom tubes, and green venom gauge magazine.',
  },
  {
    id: 'ultra_kriss_cryo_frostbite',
    name: 'KRISS K9 — Cryo-Frostbite Zero [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#7dd3fc',
    secondaryHex: '#0284c7',
    accentHex: '#00f0ff',
    animated: true,
    targetWeaponId: 'smg',
    targetWeaponIds: ['smg'],
    targetWeaponLabel: 'KRISS K9',
    previewImageUrl: '/assets/aistudio/584f8736-fd53-41eb-aa1a-500150899ad3_d4b61582.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,950 N-Coins or 6,100 Diamonds',
    creditCost: 2950,
    diamondCost: 6100,
    requiredLevel: 1,
    description:
      'Translucent ice-crystal chassis, 30+ piece articulated roaring ice-wolf head muzzle (upper/lower jaws, fangs, ears, and frost mist particles), sharp hanging icicles under the frame, and glowing blue cryo-core.',
  },
  {
    id: 'ultra_mp40_dragonfire_overlord',
    name: 'MP40 — Dragonfire Magma Overlord [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1c1412',
    secondaryHex: '#ea580c',
    accentHex: '#ffaa00',
    animated: true,
    targetWeaponId: 'mp40_smg',
    targetWeaponIds: ['mp40_smg'],
    targetWeaponLabel: 'MP40',
    previewImageUrl: '/assets/aistudio/d9bfe7d2-bece-4fb2-8210-7181e9d49568_f3db1f87.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,900 N-Coins or 6,000 Diamonds',
    creditCost: 2900,
    diamondCost: 6000,
    requiredLevel: 1,
    description:
      'Cracked obsidian dragon-scale body, detailed 3D horned dragon skull muzzle (open fanged jaws breathing fire particles, glowing orange eyes, swept horns), white-hot magma chamber, and lava-vein stock.',
  },
  {
    id: 'ultra_mp7_raijin_overdrive',
    name: 'MP7A1 — Raijin Overdrive Arc [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e3a8a',
    secondaryHex: '#facc15',
    accentHex: '#38bdf8',
    animated: true,
    targetWeaponId: 'lightweight_smg',
    targetWeaponIds: ['lightweight_smg'],
    targetWeaponLabel: 'MP7A1',
    previewImageUrl: '/assets/aistudio/e2aadb46-4db0-4529-bc89-69ade8f4d6ff_a0539e06.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,800 N-Coins or 5,800 Diamonds',
    creditCost: 2800,
    diamondCost: 5800,
    requiredLevel: 1,
    description:
      'Cobalt-blue & yellow frame, glowing gold lightning reactor disc on the receiver, copper electromagnetic barrel coils with animated jagged blue lightning bolts jumping across the rails, and transparent yellow battery magazine.',
  },
  {
    id: 'ultra_mp5sd_spectral_wraith',
    name: 'MP5-SD — Spectral Wraith Silencer [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0f172a',
    secondaryHex: '#14b8a6',
    accentHex: '#00ffcc',
    animated: true,
    targetWeaponId: 'suppressed_smg',
    targetWeaponIds: ['suppressed_smg'],
    targetWeaponLabel: 'MP5-SD',
    previewImageUrl: '/assets/aistudio/7ed257a0-56cc-4905-9750-713a332d6261_b2787bb3.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,850 N-Coins or 5,900 Diamonds',
    creditCost: 2850,
    diamondCost: 5900,
    requiredLevel: 1,
    description:
      'Stealth black frame, ribbed integral suppressor surrounded by floating pulsing neon-teal concentric energy rings, and drifting ghostly teal energy ribbons.',
  },
  {
    id: 'ultra_pp90_quantum_helix',
    name: 'PP-90M1 — Quantum Helix Singularity [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#111827',
    secondaryHex: '#ec4899',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'high_cap_smg',
    targetWeaponIds: ['high_cap_smg'],
    targetWeaponLabel: 'PP-90M1',
    previewImageUrl: '/assets/aistudio/3e6597af-ba95-4417-b860-ed80b1275ecc_369e7075.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,900 N-Coins or 6,000 Diamonds',
    creditCost: 2900,
    diamondCost: 6000,
    requiredLevel: 1,
    description:
      'Carbon-black frame with a transparent under-barrel cylindrical glass drum containing an animated rotating pink-and-cyan double-helix DNA energy spiral and holographic rectangle optic.',
  },
  {
    id: 'ultra_dsr50_astral_valkyrie',
    name: 'DSR-50 LANCE — Astral Railgun Valkyrie [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e3a8a',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'sniper_rifle',
    targetWeaponIds: ['sniper_rifle'],
    targetWeaponLabel: 'DSR-50 LANCE',
    previewImageUrl: '/assets/aistudio/watermarked_img_18239047662665493494_d80b1539.jpg',
    unlockRule: 'Ultra Legendary Vault: 3,100 N-Coins or 6,400 Diamonds',
    creditCost: 3100,
    diamondCost: 6400,
    requiredLevel: 1,
    description:
      'Royal blue & gold chassis with sculpted 3D metallic gold/silver feathered Valkyrie wings sweeping back from the receiver and stock, and a split twin-rail barrel crackling with cyan-gold lightning arcs.',
  },
  {
    id: 'ultra_m200_chrono_reaper',
    name: 'CHEYTAC M200 — Chrono-Reaper Grim Horizon [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0f0718',
    secondaryHex: '#d6d3d1',
    accentHex: '#f43f5e',
    animated: true,
    targetWeaponId: 'precision_bolt_sniper',
    targetWeaponIds: ['precision_bolt_sniper'],
    targetWeaponLabel: 'CHEYTAC M200',
    previewImageUrl: '/assets/aistudio/862e2c67-bdd9-4f05-9074-fe3904cf3241_fbe8cd5e.jpg',
    unlockRule: 'Ultra Legendary Vault: 3,100 N-Coins or 6,400 Diamonds',
    creditCost: 3100,
    diamondCost: 6400,
    requiredLevel: 1,
    description:
      'Dark obsidian chassis wrapped in sculpted 3D bleached bone ribcage plates around the handguard and stock, twisted barrel, glowing red-purple runes on the suppressor, and a swirling crimson-violet galaxy vortex inside a glass receiver chamber.',
  },
  {
    id: 'ultra_m110_jade_dragon',
    name: 'M110 SASS — Cyber-Emperor Jade Dragon [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0b1512',
    secondaryHex: '#d4af37',
    accentHex: '#34d399',
    animated: true,
    targetWeaponId: 'semi_auto_sniper',
    targetWeaponIds: ['semi_auto_sniper'],
    targetWeaponLabel: 'M110 SASS',
    previewImageUrl: '/assets/aistudio/a291379e-5101-459c-985a-d998ea3ed406_307e3581.jpg',
    unlockRule: 'Ultra Legendary Vault: 3,000 N-Coins or 6,200 Diamonds',
    creditCost: 3000,
    diamondCost: 6200,
    requiredLevel: 1,
    description:
      'Black & gold royal frame with a full 3D translucent glowing emerald-jade Eastern dragon coiling 3 times around the suppressor and handguard, with a sculpted dragon head resting by the receiver.',
  },
  {
    id: 'ultra_mk14_mecha_titan',
    name: 'MK14 EBR — Mecha-Titan Overclock [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#27272a',
    secondaryHex: '#ea580c',
    accentHex: '#ff6b00',
    animated: true,
    targetWeaponId: 'heavy_marksman_rifle',
    targetWeaponIds: ['heavy_marksman_rifle'],
    targetWeaponLabel: 'MK14 EBR',
    previewImageUrl: '/assets/aistudio/004a391b-2afe-4963-b3ad-070174e2ee51_d1290d6b.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,950 N-Coins or 6,100 Diamonds',
    creditCost: 2950,
    diamondCost: 6100,
    requiredLevel: 1,
    description:
      'Heavy gunmetal & hazard-orange industrial mech armor with a cut-open receiver and slotted barrel shroud exposing a spinning molten-orange turbine core and glowing orange magazine vents.',
  },
  {
    id: 'ultra_m870_hellfire_cerberus',
    name: 'M870 BREACHER — Hellfire Cerberus Breacher [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1c1210',
    secondaryHex: '#c2410c',
    accentHex: '#ff5400',
    animated: true,
    targetWeaponId: 'shotgun',
    targetWeaponIds: ['shotgun'],
    targetWeaponLabel: 'M870 BREACHER',
    previewImageUrl: '/assets/aistudio/826bc6d7-5c9d-4173-a329-480e1b19be87_20265ec7.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,950 N-Coins or 6,100 Diamonds',
    creditCost: 2950,
    diamondCost: 6100,
    requiredLevel: 1,
    description:
      'Cracked volcanic rock receiver with TWIN side-by-side sculpted 3D mechanical Hellhound/Cerberus wolf heads at the double muzzle (glowing orange eyes, steel fangs) fed by glowing molten lava tubes along the top barrel.',
  },
  {
    id: 'ultra_shorty_neon_piranha',
    name: 'SUPER-SHORTY — Neon Volt Piranha [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e2536',
    secondaryHex: '#00f5ff',
    accentHex: '#ff1493',
    animated: true,
    targetWeaponId: 'compact_shotgun',
    targetWeaponIds: ['compact_shotgun'],
    targetWeaponLabel: 'SUPER-SHORTY',
    previewImageUrl: '/assets/aistudio/77daac36-388e-4886-af93-5f2770311b1d_bda0a073.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,800 N-Coins or 5,800 Diamonds',
    creditCost: 2800,
    diamondCost: 5800,
    requiredLevel: 1,
    description:
      'Cyber-shark/piranha 3D armored head enclosing the front barrel (metallic dorsal fin, gill slits, glowing cyan/magenta eye, and rows of razor steel teeth around the muzzle) connected by glowing pink and cyan neon power tubes.',
  },
  {
    id: 'ultra_aa12_leviathan_turbine',
    name: 'AA-12 DRUM — Doomsday Leviathan Turbine [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#091526',
    secondaryHex: '#0284c7',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'combat_shotgun',
    targetWeaponIds: ['combat_shotgun'],
    targetWeaponLabel: 'AA-12 DRUM',
    previewImageUrl: '/assets/aistudio/fa6ec006-dd13-412f-b264-aea3deda2f75_914c0183.jpg',
    unlockRule: 'Ultra Legendary Vault: 3,000 N-Coins or 6,200 Diamonds',
    creditCost: 3000,
    diamondCost: 6200,
    requiredLevel: 1,
    description:
      'Dark abyssal frame with 3D sculpted black biomechanical Kraken tentacles wrapping around the barrel, and a transparent glass drum magazine housing a spinning glowing cyan whirlpool turbine.',
  },
  {
    id: 'ultra_ksg12_antimatter_nova',
    name: 'KSG-12 — Twin-Core Antimatter Nova [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#a855f7',
    accentHex: '#ffbe0b',
    animated: true,
    targetWeaponId: 'tactical_shotgun',
    targetWeaponIds: ['tactical_shotgun'],
    targetWeaponLabel: 'KSG-12',
    previewImageUrl: '/assets/aistudio/b6ea2848-6c4d-4c3a-bb25-ecf18d470cb3_caa2b2b2.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,950 N-Coins or 6,100 Diamonds',
    creditCost: 2950,
    diamondCost: 6100,
    requiredLevel: 1,
    description:
      'White & silver futuristic bullpup frame with dual transparent under-barrel glass tubes—the front half glowing with golden solar fire and the rear half pulsing with purple antimatter lightning.',
  },
  {
    id: 'ultra_saiga_bloodmoon_oni',
    name: 'SAIGA-12K — Bloodmoon Shogun Oni [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1f2430',
    secondaryHex: '#991b1b',
    accentHex: '#ff1e42',
    animated: true,
    targetWeaponId: 'defensive_shotgun',
    targetWeaponIds: ['defensive_shotgun'],
    targetWeaponLabel: 'SAIGA-12K',
    previewImageUrl: '/assets/aistudio/cb898a2c-8266-4bf0-a2aa-13c28d7e5204_a2e1c94b.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,950 N-Coins or 6,100 Diamonds',
    creditCost: 2950,
    diamondCost: 6100,
    requiredLevel: 1,
    description:
      'Damascus steel and deep crimson frame featuring a sculpted 3D horned crimson-and-black Oni demon mask gripping the magwell, glowing red vein engravings on the barrel, and a glowing red plasma spine down the curved magazine.',
  },
  {
    id: 'ultra_m9a3_celestial_seraphim',
    name: 'M9A3 BERETTA — Celestial Seraphim Wing [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'service_pistol',
    targetWeaponIds: ['service_pistol'],
    targetWeaponLabel: 'M9A3 BERETTA',
    previewImageUrl: '/assets/aistudio/be2176a4-ab71-4cfe-abb8-c5ba701613cd_06aeb0eb.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,700 N-Coins or 5,500 Diamonds',
    creditCost: 2700,
    diamondCost: 5500,
    requiredLevel: 1,
    description:
      'Pearl-white & gold-engraved pistol with 3D sculpted golden angel wings sweeping up from the grip, and a transparent under-barrel chamber housing a glowing cyan energy crystal.',
  },
  {
    id: 'ultra_python_hellhound_brimstone',
    name: 'PYTHON .357 — Hellhound Brimstone Six-Shooter [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#180e0c',
    secondaryHex: '#c2410c',
    accentHex: '#ffbe0b',
    animated: true,
    targetWeaponId: 'heavy_pistol',
    targetWeaponIds: ['heavy_pistol'],
    targetWeaponLabel: 'PYTHON .357',
    previewImageUrl: '/assets/aistudio/3b0ec1d0-d0de-4738-a3ff-37223ad83f9f_351f0f9a.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,850 N-Coins or 5,900 Diamonds',
    creditCost: 2850,
    diamondCost: 5900,
    requiredLevel: 1,
    description:
      'Charred volcanic obsidian revolver with a sculpted 3D horned demon skull biting over the top strap/barrel, and a 6-chamber cylinder glowing white-hot with molten lava inside each flute.',
  },
  {
    id: 'ultra_m93r_synthwave_valkyrie',
    name: 'M93R RAFICA — Synthwave Cyber-Valkyrie [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#e2e8f0',
    secondaryHex: '#ff1493',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'fast_draw_pistol',
    targetWeaponIds: ['fast_draw_pistol'],
    targetWeaponLabel: 'M93R RAFICA',
    previewImageUrl: '/assets/aistudio/442ed406-a5da-4f9c-a002-00a9795f5afb_f64f6bc7.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,750 N-Coins or 5,600 Diamonds',
    creditCost: 2750,
    diamondCost: 5600,
    requiredLevel: 1,
    description:
      'Chrome & neon synthwave burst pistol with 3 floating neon pink-and-cyan holographic rings around the muzzle compensator, a glowing purple top rail tube, and a transparent pink plasma extended magazine.',
  },
  {
    id: 'ultra_mk23_phantom_eclipse',
    name: 'MK23 SOCOM — Phantom Eclipse Assassin [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#090612',
    secondaryHex: '#4c1d95',
    accentHex: '#a855f7',
    animated: true,
    targetWeaponId: 'suppressed_pistol',
    targetWeaponIds: ['suppressed_pistol'],
    targetWeaponLabel: 'MK23 SOCOM',
    previewImageUrl: '/assets/aistudio/98bd1911-596a-4738-8a00-5739f24e259b_3e0c7338.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,750 N-Coins or 5,600 Diamonds',
    creditCost: 2750,
    diamondCost: 5600,
    requiredLevel: 1,
    description:
      'Low-poly stealth black crystalline frame with a blocky tactical suppressor, glowing purple rune inscriptions, and a glowing violet-black solar eclipse ring embedded in the slide.',
  },
  {
    id: 'ultra_hyperion_supernova_cannon',
    name: 'HYPERION-X — Supernova Singularity Cannon [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0b0f19',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'plasma_rifle',
    targetWeaponIds: ['plasma_rifle'],
    targetWeaponLabel: 'HYPERION-X',
    previewImageUrl: '/assets/aistudio/4f9aeb6c-ef60-40b0-8294-266d588ca2de_13e7eaf8.jpg',
    unlockRule: 'Ultra Legendary Vault: 3,150 N-Coins or 6,500 Diamonds',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'Black & gold sci-fi rifle with a large circular glass sphere in the central receiver containing a blinding cyan-and-gold miniature star core, and a split floating railgun barrel emitting cyan energy rings.',
  },
  {
    id: 'ultra_volt_tesla_hurricane',
    name: 'VOLT-PDW — Tesla Overcharge Hurricane [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e3a8a',
    secondaryHex: '#3b82f6',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'pulse_smg',
    targetWeaponIds: ['pulse_smg'],
    targetWeaponLabel: 'VOLT-PDW',
    previewImageUrl: '/assets/aistudio/c9554b8a-6764-4a72-8b1f-82caeb10962f_9af85810.jpg',
    unlockRule: 'Ultra Legendary Vault: 2,900 N-Coins or 6,000 Diamonds',
    creditCost: 2900,
    diamondCost: 6000,
    requiredLevel: 1,
    description:
      'Metallic blue frame with dual glowing cyan mesh capacitor cylinders in the handguard, a translucent glowing cyan magazine, and animated electric arcs dancing across the receiver.',
  },
  {
    id: 'ultra_arclight_astral_judicator',
    name: 'ARCLIGHT DMR — Astral Starlight Judicator [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#e2e8f0',
    secondaryHex: '#1e1b4b',
    accentHex: '#38bdf8',
    animated: true,
    targetWeaponId: 'energy_marksman_rifle',
    targetWeaponIds: ['energy_marksman_rifle'],
    targetWeaponLabel: 'ARCLIGHT DMR',
    previewImageUrl: '/assets/aistudio/c05dcfc2-d86a-45ec-b235-861b450fbcee_d8bad153.jpg',
    unlockRule: 'Ultra Legendary Vault: 3,050 N-Coins or 6,300 Diamonds',
    creditCost: 3050,
    diamondCost: 6300,
    requiredLevel: 1,
    description:
      'Diamond-frosted silver and deep cosmic-blue rifle with glowing constellation star-lines across the receiver and magazine, holographic scope HUD, and 4 floating glowing blue ring coils along the barrel.',
  },
  {
    id: 'ultra_iontalon_mecha_raptor',
    name: 'ION-TALON — Mecha-Raptor Plasma Claw [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#14171f',
    secondaryHex: '#d97706',
    accentHex: '#ff6b00',
    animated: true,
    targetWeaponId: 'pulse_sidearm',
    targetWeaponIds: ['pulse_sidearm'],
    targetWeaponLabel: 'ION-TALON',
    previewImageUrl: '/assets/aistudio/b4c4bcbd-fb7e-4e30-bc88-23bd7da673b7_be639121.jpg',
    unlockRule: 'Ultra Legendary Vault: 3,000 N-Coins or 6,200 Diamonds',
    creditCost: 3000,
    diamondCost: 6200,
    requiredLevel: 1,
    description:
      'Gunmetal rifle crowned with a massive sculpted 3D armored black Mecha-Eagle/Raptor head (glowing orange eye and hooked beak) atop the receiver, an exposed orange cylindrical plasma core in the middle, and two curved glowing molten-orange energy talons projecting forward from the muzzle.',
  },
  // === WEAPONS 28 TO 54 (PROJECT 54 ULTRA LEGENDARY EVOLUTION) ===
  {
    id: 'ultra_ak47_molten_warlord',
    name: 'AK47 — Molten Warlord Behemoth [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#161110',
    secondaryHex: '#b45309',
    accentHex: '#ffbe0b',
    animated: true,
    targetWeaponId: 'ak47',
    targetWeaponIds: ['ak47'],
    targetWeaponLabel: 'AK47',
    previewImageUrl: '/assets/aistudio/3be96bc5-a48d-40bc-a159-4526b3543ea0_d1fcee55.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3200,
    diamondCost: 6600,
    requiredLevel: 1,
    description:
      'Forged dark Damascus steel receiver with a 20-part sculpted 3D horned demon skull mounted over the gas block, cracked volcanic rock handguard with glowing orange-yellow lava fissures, and a transparent curved magazine filled with bubbling liquid magma.',
  },
  {
    id: 'ultra_m4a1_cyber_pegasus',
    name: 'M4A1 — Cyber-Pegasus Aether Wing [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#0284c7',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'm4a1',
    targetWeaponIds: ['m4a1'],
    targetWeaponLabel: 'M4A1',
    previewImageUrl: '/assets/aistudio/d0536827-12ad-4eee-aadf-40783d80de6f_76c3963d.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'Matte white & cyan titanium chassis featuring sculpted 3D glowing cyan metallic Pegasus feather wings sweeping up and back from the upper receiver, and a transparent magwell window housing a spinning cyan turbine core.',
  },
  {
    id: 'ultra_an94_chrono_singularity',
    name: 'AN94 — Chrono-Shift Dual Singularity [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#291d12',
    secondaryHex: '#fbbf24',
    accentHex: '#a855f7',
    animated: true,
    targetWeaponId: 'an94',
    targetWeaponIds: ['an94'],
    targetWeaponLabel: 'AN94',
    previewImageUrl: '/assets/aistudio/watermarked_img_1368941772537900859_1748d787.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3250,
    diamondCost: 6700,
    requiredLevel: 1,
    description:
      'Bronze & gold chronometer frame with a large transparent cylindrical receiver chamber containing TWO counter-rotating violet singularity spheres and animated golden clockwork gears, feeding into twin reciprocating gold-vented barrels.',
  },
  {
    id: 'ultra_famas_neon_kitsune',
    name: 'FAMAS — Neon Kitsune Nine-Tail [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0f0b1a',
    secondaryHex: '#f8fafc',
    accentHex: '#ff1493',
    animated: true,
    targetWeaponId: 'famas',
    targetWeaponIds: ['famas'],
    targetWeaponLabel: 'FAMAS',
    previewImageUrl: '/assets/aistudio/d7d8bf8e-b204-4a87-b55f-7ddffc0455d8_f71a7fcb.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'Obsidian & gold cyber-shrine bullpup with a sculpted 3D white-and-magenta Kitsune fox mask mounted on the front carry-handle rail, and nine animated translucent neon-pink/violet energy fox-tail ribbons streaming from the buttstock.',
  },
  {
    id: 'ultra_mp5_abyssal_manta',
    name: 'MP5 — Abyssal Manta Bio-Pulse [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#081c38',
    secondaryHex: '#0284c7',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'mp5',
    targetWeaponIds: ['mp5'],
    targetWeaponLabel: 'MP5',
    previewImageUrl: '/assets/aistudio/42d98870-6571-4273-a320-08e324a4b042_381e2314.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3050,
    diamondCost: 6300,
    requiredLevel: 1,
    description:
      'Deep-sea bioluminescent armor with swept hydrodynamic 3D manta-ray wing fins on the handguard, pulsing cyan-and-violet bioluminescent veins, and a translucent bubbling aqua curved magazine.',
  },
  {
    id: 'ultra_vss_shadow_necromancer',
    name: 'VSS — Shadow Necromancer Soul-Reaper [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#111827',
    secondaryHex: '#d6d3d1',
    accentHex: '#10b981',
    animated: true,
    targetWeaponId: 'vss',
    targetWeaponIds: ['vss'],
    targetWeaponLabel: 'VSS',
    previewImageUrl: '/assets/aistudio/c8b76edb-3ec8-43b9-acb2-a448246f9b47_ad32ad2c.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3100,
    diamondCost: 6400,
    requiredLevel: 1,
    description:
      '3D skeletal bone spine and ribcage wrapping around the integral suppressor, a floating glowing toxic-green soul crystal suspended inside the hollow skeletal buttstock, and emerald wraith mist.',
  },
  {
    id: 'ultra_m1014_hellstorm_wyvern',
    name: 'M1014 — Hellstorm Wyvern Breath [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#18110e',
    secondaryHex: '#92400e',
    accentHex: '#ff5400',
    animated: true,
    targetWeaponId: 'm1014',
    targetWeaponIds: ['m1014'],
    targetWeaponLabel: 'M1014',
    previewImageUrl: '/assets/aistudio/25a4dd50-c8ad-48df-821f-b77ae430415c_282f0c74.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'Layered bronze dragon-scale receiver, a sculpted 3D horned Wyvern head forming the muzzle shroud (breathing fire particles), and a glowing molten-orange under-barrel tube magazine.',
  },
  {
    id: 'ultra_chargebuster_omega_collider',
    name: 'CHARGE BUSTER — Omega Rail-Collider [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e293b',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'charge_buster',
    targetWeaponIds: ['charge_buster'],
    targetWeaponLabel: 'CHARGE BUSTER',
    previewImageUrl: '/assets/aistudio/147ab5d8-90d4-4a28-8b5c-937eddb8eb5d_ab06d769.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3200,
    diamondCost: 6600,
    requiredLevel: 1,
    description:
      'Heavy gunmetal & gold tri-rail shotgun with 3 floating outer magnetic accelerator prongs converging around a central crackling cyan-and-magenta plasma sphere and rotary drum housing.',
  },
  {
    id: 'ultra_awm_voidstar_leviathan',
    name: 'AWM — Celestial Void-Star Leviathan [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e1b4b',
    secondaryHex: '#fbbf24',
    accentHex: '#a855f7',
    animated: true,
    targetWeaponId: 'awm',
    targetWeaponIds: ['awm'],
    targetWeaponLabel: 'AWM',
    previewImageUrl: '/assets/aistudio/fe6ee614-d5e1-4d76-a74a-5db9cf5870c8_43974b62.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Cosmic indigo & gold sniper with a transparent central black-hole sphere and tilted spinning golden accretion ring, plus a sculpted 3D golden astral serpent coiling down the fluted barrel.',
  },
  {
    id: 'ultra_deagle_pharaoh_sungod',
    name: 'DESERT EAGLE — Sovereign Pharaoh Sun-God [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0f172a',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'desert_eagle',
    targetWeaponIds: ['desert_eagle'],
    targetWeaponLabel: 'DESERT EAGLE',
    previewImageUrl: '/assets/aistudio/eee11360-1573-4d81-8368-8c55d8d47c47_0142e912.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3000,
    diamondCost: 6200,
    requiredLevel: 1,
    description:
      '24K gold & lapis-obsidian hand cannon featuring a sculpted 3D Anubis jackal head with glowing cyan eyes on the front slide, a glowing golden solar-core chamber in the slide cutout, and glowing blue hieroglyphic runes.',
  },
  {
    id: 'ultra_usp_cyber_wraith',
    name: 'USP-2 — Cyber-Phantom Neon Wraith [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#111827',
    secondaryHex: '#ff1493',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'usp',
    targetWeaponIds: ['usp'],
    targetWeaponLabel: 'USP-2',
    previewImageUrl: '/assets/aistudio/6db51fba-0568-4a04-b962-4bf023990c97_45f539e7.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 2900,
    diamondCost: 6000,
    requiredLevel: 1,
    description:
      'Carbon-fiber & neon-magenta/cyan tactical pistol with a faceted crystalline diamond suppressor surrounded by 3 floating holographic hex rings, and a transparent extended magazine glowing with electric blue lightning.',
  },
  {
    id: 'ultra_flamethrower_infernal_salamander',
    name: 'FLAMETHROWER — Infernal Salamander Behemoth [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#18110e',
    secondaryHex: '#d97706',
    accentHex: '#ffbe0b',
    animated: true,
    targetWeaponId: 'flamethrower',
    targetWeaponIds: ['flamethrower'],
    targetWeaponLabel: 'FLAMETHROWER',
    previewImageUrl: '/assets/aistudio/318e32c6-0510-4050-b0da-85d4fa03981c_e320e67b.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Sculpted 3D roaring salamander/dragon head muzzle with dual pilot-flame igniters, two transparent cylindrical under-frame fuel tanks filled with swirling orange-yellow liquid lava, and glowing pressurized thermal hoses.',
  },
  {
    id: 'ultra_heatgun_starforge_core',
    name: 'HEATGUN / PLASMA — Superheated Star-Forge Core [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e1b2e',
    secondaryHex: '#fbbf24',
    accentHex: '#ff5400',
    animated: true,
    targetWeaponId: 'heatgun_plasma',
    targetWeaponIds: ['heatgun_plasma'],
    targetWeaponLabel: 'HEATGUN / PLASMA',
    previewImageUrl: '/assets/aistudio/d016cb9a-c289-468a-89ff-0e5bc49de0cf_d048fa64.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3250,
    diamondCost: 6700,
    requiredLevel: 1,
    description:
      'Heavy gold & dark-steel plasma projector with a central spherical glass cage housing a swirling purple-and-gold star plasma core, a glowing red-hot coiled heating barrel, and animated radiator fins.',
  },
  {
    id: 'ultra_treatmentlaser_valkyrie_caduceus',
    name: 'TREATMENT LASER GUN — Valkyrie Nano-Caduceus Ray [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#fbbf24',
    accentHex: '#10b981',
    animated: true,
    targetWeaponId: 'treatment_laser_gun',
    targetWeaponIds: ['treatment_laser_gun'],
    targetWeaponLabel: 'TREATMENT LASER GUN',
    previewImageUrl: '/assets/aistudio/0138c214-6ba9-4758-b249-934c1801aeb6_46d298ff.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'Pearl-white & gold medical beam rifle with translucent emerald crystal angel wings on the receiver, and an under-barrel glass cylinder housing a coiled silver medical caduceus snake around a glowing green healing rod.',
  },
  {
    id: 'ultra_treatmentgun_lifeblood_injector',
    name: 'TREATMENT GUN — Aether-Pulse Lifeblood Injector [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f1f5f9',
    secondaryHex: '#10b981',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'treatment_gun',
    targetWeaponIds: ['treatment_gun'],
    targetWeaponLabel: 'TREATMENT GUN',
    previewImageUrl: '/assets/aistudio/25fcacc5-dedc-4936-a868-18f700cffdbc_6679472d.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3000,
    diamondCost: 6200,
    requiredLevel: 1,
    description:
      'White/chrome support pistol with a central transparent glass chamber containing a pulsing glowing cyan 3D holographic heart, and glowing green bio-fluid tubes wrapping around the exterior to dual emitter prongs.',
  },
  {
    id: 'ultra_shieldgun_aegis_bastion',
    name: 'SHIELD GUN — Aegis Titan Bastion [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e3a8a',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'shield_gun',
    targetWeaponIds: ['shield_gun'],
    targetWeaponLabel: 'SHIELD GUN',
    previewImageUrl: '/assets/aistudio/783496ec-4120-4542-8dae-ab20f3cd4070_094a9636.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3250,
    diamondCost: 6700,
    requiredLevel: 1,
    description:
      'Gold & cobalt heavy frame with a sculpted 3D golden lion head at the muzzle projecting a buzzing translucent cyan hexagonal energy riot-shield barrier on both sides of the barrel.',
  },
  {
    id: 'ultra_crossbow_astral_phoenix',
    name: 'CROSSBOW — Astral Phoenix Star-Bow [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1c1018',
    secondaryHex: '#fbbf24',
    accentHex: '#ff5400',
    animated: true,
    targetWeaponId: 'crossbow',
    targetWeaponIds: ['crossbow'],
    targetWeaponLabel: 'CROSSBOW',
    previewImageUrl: '/assets/aistudio/d804d450-8669-44ca-8775-96581b8f4e4b_f27ec4db.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3200,
    diamondCost: 6600,
    requiredLevel: 1,
    description:
      '3D sculpted flaming golden-and-crimson phoenix wings forming the left and right bow limbs, a glowing cyan laser bowstring, and a loaded plasma-charged astral bolt crackling with electric arcs.',
  },
  {
    id: 'ultra_fgl24_voidstorm_hydra',
    name: 'FGL-24 — Void-Storm Hydra Launcher [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#160d29',
    secondaryHex: '#a855f7',
    accentHex: '#ec4899',
    animated: true,
    targetWeaponId: 'fgl24',
    targetWeaponIds: ['fgl24'],
    targetWeaponLabel: 'FGL-24',
    previewImageUrl: '/assets/aistudio/74218e96-eb16-49d3-82b7-cba37bd037b6_78c58edb.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3350,
    diamondCost: 6900,
    requiredLevel: 1,
    description:
      'Three sculpted 3D mechanical Hydra dragon heads over the triple-barrel cluster, and a rotating translucent purple crystal drum chamber crackling with internal violet lightning.',
  },
  {
    id: 'ultra_aug_valkyrie_chronocore',
    name: 'AUG — Cyber-Valkyrie Chrono-Core [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'aug',
    targetWeaponIds: ['aug'],
    targetWeaponLabel: 'AUG',
    previewImageUrl: '/assets/aistudio/24b7f6aa-a5d9-4c00-ae97-c2765acfdfc6_aa5cb4a9.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'White & gold bullpup with sculpted 3D golden angel wings sweeping along the frame, and a transparent rear buttstock window housing animated ticking cyan-and-gold clockwork gears.',
  },
  {
    id: 'ultra_g36_infernal_hellrail',
    name: 'G36 — Infernal Behemoth Hell-Rail [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#171110',
    secondaryHex: '#c2410c',
    accentHex: '#ffbe0b',
    animated: true,
    targetWeaponId: 'g36',
    targetWeaponIds: ['g36'],
    targetWeaponLabel: 'G36',
    previewImageUrl: '/assets/aistudio/dfad82ce-0e9b-4eda-9807-bfcb5b7f69a5_f0afe8c8.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'Cracked volcanic obsidian carry-handle rifle with a sculpted 3D dragon head muzzle, glowing molten magma veins, and a transparent central receiver window exposing a burning orange-red core.',
  },
  {
    id: 'ultra_groza_raijin_stormcore',
    name: 'GROZA — Thunder-God Raijin Storm-Core [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e3a8a',
    secondaryHex: '#d97706',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'groza',
    targetWeaponIds: ['groza'],
    targetWeaponLabel: 'GROZA',
    previewImageUrl: '/assets/aistudio/17b31d78-058e-41aa-bb88-513f1d699d58_3a030521.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3200,
    diamondCost: 6600,
    requiredLevel: 1,
    description:
      'Royal blue & gold bullpup featuring heavy copper electromagnetic induction coils wrapping around an oversized transparent glass plasma muzzle cylinder crackling with blue-white lightning.',
  },
  {
    id: 'ultra_kingfisher_halcyon_leviathan',
    name: 'KINGFISHER — Emerald Halcyon Leviathan [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#047857',
    secondaryHex: '#e2e8f0',
    accentHex: '#00ffcc',
    animated: true,
    targetWeaponId: 'kingfisher',
    targetWeaponIds: ['kingfisher'],
    targetWeaponLabel: 'KINGFISHER',
    previewImageUrl: '/assets/aistudio/bc55c9b9-fdd2-4509-bb1a-5d4a16ac5de5_1de3bea8.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'Sculpted 3D mechanical kingfisher bird head and long razor-sharp beak forming the front barrel shroud, interlocking metallic emerald-and-silver feather plates along the receiver, and a glowing teal core.',
  },
  {
    id: 'ultra_m7_astral_singularity',
    name: 'M7 — Astral Singularity Judicator [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e1035',
    secondaryHex: '#fbbf24',
    accentHex: '#a855f7',
    animated: true,
    targetWeaponId: 'm7',
    targetWeaponIds: ['m7'],
    targetWeaponLabel: 'M7',
    previewImageUrl: '/assets/aistudio/5985bd33-f283-40b9-9ea8-8238dcad45ff_35e3ab33.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3200,
    diamondCost: 6600,
    requiredLevel: 1,
    description:
      'Cosmic-purple & gold filigree rifle with a central glass black-hole chamber surrounded by a spinning golden accretion disk and split floating barrel rails with purple lightning.',
  },
  {
    id: 'ultra_parafal_bloodmoon_samurai',
    name: 'PARAFAL — Bloodmoon Crimson Samurai [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1f2937',
    secondaryHex: '#991b1b',
    accentHex: '#ff1e42',
    animated: true,
    targetWeaponId: 'parafal',
    targetWeaponIds: ['parafal'],
    targetWeaponLabel: 'PARAFAL',
    previewImageUrl: '/assets/aistudio/4fecb84b-242e-4d19-818a-77e9aaba3bf3_e3419a60.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3200,
    diamondCost: 6600,
    requiredLevel: 1,
    description:
      'Crimson lacquer & Damascus steel battle rifle with a sculpted 3D horned Oni demon mask on the magwell, traditional katana-style braided red cord wraps, and crackling red lightning arcs.',
  },
  {
    id: 'ultra_scar_solar_titan',
    name: 'SCAR — Solar Apex Golden Titan [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#111827',
    secondaryHex: '#fbbf24',
    accentHex: '#ffbe0b',
    animated: true,
    targetWeaponId: 'scar',
    targetWeaponIds: ['scar'],
    targetWeaponLabel: 'SCAR',
    previewImageUrl: '/assets/aistudio/daa4ec5b-40e8-4fa7-b076-5ed1c97e370f_d0534025.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3250,
    diamondCost: 6700,
    requiredLevel: 1,
    description:
      'Heavy 24K gold & carbon-black assault rifle with a transparent central receiver window housing a blazing 3D miniature sun with orbiting planets, and glowing orange thermal exhaust vents.',
  },
  {
    id: 'ultra_xm8_abyssal_kraken',
    name: 'XM8 — Abyssal Kraken Bio-Shroud [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#06283d',
    secondaryHex: '#0d9488',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'xm8',
    targetWeaponIds: ['xm8'],
    targetWeaponLabel: 'XM8',
    previewImageUrl: '/assets/aistudio/6d4d9823-c8e7-490f-b60e-535e0c40b56d_181cbd50.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3200,
    diamondCost: 6600,
    requiredLevel: 1,
    description:
      'Sculpted 3D fanged sea-monster head at the muzzle, translucent bioluminescent cyan-and-teal Kraken tentacles coiling around the integral carry handle, and a glowing teal dual-drum magazine.',
  },
  {
    id: 'ultra_bizon_venom_cobra',
    name: 'BIZON — Venom-Core Cyber-Cobra [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0b1712',
    secondaryHex: '#15803d',
    accentHex: '#39ff14',
    animated: true,
    targetWeaponId: 'bizon',
    targetWeaponIds: ['bizon'],
    targetWeaponLabel: 'BIZON',
    previewImageUrl: '/assets/aistudio/41c78752-25c9-49fa-ac15-ba80af37ac8d_126e1b61.jpg',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'Sculpted 3D robotic cobra head with flared hood and fangs poised over the front handguard, and the signature under-barrel cylindrical helical magazine replaced with a transparent glass tube containing a swirling neon-green bio-venom spiral.',
  },
  // ==========================================================================
  // 27 NEW WEAPON-EXCLUSIVE ULTRA LEGENDARY 3D SKINS (WEAPONS 55 TO 81)
  // ==========================================================================
  {
    id: 'ultra_cg15_quantum_matrix',
    name: 'CG15 — Cyber-Grid Quantum Matrix [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#d4af37',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'cg15',
    targetWeaponIds: ['cg15'],
    targetWeaponLabel: 'CG15',
    previewImageUrl: '/assets/aistudio/3bb5419a-7506-48e7-9b0f-ad1bea2e470c_1c6a6150.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3250,
    diamondCost: 6700,
    requiredLevel: 1,
    description:
      'White-and-gold futuristic dual-barrel rail chassis with a transparent central receiver window housing a rotating holographic cyan-and-magenta quantum hyper-cube matrix and three concentric floating plasma rings.',
  },
  {
    id: 'ultra_mac10_neon_oni',
    name: 'MAC10 — Neon Oni Street-Drifter [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#18181b',
    secondaryHex: '#a855f7',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'mac10',
    targetWeaponIds: ['mac10'],
    targetWeaponLabel: 'MAC10',
    previewImageUrl: '/assets/aistudio/036b3b4b-9d12-4dc8-9c9d-6d9bad23f8d2_222bbf9d.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3150,
    diamondCost: 6500,
    requiredLevel: 1,
    description:
      'Compact matte-black carbon chassis with purple circuit traces, a sculpted 3D golden-and-magenta Oni demon mask at the muzzle, a heavy extended suppressor wrapped in a glowing cyan spiral electrical coil, and a transparent purple plasma magazine.',
  },
  {
    id: 'ultra_p90_astral_nebula',
    name: 'P90 — Astral Nebula Singularity [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0f172a',
    secondaryHex: '#d4af37',
    accentHex: '#a855f7',
    animated: true,
    targetWeaponId: 'p90',
    targetWeaponIds: ['p90'],
    targetWeaponLabel: 'P90',
    previewImageUrl: '/assets/aistudio/25df8fae-c3d6-41c8-8fe9-1aca8e5099ca_264119a4.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3250,
    diamondCost: 6700,
    requiredLevel: 1,
    description:
      'Faceted obsidian crystal and 24K gold filigree bullpup with a translucent top-loading horizontal magazine containing rotating purple-and-cyan nebula gas clouds and star clusters, plus sculpted golden angel wings.',
  },
  {
    id: 'ultra_skorp_mecha_scorpion',
    name: 'SKORP — Mecha-Scorpion Tail-Stinger [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#27272a',
    secondaryHex: '#b45309',
    accentHex: '#39ff14',
    animated: true,
    targetWeaponId: 'skorp',
    targetWeaponIds: ['skorp'],
    targetWeaponLabel: 'SKORP',
    previewImageUrl: '/assets/aistudio/92b7c93a-d5b6-4231-b973-7c34f2cd0548_5df411b9.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3200,
    diamondCost: 6600,
    requiredLevel: 1,
    description:
      'Gunmetal-and-bronze frame featuring a multi-jointed articulated mechanical scorpion tail arching over the rear receiver with a glowing neon-green stinger tip, 3D forward pincer claws, and a curved green bio-venom magazine.',
  },
  {
    id: 'ultra_thompson_hellfire_mafia',
    name: 'THOMPSON — Hellfire Mafia Brimstone Tommy [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1c1917',
    secondaryHex: '#d4af37',
    accentHex: '#ff5400',
    animated: true,
    targetWeaponId: 'thompson',
    targetWeaponIds: ['thompson'],
    targetWeaponLabel: 'THOMPSON',
    previewImageUrl: '/assets/aistudio/b6a5420a-ab69-4deb-97fe-d2c74227b84f_2296bdc8.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Blackened steel receiver with 24K gold Art Deco engraving, a sculpted golden demonic wolf head at the muzzle, volcanic obsidian stock and foregrip with glowing magma fissures, and a transparent 50-round swirling liquid-fire drum magazine.',
  },
  {
    id: 'ultra_ump_cryo_valkyrie',
    name: 'UMP — Cryo-Valkyrie Glacial Core [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#e0f2fe',
    secondaryHex: '#94a3b8',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'ump',
    targetWeaponIds: ['ump'],
    targetWeaponLabel: 'UMP',
    previewImageUrl: '/assets/aistudio/40bf2de2-aa32-4ae3-9ac7-bfded9804093_de5fe0f2.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3200,
    diamondCost: 6600,
    requiredLevel: 1,
    description:
      'Translucent frosted ice-composite frame with silver runic filigree, twenty sharp hanging icicles along the barrel and stock, a central glass reactor chamber housing a floating sub-zero blue ice sphere, and sculpted silver-crystal wings.',
  },
  {
    id: 'ultra_vector_tachyon_overdrive',
    name: 'VECTOR — Hyper-Pulse Tachyon Overdrive [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#18181b',
    accentHex: '#ff6b00',
    animated: true,
    targetWeaponId: 'vector',
    targetWeaponIds: ['vector'],
    targetWeaponLabel: 'VECTOR',
    previewImageUrl: '/assets/aistudio/8239d4ed-31ca-46eb-a00c-0c9421501d4a_900c1ece.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3250,
    diamondCost: 6700,
    requiredLevel: 1,
    description:
      'High-tech white composite and carbon-fibre Vector frame with three floating amber-orange chevron rings around the muzzle, a central transparent housing containing a spinning orange tachyon generator core, and an orange telemetry display.',
  },
  {
    id: 'ultra_m1887_hellhound_lever',
    name: 'M1887 — Dual-Core Hellhound Lever-Action [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1c1412',
    secondaryHex: '#9a3412',
    accentHex: '#ff4500',
    animated: true,
    targetWeaponId: 'm1887',
    targetWeaponIds: ['m1887'],
    targetWeaponLabel: 'M1887',
    previewImageUrl: '/assets/aistudio/dd6e3f1e-b91a-40bc-8205-24c527f94158_13d60982.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Scorched obsidian iron lever-action shotgun with glowing orange magma veins, a sculpted horned hellhound skull at the muzzle with red glowing eye sockets, dual under-barrel glowing lava tubes, and a thorny obsidian lever.',
  },
  {
    id: 'ultra_m590_thunder_leviathan',
    name: 'M590 — Titan-Breaker Thunder Leviathan [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e3a8a',
    secondaryHex: '#d4af37',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'm590',
    targetWeaponIds: ['m590'],
    targetWeaponLabel: 'M590',
    previewImageUrl: '/assets/aistudio/dd306cab-8b02-42b2-a19d-601d3ebc2cb8_3e8b6d89.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3250,
    diamondCost: 6700,
    requiredLevel: 1,
    description:
      'Royal-blue alloy chassis with 24K gold reinforcement, a sculpted robotic dragon head at the muzzle crackling with blue lightning, and a transparent under-barrel cylinder housing a copper induction coil and high-voltage electrical arcs.',
  },
  {
    id: 'ultra_mag7_supernova_dragon',
    name: 'MAG-7 — Astral Supernova Dragon-Core [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0f172a',
    secondaryHex: '#d4af37',
    accentHex: '#38bdf8',
    animated: true,
    targetWeaponId: 'mag7',
    targetWeaponIds: ['mag7'],
    targetWeaponLabel: 'MAG-7',
    previewImageUrl: '/assets/aistudio/8751d75e-9123-47dc-9554-52a5969a56cf_10fd2741.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3250,
    diamondCost: 6700,
    requiredLevel: 1,
    description:
      'Black Damascus obsidian and 24K gold bullpup shotgun with a sculpted golden-horned dragon head at the muzzle surrounded by three floating blue plasma rings, and a transparent central receiver chamber containing a rotating blue-and-gold supernova.',
  },
  {
    id: 'ultra_spas12_cyber_predator',
    name: 'SPAS12 — Cyber-Predator Bio-Claw [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1f2937',
    secondaryHex: '#15803d',
    accentHex: '#39ff14',
    animated: true,
    targetWeaponId: 'spas12',
    targetWeaponIds: ['spas12'],
    targetWeaponLabel: 'SPAS12',
    previewImageUrl: '/assets/aistudio/bbb3b0a3-d51a-48f1-9201-100c19be26f0_174cbf77.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Rugged gunmetal armor with neon-green bio-circuitry, a sculpted metallic cyber-wolf head at the muzzle, a secondary wolf crest on the receiver, and an under-barrel transparent glass chamber housing a rotating green holographic DNA double helix.',
  },
  {
    id: 'ultra_trogon_tristar_supernova',
    name: 'TROGON — Tri-Star Supernova Burst Cannon [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#d4af37',
    accentHex: '#a855f7',
    animated: true,
    targetWeaponId: 'trogon',
    targetWeaponIds: ['trogon'],
    targetWeaponLabel: 'TROGON',
    previewImageUrl: '/assets/aistudio/f9d90df0-0be5-4797-a385-61bf625ed017_53f8d082.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3350,
    diamondCost: 6900,
    requiredLevel: 1,
    description:
      'White ceramic and 24K gold triple-barrel shotgun with three distinct gold barrels surrounded by floating purple-and-cyan holographic energy rings, a central cylindrical supernova receiver with three orbiting golden stars, and an under-barrel lightning module.',
  },
  {
    id: 'ultra_hawk_solar_falcon',
    name: 'HAWK — Celestial Solar-Falcon Wing [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0f172a',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'hawk',
    targetWeaponIds: ['hawk'],
    targetWeaponLabel: 'HAWK',
    previewImageUrl: '/assets/aistudio/16ceb22a-aa6d-46a2-ba47-2cf7f78e9bdf_7f0d919b.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Deep-space obsidian body with 24K gold filigree, a sculpted golden solar-falcon head on the receiver, layered golden wing structures extending along the barrel, and an under-barrel transparent cyan plasma reactor cylinder.',
  },
  {
    id: 'ultra_kar98k_valkyrie_frostrune',
    name: 'KAR98K — Valkyrie Frost-Rune Sovereign [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#38bdf8',
    secondaryHex: '#e2e8f0',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'kar98k',
    targetWeaponIds: ['kar98k'],
    targetWeaponLabel: 'KAR98K',
    previewImageUrl: '/assets/aistudio/c5275d3c-63dd-455c-9c50-c2b8195e79e6_9659db7c.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3350,
    diamondCost: 6900,
    requiredLevel: 1,
    description:
      'Translucent magical blue ice-crystal rifle body wrapped in intricate silver vine filigree, a sculpted frosty ice-dragon head at the muzzle, glowing cyan Norse runic barrel engravings, and a transparent crystal sniper scope.',
  },
  {
    id: 'ultra_m24_abyssal_wraith',
    name: 'M24 — Abyssal Void-Reaper Wraith [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#18111a',
    secondaryHex: '#d6d3d1',
    accentHex: '#ff1e42',
    animated: true,
    targetWeaponId: 'm24',
    targetWeaponIds: ['m24'],
    targetWeaponLabel: 'M24',
    previewImageUrl: '/assets/aistudio/2cf2b2c9-2dc4-43e4-90cc-5e96cb971e49_19035e0e.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3350,
    diamondCost: 6900,
    requiredLevel: 1,
    description:
      'Dark volcanic rock body with a sculpted skeletal barrel spine and ribcage, a heavy suppressor etched with glowing red demonic runes, and a central transparent receiver chamber housing an animated red-and-purple black-hole vortex.',
  },
  {
    id: 'ultra_m82b_omega_railtitan',
    name: 'M82B — Omega Rail-Titan Behemoth [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1f2937',
    secondaryHex: '#d4af37',
    accentHex: '#38bdf8',
    animated: true,
    targetWeaponId: 'm82b',
    targetWeaponIds: ['m82b'],
    targetWeaponLabel: 'M82B',
    previewImageUrl: '/assets/aistudio/f9c1e7ee-9f86-4331-9574-1e40192c3461_e9f0d177.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Heavy gunmetal and gold alloy anti-materiel rifle with split electromagnetic forward rails ending in a harpoon-style muzzle brake crackling with yellow-and-blue lightning, and a central transparent cylinder housing a rotating golden turbine capacitor.',
  },
  {
    id: 'ultra_vsk94_phantom_kitsune',
    name: 'VSK94 — Phantom Kitsune Shadow-Pulse [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#111827',
    secondaryHex: '#ec4899',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'vsk94',
    targetWeaponIds: ['vsk94'],
    targetWeaponLabel: 'VSK94',
    previewImageUrl: '/assets/aistudio/17fc8d36-7f47-4a63-b8ae-7041b15e9fe3_2383d8bb.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Matte carbon-black stealth sniper with a sculpted robotic Kitsune fox mask over the magwell, three floating pink-and-cyan rings around the integrated suppressor, and a skeleton stock housing a crackling purple plasma sphere.',
  },
  {
    id: 'ultra_treatmentsniper_seraphim_lifeblood',
    name: 'TREATMENT SNIPER — Seraphim Lifeblood Sanctuary [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#d4af37',
    accentHex: '#10b981',
    animated: true,
    targetWeaponId: 'treatment_sniper',
    targetWeaponIds: ['treatment_sniper'],
    targetWeaponLabel: 'TREATMENT SNIPER',
    previewImageUrl: '/assets/aistudio/cd9194f0-71a3-4c71-92a6-22fe8d462af9_8e547cfd.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3350,
    diamondCost: 6900,
    requiredLevel: 1,
    description:
      'Pearl-white ceramic and 24K gold filigree sniper with sculpted emerald-green crystal angel wings on the receiver, an extended transparent glass barrel housing a rotating green DNA double helix and silver caduceus, and a glowing medical ampoule.',
  },
  {
    id: 'ultra_ac80_thunder_valkyrie',
    name: 'AC80 — Thunder-Valkyrie Rail-Piercer [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#d4af37',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'ac80',
    targetWeaponIds: ['ac80'],
    targetWeaponLabel: 'AC80',
    previewImageUrl: '/assets/aistudio/3c478c70-c8e3-4538-af57-0df6538fac19_48b95a73.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Pearlescent white ceramic and 24K gold filigree marksman rifle with dual electromagnetic forward barrel prongs crackling with blue-and-gold lightning, a central transparent receiver window housing a high-speed cyan turbine, and sculpted golden Valkyrie wings.',
  },
  {
    id: 'ultra_m14_infernal_warlord',
    name: 'M14 — Infernal Warlord Hellfire [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1c1412',
    secondaryHex: '#b45309',
    accentHex: '#ff5400',
    animated: true,
    targetWeaponId: 'm14',
    targetWeaponIds: ['m14'],
    targetWeaponLabel: 'M14',
    previewImageUrl: '/assets/aistudio/94600688-bbed-482f-8ab2-7fa716786c38_414e8ba2.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Dark Damascus and cracked volcanic obsidian battle rifle with a sculpted horned dragon-warrior skull at the muzzle breathing fire and embers, a transparent central receiver window exposing bubbling molten magma, and a magma-veined magazine.',
  },
  {
    id: 'ultra_sks_emerald_jadeserpent',
    name: 'SKS — Emerald Jade-Serpent Sovereign [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0b1712',
    secondaryHex: '#d4af37',
    accentHex: '#10b981',
    animated: true,
    targetWeaponId: 'sks',
    targetWeaponIds: ['sks'],
    targetWeaponLabel: 'SKS',
    previewImageUrl: '/assets/aistudio/9fdf3936-eef1-4bae-8c2c-120ab417f949_39ecc1a5.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Black carbon-fibre and 24K imperial gold filigree carbine with a full sculpted translucent emerald-jade Eastern dragon coiling around the barrel and handguard, glowing emerald eyes and golden whiskers, and a green LED gauge magazine.',
  },
  {
    id: 'ultra_svd_bloodmoon_eclipse',
    name: 'SVD / DRAGUNOV — Chrono-Reaper Bloodmoon Eclipse [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#181115',
    secondaryHex: '#991b1b',
    accentHex: '#ff1e42',
    animated: true,
    targetWeaponId: 'svd_dragunov',
    targetWeaponIds: ['svd_dragunov'],
    targetWeaponLabel: 'SVD / DRAGUNOV',
    previewImageUrl: '/assets/aistudio/d5aa9f08-f875-42de-8c7f-ad8a888c8844_67b9c7fb.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3350,
    diamondCost: 6900,
    requiredLevel: 1,
    description:
      'Metallic crimson and carbon-fibre Dragunov featuring a sculpted horned crimson-and-silver Oni mask on the magwell, a central transparent glass receiver with a spinning red black-hole singularity core, and crackling red lightning veins.',
  },
  {
    id: 'ultra_winchester_celestial_phoenix',
    name: 'WINCHESTER — Celestial Phoenix Lever-Action [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e1b4b',
    secondaryHex: '#fbbf24',
    accentHex: '#ff6b00',
    animated: true,
    targetWeaponId: 'winchester',
    targetWeaponIds: ['winchester'],
    targetWeaponLabel: 'WINCHESTER',
    previewImageUrl: '/assets/aistudio/11188117-f62e-49e6-9ac6-3c413067b079_643ce474.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Cosmic starfield-purple alloy and 24K gold engraved lever-action rifle with a sculpted golden phoenix head at the muzzle, layered golden phoenix wings along the receiver and stock, and an under-barrel transparent liquid-fire cylinder.',
  },
  {
    id: 'ultra_woodpecker_cyber_raptor',
    name: 'WOODPECKER — Cyber-Raptor Sonic-Beak [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#e2e8f0',
    secondaryHex: '#ec4899',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'woodpecker',
    targetWeaponIds: ['woodpecker'],
    targetWeaponLabel: 'WOODPECKER',
    previewImageUrl: '/assets/aistudio/acdd7149-a86b-481e-a0b6-0f38e61534b5_b241e115.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3300,
    diamondCost: 6800,
    requiredLevel: 1,
    description:
      'Chrome-plated silver chassis with neon magenta and cyan trim, a sculpted 3D robotic raptor head at the muzzle with glowing cyan eyes and metallic pink crest feathers, three floating holographic suppressor rings, and a pink-and-cyan energy sphere.',
  },
  {
    id: 'ultra_gatling_omega_voidminigun',
    name: 'GATLING — Omega Behemoth Void-Minigun [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0f071e',
    secondaryHex: '#d4af37',
    accentHex: '#a855f7',
    animated: true,
    targetWeaponId: 'gatling',
    targetWeaponIds: ['gatling'],
    targetWeaponLabel: 'GATLING',
    previewImageUrl: '/assets/aistudio/5cbf1f52-8699-4d88-9f7c-64088a823009_a68ba1bf.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3450,
    diamondCost: 7200,
    requiredLevel: 1,
    description:
      'Obsidian cosmic starfield and 24K gold rotary minigun with a large transparent spherical receiver housing a crackling purple void-storm lightning singularity, six individually modelled steel barrels with floating purple rune rings, and a glowing purple ammo belt.',
  },
  {
    id: 'ultra_kord_leviathan_kraken',
    name: 'KORD — Leviathan Kraken Heavy Machine Gun [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#06283d',
    secondaryHex: '#b45309',
    accentHex: '#00ffcc',
    animated: true,
    targetWeaponId: 'kord',
    targetWeaponIds: ['kord'],
    targetWeaponLabel: 'KORD',
    previewImageUrl: '/assets/aistudio/21565d4e-2b15-4995-9c9c-65443a2a3b76_fd00ae85.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Abyssal-blue titanium and bronze heavy machine gun featuring a sculpted robotic sea-dragon head at the muzzle, bioluminescent teal tentacles coiling around the barrel and bipod, and a transparent box magazine housing a rotating teal whirlpool hydro-core.',
  },
  {
    id: 'ultra_m249_solar_valkyrie',
    name: 'M249 — Solar Hypernova Valkyrie LMG [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#fbbf24',
    accentHex: '#ff6b00',
    animated: true,
    targetWeaponId: 'm249',
    targetWeaponIds: ['m249'],
    targetWeaponLabel: 'M249',
    previewImageUrl: '/assets/aistudio/221fa50c-57f7-4aa5-9975-2e67dc042cc7_e1e5b35b.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Pearlescent white ceramic and 24K gold Valkyrie LMG with large sculpted golden feathered Valkyrie wings framing the receiver, a circular transparent receiver window housing a blazing golden sun with orbiting planetary rings, and a glowing solar ammo box.',
  },
  // 82. M60 — Infernal Behemoth Hellfire LMG
  {
    id: 'ultra_m60_infernal_behemoth',
    name: 'M60 — Infernal Behemoth Hellfire LMG [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#18110e',
    secondaryHex: '#fbbf24',
    accentHex: '#ff4500',
    animated: true,
    targetWeaponId: 'm60',
    targetWeaponIds: ['m60'],
    targetWeaponLabel: 'M60',
    previewImageUrl: '/assets/aistudio/1793878340468_58e373b6.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Cracked volcanic obsidian and 24K gold filigree heavy machine gun with a sculpted horned demon skull muzzle brake, transparent magma-boiler box magazine and feed tray, rotating brass clockwork gears, and thermal-red disintegrating belt links.',
  },
  // 83. RPK — Bloodmoon Shogun Oni LMG
  {
    id: 'ultra_rpk_bloodmoon_oni',
    name: 'RPK — Bloodmoon Shogun Oni LMG [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1c1018',
    secondaryHex: '#dc2626',
    accentHex: '#fbbf24',
    animated: true,
    targetWeaponId: 'rpk',
    targetWeaponIds: ['rpk'],
    targetWeaponLabel: 'RPK',
    previewImageUrl: '/assets/aistudio/1793878367086_57bee2e4.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Folded Damascus steel and crimson samurai armor squad automatic weapon featuring a sculpted 3D horned Oni demon mask over the receiver, a translucent crimson drum magazine with a spinning bloodmoon plasma vortex, and crackling red lightning arcs.',
  },
  // 84. G18 — Synthwave Cyber-Dragon Auto-Pistol
  {
    id: 'ultra_g18_synthwave_cyberdragon',
    name: 'G18 — Synthwave Cyber-Dragon Auto-Pistol [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#e2e8f0',
    secondaryHex: '#ff1493',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'g18',
    targetWeaponIds: ['g18'],
    targetWeaponLabel: 'G18',
    previewImageUrl: '/assets/aistudio/1793878389689_a6036c53.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Brushed chrome-silver titanium machine pistol with an articulated robotic cyber-dragon head enclosing the forward slide, three floating neon pink and cyan holographic muzzle rings, and an extended transparent magazine housing glowing magenta plasma coils.',
  },
  // 85. HAND-CANNON — Supernova Singularity Goliath
  {
    id: 'ultra_handcannon_supernova_goliath',
    name: 'HAND-CANNON — Supernova Singularity Goliath [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#0f172a',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'hand_cannon',
    targetWeaponIds: ['hand_cannon'],
    targetWeaponLabel: 'HAND-CANNON',
    previewImageUrl: '/assets/aistudio/1793878768774_7baf11c8.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Matte-black obsidian and 24K gold Baroque heavy magnum housing a spherical quartz chamber with a blazing cyan-and-gold star core, multi-axis atomic orbital rings, and a split dual-layer rail barrel crackling with cyan plasma.',
  },
  // 86. M1873 — Hellhound Brimstone Dual-Barrel
  {
    id: 'ultra_m1873_hellhound_brimstone',
    name: 'M1873 — Hellhound Brimstone Dual-Barrel [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#18110e',
    secondaryHex: '#fbbf24',
    accentHex: '#ff4500',
    animated: true,
    targetWeaponId: 'm1873',
    targetWeaponIds: ['m1873'],
    targetWeaponLabel: 'M1873',
    previewImageUrl: '/assets/aistudio/1793878424584_e3228765.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Charred volcanic obsidian and Victorian gold sawed-off double-barrel shotgun crowned with twin sculpted mechanical Hellhound wolf heads at the side-by-side muzzles and parallel quartz-glass lava conduits along the upper rib.',
  },
  // 87. M1917 — Chrono-Valkyrie Aether Revolver
  {
    id: 'ultra_m1917_chrono_valkyrie',
    name: 'M1917 — Chrono-Valkyrie Aether Revolver [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#f8fafc',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'm1917',
    targetWeaponIds: ['m1917'],
    targetWeaponLabel: 'M1917',
    previewImageUrl: '/assets/aistudio/1793878444289_5bfccf53.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Iridescent pearl-white ceramic and 24K gold revolver featuring sculpted golden angelic wings along the barrel shroud, a transparent crystal 6-round cylinder with cyan lightning cells, and an exposed golden chronometer gear train inside the crystal grip.',
  },
  // 88. M500 — Astral Leviathan Scoped Magnum
  {
    id: 'ultra_m500_astral_leviathan',
    name: 'M500 — Astral Leviathan Scoped Magnum [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#2e1065',
    secondaryHex: '#fbbf24',
    accentHex: '#a855f7',
    animated: true,
    targetWeaponId: 'm500',
    targetWeaponIds: ['m500'],
    targetWeaponLabel: 'M500',
    previewImageUrl: '/assets/aistudio/1793878467018_b6a4601e.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Deep-space violet crystal and 24K gold scoped hunting magnum wrapped by a fully sculpted golden Eastern astral dragon coiling around the barrel shroud and an unfluted crystal cylinder housing a rotating spiral galaxy vortex.',
  },
  // 89. MINI UZI — Raijin Overdrive Volt-Storm
  {
    id: 'ultra_miniuzi_raijin_overdrive',
    name: 'MINI UZI — Raijin Overdrive Volt-Storm [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#1e3a8a',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'mini_uzi',
    targetWeaponIds: ['mini_uzi'],
    targetWeaponLabel: 'MINI UZI',
    previewImageUrl: '/assets/aistudio/1793878493198_f1ad04cf.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Anodized cobalt-blue titanium and 24K gold machine pistol equipped with copper electromagnetic induction coils around the forward barrel nut, spinning Raijin thunder-drum reactor discs on the receiver flanks, and a translucent cyan battery magazine.',
  },
  // 90. M79 — Emerald Bio-Viper Thumper
  {
    id: 'ultra_m79_emerald_bioviper',
    name: 'M79 — Emerald Bio-Viper Thumper [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#064e3b',
    secondaryHex: '#fbbf24',
    accentHex: '#39ff14',
    animated: true,
    targetWeaponId: 'm79',
    targetWeaponIds: ['m79'],
    targetWeaponLabel: 'M79',
    previewImageUrl: '/assets/aistudio/1793878516341_2c847ebf.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Dark emerald reptilian scale armor and brushed gold break-action grenade launcher featuring a massive sculpted emerald pit-viper head with bared venom fangs around the 40mm bore and a transparent quartz barrel chamber filled with bubbling acid-venom plasma.',
  },
  // 91. MGL140 — Celestial Void-Star Rotary Launcher
  {
    id: 'ultra_mgl140_celestial_voidstar',
    name: 'MGL140 — Celestial Void-Star Rotary Launcher [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#3b0764',
    secondaryHex: '#fbbf24',
    accentHex: '#d946ef',
    animated: true,
    targetWeaponId: 'mgl140',
    targetWeaponIds: ['mgl140'],
    targetWeaponLabel: 'MGL140',
    previewImageUrl: '/assets/aistudio/1793878539375_38294cd3.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Cosmic-purple nebula crystal and 24K gold 6-shot rotary launcher with a transparent revolving drum housing six miniature black-hole singularities with swirling accretion disks and three floating neon-violet magic-rune rings around the barrel shroud.',
  },
  // 92. RGS50 — Omega Singularity Titan-Cannon
  {
    id: 'ultra_rgs50_omega_singularity',
    name: 'RGS50 — Omega Singularity Titan-Cannon [Ultra Legendary]',
    category: 'weapon_skin',
    rarity: 'ultra_legendary',
    primaryHex: '#090b10',
    secondaryHex: '#fbbf24',
    accentHex: '#00f5ff',
    animated: true,
    targetWeaponId: 'rgs50',
    targetWeaponIds: ['rgs50'],
    targetWeaponLabel: 'RGS50',
    previewImageUrl: '/assets/aistudio/1793879313817_663a6412.png',
    unlockRule: 'Ultra Legendary Vault: Developer Exclusive Preview',
    creditCost: 3400,
    diamondCost: 7000,
    requiredLevel: 1,
    description:
      'Flagship faceted obsidian crystal and royal-gold shoulder-mounted heavy launcher featuring a sculpted mechanical dragon-head launch shroud, floating neon-cyan shockwave rings, and a massive central spherical quartz chamber containing a collapsing black-hole singularity.',
  },
  {
    id: 'wrap_hypernova_plasma',
    name: 'Hypernova Plasma [Animated]',
    category: 'weapon_skin',
    rarity: 'mythic',
    primaryHex: '#ec4899',
    secondaryHex: '#312e81',
    accentHex: '#06b6d4',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 2600,
    diamondCost: 1000,
    requiredLevel: 4,
    description: 'Reactive astral indigo receiver with color-shifting Electric Cyan & Hyper-Magenta plasma veins.',
  },
  {
    id: 'wrap_emerald_viper',
    name: 'Emerald Bio-Viper [Animated]',
    category: 'weapon_skin',
    rarity: 'mythic',
    primaryHex: '#10b981',
    secondaryHex: '#064e3b',
    accentHex: '#a3e635',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 2400,
    diamondCost: 930,
    requiredLevel: 4,
    description: 'Venom-jade tactical scales with animated bioluminescent acid-lime plasma conduits.',
  },
  {
    id: 'wrap_dragonfire_magma',
    name: 'Dragonfire Magma [Animated]',
    category: 'weapon_skin',
    rarity: 'mythic',
    primaryHex: '#ef4444',
    secondaryHex: '#450a0a',
    accentHex: '#f97316',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 3000,
    diamondCost: 1150,
    requiredLevel: 5,
    description: 'Obsidian volcanic chassis infused with breathing molten crimson-orange magma chambers.',
  },
  {
    id: 'wrap_void_phantom',
    name: 'Abyssal Void Phantom [Animated]',
    category: 'weapon_skin',
    rarity: 'mythic',
    primaryHex: '#a855f7',
    secondaryHex: '#2e1065',
    accentHex: '#38bdf8',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 2700,
    diamondCost: 1050,
    requiredLevel: 5,
    description: 'Dark-matter stealth receiver with ultraviolet amethyst & astral ice-blue dimensional rift pulse.',
  },
  {
    id: 'wrap_frostbyte_zero',
    name: 'Cryo Frostbyte Zero [Animated]',
    category: 'weapon_skin',
    rarity: 'apex',
    primaryHex: '#38bdf8',
    secondaryHex: '#e0f2fe',
    accentHex: '#0284c7',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 2000,
    diamondCost: 780,
    requiredLevel: 3,
    description: 'Glacial arctic white titanium upper with sub-zero sapphire cryo-core shimmer.',
  },
  {
    id: 'wrap_bloodmoon_ronin',
    name: 'Bloodmoon Ronin [Animated]',
    category: 'weapon_skin',
    rarity: 'apex',
    primaryHex: '#dc2626',
    secondaryHex: '#f8fafc',
    accentHex: '#1e293b',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 2200,
    diamondCost: 850,
    requiredLevel: 4,
    description: 'Imperial crimson lacquer & pearl ivory chassis with forged Damascus steel barrel and ruby edge glow.',
  },
  {
    id: 'wrap_aurora_synth',
    name: 'Synthwave 1999 [Animated]',
    category: 'weapon_skin',
    rarity: 'mythic',
    primaryHex: '#14b8a6',
    secondaryHex: '#7c3aed',
    accentHex: '#f43f5e',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 2800,
    diamondCost: 1100,
    requiredLevel: 5,
    description: 'Nostalgic 1999 Neo-Cyberia teal, electric violet, and sunset coral reactive synthwave finish.',
  },
  {
    id: 'wrap_neon_pulse',
    name: 'Cobalt Ion Pulse [Animated]',
    category: 'weapon_skin',
    rarity: 'tactical',
    primaryHex: '#06b6d4',
    secondaryHex: '#1e3a8a',
    accentHex: '#22d3ee',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 900,
    diamondCost: 350,
    requiredLevel: 2,
    description: 'Deep cobalt tactical frame with pulsing cyan ion rails and nitride bolt assembly.',
  },
  {
    id: 'wrap_violet_ion',
    name: 'Nebula Amethyst [Animated]',
    category: 'weapon_skin',
    rarity: 'prototype',
    primaryHex: '#a855f7',
    secondaryHex: '#581c87',
    accentHex: '#e879f9',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 1200,
    diamondCost: 450,
    requiredLevel: 3,
    description: 'Experimental ultraviolet plasma coating for precision frames.',
  },
  {
    id: 'wrap_solar_gold',
    name: 'Imperial Sovereign [Animated]',
    category: 'weapon_skin',
    rarity: 'apex',
    primaryHex: '#10b981',
    secondaryHex: '#0f172a',
    accentHex: '#eab308',
    animated: true,
    archived: true,
    finishTier: 'archived_legacy',
    unlockRule: 'Archived Legacy Finish (Preserved for Existing Owners)',
    creditCost: 1800,
    diamondCost: 700,
    requiredLevel: 5,
    description: 'Royal onyx & emerald receiver accented with Championship Gold trim and jade luminescence.',
  },

  // Emblems
  {
    id: 'emblem_zero_core',
    name: 'Zero Core Hex',
    category: 'emblem',
    rarity: 'standard',
    primaryHex: '#06b6d4',
    accentHex: '#f8fafc',
    unlockRule: 'Default Operative Emblem',
    creditCost: 0,
    diamondCost: 0,
    currencyMode: 'both',
    requiredLevel: 1,
    description: 'Official Operation Zero tactical division insignia.',
  },
  {
    id: 'emblem_rail_vanguard',
    name: 'Rail Lance Marksman',
    category: 'emblem',
    rarity: 'tactical',
    primaryHex: '#f59e0b',
    accentHex: '#ffffff',
    unlockRule: '900 N-Coins or 350 Diamonds (or 5 Headshot Eliminations)',
    creditCost: 900,
    diamondCost: 350,
    currencyMode: 'both',
    requiredLevel: 2,
    description: 'Awarded to precision operatives who master long-range sightlines.',
  },
  {
    id: 'emblem_cyber_dragon',
    name: 'Neo-Cyberia Dragon Crest',
    category: 'emblem',
    rarity: 'mythic',
    primaryHex: '#f43f5e',
    accentHex: '#06b6d4',
    animated: true,
    unlockRule: 'Marketplace: 1,800 N-Coins or 700 Diamonds',
    creditCost: 1800,
    diamondCost: 700,
    currencyMode: 'both',
    requiredLevel: 3,
    description: 'Holographic 1999 syndicate dragon crest with twin neon fangs.',
  },

  // Banners
  {
    id: 'banner_neon_foundry',
    name: 'Sector 01: Neon Foundry',
    category: 'banner',
    rarity: 'standard',
    primaryHex: '#0f172a',
    accentHex: '#06b6d4',
    unlockRule: 'Default Callcard Banner',
    creditCost: 0,
    diamondCost: 0,
    currencyMode: 'both',
    requiredLevel: 1,
    description: 'Industrial smelting facility callcard backdrop.',
  },
  {
    id: 'banner_overdrive',
    name: 'Slide-Hop Overdrive',
    category: 'banner',
    rarity: 'prototype',
    primaryHex: '#3b0764',
    accentHex: '#ec4899',
    unlockRule: '1,200 N-Coins or 450 Diamonds (or 10 Slide-Hops)',
    creditCost: 1200,
    diamondCost: 450,
    currencyMode: 'both',
    requiredLevel: 2,
    description: 'High-velocity kinetic callcard for momentum specialists.',
  },
  {
    id: 'banner_cyberia_skyline',
    name: 'Neo-Cyberia 1999 Skyline',
    category: 'banner',
    rarity: 'mythic',
    primaryHex: '#0d9488',
    accentHex: '#f43f5e',
    animated: true,
    unlockRule: 'Marketplace: 1,800 N-Coins or 700 Diamonds',
    creditCost: 1800,
    diamondCost: 700,
    currencyMode: 'both',
    requiredLevel: 3,
    description: 'Animated synthwave metropolis callcard banner.',
  },
];

// OPERATION ZERO — PHASE B CANONICAL PRICING NORMALIZATION:
// 1. Factory Finish (`wrap_factory_slate`) remains FREE/default (`finishTier: 'factory'`).
// 2. Every purchasable Special weapon finish (`ultra_*`) costs 6,000–10,000 Diamonds ONLY (`currencyMode: 'diamonds'`, `creditCost: 0`).
// 3. Existing player ownership of archived legacy generic wraps is preserved untouched.
for (const item of COSMETIC_CATALOG) {
  if (item.category === 'weapon_skin') {
    if (item.id === 'wrap_factory_slate') {
      item.finishTier = 'factory';
      item.creditCost = 0;
      item.diamondCost = 0;
      item.currencyMode = 'both';
    } else if (item.rarity === 'ultra_legendary') {
      const weaponCat = item.targetWeaponId ? WEAPONS[item.targetWeaponId]?.category : undefined;
      const diamondPrice = computeDefaultSpecialSkinDiamondPrice(
        item.targetWeaponId || item.id,
        weaponCat
      );
      item.finishTier = 'special';
      item.creditCost = 0;
      item.diamondCost = diamondPrice;
      item.currencyMode = 'diamonds';
      item.unlockRule = `Special Weapon Finish · ${diamondPrice.toLocaleString()} Diamonds ONLY`;
    } else {
      item.finishTier = 'archived_legacy';
    }
  }
}

export interface ChallengeState {
  id: string;
  title: string;
  description: string;
  category: 'daily' | 'career';
  progress: number;
  target: number;
  completed: boolean;
  rewardXp: number;
  rewardCredits: number;
  rewardCosmeticId?: string;
}

export interface MatchHistoryRecord {
  id: string;
  timestamp: number;
  mode: GameMode;
  mapName: string;
  result: 'VICTORY' | 'COMPLETED';
  kills: number;
  deaths: number;
  headshots: number;
  accuracyPct: number;
  score: number;
}

export interface PlayerProfileData {
  version: number;
  xp: number;
  level: number;
  credits: number;
  diamonds: number;
  totalMatches: number;
  wins: number;
  eliminations: number;
  deaths: number;
  headshots: number;
  shotsFired: number;
  shotsHit: number;
  highestStreak: number;
  slideHops: number;
  timePlayedSec: number;
  weaponKills: Partial<Record<WeaponId, number>> &
    Record<'assault_rifle' | 'smg' | 'sniper_rifle' | 'shotgun', number>;
  modePlays: Record<GameMode, number>;
  unlockedCosmetics: string[];
  equipped: {
    character_skin: string;
    weapon_skin: string;
    emblem: string;
    banner: string;
  };
  weaponSkinsByWeapon?: Record<string, string>;
  claimedBundles?: string[];
  founders100Claimed?: boolean;
  founderNumber?: number;
  badges?: string[];
  entitlements?: AccountEntitlements;
  dailyResetDateUtc: string;
  challenges: ChallengeState[];
  recentMatches: MatchHistoryRecord[];
}

export interface AccountEntitlements {
  unlimitedCoins: boolean;
  unlimitedDiamonds: boolean;
  fullInventoryUnlock: boolean;
  unlimitedCoinsExpiresAtMs?: number;
  unlimitedDiamondsExpiresAtMs?: number;
  fullInventoryExpiresAtMs?: number;
}

export const STARTER_UNLOCKED_COSMETIC_IDS: readonly string[] = [
  'char_vanguard_default',
  'char_kuro_oni_omega',
  'wrap_factory_slate',
  'emblem_zero_core',
  'banner_neon_foundry',
];

const PROFILE_STORAGE_KEY = 'operation_zero_profile_v1';

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function createInitialChallenges(): ChallengeState[] {
  return [
    {
      id: 'daily_elims_10',
      title: 'Arena Sweeper',
      description: 'Score 10 confirmed eliminations in any mode.',
      category: 'daily',
      progress: 0,
      target: 10,
      completed: false,
      rewardXp: 350,
      rewardCredits: 150,
    },
    {
      id: 'daily_headshots_3',
      title: 'Cranial Calibration',
      description: 'Achieve 3 headshot eliminations.',
      category: 'daily',
      progress: 0,
      target: 3,
      completed: false,
      rewardXp: 400,
      rewardCredits: 175,
      rewardCosmeticId: 'emblem_rail_vanguard',
    },
    {
      id: 'daily_smg_5',
      title: 'Close-Quarters Vector',
      description: 'Eliminate 5 targets using the K9 Vector SMG.',
      category: 'daily',
      progress: 0,
      target: 5,
      completed: false,
      rewardXp: 300,
      rewardCredits: 125,
    },
    {
      id: 'daily_slidehops_8',
      title: 'Kinetic Momentum',
      description: 'Perform 8 slide-hops in active combat or training.',
      category: 'daily',
      progress: 0,
      target: 8,
      completed: false,
      rewardXp: 250,
      rewardCredits: 120,
      rewardCosmeticId: 'banner_overdrive',
    },
    {
      id: 'career_matches_4',
      title: 'Tour of Duty',
      description: 'Complete 4 full matches or training deployments.',
      category: 'career',
      progress: 0,
      target: 4,
      completed: false,
      rewardXp: 600,
      rewardCredits: 250,
    },
    {
      id: 'career_elims_15',
      title: 'Apex Lethality',
      description: 'Reach 15 career eliminations across all modes.',
      category: 'career',
      progress: 0,
      target: 15,
      completed: false,
      rewardXp: 800,
      rewardCredits: 350,
      rewardCosmeticId: 'char_crimson_apex',
    },
  ];
}

export function createDefaultProfile(): PlayerProfileData {
  return {
    version: 1,
    xp: 0,
    level: 1,
    credits: 0,
    diamonds: 0,
    totalMatches: 0,
    wins: 0,
    eliminations: 0,
    deaths: 0,
    headshots: 0,
    shotsFired: 0,
    shotsHit: 0,
    highestStreak: 0,
    slideHops: 0,
    timePlayedSec: 0,
    weaponKills: {
      assault_rifle: 0,
      smg: 0,
      sniper_rifle: 0,
      shotgun: 0,
    },
    modePlays: {
      [GameMode.FFA]: 0,
      [GameMode.TDM]: 0,
      [GameMode.GUN_GAME]: 0,
      [GameMode.HARDPOINT]: 0,
      [GameMode.SNIPER_ARENA]: 0,
      [GameMode.SHOTGUN_ARENA]: 0,
      [GameMode.TRAINING]: 0,
    },
    unlockedCosmetics: [...STARTER_UNLOCKED_COSMETIC_IDS],
    equipped: {
      character_skin: 'char_vanguard_default',
      weapon_skin: 'wrap_factory_slate',
      emblem: 'emblem_zero_core',
      banner: 'banner_neon_foundry',
    },
    weaponSkinsByWeapon: {},
    claimedBundles: [],
    dailyResetDateUtc: getUtcDateKey(),
    challenges: createInitialChallenges(),
    recentMatches: [],
  };
}

export class ProgressionManager {
  public static readonly XP_PER_LEVEL_V1 = 500;
  public static readonly XP_PER_LEVEL_V2 = 10000; // 20x harder progression curve (Section 13)

  public static computeLevelFromXp(
    xp: number,
    curveVersion: 1 | 2 = 2,
    baselineLevel = 1
  ): number {
    const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
    const step = curveVersion === 1 ? this.XP_PER_LEVEL_V1 : this.XP_PER_LEVEL_V2;
    const computed = Math.max(1, Math.floor(safeXp / step) + 1);
    return Math.max(1, Math.floor(baselineLevel || 1), computed);
  }

  public static getXpProgressForLevel(
    xp: number,
    level?: number,
    curveVersion: 1 | 2 = 2
  ): {
    currentLevel: number;
    nextLevel: number;
    xpIntoLevel: number;
    xpRequiredForNextLevel: number;
    progressPct: number;
  } {
    const step = curveVersion === 1 ? this.XP_PER_LEVEL_V1 : this.XP_PER_LEVEL_V2;
    const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
    const curLevel = Math.max(1, level ?? this.computeLevelFromXp(safeXp, curveVersion));
    const xpIntoLevel = safeXp % step;
    return {
      currentLevel: curLevel,
      nextLevel: curLevel + 1,
      xpIntoLevel,
      xpRequiredForNextLevel: step,
      progressPct: Math.min(100, Math.max(0, Math.round((xpIntoLevel / step) * 100))),
    };
  }

  public static load(): PlayerProfileData {
    try {
      if (typeof window === 'undefined' || !window.localStorage) {
        return createDefaultProfile();
      }
      const raw = window.localStorage.getItem(PROFILE_STORAGE_KEY);
      if (!raw) return createDefaultProfile();
      const parsed = JSON.parse(raw) as Partial<PlayerProfileData>;
      const base = createDefaultProfile();
      const mergedUnlocked = Array.from(
        new Set([...base.unlockedCosmetics, ...(parsed.unlockedCosmetics || [])])
      );
      const preservedLevel = Math.max(1, Number(parsed.level) || 1);
      const merged: PlayerProfileData = {
        ...base,
        ...parsed,
        version: 2,
        level: this.computeLevelFromXp(Number(parsed.xp) || 0, 2, preservedLevel),
        diamonds: typeof parsed.diamonds === 'number' ? parsed.diamonds : base.diamonds,
        unlockedCosmetics: mergedUnlocked,
        claimedBundles: Array.isArray(parsed.claimedBundles) ? parsed.claimedBundles : [],
        weaponKills: { ...base.weaponKills, ...(parsed.weaponKills || {}) },
        modePlays: { ...base.modePlays, ...(parsed.modePlays || {}) },
        equipped: { ...base.equipped, ...(parsed.equipped || {}) },
        weaponSkinsByWeapon: {
          ...(base.weaponSkinsByWeapon || {}),
          ...(parsed.weaponSkinsByWeapon || {}),
        },
        challenges: Array.isArray(parsed.challenges) ? parsed.challenges : base.challenges,
        recentMatches: Array.isArray(parsed.recentMatches) ? parsed.recentMatches : [],
      };

      // Check UTC daily reset for daily challenges without wiping career challenges
      const todayKey = getUtcDateKey();
      if (merged.dailyResetDateUtc !== todayKey) {
        merged.dailyResetDateUtc = todayKey;
        const freshDailies = createInitialChallenges().filter((c) => c.category === 'daily');
        const careerExisting = merged.challenges.filter((c) => c.category === 'career');
        merged.challenges = [...freshDailies, ...careerExisting];
      }

      return merged;
    } catch {
      return createDefaultProfile();
    }
  }

  public static save(profile: PlayerProfileData): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
      }
    } catch {
      // Ignore storage error
    }
  }

  public static enforceGuestStandardEntitlements(profile: PlayerProfileData): PlayerProfileData {
    const next = structuredClone(profile);
    next.entitlements = {
      unlimitedCoins: false,
      unlimitedDiamonds: false,
      fullInventoryUnlock: false,
    };
    const ultraSet = new Set(
      COSMETIC_CATALOG.filter((c) => c.rarity === 'ultra_legendary').map((c) => c.id)
    );
    next.unlockedCosmetics = Array.from(
      new Set([
        ...STARTER_UNLOCKED_COSMETIC_IDS,
        ...(next.unlockedCosmetics || []).filter((id) => !ultraSet.has(id)),
      ])
    );
    const cleanedMap: Record<string, string> = {};
    for (const [wId, sId] of Object.entries(next.weaponSkinsByWeapon || {})) {
      if (next.unlockedCosmetics.includes(sId)) {
        cleanedMap[wId] = sId;
      }
    }
    next.weaponSkinsByWeapon = cleanedMap;
    if (!next.unlockedCosmetics.includes(next.equipped.weapon_skin)) {
      next.equipped.weapon_skin = 'wrap_factory_slate';
    }
    if (!next.unlockedCosmetics.includes(next.equipped.character_skin)) {
      next.equipped.character_skin = 'char_vanguard_default';
    }
    this.save(next);
    return next;
  }

  public static syncFromServerWallet(
    profile: PlayerProfileData,
    wallet: {
      credits: number;
      diamonds: number;
      xp: number;
      level: number;
      unlockedCosmetics: string[];
      equipped: PlayerProfileData['equipped'];
      weaponSkinsByWeapon: Record<string, string>;
      claimedBundles: string[];
      founders100Claimed?: boolean;
      founderNumber?: number;
      badges?: string[];
      entitlements?: AccountEntitlements;
    }
  ): PlayerProfileData {
    const next = structuredClone(profile);
    next.credits = wallet.credits;
    next.diamonds = wallet.diamonds;
    next.xp = Math.max(next.xp, wallet.xp);
    next.level = Math.max(next.level, wallet.level);
    if (typeof wallet.founders100Claimed === 'boolean') {
      next.founders100Claimed = wallet.founders100Claimed;
    }
    if (typeof wallet.founderNumber === 'number') {
      next.founderNumber = wallet.founderNumber;
    }
    if (Array.isArray(wallet.badges)) {
      next.badges = Array.from(new Set(wallet.badges));
    }
    if (wallet.entitlements) {
      next.entitlements = { ...wallet.entitlements };
    }
    const hasFullInventory = Boolean(wallet.entitlements?.fullInventoryUnlock);
    if (hasFullInventory) {
      next.unlockedCosmetics = Array.from(
        new Set([
          ...COSMETIC_CATALOG.map((c) => c.id),
          ...(wallet.unlockedCosmetics || []),
        ])
      );
      const base = createDefaultProfile();
      next.weaponSkinsByWeapon = {
        ...(base.weaponSkinsByWeapon || {}),
        ...(wallet.weaponSkinsByWeapon || {}),
      };
    } else {
      // Authoritative server wallet unlocks only (Guests/Basic players do NOT automatically inherit all 92 Ultra Legendary skins)
      next.unlockedCosmetics = Array.from(
        new Set([...STARTER_UNLOCKED_COSMETIC_IDS, ...(wallet.unlockedCosmetics || [])])
      );
      const validSkinsMap: Record<string, string> = {};
      for (const [wId, sId] of Object.entries(wallet.weaponSkinsByWeapon || {})) {
        if (next.unlockedCosmetics.includes(sId)) {
          validSkinsMap[wId] = sId;
        }
      }
      next.weaponSkinsByWeapon = validSkinsMap;
    }
    next.equipped = { ...next.equipped, ...(wallet.equipped || {}) };
    if (!next.unlockedCosmetics.includes(next.equipped.weapon_skin)) {
      next.equipped.weapon_skin = 'wrap_factory_slate';
    }
    next.claimedBundles = Array.from(
      new Set([...(next.claimedBundles || []), ...(wallet.claimedBundles || [])])
    );
    this.syncLevelUnlocks(next);
    this.save(next);
    return next;
  }

  public static resetCareer(): PlayerProfileData {
    const fresh = createDefaultProfile();
    this.save(fresh);
    return fresh;
  }

  private static advanceChallenge(
    profile: PlayerProfileData,
    challengeId: string,
    delta: number
  ): void {
    const ch = profile.challenges.find((c) => c.id === challengeId);
    if (!ch || ch.completed || delta <= 0) return;

    ch.progress = Math.min(ch.target, ch.progress + delta);
    if (ch.progress >= ch.target) {
      ch.completed = true;
      profile.xp += ch.rewardXp;
      // Currency balances are strictly server-authoritative — never mint local Coins/Diamonds here.
      if (
        ch.rewardCosmeticId &&
        !profile.unlockedCosmetics.includes(ch.rewardCosmeticId)
      ) {
        profile.unlockedCosmetics.push(ch.rewardCosmeticId);
      }
    }
  }

  private static syncLevelUnlocks(profile: PlayerProfileData): void {
    profile.level = this.computeLevelFromXp(profile.xp, 2, profile.level);
    for (const item of COSMETIC_CATALOG) {
      // Only genuinely free items (0 N-Coins AND 0 Diamonds, not Special Diamond-only skins) auto-unlock by level
      if (
        item.creditCost === 0 &&
        (item.diamondCost ?? 0) === 0 &&
        item.rarity !== 'ultra_legendary' &&
        profile.level >= item.requiredLevel &&
        !profile.unlockedCosmetics.includes(item.id)
      ) {
        profile.unlockedCosmetics.push(item.id);
      }
    }
  }

  public static recordElimination(
    profile: PlayerProfileData,
    weaponId: WeaponId,
    isHeadshot: boolean,
    currentLifeStreak: number
  ): PlayerProfileData {
    const next = structuredClone(profile);
    next.eliminations += 1;
    next.xp += isHeadshot ? 65 : 45;
    // PHASE A SERVER-AUTHORITATIVE ECONOMY:
    // N-Coins and Diamonds are NEVER minted locally on client eliminations.
    // All combat currency rewards are validated and credited strictly by server/EconomyManager.ts.
    next.weaponKills[weaponId] = (next.weaponKills[weaponId] || 0) + 1;
    if (isHeadshot) {
      next.headshots += 1;
    }
    if (currentLifeStreak > next.highestStreak) {
      next.highestStreak = currentLifeStreak;
    }

    this.advanceChallenge(next, 'daily_elims_10', 1);
    this.advanceChallenge(next, 'career_elims_15', 1);
    if (isHeadshot) {
      this.advanceChallenge(next, 'daily_headshots_3', 1);
    }
    if (weaponId === 'smg') {
      this.advanceChallenge(next, 'daily_smg_5', 1);
    }

    this.syncLevelUnlocks(next);
    this.save(next);
    return next;
  }

  public static recordShot(
    profile: PlayerProfileData,
    hitConfirmed: boolean
  ): PlayerProfileData {
    const next = structuredClone(profile);
    next.shotsFired += 1;
    if (hitConfirmed) {
      next.shotsHit += 1;
    }
    this.save(next);
    return next;
  }

  /**
   * Batches multiple fired/hit shots into a single profile update & storage flush,
   * eliminating per-bullet structuredClone + synchronous localStorage stalls during automatic fire.
   */
  public static recordShotsBatch(
    profile: PlayerProfileData,
    shotsFiredDelta: number,
    shotsHitDelta: number
  ): PlayerProfileData {
    const fired = Math.max(0, Math.floor(shotsFiredDelta));
    const hits = Math.max(0, Math.floor(shotsHitDelta));
    if (fired === 0 && hits === 0) return profile;
    const next = structuredClone(profile);
    next.shotsFired += fired;
    next.shotsHit += hits;
    this.save(next);
    return next;
  }

  public static recordSlideHop(profile: PlayerProfileData): PlayerProfileData {
    const next = structuredClone(profile);
    next.slideHops += 1;
    next.xp += 10;
    this.advanceChallenge(next, 'daily_slidehops_8', 1);
    this.syncLevelUnlocks(next);
    this.save(next);
    return next;
  }

  public static recordMatchEnd(
    profile: PlayerProfileData,
    opts: {
      mode: GameMode;
      mapName: string;
      won: boolean;
      kills: number;
      deaths: number;
      headshots: number;
      shotsFired: number;
      shotsHit: number;
      score: number;
      durationSec: number;
    }
  ): PlayerProfileData {
    const next = structuredClone(profile);
    next.totalMatches += 1;
    if (opts.won) next.wins += 1;
    next.deaths += opts.deaths;
    next.timePlayedSec += Math.max(1, Math.round(opts.durationSec));
    next.modePlays[opts.mode] = (next.modePlays[opts.mode] || 0) + 1;
    next.xp += opts.won ? 200 : 110;
    // Currency is strictly server-authoritative — never mint local match-end Coins or Diamonds.

    const accuracyPct =
      opts.shotsFired > 0 ? Math.round((opts.shotsHit / opts.shotsFired) * 100) : 100;

    next.recentMatches = [
      {
        id: `match_${Date.now()}`,
        timestamp: Date.now(),
        mode: opts.mode,
        mapName: opts.mapName,
        result: (opts.won ? 'VICTORY' : 'COMPLETED') as 'VICTORY' | 'COMPLETED',
        kills: opts.kills,
        deaths: opts.deaths,
        headshots: opts.headshots,
        accuracyPct,
        score: opts.score,
      },
      ...next.recentMatches,
    ].slice(0, 12);

    this.advanceChallenge(next, 'career_matches_4', 1);
    this.syncLevelUnlocks(next);
    this.save(next);
    return next;
  }

  public static isSkinCompatibleWithWeapon(
    skinId: string | undefined | null,
    weaponId: string | undefined | null
  ): boolean {
    if (!skinId || skinId === 'wrap_factory_slate') return true;
    const item = COSMETIC_CATALOG.find((c) => c.id === skinId);
    if (!item) return true;
    if (!item.targetWeaponId) return true;
    if (!weaponId) return false;
    return item.targetWeaponId === weaponId;
  }

  public static getCompatibleWeaponSkins(weaponId: string): CosmeticItem[] {
    return COSMETIC_CATALOG.filter(
      (c) =>
        c.category === 'weapon_skin' &&
        (!c.targetWeaponId || c.targetWeaponId === weaponId)
    );
  }

  public static getEffectiveSkinForWeapon(
    profile: PlayerProfileData,
    weaponId: string
  ): string {
    const perWep = profile.weaponSkinsByWeapon?.[weaponId];
    if (perWep && this.isSkinCompatibleWithWeapon(perWep, weaponId)) {
      return perWep;
    }
    const globalFallback = profile.equipped?.weapon_skin;
    if (globalFallback && this.isSkinCompatibleWithWeapon(globalFallback, weaponId)) {
      return globalFallback;
    }
    return 'wrap_factory_slate';
  }

  public static equipWeaponSkinForWeapon(
    profile: PlayerProfileData,
    weaponId: string,
    skinId: string
  ): PlayerProfileData {
    const next = structuredClone(profile);
    if (!next.weaponSkinsByWeapon) {
      next.weaponSkinsByWeapon = {};
    }
    const effective =
      !skinId || !this.isSkinCompatibleWithWeapon(skinId, weaponId)
        ? 'wrap_factory_slate'
        : skinId;
    next.weaponSkinsByWeapon[weaponId] = effective;
    const item = COSMETIC_CATALOG.find((c) => c.id === effective);
    if (!item?.targetWeaponId) {
      next.equipped.weapon_skin = effective;
    }
    this.save(next);
    return next;
  }

  public static unlockAndEquipAllUltraLegendaries(
    profile: PlayerProfileData
  ): PlayerProfileData {
    const next = structuredClone(profile);
    if (!next.weaponSkinsByWeapon) {
      next.weaponSkinsByWeapon = {};
    }
    const ultraItems = COSMETIC_CATALOG.filter((c) => c.rarity === 'ultra_legendary');
    for (const item of ultraItems) {
      if (!next.unlockedCosmetics.includes(item.id)) {
        next.unlockedCosmetics.push(item.id);
      }
      if (item.targetWeaponId) {
        next.weaponSkinsByWeapon[item.targetWeaponId] = item.id;
      }
    }
    this.save(next);
    return next;
  }

  public static unlockOrEquipCosmetic(
    profile: PlayerProfileData,
    cosmeticId: string,
    currency: 'coins' | 'diamonds' = 'coins',
    targetWeaponId?: string
  ): {
    profile: PlayerProfileData;
    status: 'equipped' | 'unlocked_and_equipped' | 'insufficient_funds';
  } {
    const item = COSMETIC_CATALOG.find((c) => c.id === cosmeticId);
    if (!item) return { profile, status: 'insufficient_funds' };

    const next = structuredClone(profile);
    if (!next.weaponSkinsByWeapon) {
      next.weaponSkinsByWeapon = {};
    }
    if (typeof next.diamonds !== 'number') {
      next.diamonds = 0;
    }

    const applyWeaponSkinMapping = () => {
      if (item.category !== 'weapon_skin') return;
      if (item.targetWeaponId) {
        next.weaponSkinsByWeapon![item.targetWeaponId] = cosmeticId;
      } else if (targetWeaponId) {
        next.weaponSkinsByWeapon![targetWeaponId] = cosmeticId;
        next.equipped.weapon_skin = cosmeticId;
      } else {
        next.equipped.weapon_skin = cosmeticId;
      }
    };

    if (next.unlockedCosmetics.includes(cosmeticId)) {
      if (item.category !== 'weapon_skin') {
        next.equipped[item.category] = cosmeticId;
      }
      applyWeaponSkinMapping();
      this.save(next);
      return { profile: next, status: 'equipped' };
    }

    // PHASE B: Special (Ultra Legendary) weapon skins are DIAMONDS ONLY (6,000–10,000 Diamonds)
    if (item.category === 'weapon_skin' && item.rarity === 'ultra_legendary') {
      if (currency !== 'diamonds') {
        return { profile, status: 'insufficient_funds' };
      }
      const dCost = Math.max(6000, Math.min(10000, item.diamondCost || 6000));
      if (next.diamonds >= dCost) {
        next.diamonds -= dCost;
        next.unlockedCosmetics.push(cosmeticId);
        applyWeaponSkinMapping();
        this.save(next);
        return { profile: next, status: 'unlocked_and_equipped' };
      }
      return { profile, status: 'insufficient_funds' };
    }

    if (currency === 'diamonds') {
      const dCost =
        item.diamondCost > 0 ? item.diamondCost : computeEquivalentDiamondPrice(item.creditCost);
      if (next.diamonds >= dCost) {
        next.diamonds -= dCost;
        next.unlockedCosmetics.push(cosmeticId);
        if (item.category !== 'weapon_skin') {
          next.equipped[item.category] = cosmeticId;
        }
        applyWeaponSkinMapping();
        this.save(next);
        return { profile: next, status: 'unlocked_and_equipped' };
      }
      return { profile, status: 'insufficient_funds' };
    }

    // Strict check: only genuinely free items (0 N-Coins AND 0 Diamonds) unlock by level
    if (item.creditCost === 0 && (item.diamondCost ?? 0) === 0 && next.level >= item.requiredLevel) {
      next.unlockedCosmetics.push(cosmeticId);
      if (item.category !== 'weapon_skin') {
        next.equipped[item.category] = cosmeticId;
      }
      applyWeaponSkinMapping();
      this.save(next);
      return { profile: next, status: 'unlocked_and_equipped' };
    }

    if (item.creditCost > 0 && next.credits >= item.creditCost) {
      next.credits -= item.creditCost;
      next.unlockedCosmetics.push(cosmeticId);
      if (item.category !== 'weapon_skin') {
        next.equipped[item.category] = cosmeticId;
      }
      applyWeaponSkinMapping();
      this.save(next);
      return { profile: next, status: 'unlocked_and_equipped' };
    }

    return { profile, status: 'insufficient_funds' };
  }

  public static purchaseSupplyBundle(
    profile: PlayerProfileData,
    bundleId: string
  ): {
    profile: PlayerProfileData;
    status: 'purchased' | 'insufficient_funds' | 'already_claimed';
  } {
    const bundle = MARKETPLACE_SUPPLY_BUNDLES.find((b) => b.id === bundleId);
    if (!bundle) return { profile, status: 'insufficient_funds' };

    const next = structuredClone(profile);
    if (typeof next.diamonds !== 'number') {
      next.diamonds = 0;
    }
    if (!Array.isArray(next.claimedBundles)) {
      next.claimedBundles = [];
    }

    if (bundle.oneTimeOnly && next.claimedBundles.includes(bundle.id)) {
      return { profile, status: 'already_claimed' };
    }

    if (bundle.costType === 'diamonds') {
      if (next.diamonds < bundle.costAmount) {
        return { profile, status: 'insufficient_funds' };
      }
      next.diamonds -= bundle.costAmount;
    } else {
      if (next.credits < bundle.costAmount) {
        return { profile, status: 'insufficient_funds' };
      }
      next.credits -= bundle.costAmount;
    }

    next.credits += bundle.rewardCoins;
    next.diamonds += bundle.rewardDiamonds;
    next.xp += bundle.rewardXp;
    if (bundle.oneTimeOnly && !next.claimedBundles.includes(bundle.id)) {
      next.claimedBundles.push(bundle.id);
    }

    for (const cid of [bundle.bonusCosmeticId, bundle.bonusSecondaryCosmeticId]) {
      if (cid) {
        if (!next.unlockedCosmetics.includes(cid)) {
          next.unlockedCosmetics.push(cid);
        }
        const bonusItem = COSMETIC_CATALOG.find((c) => c.id === cid);
        if (bonusItem) {
          next.equipped[bonusItem.category] = bonusItem.id;
        }
      }
    }

    this.syncLevelUnlocks(next);
    this.save(next);
    return { profile: next, status: 'purchased' };
  }
}

