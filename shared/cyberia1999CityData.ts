import { type SpawnPoint, type StaticBoxCollider } from './mapData.ts';
import { type Vec3Like } from './weapons.ts';

export const CYBERIA_1999_SIZE_X = 1200;
export const CYBERIA_1999_SIZE_Z = 1200;

export type BuildingAccessType =
  | 'fully_enterable'
  | 'partially_accessible'
  | 'exterior_only';

export type CyberiaDistrictId =
  | 'cyberia_central'
  | 'shinto_electric_market'
  | 'tokyo_scramble_crossroads'
  | 'neon_nightlife_quarter'
  | 'old_cyberia_residential'
  | 'kagami_commercial'
  | 'skyrail_transit'
  | 'cyberia_industrial_yard'
  | 'cyberia_waterfront'
  | 'outer_urban_ring';

export interface CyberiaBuildingRegistryEntry {
  id: string;
  name: string;
  jpSignLabel: string;
  district: CyberiaDistrictId;
  accessType: BuildingAccessType;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  accessibleFloorHeights: number[];
  rooftopHeight: number;
  entrances: Array<{ x: number; y: number; z: number; label: string }>;
  description: string;
}

export interface BotWaypointNode {
  id: string;
  x: number;
  y: number;
  z: number;
  district: CyberiaDistrictId;
  isInterior: boolean;
  neighbors: string[];
}

function box(
  id: string,
  cx: number,
  bottomY: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  material: StaticBoxCollider['material'],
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
 * Explicit Building Access Registry for NEO-CYBERIA 1999 (Part 15F).
 * Distinguishes:
 * 1. fully_enterable — Multi-room walkable interiors, staircases, upper floors, and rooftops.
 * 2. partially_accessible — Ground-floor storefront or station concourse + exterior rooftop access.
 * 3. exterior_only — Sealed architectural facade with deep window mullions & shuttered service bays.
 */
export const BUILDING_REGISTRY_CYBERIA_1999: CyberiaBuildingRegistryEntry[] = [
  {
    id: 'bldg_cyberia_central_tower_01',
    name: 'CYBERIA CENTRAL — TOWER 01',
    jpSignLabel: 'サイバー中央ビル 01',
    district: 'cyberia_central',
    accessType: 'fully_enterable',
    bounds: { minX: -26, maxX: 26, minZ: -16, maxZ: 22 },
    accessibleFloorHeights: [0, 4.2, 8.4, 12.6],
    rooftopHeight: 12.6,
    entrances: [
      { x: 0, y: 0, z: -13, label: 'North Grand Plaza Atrium Entrance' },
      { x: 0, y: 0, z: 19, label: 'South Grand Plaza Atrium Entrance' },
      { x: -24, y: 0, z: 3, label: 'West Executive Lobby Entrance' },
      { x: 24, y: 0, z: 3, label: 'East Security Wing Entrance' },
    ],
    description:
      '4-level central megatower with Ground Lobby, 2F Executive & Conference Offices (y=4.2m), 3F Research & Mainframe Lab (y=8.4m), and 4F Rooftop Sniper & Helipad Deck (y=12.6m).',
  },
  {
    id: 'bldg_shinto_retro_arcade',
    name: 'AKIBA RETRO ARCADE & CYBER-CAFE MEGAPLEX',
    jpSignLabel: '電脳ゲームセンター 1999',
    district: 'shinto_electric_market',
    accessType: 'fully_enterable',
    bounds: { minX: -78, maxX: -38, minZ: -52, maxZ: -4 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: -38, y: 0, z: -26, label: 'East Shopping Street Doorway' },
      { x: -58, y: 0, z: -4, label: 'South Scramble Crossroads Doorway' },
      { x: -58, y: 0, z: -52, label: 'North Electric Alley Doorway' },
    ],
    description:
      '2-room ground interior (Neon Arcade Cabinet Hall & Cyber-Cafe Ramen Bar) plus walkable 2F gaming terrace at y=4.2m.',
  },
  {
    id: 'bldg_shinto_denki_electronics',
    name: 'SHINTO DENKI ELECTRONICS SUPERSTORE',
    jpSignLabel: '神道電機・秋葉原館',
    district: 'shinto_electric_market',
    accessType: 'fully_enterable',
    bounds: { minX: -146, maxX: -106, minZ: -96, maxZ: -56 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: -106, y: 0, z: -76, label: 'East Market Avenue Entrance' },
      { x: -126, y: 0, z: -56, label: 'South Component Alley Entrance' },
    ],
    description:
      'Multi-storey Tokyo electronics shop with component display counters, CRT monitor wall, and 2F hardware loft.',
  },
  {
    id: 'bldg_shinto_konbini_24',
    name: 'CYBER-MART 24 KONBINI',
    jpSignLabel: 'サイバーマート24・コンビニ',
    district: 'shinto_electric_market',
    accessType: 'fully_enterable',
    bounds: { minX: -146, maxX: -114, minZ: -42, maxZ: -12 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: -114, y: 0, z: -27, label: 'East Sliding Glass Entrance' },
      { x: -130, y: 0, z: -12, label: 'South Corner Street Entrance' },
    ],
    description:
      'Futuristic Japanese convenience store with refrigerated drink displays, product aisles, checkout terminal, and 2F terrace.',
  },
  {
    id: 'bldg_shinto_ramen_yokocho',
    name: 'NEO-MEN RAMEN & SUSHI YOKOCHO',
    jpSignLabel: 'ネオ麺・寿司横丁',
    district: 'shinto_electric_market',
    accessType: 'fully_enterable',
    bounds: { minX: -96, maxX: -64, minZ: -136, maxZ: -96 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: -80, y: 0, z: -96, label: 'South Lantern Curtain Entrance' },
      { x: -64, y: 0, z: -116, label: 'East Noodle Alley Entrance' },
    ],
    description:
      'Traditional-futuristic Japanese noodle & sushi restaurant building with counter seating, kitchen partition, and 2F izakaya deck.',
  },
  {
    id: 'bldg_kagami_data_bank',
    name: 'NEON-TECH DATA BANK & SERVER VAULT',
    jpSignLabel: '鏡データ銀行・金庫',
    district: 'kagami_commercial',
    accessType: 'fully_enterable',
    bounds: { minX: 32, maxX: 76, minZ: -52, maxZ: -4 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: 32, y: 0, z: -28, label: 'West Grand Avenue Entrance' },
      { x: 52, y: 0, z: -4, label: 'South Crossroads Entrance' },
      { x: 52, y: 0, z: -52, label: 'North Commercial Street Entrance' },
    ],
    description:
      'Corporate teller lobby and high-security cryo-cooled mainframe server vault with 2F rooftop deck.',
  },
  {
    id: 'bldg_kagami_med_biotech',
    name: 'KAGAMI MED-TECH & CYBERNETICS CLINIC',
    jpSignLabel: '鏡メディカル・生体工学',
    district: 'kagami_commercial',
    accessType: 'fully_enterable',
    bounds: { minX: 106, maxX: 154, minZ: -116, maxZ: -68 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: 106, y: 0, z: -92, label: 'West Clinic Lobby Entrance' },
      { x: 130, y: 0, z: -68, label: 'South Emergency Bay Entrance' },
    ],
    description:
      'Medical technology center with surgical cybernetics bays, reception desk, and 2F research balcony.',
  },
  {
    id: 'bldg_nightlife_synth_hotel',
    name: 'NIGHT-CITY SYNTH-HOTEL & VIP CLUB',
    jpSignLabel: '歌舞伎シンセホテル・VIP',
    district: 'neon_nightlife_quarter',
    accessType: 'fully_enterable',
    bounds: { minX: -78, maxX: -32, minZ: 22, maxZ: 70 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: -54, y: 0, z: 22, label: 'North Crossroads Entrance' },
      { x: -32, y: 0, z: 46, label: 'East Boulevard Entrance' },
      { x: -54, y: 0, z: 70, label: 'South Nightlife Promenade Entrance' },
    ],
    description:
      'Concierge hotel lobby and neon VIP synth-club with DJ booth stage, velvet booths, and 2F penthouse bar.',
  },
  {
    id: 'bldg_nightlife_karaoke_palace',
    name: 'KABUKI STARLIGHT KARAOKE & ARCADE PALACE',
    jpSignLabel: 'スターライト・カラオケ館',
    district: 'neon_nightlife_quarter',
    accessType: 'fully_enterable',
    bounds: { minX: -152, maxX: -108, minZ: 30, maxZ: 78 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: -108, y: 0, z: 54, label: 'East Neon Street Entrance' },
      { x: -130, y: 0, z: 30, label: 'North Alley Entrance' },
    ],
    description:
      'Multi-storey entertainment venue with karaoke stage rooms, bar counter, and 2F neon rooftop lounge.',
  },
  {
    id: 'bldg_skyrail_grand_station',
    name: 'GRAND SKYRAIL STATION & TRAIN CARRIAGE 01',
    jpSignLabel: '新東京スカイレール駅',
    district: 'skyrail_transit',
    accessType: 'fully_enterable',
    bounds: { minX: 32, maxX: 78, minZ: 22, maxZ: 70 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: 32, y: 0, z: 46, label: 'West Station Concourse Entrance' },
      { x: 52, y: 0, z: 22, label: 'North Ticket Concourse Entrance' },
      { x: 52, y: 0, z: 70, label: 'South Platform Entrance' },
    ],
    description:
      'Transit concourse with ticket kiosks, turnstile gates, enterable passenger monorail carriage, and 2F overpass deck.',
  },
  {
    id: 'bldg_skyrail_east_platform_02',
    name: 'EAST SKYRAIL ELEVATED PLATFORM 02',
    jpSignLabel: '東スカイレール高架ホーム 02',
    district: 'skyrail_transit',
    accessType: 'partially_accessible',
    bounds: { minX: 185, maxX: 235, minZ: 36, maxZ: 84 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: 176, y: 0, z: 60, label: 'West Platform Access Staircase' },
      { x: 244, y: 0, z: 60, label: 'East Platform Access Staircase' },
    ],
    description:
      'Elevated Skyrail transit platform with open-air boarding deck, passenger shelter, and dual access staircases.',
  },
  {
    id: 'bldg_residential_house_a1',
    name: 'OLD CYBERIA COMPACT HOUSE A-01 (2-STOREY)',
    jpSignLabel: '旧市街住宅 A-01',
    district: 'old_cyberia_residential',
    accessType: 'fully_enterable',
    bounds: { minX: -232, maxX: -200, minZ: -62, maxZ: -30 },
    accessibleFloorHeights: [0, 3.6],
    rooftopHeight: 3.6,
    entrances: [
      { x: -200, y: 0, z: -46, label: 'East Genkan Entrance Door' },
      { x: -216, y: 0, z: -30, label: 'South Courtyard Sliding Door' },
    ],
    description:
      'House Type A: Two-storey Tokyo family residence with ground living room, kitchen, dining area, interior staircase, and 2F bedroom/terrace.',
  },
  {
    id: 'bldg_residential_townhouse_b1',
    name: 'OLD CYBERIA NARROW TOWNHOUSE B-01',
    jpSignLabel: '旧市街町家 B-01',
    district: 'old_cyberia_residential',
    accessType: 'fully_enterable',
    bounds: { minX: -232, maxX: -200, minZ: 30, maxZ: 62 },
    accessibleFloorHeights: [0, 3.6],
    rooftopHeight: 3.6,
    entrances: [
      { x: -200, y: 0, z: 46, label: 'East Street Entrance' },
      { x: -216, y: 0, z: 30, label: 'North Alley Doorway' },
    ],
    description:
      'House Type B: Narrow two-storey modern Tokyo townhouse with ground living/kitchen space, stair access, and 2F study/balcony.',
  },
  {
    id: 'bldg_residential_apartment_c1',
    name: 'SAKURA-SOU 3-STOREY APARTMENT BLOCK C-01',
    jpSignLabel: '桜荘アパート C-01',
    district: 'old_cyberia_residential',
    accessType: 'fully_enterable',
    bounds: { minX: -328, maxX: -280, minZ: -36, maxZ: 36 },
    accessibleFloorHeights: [0, 4.2, 8.4],
    rooftopHeight: 8.4,
    entrances: [
      { x: -280, y: 0, z: 0, label: 'East Mailbox Lobby Entrance' },
      { x: -304, y: 0, z: -36, label: 'North Stairwell Entrance' },
      { x: -304, y: 0, z: 36, label: 'South Stairwell Entrance' },
    ],
    description:
      'House Type C: 3-storey Tokyo apartment building with mailbox lobby, shared exterior corridors, 2F apartments (y=4.2m), and 3F roof terrace (y=8.4m).',
  },
  {
    id: 'bldg_industrial_warehouse_01',
    name: 'CYBERIA HEAVY MECHA-ASSEMBLY WAREHOUSE 01',
    jpSignLabel: '第一重工メカ組立工場',
    district: 'cyberia_industrial_yard',
    accessType: 'fully_enterable',
    bounds: { minX: 280, maxX: 350, minZ: -110, maxZ: -40 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: 280, y: 0, z: -75, label: 'West Loading Dock Roll-Up Bay' },
      { x: 315, y: 0, z: -40, label: 'South Service Corridor Entrance' },
    ],
    description:
      'Large industrial production floor with support columns, heavy fabrication machinery, control room, and 2F metal catwalk.',
  },
  {
    id: 'bldg_industrial_power_plant_02',
    name: 'CYBERIA REACTOR SUBSTATION & TURBINE HALL 02',
    jpSignLabel: '第二変電タービン施設',
    district: 'cyberia_industrial_yard',
    accessType: 'fully_enterable',
    bounds: { minX: 280, maxX: 350, minZ: 40, maxZ: 110 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: 280, y: 0, z: 75, label: 'West Turbine Bay Entrance' },
      { x: 315, y: 0, z: 40, label: 'North Generator Yard Entrance' },
    ],
    description:
      'Industrial power generation facility with high-voltage transformer banks, cooling pipes, and 2F observation platform.',
  },
  {
    id: 'bldg_waterfront_pier_pavilion',
    name: 'AQUA-BAY CANAL PROMENADE PAVILION',
    jpSignLabel: '運河プロムナード・パビリオン',
    district: 'cyberia_waterfront',
    accessType: 'fully_enterable',
    bounds: { minX: -40, maxX: 40, minZ: 255, maxZ: 295 },
    accessibleFloorHeights: [0, 4.2],
    rooftopHeight: 4.2,
    entrances: [
      { x: 0, y: 0, z: 255, label: 'North Canal Bridge Entrance' },
      { x: 0, y: 0, z: 295, label: 'South Waterfront Plaza Entrance' },
    ],
    description:
      'Waterfront glass pavilion overlooking the sunken Neo-Tokyo canal with promenade seating, observation deck, and twin canal bridges.',
  },
  {
    id: 'bldg_exterior_shinjuku_monolith_w',
    name: 'SHINJUKU WEST SEALED DATA MONOLITH',
    jpSignLabel: '西新宿データ棟（立入禁止）',
    district: 'old_cyberia_residential',
    accessType: 'exterior_only',
    bounds: { minX: -252, maxX: -228, minZ: -172, maxZ: -148 },
    accessibleFloorHeights: [],
    rooftopHeight: 32,
    entrances: [],
    description:
      'Exterior-only sealed high-rise utility tower with shuttered security base and deep architectural facade mullions.',
  },
  {
    id: 'bldg_exterior_kagami_tower_e',
    name: 'KAGAMI EAST SEALED TELECOM SPIRE',
    jpSignLabel: '東鏡通信タワー（立入禁止）',
    district: 'kagami_commercial',
    accessType: 'exterior_only',
    bounds: { minX: 228, maxX: 252, minZ: -172, maxZ: -148 },
    accessibleFloorHeights: [],
    rooftopHeight: 36,
    entrances: [],
    description:
      'Exterior-only corporate telecom tower with recessed window frames and illuminated floor bands.',
  },
];

/**
 * Connected Navigation Waypoint Graph for Bots in NEO-CYBERIA 1999 (Part 18).
 * Enables bots to navigate open avenues, enter landmark building doorways,
 * move between rooms, and ascend staircases.
 */
export const CYBERIA_BOT_WAYPOINTS: BotWaypointNode[] = [
  // Central Plaza & Cyberia Central Tower 01 (Ground + 2F + 3F + 4F Roof)
  { id: 'wp_plaza_n', x: 0, y: 0, z: -26, district: 'cyberia_central', isInterior: false, neighbors: ['wp_hq_atrium', 'wp_cross_n', 'wp_arcade_door_e', 'wp_bank_door_w'] },
  { id: 'wp_plaza_s', x: 0, y: 0, z: 28, district: 'cyberia_central', isInterior: false, neighbors: ['wp_hq_atrium', 'wp_cross_s', 'wp_hotel_door_e', 'wp_station_door_w'] },
  { id: 'wp_hq_atrium', x: 0, y: 0, z: 3, district: 'cyberia_central', isInterior: true, neighbors: ['wp_plaza_n', 'wp_plaza_s', 'wp_hq_west_lobby', 'wp_hq_east_lobby'] },
  { id: 'wp_hq_west_lobby', x: -17, y: 0, z: -2, district: 'cyberia_central', isInterior: true, neighbors: ['wp_hq_atrium', 'wp_hq_f2_west'] },
  { id: 'wp_hq_east_lobby', x: 17, y: 0, z: -2, district: 'cyberia_central', isInterior: true, neighbors: ['wp_hq_atrium', 'wp_hq_f2_east'] },
  { id: 'wp_hq_f2_west', x: -17, y: 4.2, z: 3, district: 'cyberia_central', isInterior: true, neighbors: ['wp_hq_west_lobby', 'wp_hq_f2_center', 'wp_hq_f3_center'] },
  { id: 'wp_hq_f2_east', x: 17, y: 4.2, z: 3, district: 'cyberia_central', isInterior: true, neighbors: ['wp_hq_east_lobby', 'wp_hq_f2_center', 'wp_hq_f3_center'] },
  { id: 'wp_hq_f2_center', x: 0, y: 4.2, z: 3, district: 'cyberia_central', isInterior: true, neighbors: ['wp_hq_f2_west', 'wp_hq_f2_east', 'wp_hq_f3_center'] },
  { id: 'wp_hq_f3_center', x: 0, y: 8.4, z: 3, district: 'cyberia_central', isInterior: true, neighbors: ['wp_hq_f2_center', 'wp_hq_f4_roof'] },
  { id: 'wp_hq_f4_roof', x: 0, y: 12.6, z: 3, district: 'cyberia_central', isInterior: false, neighbors: ['wp_hq_f3_center'] },

  // Scramble Crossroads & Shinto Electric Market
  { id: 'wp_cross_n', x: 0, y: 0, z: -64, district: 'tokyo_scramble_crossroads', isInterior: false, neighbors: ['wp_plaza_n', 'wp_nmall_interior', 'wp_arcade_door_n', 'wp_bank_door_n'] },
  { id: 'wp_arcade_door_e', x: -34, y: 0, z: -26, district: 'shinto_electric_market', isInterior: false, neighbors: ['wp_plaza_n', 'wp_arcade_hall'] },
  { id: 'wp_arcade_door_n', x: -58, y: 0, z: -56, district: 'shinto_electric_market', isInterior: false, neighbors: ['wp_cross_n', 'wp_arcade_hall', 'wp_ramen_alley'] },
  { id: 'wp_arcade_hall', x: -56, y: 0, z: -34, district: 'shinto_electric_market', isInterior: true, neighbors: ['wp_arcade_door_e', 'wp_arcade_door_n', 'wp_arcade_cafe'] },
  { id: 'wp_arcade_cafe', x: -56, y: 0, z: -16, district: 'shinto_electric_market', isInterior: true, neighbors: ['wp_arcade_hall'] },
  { id: 'wp_konbini_interior', x: -130, y: 0, z: -27, district: 'shinto_electric_market', isInterior: true, neighbors: ['wp_west_galleria', 'wp_denki_interior'] },
  { id: 'wp_denki_interior', x: -126, y: 0, z: -76, district: 'shinto_electric_market', isInterior: true, neighbors: ['wp_konbini_interior', 'wp_ramen_alley'] },
  { id: 'wp_ramen_alley', x: -80, y: 0, z: -116, district: 'shinto_electric_market', isInterior: true, neighbors: ['wp_arcade_door_n', 'wp_denki_interior'] },

  // Kagami Commercial & Data Bank
  { id: 'wp_bank_door_w', x: 28, y: 0, z: -28, district: 'kagami_commercial', isInterior: false, neighbors: ['wp_plaza_n', 'wp_bank_lobby'] },
  { id: 'wp_bank_door_n', x: 52, y: 0, z: -56, district: 'kagami_commercial', isInterior: false, neighbors: ['wp_cross_n', 'wp_bank_lobby'] },
  { id: 'wp_bank_lobby', x: 44, y: 0, z: -28, district: 'kagami_commercial', isInterior: true, neighbors: ['wp_bank_door_w', 'wp_bank_door_n', 'wp_bank_vault'] },
  { id: 'wp_bank_vault', x: 65, y: 0, z: -28, district: 'kagami_commercial', isInterior: true, neighbors: ['wp_bank_lobby'] },

  // Nightlife Quarter & Skyrail Station
  { id: 'wp_cross_s', x: 0, y: 0, z: 68, district: 'tokyo_scramble_crossroads', isInterior: false, neighbors: ['wp_plaza_s', 'wp_sbazaar_interior', 'wp_hotel_door_e', 'wp_station_door_w'] },
  { id: 'wp_hotel_door_e', x: -28, y: 0, z: 46, district: 'neon_nightlife_quarter', isInterior: false, neighbors: ['wp_plaza_s', 'wp_cross_s', 'wp_hotel_lobby'] },
  { id: 'wp_hotel_lobby', x: -54, y: 0, z: 34, district: 'neon_nightlife_quarter', isInterior: true, neighbors: ['wp_hotel_door_e', 'wp_hotel_club'] },
  { id: 'wp_hotel_club', x: -54, y: 0, z: 58, district: 'neon_nightlife_quarter', isInterior: true, neighbors: ['wp_hotel_lobby'] },
  { id: 'wp_station_door_w', x: 28, y: 0, z: 46, district: 'skyrail_transit', isInterior: false, neighbors: ['wp_plaza_s', 'wp_cross_s', 'wp_station_concourse'] },
  { id: 'wp_station_concourse', x: 45, y: 0, z: 46, district: 'skyrail_transit', isInterior: true, neighbors: ['wp_station_door_w', 'wp_train_interior'] },
  { id: 'wp_train_interior', x: 64, y: 0, z: 46, district: 'skyrail_transit', isInterior: true, neighbors: ['wp_station_concourse'] },

  // North/South Pavilions, Residential, Industrial & Waterfront
  { id: 'wp_nmall_interior', x: 0, y: 0, z: -100, district: 'shinto_electric_market', isInterior: true, neighbors: ['wp_cross_n'] },
  { id: 'wp_sbazaar_interior', x: 0, y: 0, z: 100, district: 'cyberia_waterfront', isInterior: true, neighbors: ['wp_cross_s', 'wp_waterfront_pavilion'] },
  { id: 'wp_west_galleria', x: -114, y: 0, z: 0, district: 'old_cyberia_residential', isInterior: true, neighbors: ['wp_konbini_interior', 'wp_res_house_a1'] },
  { id: 'wp_res_house_a1', x: -216, y: 0, z: -46, district: 'old_cyberia_residential', isInterior: true, neighbors: ['wp_west_galleria'] },
  { id: 'wp_east_galleria', x: 114, y: 0, z: 0, district: 'kagami_commercial', isInterior: true, neighbors: ['wp_ind_warehouse_01'] },
  { id: 'wp_ind_warehouse_01', x: 315, y: 0, z: -75, district: 'cyberia_industrial_yard', isInterior: true, neighbors: ['wp_east_galleria'] },
  { id: 'wp_waterfront_pavilion', x: 0, y: 0, z: 275, district: 'cyberia_waterfront', isInterior: true, neighbors: ['wp_sbazaar_interior'] },
];

/**
 * Selects the next reachable waypoint for a bot in NEO-CYBERIA 1999 when its line-of-sight is blocked
 * or when patrolling between streets and building interiors.
 */
export function selectNextCyberiaBotWaypoint(
  botPos: Vec3Like,
  targetPos: Vec3Like | null,
  phaseTimer: number
): Vec3Like {
  let closestNode = CYBERIA_BOT_WAYPOINTS[0];
  let closestDist = Infinity;
  for (const node of CYBERIA_BOT_WAYPOINTS) {
    const d = Math.hypot(node.x - botPos.x, node.z - botPos.z) + Math.abs(node.y - botPos.y) * 2.5;
    if (d < closestDist) {
      closestDist = d;
      closestNode = node;
    }
  }

  const neighborNodes = closestNode.neighbors
    .map((id) => CYBERIA_BOT_WAYPOINTS.find((w) => w.id === id))
    .filter((n): n is BotWaypointNode => Boolean(n));

  if (neighborNodes.length === 0) {
    return { x: closestNode.x, y: closestNode.y, z: closestNode.z };
  }

  if (targetPos) {
    let bestNeighbor = neighborNodes[0];
    let bestTargetDist = Infinity;
    for (const nb of neighborNodes) {
      const td =
        Math.hypot(nb.x - targetPos.x, nb.z - targetPos.z) +
        Math.abs(nb.y - targetPos.y) * 2.0;
      if (td < bestTargetDist) {
        bestTargetDist = td;
        bestNeighbor = nb;
      }
    }
    return { x: bestNeighbor.x, y: bestNeighbor.y, z: bestNeighbor.z };
  }

  const pickIdx = Math.floor(Math.abs(phaseTimer * 0.5)) % neighborNodes.length;
  const chosen = neighborNodes[pickIdx];
  return { x: chosen.x, y: chosen.y, z: chosen.z };
}

/**
 * Generates the complete 1,200 x 1,200m (1,440,000 m² — 6.25x area expansion)
 * Tokyo-inspired NEO-CYBERIA 1999 collider set across all 10 districts.
 */
export function buildCyberia1999Colliders(): StaticBoxCollider[] {
  const colliders: StaticBoxCollider[] = [
    // =========================================================================
    // 1. OUTER 1,200x1,200M TOKYO MEGACITY PERIMETER WALLS (x: -600..600, z: -600..600)
    // =========================================================================
    box('wall_north', 0, 0, -600, 1200, 22, 2, 'concrete', 0x181136, 0x06b6d4),
    box('wall_south', 0, 0, 600, 1200, 22, 2, 'concrete', 0x181136, 0xf43f5e),
    box('wall_west', -600, 0, 0, 2, 22, 1200, 'concrete', 0x181136, 0xa855f7),
    box('wall_east', 600, 0, 0, 2, 22, 1200, 'concrete', 0x181136, 0xf59e0b),

    // =========================================================================
    // 2. DISTRICT 1 — CYBERIA CENTRAL: TOWER 01 & MAIN PUBLIC PLAZA
    // Multi-storey landmark skyscraper at city center (Ground + 2F + 3F + 4F Rooftop)
    // =========================================================================
    // Main Ground-Floor Plaza & Holographic Command Stage (y = 1.6m)
    box('hq_holo_stage', 0, 0, -6, 4.6, 1.6, 4.6, 'dark_steel', 0x2a164d, 0xd946ef),
    ramp('hq_holo_ramp_n', 0, 0, -10.5, 3.6, 1.6, 4.4, 'z+', 0x3b256e),
    ramp('hq_holo_ramp_s', 0, 0, -1.5, 3.6, 1.6, 4.4, 'z-', 0x3b256e),
    box('hq_atrium_desk_n', -5.5, 0, 4, 3.8, 1.15, 1.6, 'hazard', 0x2e1065, 0x06b6d4),
    box('hq_atrium_desk_s', 5.5, 0, 4, 3.8, 1.15, 1.6, 'hazard', 0x2e1065, 0xf43f5e),
    // Plaza Benches, Planters & Security Kiosks
    box('plaza_planter_nw', -14, 0, -22, 3.6, 1.1, 3.6, 'concrete', 0x1e293b, 0x06b6d4),
    box('plaza_planter_ne', 14, 0, -22, 3.6, 1.1, 3.6, 'concrete', 0x1e293b, 0x06b6d4),
    box('plaza_planter_sw', -14, 0, 26, 3.6, 1.1, 3.6, 'concrete', 0x1e293b, 0xd946ef),
    box('plaza_planter_se', 14, 0, 26, 3.6, 1.1, 3.6, 'concrete', 0x1e293b, 0xd946ef),

    // Tower 01 Ground Floor — West Executive Lobby & Briefing Wing (x: -24..-10, z: -12..18)
    box('hq_w_wall_n1', -21.5, 0, -12, 5, 4.0, 1.2, 'painted_metal', 0x241445, 0x06b6d4),
    box('hq_w_wall_n2', -12, 0, -12, 4, 1.05, 1.2, 'painted_metal', 0x241445, 0x06b6d4),
    box('hq_w_wall_s1', -21.5, 0, 18, 5, 4.0, 1.2, 'painted_metal', 0x241445, 0xf43f5e),
    box('hq_w_wall_s2', -12, 0, 18, 4, 4.0, 1.2, 'painted_metal', 0x241445, 0xf43f5e),
    box('hq_w_wall_w1', -24, 0, -6, 1.2, 4.0, 12, 'painted_metal', 0x241445, 0xa855f7),
    box('hq_w_wall_w2', -24, 0, 12, 1.2, 4.0, 12, 'painted_metal', 0x241445, 0xa855f7),
    box('hq_w_part_1', -10, 0, -6, 1.0, 4.0, 8, 'concrete', 0x2e1a54, 0x06b6d4),
    box('hq_w_part_2', -10, 0, 11, 1.0, 4.0, 10, 'concrete', 0x2e1a54, 0xa855f7),
    box('hq_w_room_div', -20, 0, 3, 7.5, 3.6, 0.9, 'concrete', 0x331d63, 0xd946ef),
    box('hq_w_reception_desk', -17, 0, -5, 4.6, 1.1, 1.8, 'hazard', 0x3b0764, 0x06b6d4),
    box('hq_w_conf_table', -17, 0, 10, 3.6, 1.0, 5.2, 'crate', 0x1e3a8a, 0x38bdf8),
    box('hq_w_lounge_sofa', -21.5, 0, -1, 1.6, 0.95, 3.8, 'crate', 0x581c87, 0xf472b6),
    box('hq_w_roof', -17, 3.6, 3, 14, 0.6, 30, 'catwalk', 0x1e1136, 0x06b6d4),
    ramp('hq_w_stair_n', -17, 0, -18, 6, 4.2, 12, 'z+', 0x3b256e),

    // Tower 01 Ground Floor — East Security & Mainframe Wing (x: 10..24, z: -12..18)
    box('hq_e_wall_n1', 21.5, 0, -12, 5, 4.0, 1.2, 'painted_metal', 0x241445, 0x06b6d4),
    box('hq_e_wall_n2', 12, 0, -12, 4, 1.05, 1.2, 'painted_metal', 0x241445, 0x06b6d4),
    box('hq_e_wall_s1', 21.5, 0, 18, 5, 4.0, 1.2, 'painted_metal', 0x241445, 0xf43f5e),
    box('hq_e_wall_s2', 12, 0, 18, 4, 4.0, 1.2, 'painted_metal', 0x241445, 0xf43f5e),
    box('hq_e_wall_e1', 24, 0, -6, 1.2, 4.0, 12, 'painted_metal', 0x241445, 0xf59e0b),
    box('hq_e_wall_e2', 24, 0, 12, 1.2, 4.0, 12, 'painted_metal', 0x241445, 0xf59e0b),
    box('hq_e_part_1', 10, 0, -6, 1.0, 4.0, 8, 'concrete', 0x2e1a54, 0x06b6d4),
    box('hq_e_part_2', 10, 0, 11, 1.0, 4.0, 10, 'concrete', 0x2e1a54, 0xf59e0b),
    box('hq_e_room_div', 20, 0, 3, 7.5, 3.6, 0.9, 'concrete', 0x331d63, 0x06b6d4),
    box('hq_e_sec_console', 17, 0, -5, 4.6, 1.1, 1.8, 'hazard', 0x1e3a8a, 0x06b6d4),
    box('hq_e_server_1', 15, 0, 9, 2.0, 2.5, 4.5, 'crate', 0x0f172a, 0x38bdf8),
    box('hq_e_server_2', 20.5, 0, 11, 2.0, 2.5, 4.5, 'crate', 0x0f172a, 0xd946ef),
    box('hq_e_roof', 17, 3.6, 3, 14, 0.6, 30, 'catwalk', 0x1e1136, 0xf59e0b),
    ramp('hq_e_stair_s', 17, 0, 24, 6, 4.2, 12, 'z-', 0x3b256e),

    // Tower 01 Floor 2 — Corporate Offices & Conference Suite (y = 4.2m)
    box('hq_atrium_skybridge', 0, 3.6, 3, 20, 0.6, 18, 'catwalk', 0x2a1b52, 0xd946ef),
    box('tower01_f2_exec_desk_w', -15, 4.2, -3, 3.6, 1.05, 1.6, 'hazard', 0x1e293b, 0x06b6d4),
    box('tower01_f2_exec_desk_e', 15, 4.2, -3, 3.6, 1.05, 1.6, 'hazard', 0x1e293b, 0xf59e0b),
    box('tower01_f2_board_table', 0, 4.2, 3, 6.4, 1.0, 2.4, 'crate', 0x311042, 0xd946ef),
    box('tower01_f2_glass_part_n', 0, 4.2, -5.5, 12, 2.6, 0.4, 'painted_metal', 0x1e3a8a, 0x06b6d4),
    // Dual Staircases from Floor 2 (y=4.2m) to Floor 3 Research Lab (y=8.4m) + Upper Landings
    ramp('tower01_stair_f2_to_f3_w', -21, 4.2, -2, 4.4, 4.2, 14, 'z+', 0x3b256e),
    box('tower01_floor3_landing_w', -21, 7.8, 10.5, 6, 0.6, 11, 'catwalk', 0x171033, 0x06b6d4),
    ramp('tower01_stair_f2_to_f3_e', 21, 4.2, 8, 4.4, 4.2, 14, 'z-', 0x3b256e),
    box('tower01_floor3_landing_e', 21, 7.8, -4, 6, 0.6, 10, 'catwalk', 0x171033, 0xf59e0b),

    // Tower 01 Floor 3 — Research, Cybernetics & Server Mainframe Floor (y = 8.4m)
    box('tower01_floor3_deck', 0, 7.8, 3, 36, 0.6, 36, 'catwalk', 0x171033, 0x06b6d4),
    box('tower01_f3_mainframe_1', -9, 8.4, -2, 2.2, 2.6, 5.2, 'crate', 0x0f172a, 0x06b6d4),
    box('tower01_f3_mainframe_2', 9, 8.4, -2, 2.2, 2.6, 5.2, 'crate', 0x0f172a, 0xd946ef),
    box('tower01_f3_lab_bench', 0, 8.4, 7, 6.5, 1.1, 2.0, 'hazard', 0x1e3a8a, 0x38bdf8),
    box('tower01_f3_parapet_w', -17.5, 8.4, -2, 0.8, 1.25, 12, 'painted_metal', 0x241445, 0x06b6d4),
    box('tower01_f3_parapet_e', 17.5, 8.4, 8, 0.8, 1.25, 12, 'painted_metal', 0x241445, 0xf59e0b),
    // Dual Staircases from Floor 3 (y=8.4m) to Floor 4 Rooftop Sniper & Helipad Deck (y=12.6m) + Rooftop Landings
    ramp('tower01_stair_f3_to_roof_n', -3, 8.4, -11.5, 12, 4.2, 5.0, 'x+', 0x3b256e),
    box('tower01_roof_landing_n', 9, 12.0, -11.5, 12, 0.6, 5.0, 'catwalk', 0x140d2b, 0x06b6d4),
    ramp('tower01_stair_f3_to_roof_s', 3, 8.4, 17.5, 12, 4.2, 5.0, 'x-', 0x3b256e),
    box('tower01_roof_landing_s', -9, 12.0, 17.5, 12, 0.6, 5.0, 'catwalk', 0x140d2b, 0xf43f5e),

    // Tower 01 Floor 4 — Playable Rooftop Sniper & Helipad Deck (y = 12.6m)
    box('tower01_rooftop_deck', 0, 12.0, 3, 30, 0.6, 24, 'catwalk', 0x140d2b, 0xd946ef),
    box('tower01_roof_hvac_w', -9, 12.6, -3, 3.8, 2.2, 3.8, 'painted_metal', 0x1e293b, 0x06b6d4),
    box('tower01_roof_hvac_e', 9, 12.6, 9, 3.8, 2.2, 3.8, 'painted_metal', 0x1e293b, 0xf59e0b),
    box('tower01_roof_comms_core', 0, 12.6, 3, 4.2, 3.6, 4.2, 'dark_steel', 0x0f172a, 0xd946ef),
    box('tower01_roof_sniper_shield_n', 0, 12.6, -7.4, 14, 1.25, 0.8, 'hazard', 0x241445, 0x06b6d4),
    box('tower01_roof_sniper_shield_s', 0, 12.6, 13.4, 14, 1.25, 0.8, 'hazard', 0x241445, 0xf43f5e),

    // =========================================================================
    // 3. DISTRICT 2 — SHINTO ELECTRIC MARKET (Akihabara-Inspired Shopping District)
    // =========================================================================
    // Building 2A — Retro Arcade & Cyber-Cafe Megaplex (x: -78..-38, z: -52..-4)
    box('arcade_recon_balcony', -34, 0, -8, 6, 3.0, 12, 'catwalk', 0x231542, 0xa855f7),
    ramp('arcade_recon_ramp_n', -34, 0, -19, 5.5, 3.0, 10, 'z+', 0x2e1d59),
    ramp('arcade_recon_ramp_s', -34, 0, 3, 5.5, 3.0, 10, 'z-', 0x2e1d59),
    box('arcade_wall_n1', -70, 0, -52, 16, 4.0, 1.4, 'painted_metal', 0x261247, 0xa855f7),
    box('arcade_wall_n2', -46, 0, -52, 16, 4.0, 1.4, 'painted_metal', 0x261247, 0x06b6d4),
    box('arcade_wall_s1', -70, 0, -4, 16, 4.0, 1.4, 'painted_metal', 0x261247, 0xf43f5e),
    box('arcade_wall_s2', -46, 0, -4, 16, 4.0, 1.4, 'painted_metal', 0x261247, 0xf43f5e),
    box('arcade_wall_w1', -78, 0, -40, 1.4, 4.0, 24, 'painted_metal', 0x261247, 0x06b6d4),
    box('arcade_wall_w2', -78, 0, -14, 1.4, 4.0, 20, 'painted_metal', 0x261247, 0xa855f7),
    box('arcade_wall_e1', -38, 0, -42, 1.4, 4.0, 20, 'painted_metal', 0x261247, 0x06b6d4),
    box('arcade_wall_e_win', -38, 0, -19, 1.4, 1.05, 10, 'painted_metal', 0x261247, 0xf59e0b),
    box('arcade_wall_e2', -38, 0, -9, 1.4, 4.0, 10, 'painted_metal', 0x261247, 0xf43f5e),
    box('arcade_int_wall_w', -68, 0, -28, 20, 3.6, 1.0, 'concrete', 0x331d63, 0xa855f7),
    box('arcade_int_wall_e', -44, 0, -28, 12, 3.6, 1.0, 'concrete', 0x331d63, 0x06b6d4),
    box('arcade_cab_row_1', -68, 0, -43, 7.5, 2.3, 2.2, 'crate', 0x3b0764, 0xd946ef),
    box('arcade_cab_row_2', -68, 0, -35, 7.5, 2.3, 2.2, 'crate', 0x1e3a8a, 0x06b6d4),
    box('arcade_cab_row_3', -48, 0, -43, 6.5, 2.3, 2.2, 'crate', 0x701a75, 0xf43f5e),
    box('arcade_prize_counter', -46, 0, -34, 5.5, 1.15, 2.0, 'hazard', 0x2e1065, 0xf59e0b),
    box('arcade_cafe_bar', -67, 0, -16, 8.5, 1.15, 2.2, 'hazard', 0x4a154b, 0xf472b6),
    box('arcade_booth_1', -48, 0, -21, 4.5, 1.0, 2.4, 'crate', 0x311042, 0x06b6d4),
    box('arcade_booth_2', -48, 0, -12, 4.5, 1.0, 2.4, 'crate', 0x311042, 0xa855f7),
    box('arcade_roof', -58, 3.6, -28, 40, 0.6, 48, 'catwalk', 0x1e1136, 0xa855f7),
    box('arcade_roof_bar', -58, 4.2, -38, 12, 1.3, 2.2, 'hazard', 0x3b0764, 0x06b6d4),
    box('arcade_roof_parapet_e', -39, 4.2, -28, 1.2, 1.25, 22, 'painted_metal', 0x261247, 0xa855f7),
    ramp('arcade_roof_ramp_s', -68, 0, 5, 7, 4.2, 18, 'z-', 0x331d63),
    ramp('arcade_roof_ramp_n', -50, 0, -61, 7, 4.2, 18, 'z+', 0x331d63),

    // Building 2B — Shinto Denki Electronics Superstore (x: -146..-106, z: -96..-56)
    box('denki_wall_n', -126, 0, -96, 40, 4.0, 1.2, 'painted_metal', 0x172554, 0x06b6d4),
    box('denki_wall_w', -146, 0, -76, 1.2, 4.0, 40, 'painted_metal', 0x172554, 0x38bdf8),
    box('denki_wall_s1', -138, 0, -56, 16, 4.0, 1.2, 'painted_metal', 0x172554, 0xf59e0b),
    box('denki_wall_s2', -114, 0, -56, 16, 4.0, 1.2, 'painted_metal', 0x172554, 0xf59e0b),
    box('denki_wall_e1', -106, 0, -88, 1.2, 4.0, 16, 'painted_metal', 0x172554, 0x06b6d4),
    box('denki_wall_e2', -106, 0, -64, 1.2, 4.0, 16, 'painted_metal', 0x172554, 0x06b6d4),
    box('denki_display_counter_1', -134, 0, -82, 8.0, 1.15, 2.4, 'hazard', 0x1e3a8a, 0x06b6d4),
    box('denki_display_counter_2', -118, 0, -82, 8.0, 1.15, 2.4, 'hazard', 0x1e3a8a, 0xf59e0b),
    box('denki_tv_rack', -136, 0, -68, 2.2, 2.5, 9.0, 'crate', 0x0f172a, 0x38bdf8),
    box('denki_roof', -126, 3.6, -76, 40, 0.6, 40, 'catwalk', 0x172554, 0x06b6d4),
    ramp('denki_roof_ramp', -126, 0, -104, 14, 4.2, 6, 'x+', 0x1e3a8a),

    // Building 2C — Cyber-Mart 24 Konbini Convenience Store (x: -146..-114, z: -42..-12)
    box('konbini_wall_n', -130, 0, -42, 32, 3.8, 1.0, 'painted_metal', 0x0f2942, 0x06b6d4),
    box('konbini_wall_w', -146, 0, -27, 1.0, 3.8, 30, 'painted_metal', 0x0f2942, 0x10b981),
    box('konbini_wall_s1', -140, 0, -12, 12, 3.8, 1.0, 'painted_metal', 0x0f2942, 0xf59e0b),
    box('konbini_wall_s2', -120, 0, -12, 12, 1.0, 1.0, 'painted_metal', 0x0f2942, 0x06b6d4), // Wide Konbini display window sill
    box('konbini_wall_e1', -114, 0, -36, 1.0, 3.8, 12, 'painted_metal', 0x0f2942, 0x06b6d4),
    box('konbini_wall_e2', -114, 0, -18, 1.0, 1.0, 12, 'painted_metal', 0x0f2942, 0x10b981),
    box('konbini_checkout_counter', -138, 0, -22, 2.2, 1.1, 7.5, 'hazard', 0x064e3b, 0x10b981),
    box('konbini_shelf_1', -128, 0, -32, 7.5, 1.8, 1.6, 'crate', 0x1e293b, 0x06b6d4),
    box('konbini_shelf_2', -128, 0, -24, 7.5, 1.8, 1.6, 'crate', 0x1e293b, 0xf59e0b),
    box('konbini_roof', -130, 3.6, -27, 32, 0.5, 30, 'catwalk', 0x0f2942, 0x10b981),

    // Building 2D — Neo-Men Ramen & Kaiten Sushi Alley Row (x: -96..-64, z: -136..-96)
    box('ramen_wall_n', -80, 0, -136, 32, 3.8, 1.2, 'concrete', 0x2e1527, 0xf43f5e),
    box('ramen_wall_w', -96, 0, -116, 1.2, 3.8, 40, 'concrete', 0x2e1527, 0xf59e0b),
    box('ramen_wall_s1', -90, 0, -96, 12, 3.8, 1.2, 'concrete', 0x2e1527, 0xf43f5e),
    box('ramen_wall_s2', -70, 0, -96, 12, 3.8, 1.2, 'concrete', 0x2e1527, 0xf59e0b),
    box('ramen_wall_e1', -64, 0, -128, 1.2, 3.8, 16, 'concrete', 0x2e1527, 0xf43f5e),
    box('ramen_wall_e2', -64, 0, -104, 1.2, 3.8, 16, 'concrete', 0x2e1527, 0xf59e0b),
    box('ramen_noodle_counter', -86, 0, -120, 2.4, 1.15, 14, 'hazard', 0x7c2d12, 0xf59e0b),
    box('ramen_sushi_booth_1', -73, 0, -124, 4.2, 1.0, 2.6, 'crate', 0x4c1d95, 0xf43f5e),
    box('ramen_sushi_booth_2', -73, 0, -110, 4.2, 1.0, 2.6, 'crate', 0x4c1d95, 0x06b6d4),
    box('ramen_roof', -80, 3.6, -116, 32, 0.5, 40, 'catwalk', 0x2e1527, 0xf59e0b),
    ramp('ramen_roof_stair', -80, 0, -143, 12, 4.1, 6, 'x-', 0x4a154b),

    // =========================================================================
    // 4. DISTRICT 6 — KAGAMI COMMERCIAL & SECONDARY OFFICE DISTRICT (NE Sector)
    // =========================================================================
    // Building 3 — Neon-Tech Data Bank & Server Vault (x: 32..76, z: -52..-4)
    box('bank_wall_n1', 40, 0, -52, 16, 4.0, 1.4, 'painted_metal', 0x172554, 0x06b6d4),
    box('bank_wall_n2', 66, 0, -52, 20, 4.0, 1.4, 'painted_metal', 0x172554, 0x38bdf8),
    box('bank_wall_s1', 40, 0, -4, 16, 4.0, 1.4, 'painted_metal', 0x172554, 0xf59e0b),
    box('bank_wall_s2', 66, 0, -4, 20, 4.0, 1.4, 'painted_metal', 0x172554, 0xf59e0b),
    box('bank_wall_e1', 76, 0, -40, 1.4, 4.0, 24, 'painted_metal', 0x172554, 0x06b6d4),
    box('bank_wall_e2', 76, 0, -14, 1.4, 4.0, 20, 'painted_metal', 0x172554, 0x38bdf8),
    box('bank_wall_w1', 32, 0, -42, 1.4, 4.0, 20, 'painted_metal', 0x172554, 0x06b6d4),
    box('bank_wall_w_win', 32, 0, -19, 1.4, 1.05, 10, 'painted_metal', 0x172554, 0x38bdf8),
    box('bank_wall_w2', 32, 0, -9, 1.4, 4.0, 10, 'painted_metal', 0x172554, 0xf59e0b),
    box('bank_vault_div_n', 54, 0, -42, 1.2, 3.6, 20, 'dark_steel', 0x1e293b, 0x06b6d4),
    box('bank_vault_div_s', 54, 0, -13, 1.2, 3.6, 18, 'dark_steel', 0x1e293b, 0xf59e0b),
    box('bank_teller_counter', 44, 0, -40, 2.2, 1.15, 12, 'hazard', 0x1e3a8a, 0x06b6d4),
    box('bank_sec_desk', 42, 0, -14, 5.5, 1.1, 2.2, 'hazard', 0x172554, 0xf59e0b),
    box('server_rack_1', 61, 0, -42, 2.4, 2.6, 7.5, 'crate', 0x0f172a, 0x06b6d4),
    box('server_rack_2', 69, 0, -42, 2.4, 2.6, 7.5, 'crate', 0x0f172a, 0x38bdf8),
    box('server_rack_3', 61, 0, -15, 2.4, 2.6, 7.5, 'crate', 0x0f172a, 0xd946ef),
    box('server_rack_4', 69, 0, -15, 2.4, 2.6, 7.5, 'crate', 0x0f172a, 0x06b6d4),
    box('bank_cryo_core', 65, 0, -28, 3.6, 2.8, 3.6, 'dark_steel', 0x1e3a8a, 0x22d3ee),
    box('mainframe_roof', 54, 3.6, -28, 44, 0.6, 48, 'catwalk', 0x172554, 0x06b6d4),
    box('bank_roof_cover', 54, 4.2, -28, 8, 1.3, 2.4, 'hazard', 0x1e3a8a, 0x06b6d4),
    ramp('mainframe_roof_ramp_s', 64, 0, 5, 7, 4.2, 18, 'z-', 0x1e3a8a),
    ramp('mainframe_roof_ramp_n', 46, 0, -61, 7, 4.2, 18, 'z+', 0x1e3a8a),

    // Kagami Med-Tech & Cybernetics Clinic (x: 106..154, z: -116..-68)
    box('med_wall_n', 130, 0, -116, 48, 4.0, 1.2, 'painted_metal', 0x0f2942, 0x06b6d4),
    box('med_wall_e', 154, 0, -92, 1.2, 4.0, 48, 'painted_metal', 0x0f2942, 0x38bdf8),
    box('med_wall_s1', 116, 0, -68, 20, 4.0, 1.2, 'painted_metal', 0x0f2942, 0x06b6d4),
    box('med_wall_s2', 144, 0, -68, 20, 4.0, 1.2, 'painted_metal', 0x0f2942, 0x06b6d4),
    box('med_wall_w1', 106, 0, -106, 1.2, 4.0, 20, 'painted_metal', 0x0f2942, 0x38bdf8),
    box('med_wall_w2', 106, 0, -78, 1.2, 4.0, 20, 'painted_metal', 0x0f2942, 0x38bdf8),
    box('med_reception_desk', 122, 0, -84, 6.5, 1.15, 2.0, 'hazard', 0x1e3a8a, 0x06b6d4),
    box('med_surgical_pod_1', 140, 0, -102, 4.2, 1.4, 2.6, 'crate', 0x0f172a, 0x22d3ee),
    box('med_surgical_pod_2', 140, 0, -84, 4.2, 1.4, 2.6, 'crate', 0x0f172a, 0xa855f7),
    box('med_roof', 130, 3.6, -92, 48, 0.6, 48, 'catwalk', 0x0f2942, 0x06b6d4),
    ramp('med_roof_ramp', 130, 0, -123, 14, 4.2, 6, 'x-', 0x1e3a8a),

    // North Elevated Scramble Crossroads Skybridge
    box('north_skybridge', -3, 3.6, -38, 70, 0.6, 7, 'catwalk', 0x2a1454, 0x06b6d4),

    // =========================================================================
    // 5. DISTRICT 4 — NEON NIGHTLIFE QUARTER (SW Kabukicho-Inspired Streets)
    // =========================================================================
    // Building 4A — Night-City Synth-Hotel & VIP Club (x: -78..-32, z: 22..70)
    box('market_wall_n1', -68, 0, 22, 20, 4.0, 1.4, 'painted_metal', 0x311042, 0xf43f5e),
    box('market_wall_n2', -41, 0, 22, 18, 4.0, 1.4, 'painted_metal', 0x311042, 0xf59e0b),
    box('market_wall_s1', -68, 0, 70, 20, 4.0, 1.4, 'painted_metal', 0x311042, 0xf43f5e),
    box('market_wall_s2', -41, 0, 70, 18, 4.0, 1.4, 'painted_metal', 0x311042, 0xa855f7),
    box('market_wall_w1', -78, 0, 34, 1.4, 4.0, 24, 'painted_metal', 0x311042, 0xa855f7),
    box('market_wall_w2', -78, 0, 58, 1.4, 4.0, 24, 'painted_metal', 0x311042, 0xf43f5e),
    box('hotel_wall_e1', -32, 0, 32, 1.4, 4.0, 20, 'painted_metal', 0x311042, 0xf59e0b),
    box('hotel_wall_e_win', -32, 0, 55, 1.4, 1.05, 10, 'painted_metal', 0x311042, 0xf43f5e),
    box('hotel_wall_e2', -32, 0, 65, 1.4, 4.0, 10, 'painted_metal', 0x311042, 0xa855f7),
    box('hotel_int_div_w', -68, 0, 46, 20, 3.6, 1.0, 'concrete', 0x4a154b, 0xf43f5e),
    box('hotel_int_div_e', -40, 0, 46, 16, 3.6, 1.0, 'concrete', 0x4a154b, 0xf59e0b),
    box('hotel_front_desk', -64, 0, 33, 3.2, 1.15, 9.5, 'hazard', 0x701a75, 0xf472b6),
    box('hotel_sofa_1', -44, 0, 30, 5.2, 0.95, 2.2, 'crate', 0x581c87, 0x06b6d4),
    box('hotel_sofa_2', -44, 0, 39, 5.2, 0.95, 2.2, 'crate', 0x581c87, 0xf59e0b),
    box('market_stall_1', -66, 0, 58, 7.5, 1.2, 3.2, 'hazard', 0x831843, 0xf43f5e),
    box('market_stall_2', -46, 0, 60, 6.5, 1.15, 2.8, 'crate', 0x701a75, 0x06b6d4),
    box('hotel_dj_stage', -68, 0, 65, 6.0, 1.5, 4.0, 'dark_steel', 0x3b0764, 0xd946ef),
    box('market_roof', -55, 3.6, 46, 46, 0.6, 48, 'catwalk', 0x281038, 0xf43f5e),
    box('hotel_penthouse_bar', -55, 4.2, 56, 12, 1.3, 2.4, 'hazard', 0x701a75, 0xf59e0b),
    ramp('market_roof_ramp_n', -45, 0, 13, 7, 4.2, 18, 'z+', 0x4a154b),
    ramp('market_roof_ramp_s', -65, 0, 79, 7, 4.2, 18, 'z-', 0x4a154b),

    // Building 4B — Kabuki Starlight Karaoke & Arcade Palace (x: -152..-108, z: 30..78)
    box('karaoke_wall_s', -130, 0, 78, 44, 4.0, 1.2, 'painted_metal', 0x3b0764, 0xd946ef),
    box('karaoke_wall_w', -152, 0, 54, 1.2, 4.0, 48, 'painted_metal', 0x3b0764, 0xf43f5e),
    box('karaoke_wall_n1', -142, 0, 30, 20, 4.0, 1.2, 'painted_metal', 0x3b0764, 0xd946ef),
    box('karaoke_wall_n2', -118, 0, 30, 20, 4.0, 1.2, 'painted_metal', 0x3b0764, 0x06b6d4),
    box('karaoke_wall_e1', -108, 0, 40, 1.2, 4.0, 20, 'painted_metal', 0x3b0764, 0xf43f5e),
    box('karaoke_wall_e2', -108, 0, 68, 1.2, 4.0, 20, 'painted_metal', 0x3b0764, 0xf59e0b),
    box('karaoke_stage_bar', -138, 0, 62, 8.5, 1.2, 2.6, 'hazard', 0x701a75, 0xd946ef),
    box('karaoke_booth_1', -120, 0, 44, 4.8, 1.1, 2.6, 'crate', 0x4a154b, 0x06b6d4),
    box('karaoke_booth_2', -120, 0, 64, 4.8, 1.1, 2.6, 'crate', 0x4a154b, 0xf43f5e),
    box('karaoke_roof', -130, 3.6, 54, 44, 0.6, 48, 'catwalk', 0x3b0764, 0xd946ef),
    ramp('karaoke_roof_ramp', -130, 0, 85, 14, 4.2, 6, 'x+', 0x581c87),

    // =========================================================================
    // 6. DISTRICT 7 — SKYRAIL TRANSIT DISTRICT (Station Concourse, Viaduct & Trains)
    // =========================================================================
    // Building 5 — Grand Skyrail Station & Enterable Train Carriage 01 (x: 32..78, z: 22..70)
    box('monorail_wall_n1', 40, 0, 22, 16, 4.0, 1.4, 'painted_metal', 0x27173a, 0x06b6d4),
    box('monorail_wall_n2', 67, 0, 22, 22, 4.0, 1.4, 'painted_metal', 0x27173a, 0xf59e0b),
    box('monorail_wall_s1', 40, 0, 70, 16, 4.0, 1.4, 'painted_metal', 0x27173a, 0xf43f5e),
    box('monorail_wall_s2', 67, 0, 70, 22, 4.0, 1.4, 'painted_metal', 0x27173a, 0xf59e0b),
    box('monorail_wall_e', 78, 0, 46, 1.4, 4.0, 48, 'painted_metal', 0x27173a, 0xf43f5e),
    box('monorail_wall_w1', 32, 0, 32, 1.4, 4.0, 20, 'painted_metal', 0x27173a, 0x06b6d4),
    box('monorail_wall_w_win', 32, 0, 55, 1.4, 1.05, 10, 'painted_metal', 0x27173a, 0xf59e0b),
    box('monorail_wall_w2', 32, 0, 65, 1.4, 4.0, 10, 'painted_metal', 0x27173a, 0x06b6d4),
    box('station_kiosk_1', 42, 0, 34, 4.5, 2.1, 2.2, 'crate', 0x1e3a8a, 0x06b6d4),
    box('station_kiosk_2', 42, 0, 58, 4.5, 2.1, 2.2, 'crate', 0x1e3a8a, 0xf59e0b),
    box('station_turnstile', 50, 0, 46, 1.2, 1.1, 10, 'hazard', 0x3b0764, 0xd946ef),
    box('train_wall_w1', 58, 0, 30, 0.8, 3.2, 8, 'painted_metal', 0x3b0764, 0x06b6d4),
    box('train_wall_w2', 58, 0, 46, 0.8, 3.2, 10, 'painted_metal', 0x3b0764, 0xf59e0b),
    box('train_wall_w3', 58, 0, 62, 0.8, 3.2, 8, 'painted_metal', 0x3b0764, 0x06b6d4),
    box('train_wall_e1', 70, 0, 32, 0.8, 3.2, 12, 'painted_metal', 0x3b0764, 0xd946ef),
    box('train_wall_e_win', 70, 0, 46, 0.8, 1.05, 14, 'painted_metal', 0x3b0764, 0x06b6d4),
    box('train_wall_e2', 70, 0, 60, 0.8, 3.2, 12, 'painted_metal', 0x3b0764, 0xd946ef),
    box('monorail_car_1', 64, 0, 36, 3.2, 1.05, 4.5, 'crate', 0x1e3a8a, 0x38bdf8),
    box('train_seat_2', 64, 0, 56, 3.2, 1.05, 4.5, 'crate', 0x1e3a8a, 0xf472b6),
    box('monorail_roof', 55, 3.6, 46, 46, 0.6, 48, 'catwalk', 0x231433, 0xf59e0b),
    ramp('monorail_roof_ramp_n', 45, 0, 13, 7, 4.2, 18, 'z+', 0x3b1d5e),
    ramp('monorail_roof_ramp_s', 65, 0, 79, 7, 4.2, 18, 'z-', 0x3b1d5e),
    box('south_skybridge', 0, 3.6, 46, 64, 0.6, 8, 'catwalk', 0x311042, 0xf43f5e),

    // East Skyrail Elevated Platform 02 (x: 185..235, z: 36..84, platform y = 4.2m)
    box('skyrail_east_platform', 210, 3.6, 60, 50, 0.6, 20, 'catwalk', 0x1e293b, 0x06b6d4),
    ramp('skyrail_east_ramp_w', 176, 0, 60, 18, 4.2, 7, 'x+', 0x1e3a8a),
    ramp('skyrail_east_ramp_e', 244, 0, 60, 18, 4.2, 7, 'x-', 0x1e3a8a),
    box('skyrail_east_shelter', 210, 4.2, 60, 14, 1.25, 2.2, 'hazard', 0x0f172a, 0xf59e0b),

    // =========================================================================
    // 7. NORTH CYBER-MALL & SOUTH TECH-BAZAAR PAVILIONS
    // =========================================================================
    box('nmall_wall_n1', -19, 0, -118, 18, 4.0, 1.4, 'painted_metal', 0x1e1136, 0x06b6d4),
    box('nmall_wall_n2', 19, 0, -118, 18, 4.0, 1.4, 'painted_metal', 0x1e1136, 0x06b6d4),
    box('nmall_wall_w', -28, 0, -100, 1.4, 4.0, 36, 'painted_metal', 0x1e1136, 0xa855f7),
    box('nmall_wall_e', 28, 0, -100, 1.4, 4.0, 36, 'painted_metal', 0x1e1136, 0x06b6d4),
    box('nmall_wall_s1', -19, 0, -82, 18, 4.0, 1.4, 'painted_metal', 0x1e1136, 0xf43f5e),
    box('nmall_wall_s2', 19, 0, -82, 18, 4.0, 1.4, 'painted_metal', 0x1e1136, 0xf43f5e),
    box('nmall_counter_w', -14, 0, -102, 8, 1.15, 2.4, 'hazard', 0x3b0764, 0x06b6d4),
    box('nmall_counter_e', 14, 0, -102, 8, 1.15, 2.4, 'hazard', 0x1e3a8a, 0xf59e0b),
    box('north_plaza_monolith', -6, 0, -100, 3.2, 3.6, 3.2, 'pillar', 0x261247, 0x06b6d4),
    box('nmall_roof', 0, 3.6, -100, 56, 0.6, 36, 'catwalk', 0x261247, 0x06b6d4),
    ramp('nmall_ramp_w', -35, 0, -100, 14, 4.2, 7, 'x+', 0x331d63),
    ramp('nmall_ramp_e', 35, 0, -100, 14, 4.2, 7, 'x-', 0x331d63),
    box('north_spawn_shield', -24, 0, -148, 18, 4.8, 2.2, 'concrete', 0x1e1136, 0x06b6d4),

    box('sbazaar_wall_s1', -19, 0, 118, 18, 4.0, 1.4, 'painted_metal', 0x261033, 0xf43f5e),
    box('sbazaar_wall_s2', 19, 0, 118, 18, 4.0, 1.4, 'painted_metal', 0x261033, 0xf43f5e),
    box('sbazaar_wall_w', -28, 0, 100, 1.4, 4.0, 36, 'painted_metal', 0x261033, 0xa855f7),
    box('sbazaar_wall_e', 28, 0, 100, 1.4, 4.0, 36, 'painted_metal', 0x261033, 0xf59e0b),
    box('sbazaar_wall_n1', -19, 0, 82, 18, 4.0, 1.4, 'painted_metal', 0x261033, 0x06b6d4),
    box('sbazaar_wall_n2', 19, 0, 82, 18, 4.0, 1.4, 'painted_metal', 0x261033, 0x06b6d4),
    box('sbazaar_stall_w', -14, 0, 100, 8, 1.15, 2.4, 'hazard', 0x701a75, 0xf43f5e),
    box('sbazaar_stall_e', 14, 0, 100, 8, 1.15, 2.4, 'hazard', 0x4a154b, 0xf59e0b),
    box('south_plaza_monolith', -6, 0, 100, 3.2, 3.6, 3.2, 'pillar', 0x311042, 0xf43f5e),
    box('sbazaar_roof', 0, 3.6, 100, 56, 0.6, 36, 'catwalk', 0x311042, 0xf43f5e),
    ramp('sbazaar_ramp_w', -35, 0, 100, 14, 4.2, 7, 'x+', 0x4a154b),
    ramp('sbazaar_ramp_e', 35, 0, 100, 14, 4.2, 7, 'x-', 0x4a154b),
    box('south_spawn_shield', 24, 0, 148, 18, 4.8, 2.2, 'concrete', 0x261033, 0xf43f5e),

    // =========================================================================
    // 8. WEST & EAST GALLERIA BLOCKS + SLIDE DUCTS
    // =========================================================================
    box('west_hab_wall_w', -132, 0, 0, 1.6, 4.0, 72, 'concrete', 0x1e1638, 0xa855f7),
    box('west_hab_wall_n', -114, 0, -36, 36, 4.0, 1.6, 'concrete', 0x1e1638, 0x06b6d4),
    box('west_hab_wall_s', -114, 0, 36, 36, 4.0, 1.6, 'concrete', 0x1e1638, 0xf43f5e),
    box('west_hab_wall_e1', -96, 0, -24, 1.6, 4.0, 20, 'concrete', 0x1e1638, 0xa855f7),
    box('west_hab_wall_e2', -96, 0, 0, 1.6, 4.0, 12, 'concrete', 0x1e1638, 0x06b6d4),
    box('west_hab_wall_e3', -96, 0, 24, 1.6, 4.0, 20, 'concrete', 0x1e1638, 0xf43f5e),
    box('west_hab_counter_1', -114, 0, -16, 8, 1.15, 2.6, 'hazard', 0x3b0764, 0xa855f7),
    box('west_hab_counter_2', -114, 0, 16, 8, 1.15, 2.6, 'hazard', 0x1e3a8a, 0x06b6d4),
    box('west_highway_bridge', -114, 3.6, 0, 36, 0.6, 72, 'catwalk', 0x26184a, 0xa855f7),
    ramp('west_hab_n_ramp', -101, 0, -45, 8, 4.2, 18, 'z+', 0x2e1d59),
    ramp('west_hab_s_ramp', -101, 0, 45, 8, 4.2, 18, 'z-', 0x2e1d59),

    box('east_mall_wall_e', 132, 0, 0, 1.6, 4.0, 72, 'concrete', 0x172042, 0x06b6d4),
    box('east_mall_wall_n', 114, 0, -36, 36, 4.0, 1.6, 'concrete', 0x172042, 0x06b6d4),
    box('east_mall_wall_s', 114, 0, 36, 36, 4.0, 1.6, 'concrete', 0x172042, 0xf43f5e),
    box('east_mall_wall_w1', 96, 0, -24, 1.6, 4.0, 20, 'concrete', 0x172042, 0x06b6d4),
    box('east_mall_wall_w2', 96, 0, 0, 1.6, 4.0, 12, 'concrete', 0x172042, 0xf59e0b),
    box('east_mall_wall_w3', 96, 0, 24, 1.6, 4.0, 20, 'concrete', 0x172042, 0xf43f5e),
    box('east_mall_counter_1', 114, 0, -16, 8, 1.15, 2.6, 'hazard', 0x1e3a8a, 0x06b6d4),
    box('east_mall_counter_2', 114, 0, 16, 8, 1.15, 2.6, 'hazard', 0x701a75, 0xf59e0b),
    box('east_highway_bridge', 114, 3.6, 0, 36, 0.6, 72, 'catwalk', 0x1c2a56, 0x06b6d4),
    ramp('east_mall_n_ramp', 101, 0, -45, 8, 4.2, 18, 'z+', 0x1e3a8a),
    ramp('east_mall_s_ramp', 101, 0, 45, 8, 4.2, 18, 'z-', 0x1e3a8a),

    box('slide_duct_west', -86, 1.3, 8, 10, 2.6, 3.6, 'painted_metal', 0x2e1065, 0xf59e0b),
    box('slide_duct_west_post_l', -91.5, 0, 8, 1.2, 3.9, 3.8, 'dark_steel', 0x140c2e),
    box('slide_duct_west_post_r', -80.5, 0, 8, 1.2, 3.9, 3.8, 'dark_steel', 0x140c2e),

    box('slide_duct_east', 86, 1.3, 8, 10, 2.6, 3.6, 'painted_metal', 0x2e1065, 0xf59e0b),
    box('slide_duct_east_post_l', 80.5, 0, 8, 1.2, 3.9, 3.8, 'dark_steel', 0x140c2e),
    box('slide_duct_east_post_r', 91.5, 0, 8, 1.2, 3.9, 3.8, 'dark_steel', 0x140c2e),

    box('west_cross_skybridge_n', -87, 3.6, -24, 18, 0.6, 6, 'catwalk', 0x2a1454, 0xa855f7),
    box('west_cross_skybridge_s', -87, 3.6, 28, 18, 0.6, 6, 'catwalk', 0x2a1454, 0xf43f5e),
    box('east_cross_skybridge_n', 86, 3.6, -24, 20, 0.6, 6, 'catwalk', 0x1e3a8a, 0x06b6d4),
    box('east_cross_skybridge_s', 87, 3.6, 28, 18, 0.6, 6, 'catwalk', 0x2a1454, 0xf59e0b),

    box('ave_barricade_n1', -14, 0, -64, 6.0, 1.35, 1.6, 'hazard', 0x2e1065, 0x06b6d4),
    box('ave_barricade_n2', 14, 0, -64, 6.0, 1.35, 1.6, 'hazard', 0x2e1065, 0xa855f7),
    box('ave_barricade_s1', -14, 0, 64, 6.0, 1.35, 1.6, 'hazard', 0x2e1065, 0xf43f5e),
    box('ave_barricade_s2', 14, 0, 64, 6.0, 1.35, 1.6, 'hazard', 0x2e1065, 0xf59e0b),

    // =========================================================================
    // 9. DISTRICT 5 — OLD CYBERIA RESIDENTIAL NEIGHBOURHOOD (West Sector x: -380..-190)
    // Enterable Houses (Type A, Type B, Type C) + Varied Low-Rise Tokyo Homes
    // =========================================================================
    // House Type A-01 (Compact 2-Storey Tokyo House: x: -232..-200, z: -62..-30)
    box('res_a1_wall_n', -216, 0, -62, 32, 3.4, 1.0, 'concrete', 0x334155, 0x38bdf8),
    box('res_a1_wall_w', -232, 0, -46, 1.0, 3.4, 32, 'concrete', 0x334155, 0x38bdf8),
    box('res_a1_wall_s1', -226, 0, -30, 12, 3.4, 1.0, 'concrete', 0x334155, 0xf59e0b),
    box('res_a1_wall_s2', -206, 0, -30, 12, 3.4, 1.0, 'concrete', 0x334155, 0xf59e0b),
    box('res_a1_wall_e1', -200, 0, -56, 1.0, 3.4, 12, 'concrete', 0x334155, 0x38bdf8),
    box('res_a1_wall_e2', -200, 0, -36, 1.0, 3.4, 12, 'concrete', 0x334155, 0x38bdf8),
    box('res_a1_kitchen_counter', -224, 0, -54, 6.5, 1.05, 1.8, 'hazard', 0x1e293b, 0xf59e0b),
    box('res_a1_dining_table', -212, 0, -52, 3.2, 0.95, 2.4, 'crate', 0x475569, 0x38bdf8),
    box('res_a1_living_sofa', -224, 0, -40, 2.0, 0.9, 4.5, 'crate', 0x312e81, 0xa855f7),
    box('res_a1_floor2_slab', -216, 3.1, -46, 32, 0.5, 32, 'catwalk', 0x1e293b, 0x38bdf8),
    box('res_a1_f2_bed', -224, 3.6, -54, 3.6, 0.85, 2.6, 'crate', 0x3b0764, 0xf472b6),
    ramp('res_a1_stair_f2', -216, 0, -68, 12, 3.6, 5.5, 'x+', 0x334155),

    // House Type B-01 (Narrow 2-Storey Townhouse: x: -232..-200, z: 30..62)
    box('res_b1_wall_s', -216, 0, 62, 32, 3.4, 1.0, 'concrete', 0x27272a, 0xf59e0b),
    box('res_b1_wall_w', -232, 0, 46, 1.0, 3.4, 32, 'concrete', 0x27272a, 0xf59e0b),
    box('res_b1_wall_n1', -226, 0, 30, 12, 3.4, 1.0, 'concrete', 0x27272a, 0x06b6d4),
    box('res_b1_wall_n2', -206, 0, 30, 12, 3.4, 1.0, 'concrete', 0x27272a, 0x06b6d4),
    box('res_b1_wall_e1', -200, 0, 36, 1.0, 3.4, 12, 'concrete', 0x27272a, 0xf59e0b),
    box('res_b1_wall_e2', -200, 0, 56, 1.0, 3.4, 12, 'concrete', 0x27272a, 0xf59e0b),
    box('res_b1_kotatsu_table', -218, 0, 46, 3.4, 0.9, 3.4, 'crate', 0x7c2d12, 0xf59e0b),
    box('res_b1_floor2_slab', -216, 3.1, 46, 32, 0.5, 32, 'catwalk', 0x27272a, 0xf59e0b),
    ramp('res_b1_stair_f2', -216, 0, 68, 12, 3.6, 5.5, 'x+', 0x3f3f46),

    // House Type C-01 (Sakura-Sou 3-Storey Walk-Up Apartment Building: x: -328..-280, z: -36..36)
    box('res_apt_wall_w', -328, 0, 0, 1.4, 4.0, 72, 'concrete', 0x1e293b, 0x06b6d4),
    box('res_apt_wall_n1', -318, 0, -36, 20, 4.0, 1.4, 'concrete', 0x1e293b, 0x06b6d4),
    box('res_apt_wall_n2', -290, 0, -36, 20, 4.0, 1.4, 'concrete', 0x1e293b, 0x06b6d4),
    box('res_apt_wall_s1', -318, 0, 36, 20, 4.0, 1.4, 'concrete', 0x1e293b, 0xf59e0b),
    box('res_apt_wall_s2', -290, 0, 36, 20, 4.0, 1.4, 'concrete', 0x1e293b, 0xf59e0b),
    box('res_apt_wall_e1', -280, 0, -22, 1.4, 4.0, 24, 'concrete', 0x1e293b, 0x06b6d4),
    box('res_apt_wall_e2', -280, 0, 22, 1.4, 4.0, 24, 'concrete', 0x1e293b, 0xf59e0b),
    box('res_apt_mailbox_bank', -292, 0, -10, 2.2, 1.8, 6.0, 'crate', 0x334155, 0x06b6d4),
    box('res_apt_unit_div', -308, 0, 0, 24, 3.6, 1.0, 'concrete', 0x334155, 0xf59e0b),
    box('res_apt_f2_slab', -304, 3.6, 0, 48, 0.6, 72, 'catwalk', 0x1e293b, 0x06b6d4),
    ramp('res_apt_stair_f1_f2_n', -304, 0, -45, 7, 4.2, 18, 'z+', 0x334155),
    ramp('res_apt_stair_f1_f2_s', -304, 0, 45, 7, 4.2, 18, 'z-', 0x334155),
    box('res_apt_f3_roof_slab', -304, 7.8, 0, 36, 0.6, 48, 'catwalk', 0x0f172a, 0xa855f7),
    ramp('res_apt_stair_f2_f3', -318, 4.2, 29, 5.5, 4.2, 10, 'z-', 0x334155),

    // =========================================================================
    // 10. DISTRICT 8 — CYBERIA INDUSTRIAL & TECH YARD (East Sector x: 260..420)
    // =========================================================================
    // Industrial Warehouse 01 (Mecha-Assembly Hall: x: 280..350, z: -110..-40)
    box('ind_wh1_wall_n', 315, 0, -110, 70, 4.2, 1.4, 'dark_steel', 0x1e293b, 0xf59e0b),
    box('ind_wh1_wall_e', 350, 0, -75, 1.4, 4.2, 70, 'dark_steel', 0x1e293b, 0xf59e0b),
    box('ind_wh1_wall_s1', 295, 0, -40, 30, 4.2, 1.4, 'dark_steel', 0x1e293b, 0x06b6d4),
    box('ind_wh1_wall_s2', 335, 0, -40, 30, 4.2, 1.4, 'dark_steel', 0x1e293b, 0x06b6d4),
    box('ind_wh1_wall_w1', 280, 0, -95, 1.4, 4.2, 30, 'dark_steel', 0x1e293b, 0xf59e0b),
    box('ind_wh1_wall_w2', 280, 0, -55, 1.4, 4.2, 30, 'dark_steel', 0x1e293b, 0xf59e0b),
    box('ind_wh1_press_machine', 315, 0, -85, 8.0, 2.8, 4.5, 'crate', 0x334155, 0xf59e0b),
    box('ind_wh1_control_desk', 332, 0, -62, 6.0, 1.2, 2.4, 'hazard', 0x0f172a, 0x06b6d4),
    box('ind_wh1_roof', 315, 3.6, -75, 70, 0.6, 70, 'catwalk', 0x1e293b, 0xf59e0b),
    ramp('ind_wh1_ramp', 315, 0, -119, 16, 4.2, 7, 'x+', 0x334155),

    // Industrial Reactor Substation 02 (x: 280..350, z: 40..110)
    box('ind_sub2_wall_s', 315, 0, 110, 70, 4.2, 1.4, 'dark_steel', 0x1e293b, 0x06b6d4),
    box('ind_sub2_wall_e', 350, 0, 75, 1.4, 4.2, 70, 'dark_steel', 0x1e293b, 0x06b6d4),
    box('ind_sub2_wall_n1', 295, 0, 40, 30, 4.2, 1.4, 'dark_steel', 0x1e293b, 0xf59e0b),
    box('ind_sub2_wall_n2', 335, 0, 40, 30, 4.2, 1.4, 'dark_steel', 0x1e293b, 0xf59e0b),
    box('ind_sub2_wall_w1', 280, 0, 55, 1.4, 4.2, 30, 'dark_steel', 0x1e293b, 0x06b6d4),
    box('ind_sub2_wall_w2', 280, 0, 95, 1.4, 4.2, 30, 'dark_steel', 0x1e293b, 0x06b6d4),
    box('ind_sub2_turbine_1', 308, 0, 75, 5.0, 2.8, 10.0, 'crate', 0x0f172a, 0x06b6d4),
    box('ind_sub2_turbine_2', 328, 0, 75, 5.0, 2.8, 10.0, 'crate', 0x0f172a, 0xf59e0b),
    box('ind_sub2_roof', 315, 3.6, 75, 70, 0.6, 70, 'catwalk', 0x1e293b, 0x06b6d4),
    ramp('ind_sub2_ramp', 315, 0, 119, 16, 4.2, 7, 'x+', 0x334155),

    // =========================================================================
    // 11. DISTRICT 9 — CYBERIA WATERFRONT & CANAL PROMENADE (South Sector z: 210..320)
    // =========================================================================
    // Canal Retaining Parapets with 3 Wide Bridge Openings (Center x:-16..16, West x:-126..-94, East x:94..126)
    box('canal_parapet_n_w', -60, 0, 222, 68, 1.1, 1.2, 'concrete', 0x1e293b, 0x06b6d4),
    box('canal_parapet_n_e', 60, 0, 222, 68, 1.1, 1.2, 'concrete', 0x1e293b, 0x06b6d4),
    box('canal_parapet_s_w', -60, 0, 242, 68, 1.1, 1.2, 'concrete', 0x1e293b, 0xd946ef),
    box('canal_parapet_s_e', 60, 0, 242, 68, 1.1, 1.2, 'concrete', 0x1e293b, 0xd946ef),
    // Enterable Waterfront Pier Pavilion (x: -40..40, z: 255..295)
    box('pier_wall_w', -40, 0, 275, 1.4, 4.0, 40, 'painted_metal', 0x0f2942, 0x06b6d4),
    box('pier_wall_e', 40, 0, 275, 1.4, 4.0, 40, 'painted_metal', 0x0f2942, 0x06b6d4),
    box('pier_wall_n1', -24, 0, 255, 32, 4.0, 1.4, 'painted_metal', 0x0f2942, 0x06b6d4),
    box('pier_wall_n2', 24, 0, 255, 32, 4.0, 1.4, 'painted_metal', 0x0f2942, 0x06b6d4),
    box('pier_wall_s1', -24, 0, 295, 32, 4.0, 1.4, 'painted_metal', 0x0f2942, 0xd946ef),
    box('pier_wall_s2', 24, 0, 295, 32, 4.0, 1.4, 'painted_metal', 0x0f2942, 0xd946ef),
    box('pier_bar_counter', 0, 0, 275, 10.0, 1.15, 2.6, 'hazard', 0x1e3a8a, 0x06b6d4),
    box('pier_roof', 0, 3.6, 275, 80, 0.6, 40, 'catwalk', 0x0f2942, 0x06b6d4),
    ramp('pier_ramp_w', -49, 0, 275, 18, 4.2, 7, 'x+', 0x1e3a8a),
    ramp('pier_ramp_e', 49, 0, 275, 18, 4.2, 7, 'x-', 0x1e3a8a),

    // =========================================================================
    // 12. DISTRICT 10 — OUTER SECTOR COMMAND TOWERS (±150m & ±420m Anchor Complexes)
    // =========================================================================
    // Building 10: NW Cyber-Precinct Tower Base (x: -170..-130, z: -170..-130)
    box('nw_tower_wall_n', -150, 0, -170, 40, 4.0, 1.4, 'painted_metal', 0x1e1038, 0x06b6d4),
    box('nw_tower_wall_w', -170, 0, -150, 1.4, 4.0, 40, 'painted_metal', 0x1e1038, 0xa855f7),
    box('nw_tower_wall_s1', -162, 0, -130, 16, 4.0, 1.4, 'painted_metal', 0x1e1038, 0x06b6d4),
    box('nw_tower_wall_s2', -138, 0, -130, 16, 4.0, 1.4, 'painted_metal', 0x1e1038, 0x06b6d4),
    box('nw_tower_wall_e1', -130, 0, -162, 1.4, 4.0, 16, 'painted_metal', 0x1e1038, 0xa855f7),
    box('nw_tower_wall_e2', -130, 0, -138, 1.4, 4.0, 16, 'painted_metal', 0x1e1038, 0xa855f7),
    box('nw_tower_desk', -150, 0, -154, 8.0, 1.15, 2.4, 'hazard', 0x1e3a8a, 0x06b6d4),
    box('sky_monolith_nw', -158, 0, -158, 6.0, 3.6, 6.0, 'pillar', 0x1e1038, 0x06b6d4),
    box('nw_tower_roof', -150, 3.6, -150, 40, 0.6, 40, 'catwalk', 0x261247, 0x06b6d4),
    ramp('nw_tower_ramp', -150, 0, -121, 7, 4.2, 18, 'z-', 0x331d63),

    // Building 11: NE Bio-Synth Lab Tower Base (x: 130..170, z: -170..-130)
    box('ne_tower_wall_n', 150, 0, -170, 40, 4.0, 1.4, 'painted_metal', 0x172554, 0x06b6d4),
    box('ne_tower_wall_e', 170, 0, -150, 1.4, 4.0, 40, 'painted_metal', 0x172554, 0x38bdf8),
    box('ne_tower_wall_s1', 138, 0, -130, 16, 4.0, 1.4, 'painted_metal', 0x172554, 0xa855f7),
    box('ne_tower_wall_s2', 162, 0, -130, 16, 4.0, 1.4, 'painted_metal', 0x172554, 0xa855f7),
    box('ne_tower_wall_w1', 130, 0, -162, 1.4, 4.0, 16, 'painted_metal', 0x172554, 0x06b6d4),
    box('ne_tower_wall_w2', 130, 0, -138, 1.4, 4.0, 16, 'painted_metal', 0x172554, 0x06b6d4),
    box('ne_tower_desk', 150, 0, -154, 8.0, 1.15, 2.4, 'hazard', 0x3b0764, 0xd946ef),
    box('sky_monolith_ne', 158, 0, -158, 6.0, 3.6, 6.0, 'pillar', 0x1e1038, 0xa855f7),
    box('ne_tower_roof', 150, 3.6, -150, 40, 0.6, 40, 'catwalk', 0x172554, 0xa855f7),
    ramp('ne_tower_ramp', 162, 0, -121, 7, 4.2, 18, 'z-', 0x1e3a8a),

    // Building 12: SW Cyber-Dojo Tower Base (x: -170..-130, z: 130..170)
    box('sw_tower_wall_s', -150, 0, 170, 40, 4.0, 1.4, 'painted_metal', 0x311042, 0xf43f5e),
    box('sw_tower_wall_w', -170, 0, 150, 1.4, 4.0, 40, 'painted_metal', 0x311042, 0xa855f7),
    box('sw_tower_wall_n1', -162, 0, 130, 16, 4.0, 1.4, 'painted_metal', 0x311042, 0xf43f5e),
    box('sw_tower_wall_n2', -138, 0, 130, 16, 4.0, 1.4, 'painted_metal', 0x311042, 0xf43f5e),
    box('sw_tower_wall_e1', -130, 0, 138, 1.4, 4.0, 16, 'painted_metal', 0x311042, 0xf59e0b),
    box('sw_tower_wall_e2', -130, 0, 162, 1.4, 4.0, 16, 'painted_metal', 0x311042, 0xf59e0b),
    box('sw_tower_desk', -150, 0, 154, 8.0, 1.15, 2.4, 'hazard', 0x701a75, 0xf43f5e),
    box('sky_monolith_sw', -158, 0, 158, 6.0, 3.6, 6.0, 'pillar', 0x1e1038, 0xf43f5e),
    box('sw_tower_roof', -150, 3.6, 150, 40, 0.6, 40, 'catwalk', 0x311042, 0xf43f5e),
    ramp('sw_tower_ramp', -150, 0, 121, 7, 4.2, 18, 'z+', 0x4a154b),

    // Building 13: SE Mech-Foundry Tower Base (x: 130..170, z: 130..170)
    box('se_tower_wall_s', 150, 0, 170, 40, 4.0, 1.4, 'painted_metal', 0x27173a, 0xf59e0b),
    box('se_tower_wall_e', 170, 0, 150, 1.4, 4.0, 40, 'painted_metal', 0x27173a, 0xf43f5e),
    box('se_tower_wall_n1', 138, 0, 130, 16, 4.0, 1.4, 'painted_metal', 0x27173a, 0x06b6d4),
    box('se_tower_wall_n2', 162, 0, 130, 16, 4.0, 1.4, 'painted_metal', 0x27173a, 0x06b6d4),
    box('se_tower_wall_w1', 130, 0, 138, 1.4, 4.0, 16, 'painted_metal', 0x27173a, 0xf59e0b),
    box('se_tower_wall_w2', 130, 0, 162, 1.4, 4.0, 16, 'painted_metal', 0x27173a, 0xf59e0b),
    box('se_tower_desk', 150, 0, 154, 8.0, 1.15, 2.4, 'hazard', 0x1e3a8a, 0xf59e0b),
    box('sky_monolith_se', 158, 0, 158, 6.0, 3.6, 6.0, 'pillar', 0x1e1038, 0xf59e0b),
    box('se_tower_roof', 150, 3.6, 150, 40, 0.6, 40, 'catwalk', 0x231433, 0xf59e0b),
    ramp('se_tower_ramp', 150, 0, 121, 7, 4.2, 18, 'z+', 0x3b1d5e),

    // Exterior-Only Sealed Architectural Towers (Clearly sealed with solid base plinths — Part 15F)
    box('sealed_shinjuku_monolith_w', -240, 0, -160, 24, 32, 24, 'dark_steel', 0x120a26, 0xa855f7),
    box('sealed_kagami_spire_e', 240, 0, -160, 24, 36, 24, 'dark_steel', 0x0f172a, 0x06b6d4),

    // 4 Far-Horizon Outer Ring Enterable Command Complexes (±420m across the 1,200x1,200m Megacity)
    // Far NW Shinjuku West Gate Depot (x: -450..-390, z: -450..-390)
    box('far_nw_wall_n', -420, 0, -450, 60, 4.2, 1.4, 'painted_metal', 0x1e1b4b, 0x06b6d4),
    box('far_nw_wall_w', -450, 0, -420, 1.4, 4.2, 60, 'painted_metal', 0x1e1b4b, 0xa855f7),
    box('far_nw_wall_s1', -438, 0, -390, 24, 4.2, 1.4, 'painted_metal', 0x1e1b4b, 0x06b6d4),
    box('far_nw_wall_s2', -402, 0, -390, 24, 4.2, 1.4, 'painted_metal', 0x1e1b4b, 0x06b6d4),
    box('far_nw_console', -420, 0, -420, 9.0, 1.2, 2.8, 'hazard', 0x1e3a8a, 0x06b6d4),
    box('far_nw_roof', -420, 3.6, -420, 60, 0.6, 60, 'catwalk', 0x1e1b4b, 0x06b6d4),
    ramp('far_nw_ramp', -420, 0, -380, 8, 4.2, 18, 'z-', 0x312e81),

    // Far NE Akiba North Logistics Hub (x: 390..450, z: -450..-390)
    box('far_ne_wall_n', 420, 0, -450, 60, 4.2, 1.4, 'painted_metal', 0x172554, 0x06b6d4),
    box('far_ne_wall_e', 450, 0, -420, 1.4, 4.2, 60, 'painted_metal', 0x172554, 0xf59e0b),
    box('far_ne_wall_s1', 402, 0, -390, 24, 4.2, 1.4, 'painted_metal', 0x172554, 0x06b6d4),
    box('far_ne_wall_s2', 438, 0, -390, 24, 4.2, 1.4, 'painted_metal', 0x172554, 0x06b6d4),
    box('far_ne_console', 420, 0, -420, 9.0, 1.2, 2.8, 'hazard', 0x1e3a8a, 0xf59e0b),
    box('far_ne_roof', 420, 3.6, -420, 60, 0.6, 60, 'catwalk', 0x172554, 0xf59e0b),
    ramp('far_ne_ramp', 420, 0, -380, 8, 4.2, 18, 'z-', 0x1e3a8a),

    // Far SW Shibuya South Terminal (x: -450..-390, z: 390..450)
    box('far_sw_wall_s', -420, 0, 450, 60, 4.2, 1.4, 'painted_metal', 0x311042, 0xf43f5e),
    box('far_sw_wall_w', -450, 0, 420, 1.4, 4.2, 60, 'painted_metal', 0x311042, 0xa855f7),
    box('far_sw_wall_n1', -438, 0, 390, 24, 4.2, 1.4, 'painted_metal', 0x311042, 0xf43f5e),
    box('far_sw_wall_n2', -402, 0, 390, 24, 4.2, 1.4, 'painted_metal', 0x311042, 0xf43f5e),
    box('far_sw_console', -420, 0, 420, 9.0, 1.2, 2.8, 'hazard', 0x701a75, 0xf43f5e),
    box('far_sw_roof', -420, 3.6, 420, 60, 0.6, 60, 'catwalk', 0x311042, 0xf43f5e),
    ramp('far_sw_ramp', -420, 0, 380, 8, 4.2, 18, 'z+', 0x4a154b),

    // Far SE Shinagawa Harbor Foundry (x: 390..450, z: 390..450)
    box('far_se_wall_s', 420, 0, 450, 60, 4.2, 1.4, 'painted_metal', 0x27173a, 0xf59e0b),
    box('far_se_wall_e', 450, 0, 420, 1.4, 4.2, 60, 'painted_metal', 0x27173a, 0xf43f5e),
    box('far_se_wall_n1', 402, 0, 390, 24, 4.2, 1.4, 'painted_metal', 0x27173a, 0x06b6d4),
    box('far_se_wall_n2', 438, 0, 390, 24, 4.2, 1.4, 'painted_metal', 0x27173a, 0x06b6d4),
    box('far_se_console', 420, 0, 420, 9.0, 1.2, 2.8, 'hazard', 0x1e3a8a, 0xf59e0b),
    box('far_se_roof', 420, 3.6, 420, 60, 0.6, 60, 'catwalk', 0x27173a, 0xf59e0b),
    ramp('far_se_ramp', 420, 0, 380, 8, 4.2, 18, 'z+', 0x3b1d5e),
  ];

  return colliders;
}

export const CYBERIA_1999_SPAWNS: SpawnPoint[] = [
  // Team Alpha (North Boulevard, Shinto Electric Market & Kagami Data Bank)
  { id: 'spawn_alpha_1', x: -8, y: 0, z: -68, yaw: Math.PI, team: 'alpha' },
  { id: 'spawn_alpha_2', x: 8, y: 0, z: -68, yaw: Math.PI, team: 'alpha' },
  { id: 'spawn_alpha_3', x: -55, y: 0, z: -60, yaw: Math.PI, team: 'alpha' },
  { id: 'spawn_alpha_4', x: 52, y: 0, z: -60, yaw: Math.PI, team: 'alpha' },
  { id: 'spawn_alpha_5', x: 0, y: 0, z: -32, yaw: Math.PI, team: 'alpha' },
  { id: 'spawn_alpha_6', x: -126, y: 0, z: -48, yaw: Math.PI * 0.5, team: 'alpha' },

  // Team Omega (South Boulevard, Nightlife Quarter, Skyrail Station & Waterfront)
  { id: 'spawn_omega_1', x: -8, y: 0, z: 74, yaw: 0, team: 'omega' },
  { id: 'spawn_omega_2', x: 8, y: 0, z: 74, yaw: 0, team: 'omega' },
  { id: 'spawn_omega_3', x: -54, y: 0, z: 76, yaw: 0, team: 'omega' },
  { id: 'spawn_omega_4', x: 52, y: 0, z: 76, yaw: 0, team: 'omega' },
  { id: 'spawn_omega_5', x: 0, y: 0, z: 36, yaw: 0, team: 'omega' },
  { id: 'spawn_omega_6', x: 0, y: 0, z: 248, yaw: 0, team: 'omega' },

  // Multi-District FFA Spawns (Market, Residential, Nightlife, Skyrail, Industrial, Waterfront)
  { id: 'spawn_ffa_w', x: -86, y: 0, z: -18, yaw: -Math.PI / 2, team: 'none' },
  { id: 'spawn_ffa_e', x: 86, y: 0, z: -18, yaw: Math.PI / 2, team: 'none' },
  { id: 'spawn_ffa_nw', x: -56, y: 0, z: -18, yaw: 0, team: 'none' },
  { id: 'spawn_ffa_ne', x: 44, y: 0, z: -28, yaw: Math.PI / 2, team: 'none' },
  { id: 'spawn_ffa_sw', x: -52, y: 0, z: 34, yaw: Math.PI, team: 'none' },
  { id: 'spawn_ffa_se', x: 46, y: 0, z: 46, yaw: -Math.PI / 2, team: 'none' },
  { id: 'spawn_ffa_res', x: -192, y: 0, z: 0, yaw: -Math.PI / 2, team: 'none' },
  { id: 'spawn_ffa_ind', x: 268, y: 0, z: 0, yaw: Math.PI / 2, team: 'none' },
];
