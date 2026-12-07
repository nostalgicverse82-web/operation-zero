export const MatchState = {
  MENU: 'MENU',
  CONNECTING: 'CONNECTING',
  LOBBY: 'LOBBY',
  COUNTDOWN: 'COUNTDOWN',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  INTERMISSION: 'INTERMISSION',
  MATCH_ENDED: 'MATCH_ENDED',
  DISCONNECTED: 'DISCONNECTED',
} as const;
export type MatchState = (typeof MatchState)[keyof typeof MatchState];

export const GameMode = {
  FFA: 'ffa',
  TDM: 'tdm',
  GUN_GAME: 'gun_game',
  SNIPER_ARENA: 'sniper_arena',
  SHOTGUN_ARENA: 'shotgun_arena',
  HARDPOINT: 'hardpoint',
  TRAINING: 'training',
} as const;
export type GameMode = (typeof GameMode)[keyof typeof GameMode];

export const StanceState = {
  STANDING: 'standing',
  CROUCHING: 'crouching',
  SLIDING: 'sliding',
} as const;
export type StanceState = (typeof StanceState)[keyof typeof StanceState];

export type TeamId = 'none' | 'alpha' | 'omega' | 'spectator';

export type BotDifficulty = 'beginner' | 'easy' | 'normal' | 'hard' | 'expert';
export type SlideRuleMode = 'no_delay' | 'normal' | 'long_delay' | 'disabled';
export type HealthRegenMode = 'none' | 'normal' | 'fast';

export interface CustomMatchRules {
  damageMultiplier: number; // 0.75 (Low), 1.0 (Normal), 1.5 (High), 10.0 (One Shot)
  fireRateMultiplier: number; // 1.0 (Normal), 1.25 (Fast), 1.5 (Very Fast)
  headshotsOnly: boolean;
  jumpAccuracyPenalty: 'poor' | 'normal' | 'perfect';
  maxHealth: number; // 50 (Half), 100 (Normal), 200 (Double)
  healthRegen: HealthRegenMode;
  healOnKill: number; // 0 (Off), 50 (Half), 100 (Full)
  respawnDelaySec: number; // 0.5 (Instant), 3.0 (Normal), 6.0 (Long)
  jumpMultiplier: number; // 1.0 (Normal), 1.3 (High), 1.65 (Moon)
  gravityMultiplier: number; // 0.5 (Very Low), 0.75 (Low), 1.0 (Normal), 1.3 (High)
  speedMultiplier: number; // 0.8 (Slow), 1.0 (Normal), 1.2 (Fast), 1.4 (Turbo)
  slideMode: SlideRuleMode;
  infiniteAmmo: boolean;
  reloadMultiplier: number; // 1.0 (Normal), 0.65 (Fast), 0.15 (Instant)
  friendlyFire: boolean;
  autoBalanceTeams: boolean;
  botDifficulty: BotDifficulty;
  enforceLoadout?: boolean;
}

export const DEFAULT_MATCH_RULES: CustomMatchRules = {
  damageMultiplier: 1.0,
  fireRateMultiplier: 1.0,
  headshotsOnly: false,
  jumpAccuracyPenalty: 'normal',
  maxHealth: 100,
  healthRegen: 'normal',
  healOnKill: 0,
  respawnDelaySec: 3.0,
  jumpMultiplier: 1.0,
  gravityMultiplier: 1.0,
  speedMultiplier: 1.0,
  slideMode: 'normal',
  infiniteAmmo: false,
  reloadMultiplier: 1.0,
  friendlyFire: false,
  autoBalanceTeams: true,
  botDifficulty: 'normal',
  enforceLoadout: false,
};

export interface GameModeMetadata {
  id: GameMode;
  name: string;
  shortCode: string;
  description: string;
  isTeamBased: boolean;
  defaultScoreLimit: number;
  defaultDurationSec: number;
  restrictedWeapon?: 'sniper_rifle' | 'shotgun';
}

export const GAME_MODE_CATALOG: Record<GameMode, GameModeMetadata> = {
  [GameMode.FFA]: {
    id: GameMode.FFA,
    name: 'Free For All',
    shortCode: 'FFA',
    description: 'Every operative competes independently. First to reach the elimination limit wins.',
    isTeamBased: false,
    defaultScoreLimit: 30,
    defaultDurationSec: 480,
  },
  [GameMode.TDM]: {
    id: GameMode.TDM,
    name: 'Team Deathmatch',
    shortCode: 'TDM',
    description: 'Team Alpha vs Team Omega. Coordinate sightlines and reach the team score target.',
    isTeamBased: true,
    defaultScoreLimit: 50,
    defaultDurationSec: 600,
  },
  [GameMode.GUN_GAME]: {
    id: GameMode.GUN_GAME,
    name: 'Gun Game',
    shortCode: 'GG',
    description:
      'Randomized 92-Weapon Arsenal Progression — Advance +1 Weapon On Every Confirmed Elimination.',
    isTeamBased: false,
    defaultScoreLimit: 18,
    defaultDurationSec: 480,
  },
  [GameMode.HARDPOINT]: {
    id: GameMode.HARDPOINT,
    name: 'Hardpoint Control',
    shortCode: 'HP',
    description: 'Capture and hold rotating tactical reactor zones across Neon Foundry to score points every second.',
    isTeamBased: false,
    defaultScoreLimit: 100,
    defaultDurationSec: 480,
  },
  [GameMode.SNIPER_ARENA]: {
    id: GameMode.SNIPER_ARENA,
    name: 'Sniper Arena',
    shortCode: 'SNP',
    description: 'Server-enforced SR-90 Rail Lance precision combat. High sightlines and instant headshot lethality.',
    isTeamBased: false,
    defaultScoreLimit: 20,
    defaultDurationSec: 480,
    restrictedWeapon: 'sniper_rifle',
  },
  [GameMode.SHOTGUN_ARENA]: {
    id: GameMode.SHOTGUN_ARENA,
    name: 'Shotgun Breacher Arena',
    shortCode: 'SG',
    description: 'Close-quarters SG-12 Breacher 13-pellet combat. Master slide-hopping to close the gap.',
    isTeamBased: false,
    defaultScoreLimit: 25,
    defaultDurationSec: 480,
    restrictedWeapon: 'shotgun',
  },
  [GameMode.TRAINING]: {
    id: GameMode.TRAINING,
    name: 'Training Range',
    shortCode: 'TRN',
    description: 'Offline solo ballistics, slide-hop course, and autonomous target bot practice.',
    isTeamBased: false,
    defaultScoreLimit: 999,
    defaultDurationSec: 600,
  },
};

export const GUN_GAME_PROGRESSION: Array<'assault_rifle' | 'smg' | 'shotgun' | 'sniper_rifle'> = [
  'assault_rifle',
  'smg',
  'shotgun',
  'sniper_rifle',
];

export const HARDPOINT_ZONES = [
  { id: 'hp_core', name: 'CENTRAL REACTOR', x: 0, y: 1.8, z: 0, radius: 7.5 },
  { id: 'hp_west', name: 'WEST CATWALK BAY', x: -24, y: 2.4, z: 0, radius: 6.5 },
  { id: 'hp_east', name: 'EAST CATWALK BAY', x: 24, y: 2.4, z: 0, radius: 6.5 },
] as const;

export const ALLOWED_STATE_TRANSITIONS: Record<MatchState, MatchState[]> = {
  [MatchState.MENU]: [MatchState.CONNECTING, MatchState.LOBBY, MatchState.PLAYING],
  [MatchState.CONNECTING]: [MatchState.LOBBY, MatchState.PLAYING, MatchState.DISCONNECTED, MatchState.MENU],
  [MatchState.LOBBY]: [MatchState.COUNTDOWN, MatchState.PLAYING, MatchState.MENU, MatchState.DISCONNECTED],
  [MatchState.COUNTDOWN]: [MatchState.PLAYING, MatchState.LOBBY, MatchState.MENU, MatchState.DISCONNECTED],
  [MatchState.PLAYING]: [MatchState.PAUSED, MatchState.MATCH_ENDED, MatchState.INTERMISSION, MatchState.MENU, MatchState.DISCONNECTED],
  [MatchState.PAUSED]: [MatchState.PLAYING, MatchState.MATCH_ENDED, MatchState.MENU, MatchState.DISCONNECTED],
  [MatchState.INTERMISSION]: [MatchState.COUNTDOWN, MatchState.PLAYING, MatchState.MATCH_ENDED, MatchState.LOBBY, MatchState.MENU],
  [MatchState.MATCH_ENDED]: [MatchState.INTERMISSION, MatchState.LOBBY, MatchState.PLAYING, MatchState.MENU, MatchState.DISCONNECTED],
  [MatchState.DISCONNECTED]: [MatchState.CONNECTING, MatchState.MENU],
};

export function canTransitionMatchState(from: MatchState, to: MatchState): boolean {
  if (from === to) return true;
  return ALLOWED_STATE_TRANSITIONS[from]?.includes(to) ?? false;
}

export const PHYSICS_CONFIG = {
  // Collision capsule dimensions (meters / units)
  STANDING_HEIGHT: 1.8,
  CROUCH_HEIGHT: 1.1,
  SLIDE_HEIGHT: 0.95,
  CAPSULE_RADIUS: 0.35,

  // Camera eye heights
  STANDING_EYE_HEIGHT: 1.62,
  CROUCH_EYE_HEIGHT: 0.96,
  SLIDE_EYE_HEIGHT: 0.82,

  // Speeds (units / sec)
  BASE_MOVE_SPEED: 7.2,
  SPRINT_SPEED: 9.8,
  CROUCH_SPEED: 4.1,
  ADS_SPEED_MULTIPLIER: 0.72,
  MAX_HORIZONTAL_SPEED: 14.5,

  // Acceleration & friction
  GROUND_ACCEL: 58.0,
  AIR_ACCEL: 18.0,
  GROUND_FRICTION: 10.5,
  SLIDE_FRICTION: 1.65,
  AIR_DRAG: 0.35,

  // Gravity & jumping
  GRAVITY: 24.0,
  JUMP_VELOCITY: 8.2, // Produces ~1.4m apex height (v^2 / (2g) = 67.24 / 48 = 1.40m)
  VARIABLE_JUMP_CUT: 0.55,
  COYOTE_TIME: 0.1,
  JUMP_BUFFER_TIME: 0.12,

  // Sliding & slide-hop
  SLIDE_MIN_ENTRY_SPEED: 6.2,
  SLIDE_INITIAL_MULTIPLIER: 1.28,
  SLIDE_DURATION: 0.85,
  SLIDE_COOLDOWN: 0.25,
  SLIDE_HOP_RETENTION: 0.94,
  SLIDE_HOP_BOOST: 1.15,
  BUNNY_HOP_RETENTION: 0.9,

  // Arena bounds
  ARENA_HALF_SIZE: 60.0,
  STEP_HEIGHT: 0.45,
} as const;

export const SERVER_CONFIG = {
  TICK_RATE: 30,
  TICK_INTERVAL_MS: 1000 / 30,
  MAX_PLAYERS_PER_ROOM: 8,
  DEFAULT_PLAYER_HEALTH: 100,
  RESPAWN_DELAY_SEC: 3.0,
  SPAWN_PROTECTION_SEC: 1.8,
  COUNTDOWN_SEC: 3,
  INTERMISSION_SEC: 8,

  FFA_DEFAULT_DURATION_SEC: 8 * 60,
  FFA_DEFAULT_FRAG_LIMIT: 30,

  TDM_DEFAULT_DURATION_SEC: 10 * 60,
  TDM_DEFAULT_SCORE_LIMIT: 50,
} as const;
