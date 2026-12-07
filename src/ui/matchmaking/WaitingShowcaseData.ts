import { ALL_WEAPONS_LIST, type WeaponDefinition } from '../../../shared/weapons';
import {
  LIVE_MATCHMAKING_MODES,
  MATCHMAKING_MAP_PROFILES,
  MATCHMAKING_MODE_CONFIGS,
} from '../../../shared/matchmaking';
import { GameMode } from '../../../shared/constants';
import { COSMETIC_CATALOG } from '../../progression/ProgressionManager';
import type { ActiveInputScheme } from '../../input/InputManager';

export type WaitingShowcaseSlideKind =
  | 'controls_pc'
  | 'controls_controller'
  | 'controls_mobile'
  | 'operators'
  | 'weapons'
  | 'map_neon_foundry'
  | 'map_dustline_outpost'
  | 'map_skyport_terminal'
  | 'map_cyberia_1999'
  | 'movement'
  | 'modes'
  | 'tactics'
  | 'progression'
  | 'social'
  | 'party'
  | 'gunsmith'
  | 'training'
  | 'server_fairplay'
  | 'smart_queue';

export interface WaitingShowcaseSlideDef {
  index: number; // 1..19
  id: WaitingShowcaseSlideKind;
  category: 'CONTROLS' | 'OPERATORS' | 'ARSENAL' | 'ARENA INTEL' | 'SYSTEMS' | 'MULTIPLAYER';
  title: string;
  subtitle: string;
  accentHex: string;
  durationMs: number;
  mapId?: string;
}

/**
 * Complete 19-Segment Data-Driven Waiting Showcase Registry.
 * Strictly grounded in real OPERATION ZERO game mechanics, maps, weapons, operators, and systems.
 */
export const WAITING_SHOWCASE_SLIDES: WaitingShowcaseSlideDef[] = [
  {
    index: 1,
    id: 'controls_pc',
    category: 'CONTROLS',
    title: 'PC KEYBOARD & MOUSE TACTICAL BINDINGS',
    subtitle: 'Synchronized live with your active keybind profile',
    accentHex: '#22d3ee',
    durationMs: 6500,
  },
  {
    index: 2,
    id: 'controls_controller',
    category: 'CONTROLS',
    title: 'CONTROLLER HARDWARE LAYOUT',
    subtitle: 'Xbox, PlayStation, Nintendo & Cosmic Byte Lumora mappings',
    accentHex: '#38bdf8',
    durationMs: 6000,
  },
  {
    index: 3,
    id: 'controls_mobile',
    category: 'CONTROLS',
    title: 'MOBILE TOUCH HUD ARCHITECTURE',
    subtitle: 'Synced to your saved touchscreen button coordinates',
    accentHex: '#06b6d4',
    durationMs: 6000,
  },
  {
    index: 4,
    id: 'operators',
    category: 'OPERATORS',
    title: 'SEVEN TACTICAL OPERATOR SUITS',
    subtitle: 'Individual first-person arm rigs, armor plates & combat identities',
    accentHex: '#a855f7',
    durationMs: 6500,
  },
  {
    index: 5,
    id: 'weapons',
    category: 'ARSENAL',
    title: `${ALL_WEAPONS_LIST.length}-WEAPON BALLISTIC ARSENAL`,
    subtitle: 'Factory finishes & Ultra Legendary skins across every firearm class',
    accentHex: '#f59e0b',
    durationMs: 6500,
  },
  {
    index: 6,
    id: 'map_neon_foundry',
    category: 'ARENA INTEL',
    title: MATCHMAKING_MAP_PROFILES.neon_foundry.name,
    subtitle: MATCHMAKING_MAP_PROFILES.neon_foundry.subtitle,
    accentHex: '#22d3ee',
    durationMs: 6000,
    mapId: 'neon_foundry',
  },
  {
    index: 7,
    id: 'map_dustline_outpost',
    category: 'ARENA INTEL',
    title: MATCHMAKING_MAP_PROFILES.dustline_outpost.name,
    subtitle: MATCHMAKING_MAP_PROFILES.dustline_outpost.subtitle,
    accentHex: '#f59e0b',
    durationMs: 6000,
    mapId: 'dustline_outpost',
  },
  {
    index: 8,
    id: 'map_skyport_terminal',
    category: 'ARENA INTEL',
    title: MATCHMAKING_MAP_PROFILES.skyport_terminal.name,
    subtitle: MATCHMAKING_MAP_PROFILES.skyport_terminal.subtitle,
    accentHex: '#38bdf8',
    durationMs: 6000,
    mapId: 'skyport_terminal',
  },
  {
    index: 9,
    id: 'map_cyberia_1999',
    category: 'ARENA INTEL',
    title: MATCHMAKING_MAP_PROFILES.cyberia_1999.name,
    subtitle: 'Megacity Expansion Briefing · Construction Status',
    accentHex: '#c084fc',
    durationMs: 6000,
    mapId: 'cyberia_1999',
  },
  {
    index: 10,
    id: 'movement',
    category: 'SYSTEMS',
    title: 'MOVEMENT & SLIDE-HOP MECHANICS',
    subtitle: 'Momentum preservation, crouch-duct clearance & rapid peek angles',
    accentHex: '#22d3ee',
    durationMs: 6000,
  },
  {
    index: 11,
    id: 'modes',
    category: 'MULTIPLAYER',
    title: 'LIVE COMBAT GAME MODES',
    subtitle: `${LIVE_MATCHMAKING_MODES.length} live human PvP modes + dedicated Practice & Training`,
    accentHex: '#10b981',
    durationMs: 6500,
  },
  {
    index: 12,
    id: 'tactics',
    category: 'ARENA INTEL',
    title: 'TACTICAL MAP INTELLIGENCE',
    subtitle: 'Verified sightlines, elevation control & rotation timings',
    accentHex: '#facc15',
    durationMs: 6000,
  },
  {
    index: 13,
    id: 'progression',
    category: 'SYSTEMS',
    title: 'CAREER PROGRESSION & ECONOMY',
    subtitle: 'Authoritative post-match XP, Career Levels, Missions, N-Coins & Diamonds',
    accentHex: '#fbbf24',
    durationMs: 6000,
  },
  {
    index: 14,
    id: 'social',
    category: 'MULTIPLAYER',
    title: 'SOCIAL & OPERATIVE NETWORK',
    subtitle: 'Find Operatives, Friend Requests, Direct Messages & Live Presence',
    accentHex: '#38bdf8',
    durationMs: 5500,
  },
  {
    index: 15,
    id: 'party',
    category: 'MULTIPLAYER',
    title: 'SYNCHRONIZED PARTY & SQUAD SYSTEM',
    subtitle: 'Shared matchmaking tickets, 4v4 squad formation & custom rooms up to 8',
    accentHex: '#818cf8',
    durationMs: 6000,
  },
  {
    index: 16,
    id: 'gunsmith',
    category: 'ARSENAL',
    title: 'GUNSMITH & LOADOUT SLOTS S1–S4',
    subtitle: 'Calibrated optics, barrels, grips & instant mid-match loadout switching',
    accentHex: '#f97316',
    durationMs: 6000,
  },
  {
    index: 17,
    id: 'training',
    category: 'SYSTEMS',
    title: 'BALLISTIC TRAINING RANGE',
    subtitle: 'Offline aim calibration, recoil spray drills & strafe target practice',
    accentHex: '#34d399',
    durationMs: 5500,
  },
  {
    index: 18,
    id: 'server_fairplay',
    category: 'MULTIPLAYER',
    title: 'SERVER AUTHORITY & FAIR PLAY',
    subtitle: '30Hz server-verified combat hits, ammo accounting & zero hidden PvP bots',
    accentHex: '#14b8a6',
    durationMs: 6000,
  },
  {
    index: 19,
    id: 'smart_queue',
    category: 'MULTIPLAYER',
    title: 'SMART MATCHMAKING & ZERO-WAIT PROPOSALS',
    subtitle: 'Transparent 15s prep window & explicit-consent cross-queue offers',
    accentHex: '#22d3ee',
    durationMs: 6000,
  },
];

export function getInitialSlideIndexForInputScheme(scheme: ActiveInputScheme): number {
  if (scheme === 'gamepad') return 1; // 02 Controller Controls
  if (scheme === 'touch') return 2; // 03 Mobile Touch Controls
  return 0; // 01 PC Keyboard & Mouse Controls
}

export interface OperatorShowcaseItem {
  id: string;
  name: string;
  rarity: string;
  description: string;
  accentHex: string;
}

export const REAL_OPERATOR_SHOWCASE: OperatorShowcaseItem[] = COSMETIC_CATALOG.filter(
  (c) => c.category === 'character_skin'
)
  .slice(0, 7)
  .map((c) => ({
    id: c.id,
    name: c.name,
    rarity: c.rarity,
    description: c.description,
    accentHex: c.accentHex || '#22d3ee',
  }));

export interface WeaponCategorySummary {
  category: string;
  count: number;
  featured: WeaponDefinition;
}

export function getWeaponCategorySummaries(): WeaponCategorySummary[] {
  const byCat = new Map<string, WeaponDefinition[]>();
  for (const w of ALL_WEAPONS_LIST) {
    const list = byCat.get(w.category) || [];
    list.push(w);
    byCat.set(w.category, list);
  }
  return Array.from(byCat.entries())
    .map(([category, list]) => ({
      category,
      count: list.length,
      featured: list[0],
    }))
    .slice(0, 6);
}

export const TRAINING_MODE_CONFIG = MATCHMAKING_MODE_CONFIGS[GameMode.TRAINING];
