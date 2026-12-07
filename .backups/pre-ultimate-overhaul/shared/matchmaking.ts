import {
  type BotDifficulty,
  GAME_MODE_CATALOG,
  GameMode,
  type TeamId,
} from './constants.ts';
import { MAP_LIST } from './mapData.ts';

/**
 * Authoritative Matchmaking Lifecycle State Machine.
 * Driven strictly by the backend MatchmakingService — never faked on the client.
 */
export const MatchmakingPhase = {
  IDLE: 'IDLE',
  QUEUE_REQUESTED: 'QUEUE_REQUESTED',
  SEARCHING: 'SEARCHING',
  PLAYER_FOUND: 'PLAYER_FOUND',
  MATCH_FORMING: 'MATCH_FORMING',
  TEAM_BALANCING: 'TEAM_BALANCING',
  SERVER_ALLOCATING: 'SERVER_ALLOCATING',
  MATCH_READY: 'MATCH_READY',
  LOADING: 'LOADING',
  IN_MATCH: 'IN_MATCH',
  CANCELLED: 'CANCELLED',
  FAILED: 'FAILED',
} as const;
export type MatchmakingPhase = (typeof MatchmakingPhase)[keyof typeof MatchmakingPhase];

export type MatchmakingRegionId = 'local_lan' | 'public_primary';

export type BotTeamArrangement = 'balanced' | 'solo_vs_bots' | 'ffa';

export interface MatchmakingModeConfig {
  id: GameMode;
  name: string;
  shortCode: string;
  description: string;
  playerFormat: string;
  teamStructure: string;
  objective: string;
  recommendedPlaystyle: string;
  isTeamBased: boolean;
  isLiveQueueEligible: boolean;
  minHumanPlayers: number;
  maxPlayers: number;
  maxPartySize: number;
  defaultDurationSec: number;
  defaultScoreLimit: number;
  supportedMapIds: string[];
  restrictedWeaponLabel?: string;
}

export interface MatchmakingMapProfile {
  id: string;
  name: string;
  subtitle: string;
  environmentDescription: string;
  sizeCategory: 'Compact' | 'Medium' | 'Large' | 'Megacity';
  dimensionsLabel: string;
  suitablePlayersLabel: string;
  tacticalCharacteristics: string[];
  supportedModes: GameMode[];
}

export interface MatchmakingPlayerEntry {
  socketId: string;
  playerId: string;
  displayName: string;
  level: number;
  operatorId: string;
  team: TeamId;
  partyId: string | null;
  isPartyLeader: boolean;
  connectionStatus: 'connected' | 'reconnecting';
  ready: boolean;
  isBot: false; // Live matchmaking roster NEVER permits bots
}

export interface BotMatchRosterEntry {
  id: string;
  displayName: string;
  team: TeamId;
  operatorId: string;
  isBot: boolean;
  botDifficulty?: BotDifficulty;
  level?: number;
}

export interface MatchmakingServerInfo {
  regionId: MatchmakingRegionId;
  regionLabel: string;
  networkKind: 'lan' | 'public';
  endpointHost: string;
  lanUrls: string[];
  status: 'healthy' | 'degraded' | 'maintenance';
  tickRate: number;
  onlineHumanCount: number;
  queueCountsByMode: Record<string, number>;
}

export interface MatchmakingSessionSnapshot {
  phase: MatchmakingPhase;
  queueId: string | null;
  matchId: string | null;
  roomId: string | null;
  mode: GameMode;
  mapPreference: string; // 'any' or canonical mapId
  assignedMapId: string | null;
  assignedMapName: string | null;
  regionId: MatchmakingRegionId;
  regionLabel: string;
  humansFound: number;
  minPlayersRequired: number;
  maxPlayers: number;
  roster: MatchmakingPlayerEntry[];
  teamNames: { alpha: string; omega: string };
  countdownSec: number;
  queuedSinceMs: number | null;
  queueTimeoutSec: number;
  queueTimeoutReached: boolean;
  onlineHumanCount: number;
  queueCountsByMode: Record<string, number>;
  statusMessage: string;
  errorCode?: string;
  errorMessage?: string;
  serverTimeMs: number;
}

export interface MatchmakingQueueJoinPayload {
  queueRequestId: string;
  mode: GameMode;
  mapPreference: string; // 'any' or valid mapId
  regionId?: MatchmakingRegionId;
  partyRoomId?: string;
  weaponId: string;
  characterSkin?: string;
  weaponSkin?: string;
  playerName?: string;
  sessionToken?: string;
  level?: number;
}

export interface BotMatchLaunchPayload {
  mode: GameMode;
  mapId: string;
  botCount: number; // 1..7
  botDifficulty: BotDifficulty;
  teamArrangement: BotTeamArrangement;
  weaponId: string;
  characterSkin?: string;
  weaponSkin?: string;
  playerName?: string;
  sessionToken?: string;
  fragLimit?: number;
  durationSec?: number;
  customRules?: Record<string, unknown>;
}

export interface BotMatchReadyPayload {
  roomId: string;
  mode: GameMode;
  mapId: string;
  mapName: string;
  botCount: number;
  botDifficulty: BotDifficulty;
  teamArrangement: BotTeamArrangement;
  teamNames: { alpha: string; omega: string };
  roster: BotMatchRosterEntry[];
}

/**
 * Valid map-to-mode compatibility matrix derived from actual map geometry & mode rules:
 * - Hardpoint zones (HARDPOINT_ZONES in shared/constants.ts) are engineered for Neon Foundry's reactor & catwalks.
 * - Neo-Cyberia 1999 (1200x1200m megacity) is built for open FFA, TDM, Gun Game, and Sniper engagements (not CQC Shotgun Arena or Foundry Hardpoint).
 * - Training Range runs exclusively on Neon Foundry's calibrated ballistic range.
 */
export const MATCHMAKING_MAP_PROFILES: Record<string, MatchmakingMapProfile> = {
  neon_foundry: {
    id: 'neon_foundry',
    name: 'NEON FOUNDRY',
    subtitle: 'Sector 07 Automated Heavy Smelting & Tactical Testing Complex',
    environmentDescription:
      'Industrial smelting complex anchored by a central plasma reactor monolith, elevated side catwalks, and low-clearance slide ducts.',
    sizeCategory: 'Medium',
    dimensionsLabel: '120m × 120m',
    suitablePlayersLabel: '2–8 Operatives',
    tacticalCharacteristics: [
      'Central reactor platform control',
      'Dual elevated flank catwalks',
      'Low-clearance slide-under ducts',
    ],
    supportedModes: [
      GameMode.FFA,
      GameMode.TDM,
      GameMode.GUN_GAME,
      GameMode.HARDPOINT,
      GameMode.SNIPER_ARENA,
      GameMode.SHOTGUN_ARENA,
      GameMode.TRAINING,
    ],
  },
  dustline_outpost: {
    id: 'dustline_outpost',
    name: 'DUSTLINE OUTPOST',
    subtitle: 'Arid Frontier Refinery & Fortified Logistics Compound',
    environmentDescription:
      'Sun-scorched logistics compound with a central multi-ramp watchtower, fortified concrete walls, and long cross-courtyard sniper lanes.',
    sizeCategory: 'Medium',
    dimensionsLabel: '120m × 120m',
    suitablePlayersLabel: '2–8 Operatives',
    tacticalCharacteristics: [
      'Long-range ridge sightlines',
      'Central watchtower high ground',
      'Shipping-crate flank pockets',
    ],
    supportedModes: [
      GameMode.FFA,
      GameMode.TDM,
      GameMode.GUN_GAME,
      GameMode.SNIPER_ARENA,
      GameMode.SHOTGUN_ARENA,
    ],
  },
  skyport_terminal: {
    id: 'skyport_terminal',
    name: 'SKYPORT TERMINAL',
    subtitle: 'High-Altitude Orbital Transit Concourse',
    environmentDescription:
      'Elevated orbital departure concourse featuring a central boarding bridge, security scanner corridors, and crisp vertical engagements.',
    sizeCategory: 'Medium',
    dimensionsLabel: '120m × 120m',
    suitablePlayersLabel: '2–8 Operatives',
    tacticalCharacteristics: [
      'Multi-level boarding bridge',
      'Fast CQC gate rotations',
      'High-verticality cover pillars',
    ],
    supportedModes: [
      GameMode.FFA,
      GameMode.TDM,
      GameMode.GUN_GAME,
      GameMode.SNIPER_ARENA,
      GameMode.SHOTGUN_ARENA,
    ],
  },
  cyberia_1999: {
    id: 'cyberia_1999',
    name: 'NEO-CYBERIA 1999',
    subtitle: 'Living Tokyo-Inspired Cyberpunk Megacity · 10 Districts',
    environmentDescription:
      'Expansive midnight megacity with a 4-floor Central Tower, 20+ enterable buildings, elevated walkways, and multi-district flanks.',
    sizeCategory: 'Megacity',
    dimensionsLabel: '1200m × 1200m',
    suitablePlayersLabel: '2–8 Operatives',
    tacticalCharacteristics: [
      '4-floor Central Tower 01',
      '20+ enterable urban structures',
      'Long-distance avenue & rooftop battles',
    ],
    supportedModes: [
      GameMode.FFA,
      GameMode.TDM,
      GameMode.GUN_GAME,
      GameMode.SNIPER_ARENA,
    ],
  },
};

export const MATCHMAKING_MAP_LIST: MatchmakingMapProfile[] = MAP_LIST.map(
  (m) => MATCHMAKING_MAP_PROFILES[m.id]
).filter((m): m is MatchmakingMapProfile => Boolean(m));

export const MATCHMAKING_MODE_CONFIGS: Record<GameMode, MatchmakingModeConfig> = {
  [GameMode.FFA]: {
    id: GameMode.FFA,
    name: GAME_MODE_CATALOG[GameMode.FFA].name,
    shortCode: GAME_MODE_CATALOG[GameMode.FFA].shortCode,
    description: GAME_MODE_CATALOG[GameMode.FFA].description,
    playerFormat: '2–8 Operatives',
    teamStructure: 'Solo · No Teams',
    objective: `First operative to ${GAME_MODE_CATALOG[GameMode.FFA].defaultScoreLimit} confirmed eliminations wins.`,
    recommendedPlaystyle: 'High-tempo solo fragging, map control, and slide-hop duels.',
    isTeamBased: false,
    isLiveQueueEligible: true,
    minHumanPlayers: 2,
    maxPlayers: 8,
    maxPartySize: 1,
    defaultDurationSec: GAME_MODE_CATALOG[GameMode.FFA].defaultDurationSec,
    defaultScoreLimit: GAME_MODE_CATALOG[GameMode.FFA].defaultScoreLimit,
    supportedMapIds: ['neon_foundry', 'dustline_outpost', 'skyport_terminal', 'cyberia_1999'],
  },
  [GameMode.TDM]: {
    id: GameMode.TDM,
    name: GAME_MODE_CATALOG[GameMode.TDM].name,
    shortCode: GAME_MODE_CATALOG[GameMode.TDM].shortCode,
    description: GAME_MODE_CATALOG[GameMode.TDM].description,
    playerFormat: 'Up to 4v4 (2–8 Operatives)',
    teamStructure: 'Team Alpha vs Team Omega',
    objective: `Coordinate squad fire to reach ${GAME_MODE_CATALOG[GameMode.TDM].defaultScoreLimit} combined team eliminations.`,
    recommendedPlaystyle: 'Coordinated squad pushes, crossfires, and party synergy.',
    isTeamBased: true,
    isLiveQueueEligible: true,
    minHumanPlayers: 2,
    maxPlayers: 8,
    maxPartySize: 4,
    defaultDurationSec: GAME_MODE_CATALOG[GameMode.TDM].defaultDurationSec,
    defaultScoreLimit: GAME_MODE_CATALOG[GameMode.TDM].defaultScoreLimit,
    supportedMapIds: ['neon_foundry', 'dustline_outpost', 'skyport_terminal', 'cyberia_1999'],
  },
  [GameMode.GUN_GAME]: {
    id: GameMode.GUN_GAME,
    name: GAME_MODE_CATALOG[GameMode.GUN_GAME].name,
    shortCode: GAME_MODE_CATALOG[GameMode.GUN_GAME].shortCode,
    description: GAME_MODE_CATALOG[GameMode.GUN_GAME].description,
    playerFormat: '2–8 Operatives',
    teamStructure: 'Solo · Arsenal Ladder',
    objective: `Advance +1 weapon on every elimination across all ${GAME_MODE_CATALOG[GameMode.GUN_GAME].defaultScoreLimit} randomized stages.`,
    recommendedPlaystyle: 'Versatile weapon mastery across rifles, SMGs, shotguns, and snipers.',
    isTeamBased: false,
    isLiveQueueEligible: true,
    minHumanPlayers: 2,
    maxPlayers: 8,
    maxPartySize: 1,
    defaultDurationSec: GAME_MODE_CATALOG[GameMode.GUN_GAME].defaultDurationSec,
    defaultScoreLimit: GAME_MODE_CATALOG[GameMode.GUN_GAME].defaultScoreLimit,
    supportedMapIds: ['neon_foundry', 'dustline_outpost', 'skyport_terminal', 'cyberia_1999'],
  },
  [GameMode.HARDPOINT]: {
    id: GameMode.HARDPOINT,
    name: GAME_MODE_CATALOG[GameMode.HARDPOINT].name,
    shortCode: GAME_MODE_CATALOG[GameMode.HARDPOINT].shortCode,
    description: GAME_MODE_CATALOG[GameMode.HARDPOINT].description,
    playerFormat: '2–8 Operatives',
    teamStructure: 'Objective Zone Control',
    objective: `Capture and hold rotating reactor zones to reach ${GAME_MODE_CATALOG[GameMode.HARDPOINT].defaultScoreLimit} control points.`,
    recommendedPlaystyle: 'Zone anchor positioning, tactical rotations, and defensive holds.',
    isTeamBased: false,
    isLiveQueueEligible: true,
    minHumanPlayers: 2,
    maxPlayers: 8,
    maxPartySize: 4,
    defaultDurationSec: GAME_MODE_CATALOG[GameMode.HARDPOINT].defaultDurationSec,
    defaultScoreLimit: GAME_MODE_CATALOG[GameMode.HARDPOINT].defaultScoreLimit,
    supportedMapIds: ['neon_foundry'],
  },
  [GameMode.SNIPER_ARENA]: {
    id: GameMode.SNIPER_ARENA,
    name: GAME_MODE_CATALOG[GameMode.SNIPER_ARENA].name,
    shortCode: GAME_MODE_CATALOG[GameMode.SNIPER_ARENA].shortCode,
    description: GAME_MODE_CATALOG[GameMode.SNIPER_ARENA].description,
    playerFormat: '2–8 Operatives',
    teamStructure: 'Solo · Precision Marksman',
    objective: `Server-enforced Sniper Rifle combat. First to ${GAME_MODE_CATALOG[GameMode.SNIPER_ARENA].defaultScoreLimit} eliminations wins.`,
    recommendedPlaystyle: 'Long-angle peeks, quick-scoping, and headshot precision.',
    isTeamBased: false,
    isLiveQueueEligible: true,
    minHumanPlayers: 2,
    maxPlayers: 8,
    maxPartySize: 1,
    defaultDurationSec: GAME_MODE_CATALOG[GameMode.SNIPER_ARENA].defaultDurationSec,
    defaultScoreLimit: GAME_MODE_CATALOG[GameMode.SNIPER_ARENA].defaultScoreLimit,
    supportedMapIds: ['neon_foundry', 'dustline_outpost', 'skyport_terminal', 'cyberia_1999'],
    restrictedWeaponLabel: 'Sniper Rifles Only (SR-90 Rail Lance)',
  },
  [GameMode.SHOTGUN_ARENA]: {
    id: GameMode.SHOTGUN_ARENA,
    name: GAME_MODE_CATALOG[GameMode.SHOTGUN_ARENA].name,
    shortCode: GAME_MODE_CATALOG[GameMode.SHOTGUN_ARENA].shortCode,
    description: GAME_MODE_CATALOG[GameMode.SHOTGUN_ARENA].description,
    playerFormat: '2–8 Operatives',
    teamStructure: 'Solo · Close-Quarters',
    objective: `Server-enforced Shotgun combat. First to ${GAME_MODE_CATALOG[GameMode.SHOTGUN_ARENA].defaultScoreLimit} eliminations wins.`,
    recommendedPlaystyle: 'Aggressive slide-hopping, tight corners, and lethal close range.',
    isTeamBased: false,
    isLiveQueueEligible: true,
    minHumanPlayers: 2,
    maxPlayers: 8,
    maxPartySize: 1,
    defaultDurationSec: GAME_MODE_CATALOG[GameMode.SHOTGUN_ARENA].defaultDurationSec,
    defaultScoreLimit: GAME_MODE_CATALOG[GameMode.SHOTGUN_ARENA].defaultScoreLimit,
    supportedMapIds: ['neon_foundry', 'dustline_outpost', 'skyport_terminal'],
    restrictedWeaponLabel: 'Shotguns Only (SG-12 Breacher)',
  },
  [GameMode.TRAINING]: {
    id: GameMode.TRAINING,
    name: GAME_MODE_CATALOG[GameMode.TRAINING].name,
    shortCode: GAME_MODE_CATALOG[GameMode.TRAINING].shortCode,
    description: GAME_MODE_CATALOG[GameMode.TRAINING].description,
    playerFormat: 'Solo Practice',
    teamStructure: 'Offline Ballistic Range',
    objective: 'Zero-latency aim drills, recoil testing, slide-hop course, and range targets.',
    recommendedPlaystyle: 'Warm-up, sensitivity tuning, and weapon testing.',
    isTeamBased: false,
    isLiveQueueEligible: false,
    minHumanPlayers: 1,
    maxPlayers: 1,
    maxPartySize: 1,
    defaultDurationSec: GAME_MODE_CATALOG[GameMode.TRAINING].defaultDurationSec,
    defaultScoreLimit: GAME_MODE_CATALOG[GameMode.TRAINING].defaultScoreLimit,
    supportedMapIds: ['neon_foundry'],
  },
};

export const LIVE_MATCHMAKING_MODES: MatchmakingModeConfig[] = [
  MATCHMAKING_MODE_CONFIGS[GameMode.TDM],
  MATCHMAKING_MODE_CONFIGS[GameMode.FFA],
  MATCHMAKING_MODE_CONFIGS[GameMode.GUN_GAME],
  MATCHMAKING_MODE_CONFIGS[GameMode.HARDPOINT],
  MATCHMAKING_MODE_CONFIGS[GameMode.SNIPER_ARENA],
  MATCHMAKING_MODE_CONFIGS[GameMode.SHOTGUN_ARENA],
];

export function getCompatibleMapsForMode(mode: GameMode): MatchmakingMapProfile[] {
  const cfg = MATCHMAKING_MODE_CONFIGS[mode];
  if (!cfg) return [MATCHMAKING_MAP_PROFILES.neon_foundry];
  return cfg.supportedMapIds
    .map((id) => MATCHMAKING_MAP_PROFILES[id])
    .filter((m): m is MatchmakingMapProfile => Boolean(m));
}

export function isMapCompatibleWithMode(mapId: string, mode: GameMode): boolean {
  if (mapId === 'any') return true;
  const cfg = MATCHMAKING_MODE_CONFIGS[mode];
  if (!cfg) return false;
  return cfg.supportedMapIds.includes(mapId);
}

export function resolveMatchMapFromPreferences(
  mode: GameMode,
  preferences: string[]
): MatchmakingMapProfile {
  const compatible = getCompatibleMapsForMode(mode);
  const validIds = new Set(compatible.map((m) => m.id));
  const counts = new Map<string, number>();

  for (const pref of preferences) {
    if (pref && pref !== 'any' && validIds.has(pref)) {
      counts.set(pref, (counts.get(pref) || 0) + 1);
    }
  }

  let bestId: string | null = null;
  let bestVotes = 0;
  for (const [id, votes] of counts.entries()) {
    if (votes > bestVotes) {
      bestVotes = votes;
      bestId = id;
    }
  }

  if (bestId && MATCHMAKING_MAP_PROFILES[bestId]) {
    return MATCHMAKING_MAP_PROFILES[bestId];
  }
  return compatible[0] || MATCHMAKING_MAP_PROFILES.neon_foundry;
}

export const ALLOWED_MATCHMAKING_TRANSITIONS: Record<MatchmakingPhase, MatchmakingPhase[]> = {
  [MatchmakingPhase.IDLE]: [MatchmakingPhase.QUEUE_REQUESTED, MatchmakingPhase.SEARCHING],
  [MatchmakingPhase.QUEUE_REQUESTED]: [
    MatchmakingPhase.SEARCHING,
    MatchmakingPhase.CANCELLED,
    MatchmakingPhase.FAILED,
    MatchmakingPhase.IDLE,
  ],
  [MatchmakingPhase.SEARCHING]: [
    MatchmakingPhase.PLAYER_FOUND,
    MatchmakingPhase.MATCH_FORMING,
    MatchmakingPhase.CANCELLED,
    MatchmakingPhase.FAILED,
    MatchmakingPhase.IDLE,
  ],
  [MatchmakingPhase.PLAYER_FOUND]: [
    MatchmakingPhase.MATCH_FORMING,
    MatchmakingPhase.SEARCHING,
    MatchmakingPhase.CANCELLED,
    MatchmakingPhase.FAILED,
  ],
  [MatchmakingPhase.MATCH_FORMING]: [
    MatchmakingPhase.TEAM_BALANCING,
    MatchmakingPhase.SEARCHING,
    MatchmakingPhase.CANCELLED,
    MatchmakingPhase.FAILED,
  ],
  [MatchmakingPhase.TEAM_BALANCING]: [
    MatchmakingPhase.SERVER_ALLOCATING,
    MatchmakingPhase.SEARCHING,
    MatchmakingPhase.CANCELLED,
    MatchmakingPhase.FAILED,
  ],
  [MatchmakingPhase.SERVER_ALLOCATING]: [
    MatchmakingPhase.MATCH_READY,
    MatchmakingPhase.SEARCHING,
    MatchmakingPhase.CANCELLED,
    MatchmakingPhase.FAILED,
  ],
  [MatchmakingPhase.MATCH_READY]: [
    MatchmakingPhase.LOADING,
    MatchmakingPhase.SEARCHING,
    MatchmakingPhase.CANCELLED,
    MatchmakingPhase.FAILED,
  ],
  [MatchmakingPhase.LOADING]: [
    MatchmakingPhase.IN_MATCH,
    MatchmakingPhase.CANCELLED,
    MatchmakingPhase.FAILED,
    MatchmakingPhase.IDLE,
  ],
  [MatchmakingPhase.IN_MATCH]: [MatchmakingPhase.IDLE, MatchmakingPhase.FAILED],
  [MatchmakingPhase.CANCELLED]: [MatchmakingPhase.IDLE, MatchmakingPhase.QUEUE_REQUESTED, MatchmakingPhase.SEARCHING],
  [MatchmakingPhase.FAILED]: [MatchmakingPhase.IDLE, MatchmakingPhase.QUEUE_REQUESTED, MatchmakingPhase.SEARCHING],
};

export function canTransitionMatchmakingPhase(
  from: MatchmakingPhase,
  to: MatchmakingPhase
): boolean {
  if (from === to) return true;
  return ALLOWED_MATCHMAKING_TRANSITIONS[from]?.includes(to) ?? false;
}
