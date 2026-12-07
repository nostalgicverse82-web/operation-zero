import { type TeamId } from './constants.ts';
import { type Vec3Like } from './weapons.ts';
import {
  CYBERIA_1999_SIZE_X,
  CYBERIA_1999_SIZE_Z,
  BUILDING_REGISTRY_CYBERIA_1999,
  CYBERIA_BOT_WAYPOINTS,
  selectNextCyberiaBotWaypoint,
  buildCyberia1999Colliders,
  CYBERIA_1999_SPAWNS,
  type BuildingAccessType,
  type CyberiaBuildingRegistryEntry,
  type BotWaypointNode,
} from './cyberia1999CityData.ts';

export {
  CYBERIA_1999_SIZE_X,
  CYBERIA_1999_SIZE_Z,
  BUILDING_REGISTRY_CYBERIA_1999,
  CYBERIA_BOT_WAYPOINTS,
  selectNextCyberiaBotWaypoint,
  type BuildingAccessType,
  type CyberiaBuildingRegistryEntry,
  type BotWaypointNode,
};

export type ColliderMaterialType =
  | 'concrete'
  | 'dark_steel'
  | 'painted_metal'
  | 'crate'
  | 'glass'
  | 'hazard'
  | 'catwalk'
  | 'pillar'
  | 'ramp';

export interface StaticBoxCollider {
  id: string;
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  material: ColliderMaterialType;
  color: number;
  emissiveColor?: number;
  isRamp?: boolean;
  rampAxis?: 'x+' | 'x-' | 'z+' | 'z-';
}

export interface SpawnPoint {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  team: TeamId;
}

export interface MapThemeConfig {
  skyBgHex: number;
  fogHex: number;
  fogDensity: number;
  floorBaseHex: string;
  floorGridHex: string;
  floorSubGridHex: string;
  floorAccentHex: string;
  hemiSkyHex: number;
  hemiGroundHex: number;
  keyLightHex: number;
  rimLightHex: number;
  ringAccentHex: number;
}

export interface ArenaMapDefinition {
  id: string;
  name: string;
  subtitle: string;
  environmentTag: string;
  combatProfile: string;
  sizeX: number;
  sizeZ: number;
  theme: MapThemeConfig;
  colliders: StaticBoxCollider[];
  spawns: SpawnPoint[];
}

function box(
  id: string,
  cx: number,
  bottomY: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  material: ColliderMaterialType,
  color: number,
  emissiveColor?: number
): StaticBoxCollider {
  return {
    id,
    minX: cx - sx / 2,
    minY: bottomY,
    minZ: cz - sz / 2,
    maxX: cx + sx / 2,
    maxY: bottomY + sy,
    maxZ: cz + sz / 2,
    material,
    color,
    emissiveColor,
  };
}

function ramp(
  id: string,
  cx: number,
  bottomY: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  rampAxis: 'x+' | 'x-' | 'z+' | 'z-',
  color: number
): StaticBoxCollider {
  return {
    id,
    minX: cx - sx / 2,
    minY: bottomY,
    minZ: cz - sz / 2,
    maxX: cx + sx / 2,
    maxY: bottomY + sy,
    maxZ: cz + sz / 2,
    material: 'ramp',
    color,
    isRamp: true,
    rampAxis,
  };
}

/**
 * MAP 01: NEON FOUNDRY
 * Balanced industrial arena with central reactor platform, twin elevated side catwalks,
 * overhead slide-under ducts, and protected spawn compounds.
 */
export const NEON_FOUNDRY_MAP: ArenaMapDefinition = {
  id: 'neon_foundry',
  name: 'NEON FOUNDRY',
  subtitle: 'Sector 07 Automated Heavy Smelting & Tactical Testing Complex',
  environmentTag: 'Industrial Reactor Complex',
  combatProfile: 'Balanced Mid-Range & Slide-Corridor Arena',
  sizeX: 120,
  sizeZ: 120,
  theme: {
    skyBgHex: 0x090d16,
    fogHex: 0x090d16,
    fogDensity: 0.0095,
    floorBaseHex: '#101622',
    floorGridHex: '#1e293b',
    floorSubGridHex: '#162032',
    floorAccentHex: '#06b6d4',
    hemiSkyHex: 0x38bdf8,
    hemiGroundHex: 0x0f172a,
    keyLightHex: 0xfffbeb,
    rimLightHex: 0xa855f7,
    ringAccentHex: 0x06b6d4,
  },
  colliders: [
    // 1. Perimeter Boundary Walls (120x120 arena)
    box('wall_north', 0, 0, -60, 122, 10, 2, 'concrete', 0x161d2a, 0x06b6d4),
    box('wall_south', 0, 0, 60, 122, 10, 2, 'concrete', 0x161d2a, 0xa855f7),
    box('wall_west', -60, 0, 0, 2, 10, 122, 'concrete', 0x161d2a, 0x06b6d4),
    box('wall_east', 60, 0, 0, 2, 10, 122, 'concrete', 0x161d2a, 0xa855f7),

    // 2. Central Foundry Core Reactor Platform & Sightline Divider
    box('core_platform', 0, 0, 0, 16, 1.6, 16, 'dark_steel', 0x1e293b, 0x06b6d4),
    box('core_monolith', 0, 1.6, 0, 4.2, 6.8, 4.2, 'painted_metal', 0x0f172a, 0x06b6d4),
    ramp('core_ramp_north', 0, 0, -11, 5, 1.6, 6, 'z+', 0x334155),
    ramp('core_ramp_south', 0, 0, 11, 5, 1.6, 6, 'z-', 0x334155),
    ramp('core_ramp_west', -11, 0, 0, 6, 1.6, 5, 'x+', 0x334155),
    ramp('core_ramp_east', 11, 0, 0, 6, 1.6, 5, 'x-', 0x334155),

    // 3. Low & Medium Tactical Cover around Central Zone
    box('mid_cover_nw', -10, 0, -10, 4.5, 1.35, 1.4, 'hazard', 0x334155, 0xf59e0b),
    box('mid_cover_ne', 10, 0, -10, 4.5, 1.35, 1.4, 'hazard', 0x334155, 0xf59e0b),
    box('mid_cover_sw', -10, 0, 10, 4.5, 1.35, 1.4, 'hazard', 0x334155, 0xf59e0b),
    box('mid_cover_se', 10, 0, 10, 4.5, 1.35, 1.4, 'hazard', 0x334155, 0xf59e0b),

    // 4. Elevated Side Catwalks (West & East Sniper / Flank Lanes) + Physical Safety Railings
    box('catwalk_west', -34, 0, 0, 8, 3.0, 44, 'catwalk', 0x1e2638, 0x06b6d4),
    ramp('catwalk_west_ramp_n', -34, 0, -27, 6, 3.0, 10, 'z+', 0x28354a),
    ramp('catwalk_west_ramp_s', -34, 0, 27, 6, 3.0, 10, 'z-', 0x28354a),
    box('catwalk_west_cover_1', -30.5, 3.0, -10, 0.8, 1.25, 5, 'painted_metal', 0x334155, 0x06b6d4),
    box('catwalk_west_cover_2', -30.5, 3.0, 10, 0.8, 1.25, 5, 'painted_metal', 0x334155, 0x06b6d4),
    box('catwalk_west_rail_outer', -37.82, 3.0, 0, 0.36, 1.05, 40.5, 'painted_metal', 0x334155, 0x06b6d4),

    box('catwalk_east', 34, 0, 0, 8, 3.0, 44, 'catwalk', 0x1e2638, 0xa855f7),
    ramp('catwalk_east_ramp_n', 34, 0, -27, 6, 3.0, 10, 'z+', 0x28354a),
    ramp('catwalk_east_ramp_s', 34, 0, 27, 6, 3.0, 10, 'z-', 0x28354a),
    box('catwalk_east_cover_1', 30.5, 3.0, -10, 0.8, 1.25, 5, 'painted_metal', 0x334155, 0xa855f7),
    box('catwalk_east_cover_2', 30.5, 3.0, 10, 0.8, 1.25, 5, 'painted_metal', 0x334155, 0xa855f7),
    box('catwalk_east_rail_outer', 37.82, 3.0, 0, 0.36, 1.05, 40.5, 'painted_metal', 0x334155, 0xa855f7),

    // 5. Overhead Slide-Under Ducts (Clearance 1.3m - requires crouch or slide to traverse under!)
    box('slide_duct_west', -20, 1.3, 0, 8, 2.2, 4.0, 'painted_metal', 0x1e293b, 0xf59e0b),
    box('slide_duct_west_post_l', -23.5, 0, 0, 1.0, 1.3, 4.0, 'dark_steel', 0x0f172a),
    box('slide_duct_west_post_r', -16.5, 0, 0, 1.0, 1.3, 4.0, 'dark_steel', 0x0f172a),

    box('slide_duct_east', 20, 1.3, 0, 8, 2.2, 4.0, 'painted_metal', 0x1e293b, 0xf59e0b),
    box('slide_duct_east_post_l', 16.5, 0, 0, 1.0, 1.3, 4.0, 'dark_steel', 0x0f172a),
    box('slide_duct_east_post_r', 23.5, 0, 0, 1.0, 1.3, 4.0, 'dark_steel', 0x0f172a),

    // 6. Industrial Structural Pillars & Service Corridors
    box('pillar_nw', -18, 0, -22, 3.2, 9, 3.2, 'pillar', 0x1e293b, 0x06b6d4),
    box('pillar_ne', 18, 0, -22, 3.2, 9, 3.2, 'pillar', 0x1e293b, 0x06b6d4),
    box('pillar_sw', -18, 0, 22, 3.2, 9, 3.2, 'pillar', 0x1e293b, 0xa855f7),
    box('pillar_se', 18, 0, 22, 3.2, 9, 3.2, 'pillar', 0x1e293b, 0xa855f7),

    // 7. Protected Spawn Shield Walls (Prevents direct spawn-to-spawn sniping)
    box('spawn_shield_north', 0, 0, -39, 22, 4.8, 2.2, 'concrete', 0x1e293b, 0x06b6d4),
    box('spawn_wing_nw', -16, 0, -44, 2.2, 4.2, 10, 'concrete', 0x1e293b),
    box('spawn_wing_ne', 16, 0, -44, 2.2, 4.2, 10, 'concrete', 0x1e293b),

    box('spawn_shield_south', 0, 0, 39, 22, 4.8, 2.2, 'concrete', 0x1e293b, 0xa855f7),
    box('spawn_wing_sw', -16, 0, 44, 2.2, 4.2, 10, 'concrete', 0x1e293b),
    box('spawn_wing_se', 16, 0, 44, 2.2, 4.2, 10, 'concrete', 0x1e293b),

    // 8. Shipping Crate Clusters & Flanking Cover Pockets
    box('crate_cluster_n1', -8, 0, -27, 2.6, 2.4, 2.6, 'crate', 0x2b394f),
    box('crate_cluster_n2', -5.4, 0, -26.5, 2.2, 1.3, 2.2, 'crate', 0x3b4d66),
    box('crate_cluster_n3', 8, 0, -27, 2.6, 2.4, 2.6, 'crate', 0x2b394f),
    box('crate_cluster_n4', 5.4, 0, -26.5, 2.2, 1.3, 2.2, 'crate', 0x3b4d66),

    box('crate_cluster_s1', -8, 0, 27, 2.6, 2.4, 2.6, 'crate', 0x2b394f),
    box('crate_cluster_s2', -5.4, 0, 26.5, 2.2, 1.3, 2.2, 'crate', 0x3b4d66),
    box('crate_cluster_s3', 8, 0, 27, 2.6, 2.4, 2.6, 'crate', 0x2b394f),
    box('crate_cluster_s4', 5.4, 0, 26.5, 2.2, 1.3, 2.2, 'crate', 0x3b4d66),

    // 9. Outer Flanking Service Bunkers (West & East Outer Lanes)
    box('outer_bunker_w1', -47, 0, -16, 4.0, 2.6, 6.0, 'painted_metal', 0x1e293b, 0x06b6d4),
    box('outer_bunker_w2', -47, 0, 16, 4.0, 2.6, 6.0, 'painted_metal', 0x1e293b, 0x06b6d4),
    box('outer_bunker_e1', 47, 0, -16, 4.0, 2.6, 6.0, 'painted_metal', 0x1e293b, 0xa855f7),
    box('outer_bunker_e2', 47, 0, 16, 4.0, 2.6, 6.0, 'painted_metal', 0x1e293b, 0xa855f7),
  ],
  spawns: [
    { id: 'spawn_alpha_1', x: -13, y: 0, z: -34, yaw: Math.PI, team: 'alpha' },
    { id: 'spawn_alpha_2', x: 13, y: 0, z: -34, yaw: Math.PI, team: 'alpha' },
    { id: 'spawn_alpha_3', x: -24, y: 0, z: -44, yaw: Math.PI * 0.9, team: 'alpha' },
    { id: 'spawn_alpha_4', x: 24, y: 0, z: -44, yaw: -Math.PI * 0.9, team: 'alpha' },

    { id: 'spawn_omega_1', x: -13, y: 0, z: 34, yaw: 0, team: 'omega' },
    { id: 'spawn_omega_2', x: 13, y: 0, z: 34, yaw: 0, team: 'omega' },
    { id: 'spawn_omega_3', x: -24, y: 0, z: 44, yaw: Math.PI * 0.1, team: 'omega' },
    { id: 'spawn_omega_4', x: 24, y: 0, z: 44, yaw: -Math.PI * 0.1, team: 'omega' },

    { id: 'spawn_ffa_w', x: -46, y: 0, z: 0, yaw: -Math.PI / 2, team: 'none' },
    { id: 'spawn_ffa_e', x: 46, y: 0, z: 0, yaw: Math.PI / 2, team: 'none' },
  ],
};

/**
 * MAP 02: DUSTLINE OUTPOST
 * Arid fortified extraction outpost with weathered sandstone-steel structures,
 * elevated central watchtower deck, shipping container yard, and long-range perimeter lanes.
 */
export const DUSTLINE_OUTPOST_MAP: ArenaMapDefinition = {
  id: 'dustline_outpost',
  name: 'DUSTLINE OUTPOST',
  subtitle: 'Arid Frontier Refinery & Fortified Logistics Compound',
  environmentTag: 'Arid Industrial Outpost',
  combatProfile: 'Long-Range Sightlines & Fortified CQC Bunkers',
  sizeX: 120,
  sizeZ: 120,
  theme: {
    skyBgHex: 0xc29870,
    fogHex: 0xcda57e,
    fogDensity: 0.0046,
    floorBaseHex: '#a3835d',
    floorGridHex: '#8d6e4c',
    floorSubGridHex: '#967754',
    floorAccentHex: '#d97706',
    hemiSkyHex: 0xfff3d4,
    hemiGroundHex: 0x6b533b,
    keyLightHex: 0xfff0cc,
    rimLightHex: 0x7dd3fc,
    ringAccentHex: 0xf59e0b,
  },
  colliders: [
    // Perimeter walls
    box('wall_north', 0, 0, -60, 122, 10, 2, 'concrete', 0x29221b, 0xf59e0b),
    box('wall_south', 0, 0, 60, 122, 10, 2, 'concrete', 0x29221b, 0xf59e0b),
    box('wall_west', -60, 0, 0, 2, 10, 122, 'concrete', 0x29221b, 0x38bdf8),
    box('wall_east', 60, 0, 0, 2, 10, 122, 'concrete', 0x29221b, 0x38bdf8),

    // Central Refinery Watchtower Deck & Twin Ramps
    box('outpost_deck', 0, 0, 0, 18, 2.2, 14, 'dark_steel', 0x2c241d, 0xf59e0b),
    box('outpost_tower_core', 0, 2.2, 0, 5.0, 5.5, 5.0, 'concrete', 0x382e24, 0xf59e0b),
    ramp('outpost_ramp_w', -13, 0, 0, 8, 2.2, 6, 'x+', 0x3d3126),
    ramp('outpost_ramp_e', 13, 0, 0, 8, 2.2, 6, 'x-', 0x3d3126),
    box('outpost_parapet_n', 0, 2.2, -6.5, 14, 1.2, 0.9, 'hazard', 0x3d3126, 0xf59e0b),
    box('outpost_parapet_s', 0, 2.2, 6.5, 14, 1.2, 0.9, 'hazard', 0x3d3126, 0xf59e0b),

    // North & South Fortified Command Bunkers (Waist-high cover for clean sightlines)
    box('bunker_north_wall', 0, 0, -25, 10, 1.2, 1.8, 'concrete', 0x33291f, 0x38bdf8),
    box('bunker_north_low_w', -13, 0, -20, 5, 1.3, 1.6, 'hazard', 0x3d3126, 0xf59e0b),
    box('bunker_north_low_e', 13, 0, -20, 5, 1.3, 1.6, 'hazard', 0x3d3126, 0xf59e0b),

    box('bunker_south_wall', 0, 0, 25, 10, 1.2, 1.8, 'concrete', 0x33291f, 0xf59e0b),
    box('bunker_south_low_w', -13, 0, 20, 5, 1.3, 1.6, 'hazard', 0x3d3126, 0xf59e0b),
    box('bunker_south_low_e', 13, 0, 20, 5, 1.3, 1.6, 'hazard', 0x3d3126, 0xf59e0b),

    // West Shipping Container Yard (Angled CQC & Slide Routes)
    box('cargo_w_main', -32, 0, -12, 6, 3.2, 16, 'crate', 0x453526, 0xf59e0b),
    box('cargo_w_south', -32, 0, 12, 6, 3.2, 16, 'crate', 0x3b2f23, 0x38bdf8),
    box('cargo_w_bridge', -32, 1.3, 0, 5.5, 1.9, 6.5, 'painted_metal', 0x2c241d, 0xf59e0b),

    // East Elevated Sniper Ridge & Ramp + Physical Outer Railing
    box('ridge_east', 35, 0, 0, 9, 3.2, 40, 'catwalk', 0x2e251d, 0xf59e0b),
    ramp('ridge_east_ramp_n', 35, 0, -25, 6, 3.2, 10, 'z+', 0x3d3126),
    ramp('ridge_east_ramp_s', 35, 0, 25, 6, 3.2, 10, 'z-', 0x3d3126),
    box('ridge_east_shield', 31, 3.2, 0, 0.9, 1.35, 10, 'painted_metal', 0x3d3126, 0xf59e0b),
    box('ridge_east_rail_outer', 39.32, 3.2, 0, 0.36, 1.05, 36.8, 'painted_metal', 0x3d3126, 0xf59e0b),

    // Spawn Protection Compounds
    box('spawn_shield_n', 0, 0, -41, 24, 4.8, 2.2, 'concrete', 0x29221b, 0x38bdf8),
    box('spawn_shield_s', 0, 0, 41, 24, 4.8, 2.2, 'concrete', 0x29221b, 0xf59e0b),
    box('pillar_nw', -20, 0, -32, 3.4, 8, 3.4, 'pillar', 0x33291f, 0xf59e0b),
    box('pillar_ne', 20, 0, -32, 3.4, 8, 3.4, 'pillar', 0x33291f, 0xf59e0b),
    box('pillar_sw', -20, 0, 32, 3.4, 8, 3.4, 'pillar', 0x33291f, 0xf59e0b),
    box('pillar_se', 20, 0, 32, 3.4, 8, 3.4, 'pillar', 0x33291f, 0xf59e0b),
  ],
  spawns: [
    { id: 'spawn_alpha_1', x: -8, y: 0, z: -49, yaw: Math.PI, team: 'alpha' },
    { id: 'spawn_alpha_2', x: 8, y: 0, z: -49, yaw: Math.PI, team: 'alpha' },
    { id: 'spawn_alpha_3', x: -26, y: 0, z: -45, yaw: Math.PI * 0.9, team: 'alpha' },
    { id: 'spawn_alpha_4', x: 26, y: 0, z: -45, yaw: -Math.PI * 0.9, team: 'alpha' },

    { id: 'spawn_omega_1', x: -8, y: 0, z: 49, yaw: 0, team: 'omega' },
    { id: 'spawn_omega_2', x: 8, y: 0, z: 49, yaw: 0, team: 'omega' },
    { id: 'spawn_omega_3', x: -26, y: 0, z: 45, yaw: Math.PI * 0.1, team: 'omega' },
    { id: 'spawn_omega_4', x: 26, y: 0, z: 45, yaw: -Math.PI * 0.1, team: 'omega' },

    { id: 'spawn_ffa_w', x: -46, y: 0, z: 0, yaw: -Math.PI / 2, team: 'none' },
    { id: 'spawn_ffa_e', x: 48, y: 0, z: 0, yaw: Math.PI / 2, team: 'none' },
  ],
};

/**
 * MAP 03: SKYPORT TERMINAL
 * High-altitude orbital shuttle concourse with raised boarding bridges,
 * symmetrical flank lanes, and high-visibility titanium architecture.
 */
export const SKYPORT_TERMINAL_MAP: ArenaMapDefinition = {
  id: 'skyport_terminal',
  name: 'SKYPORT TERMINAL',
  subtitle: 'High-Altitude Orbital Transit Concourse & Docking Bay 04',
  environmentTag: 'Orbital Transit Terminal',
  combatProfile: 'Fast-Paced Elevated Walkways & Clean Sightlines',
  sizeX: 120,
  sizeZ: 120,
  theme: {
    skyBgHex: 0x1e3c60,
    fogHex: 0x264870,
    fogDensity: 0.0042,
    floorBaseHex: '#2e3e54',
    floorGridHex: '#465e7d',
    floorSubGridHex: '#384c66',
    floorAccentHex: '#38bdf8',
    hemiSkyHex: 0xe0f2fe,
    hemiGroundHex: 0x24344c,
    keyLightHex: 0xf8fafc,
    rimLightHex: 0x38bdf8,
    ringAccentHex: 0x38bdf8,
  },
  colliders: [
    // Perimeter walls
    box('wall_north', 0, 0, -60, 122, 10, 2, 'concrete', 0x122036, 0x38bdf8),
    box('wall_south', 0, 0, 60, 122, 10, 2, 'concrete', 0x122036, 0x22d3ee),
    box('wall_west', -60, 0, 0, 2, 10, 122, 'concrete', 0x122036, 0x38bdf8),
    box('wall_east', 60, 0, 0, 2, 10, 122, 'concrete', 0x122036, 0x22d3ee),

    // Central Boarding Concourse Bridge (North-South Elevated Spine)
    box('terminal_hub', 0, 0, 0, 14, 2.0, 24, 'catwalk', 0x162844, 0x38bdf8),
    box('terminal_pylon_n', 0, 2.0, -7, 3.6, 6.0, 3.6, 'painted_metal', 0x0f172a, 0x38bdf8),
    box('terminal_pylon_s', 0, 2.0, 7, 3.6, 6.0, 3.6, 'painted_metal', 0x0f172a, 0x22d3ee),
    ramp('terminal_ramp_n', 0, 0, -16, 6, 2.0, 8, 'z+', 0x1e3a5f),
    ramp('terminal_ramp_s', 0, 0, 16, 6, 2.0, 8, 'z-', 0x1e3a5f),
    ramp('terminal_ramp_w', -10, 0, 0, 6, 2.0, 6, 'x+', 0x1e3a5f),
    ramp('terminal_ramp_e', 10, 0, 0, 6, 2.0, 6, 'x-', 0x1e3a5f),

    // West & East Departure Gates (Elevated Platforms + Physical Outer Railings)
    box('gate_west_deck', -32, 0, 0, 10, 2.6, 36, 'catwalk', 0x162844, 0x38bdf8),
    ramp('gate_west_ramp_n', -32, 0, -22, 6, 2.6, 8, 'z+', 0x1e3a5f),
    ramp('gate_west_ramp_s', -32, 0, 22, 6, 2.6, 8, 'z-', 0x1e3a5f),
    box('gate_west_cover', -28, 2.6, 0, 0.9, 1.3, 12, 'painted_metal', 0x1e3a5f, 0x38bdf8),
    box('gate_west_rail_outer', -36.82, 2.6, 0, 0.36, 1.05, 33.1, 'painted_metal', 0x1e3a5f, 0x38bdf8),

    box('gate_east_deck', 32, 0, 0, 10, 2.6, 36, 'catwalk', 0x162844, 0x22d3ee),
    ramp('gate_east_ramp_n', 32, 0, -22, 6, 2.6, 8, 'z+', 0x1e3a5f),
    ramp('gate_east_ramp_s', 32, 0, 22, 6, 2.6, 8, 'z-', 0x1e3a5f),
    box('gate_east_cover', 28, 2.6, 0, 0.9, 1.3, 12, 'painted_metal', 0x1e3a5f, 0x22d3ee),
    box('gate_east_rail_outer', 36.82, 2.6, 0, 0.36, 1.05, 33.1, 'painted_metal', 0x1e3a5f, 0x22d3ee),

    // Slide-Under Baggage Scanners (1.3m headroom)
    box('scanner_arch_w', -18, 1.3, -12, 7, 2.0, 3.5, 'painted_metal', 0x162844, 0x38bdf8),
    box('scanner_arch_e', 18, 1.3, 12, 7, 2.0, 3.5, 'painted_metal', 0x162844, 0x38bdf8),

    // Concourse Kiosks & Low Cover
    box('kiosk_nw', -12, 0, -24, 4.8, 1.35, 2.0, 'hazard', 0x1e3a5f, 0x38bdf8),
    box('kiosk_ne', 12, 0, -24, 4.8, 1.35, 2.0, 'hazard', 0x1e3a5f, 0x38bdf8),
    box('kiosk_sw', -12, 0, 24, 4.8, 1.35, 2.0, 'hazard', 0x1e3a5f, 0x22d3ee),
    box('kiosk_se', 12, 0, 24, 4.8, 1.35, 2.0, 'hazard', 0x1e3a5f, 0x22d3ee),

    // Spawn Terminal Shields
    box('spawn_shield_n', 0, 0, -40, 22, 4.6, 2.2, 'concrete', 0x162844, 0x38bdf8),
    box('spawn_shield_s', 0, 0, 40, 22, 4.6, 2.2, 'concrete', 0x162844, 0x22d3ee),
  ],
  spawns: [
    { id: 'spawn_alpha_1', x: -7, y: 0, z: -48, yaw: Math.PI, team: 'alpha' },
    { id: 'spawn_alpha_2', x: 7, y: 0, z: -48, yaw: Math.PI, team: 'alpha' },
    { id: 'spawn_alpha_3', x: -24, y: 0, z: -44, yaw: Math.PI * 0.9, team: 'alpha' },
    { id: 'spawn_alpha_4', x: 24, y: 0, z: -44, yaw: -Math.PI * 0.9, team: 'alpha' },

    { id: 'spawn_omega_1', x: -7, y: 0, z: 48, yaw: 0, team: 'omega' },
    { id: 'spawn_omega_2', x: 7, y: 0, z: 48, yaw: 0, team: 'omega' },
    { id: 'spawn_omega_3', x: -24, y: 0, z: 44, yaw: Math.PI * 0.1, team: 'omega' },
    { id: 'spawn_omega_4', x: 24, y: 0, z: 44, yaw: -Math.PI * 0.1, team: 'omega' },

    { id: 'spawn_ffa_w', x: -46, y: 0, z: 0, yaw: -Math.PI / 2, team: 'none' },
    { id: 'spawn_ffa_e', x: 46, y: 0, z: 0, yaw: Math.PI / 2, team: 'none' },
  ],
};

// ============================================================================
// MAP 4: NEO-CYBERIA 1999 (1,200m x 1,200m — 6.25x Area Tokyo-Inspired Cyberpunk Megacity)
// 10 Interconnected Districts: Cyberia Central Tower 01 (4-Level Skyscraper + Rooftop),
// Shinto Electric Market (Akihabara-Inspired), Main Tokyo Scramble Crossroads,
// Neon Nightlife Quarter, Old Cyberia Residential, Kagami Commercial,
// Skyrail Transit District, Cyberia Industrial Yard, Cyberia Waterfront, Outer Urban Ring
// ============================================================================
export const CYBERIA_1999_MAP: ArenaMapDefinition = {
  id: 'cyberia_1999',
  name: 'NEO-CYBERIA 1999',
  subtitle: 'LIVING TOKYO-INSPIRED CYBERPUNK MEGACITY · 10 DISTRICTS & CENTRAL TOWER 01',
  environmentTag: '1999 TOKYO CYBER-MEGACITY (1200x1200M)',
  combatProfile: '4-FLOOR CENTRAL SKYSCRAPER / 20+ ENTERABLE BUILDINGS / 10 DISTRICTS',
  sizeX: CYBERIA_1999_SIZE_X,
  sizeZ: CYBERIA_1999_SIZE_Z,
  theme: {
    skyBgHex: 0x0b0620,
    fogHex: 0x11092e,
    fogDensity: 0.00045,
    floorBaseHex: '#130b2e',
    floorGridHex: '#6b21a8',
    floorSubGridHex: '#2e1065',
    floorAccentHex: '#06b6d4',
    hemiSkyHex: 0xf472b6,
    hemiGroundHex: 0x3b0764,
    keyLightHex: 0xfef08a,
    rimLightHex: 0x22d3ee,
    ringAccentHex: 0xd946ef,
  },
  colliders: buildCyberia1999Colliders(),
  spawns: CYBERIA_1999_SPAWNS,
};

export const MAP_CATALOG: Record<string, ArenaMapDefinition> = {
  neon_foundry: NEON_FOUNDRY_MAP,
  dustline_outpost: DUSTLINE_OUTPOST_MAP,
  skyport_terminal: SKYPORT_TERMINAL_MAP,
  cyberia_1999: CYBERIA_1999_MAP,
};

export const MAP_LIST: ArenaMapDefinition[] = [
  NEON_FOUNDRY_MAP,
  DUSTLINE_OUTPOST_MAP,
  SKYPORT_TERMINAL_MAP,
  CYBERIA_1999_MAP,
];

export function getMapById(mapId?: string): ArenaMapDefinition {
  if (!mapId) return NEON_FOUNDRY_MAP;
  return MAP_CATALOG[mapId] || NEON_FOUNDRY_MAP;
}

export interface TrainingTargetDef {
  id: string;
  name: string;
  basePosition: Vec3Like;
  patrolAmplitude: Vec3Like;
  patrolSpeed: number;
  archetype: 'stationary' | 'strafer' | 'charger' | 'flanker';
  maxHealth: number;
}

export const TRAINING_TARGETS: TrainingTargetDef[] = [
  {
    id: 'bot_1',
    name: 'TARGET-01 [VANGUARD]',
    basePosition: { x: -6, y: 0, z: -18 },
    patrolAmplitude: { x: 0, y: 0, z: 0 },
    patrolSpeed: 0,
    archetype: 'stationary',
    maxHealth: 100,
  },
  {
    id: 'bot_2',
    name: 'TARGET-02 [SPECTRE]',
    basePosition: { x: 6, y: 0, z: -20 },
    patrolAmplitude: { x: 5.5, y: 0, z: 0 },
    patrolSpeed: 1.6,
    archetype: 'strafer',
    maxHealth: 100,
  },
  {
    id: 'bot_3',
    name: 'TARGET-03 [CORE OVERWATCH]',
    basePosition: { x: 0, y: 1.6, z: -6 },
    patrolAmplitude: { x: 0, y: 0, z: 0 },
    patrolSpeed: 0,
    archetype: 'stationary',
    maxHealth: 100,
  },
  {
    id: 'bot_4',
    name: 'TARGET-04 [TITAN BREACHER]',
    basePosition: { x: 14, y: 0, z: -14 },
    patrolAmplitude: { x: -3.5, y: 0, z: 4.5 },
    patrolSpeed: 2.1,
    archetype: 'charger',
    maxHealth: 100,
  },
  {
    id: 'bot_5',
    name: 'TARGET-05 [LONG RANGE]',
    basePosition: { x: 0, y: 0, z: 30 },
    patrolAmplitude: { x: 8.0, y: 0, z: 0 },
    patrolSpeed: 1.1,
    archetype: 'strafer',
    maxHealth: 100,
  },
  {
    id: 'bot_6',
    name: 'TARGET-06 [RANGER RECON]',
    basePosition: { x: -34, y: 3.0, z: -8 },
    patrolAmplitude: { x: 0, y: 0, z: 7.0 },
    patrolSpeed: 0.9,
    archetype: 'flanker',
    maxHealth: 100,
  },
];

export const TRAINING_SPAWN_POOL: Vec3Like[] = [
  { x: -6, y: 0, z: -18 },
  { x: 6, y: 0, z: -20 },
  { x: 0, y: 1.6, z: -6 },
  { x: 14, y: 0, z: -14 },
  { x: 0, y: 0, z: 30 },
  { x: -34, y: 3.0, z: -8 },
  { x: 34, y: 3.0, z: 8 },
  { x: -14, y: 0, z: 16 },
  { x: 15, y: 0, z: 18 },
  { x: -25, y: 0, z: -16 },
  { x: 25, y: 0, z: -16 },
  { x: -25, y: 0, z: 18 },
  { x: 25, y: 0, z: 18 },
  { x: 0, y: 0, z: 18 },
];

