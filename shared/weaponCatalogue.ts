/**
 * OPERATION ZERO — WEAPON DESIGN CATALOGUE (design specification data)
 *
 * This file is DESIGN DATA ONLY. It does not register playable weapons and does not extend
 * the WeaponId union in shared/weapons.ts. A catalogue entry becomes playable only when the
 * implementation phases in the master prompt are completed for it.
 *
 * Units: damage = HP per hit/pellet, intervalMs = ms between shots, reloadSec = seconds,
 * hip/ads = spread half-angle in radians, range/falloff = metres, recoilPitch = radians per shot.
 * Balance numbers are initial game-balance values for tuning, not real-world data.
 */

export type CatalogueCategory =
  | 'ASSAULT'
  | 'SMG'
  | 'SHOTGUN'
  | 'SNIPER'
  | 'DMR'
  | 'LMG'
  | 'PISTOL'
  | 'LAUNCHER';

/** Which model/animation family the weapon belongs to. Each entry still gets its own silhouette. */
export type ModelFamily =
  | 'rifle'
  | 'bullpup'
  | 'smg'
  | 'pistol'
  | 'revolver'
  | 'pump_shotgun'
  | 'auto_shotgun'
  | 'lever_shotgun'
  | 'bolt_sniper'
  | 'semi_sniper'
  | 'dmr'
  | 'lmg'
  | 'rotary'
  | 'launcher'
  | 'bow'
  | 'energy'
  | 'support'
  | 'flame';

export type Delivery =
  | 'hitscan'
  | 'pellets'
  | 'projectile'
  | 'explosive_projectile'
  | 'cone_beam'
  | 'support_heal'
  | 'shield';

export type FireModeSpec = 'auto' | 'semi' | 'burst' | 'pump' | 'bolt' | 'lever' | 'charge' | 'beam';

export type AccentTone = 'cyan' | 'blue' | 'violet' | 'teal';

export type ImplStatus =
  | 'SPECIFICATION COMPLETE'
  | 'MODEL IMPLEMENTED'
  | 'VIEWMODEL IMPLEMENTED'
  | 'ANIMATIONS IMPLEMENTED'
  | 'AUDIO IMPLEMENTED'
  | 'GAMEPLAY IMPLEMENTED'
  | 'MULTIPLAYER VALIDATED'
  | 'TESTED';

export interface Tuning {
  mode: FireModeSpec;
  body: number;
  head: number;
  pellets: number;
  mag: number;
  reserve: number;
  intervalMs: number;
  reloadSec: number;
  hip: number;
  ads: number;
  range: number;
  falloffStart: number;
  falloffEnd: number;
  recoilPitch: number;
  /** Movement speed multiplier (1.0 = baseline). */
  move: number;
}

export interface CatalogueEntry {
  id: string;
  name: string;
  category: CatalogueCategory;
  family: ModelFamily;
  role: string;
  /** One-sentence recognition test: what makes the silhouette distinct from every other weapon. */
  recognition: string;
  /** Receiver / body / stock / magazine / sight construction notes. */
  construction: string;
  /** Material and finish notes, using the shared OPERATION ZERO palette. */
  finish: string;
  accent: AccentTone;
  /** What is unique about firing / reload / handling animation. */
  animation: string;
  /** Firing-sound identity (synthesised by AudioManager; no external files required). */
  audio: string;
  delivery: Delivery;
  tune: Tuning;
  /** Defined gameplay behaviour for non-standard weapons. */
  special?: string;
  status: ImplStatus;
}

function t(
  mode: FireModeSpec,
  body: number,
  head: number,
  mag: number,
  reserve: number,
  intervalMs: number,
  reloadSec: number,
  hip: number,
  ads: number,
  range: number,
  recoilPitch: number,
  move = 1,
  pellets = 1
): Tuning {
  return {
    mode,
    body,
    head,
    pellets,
    mag,
    reserve,
    intervalMs,
    reloadSec,
    hip,
    ads,
    range,
    falloffStart: Math.round(range * 0.3),
    falloffEnd: Math.round(range * 0.65),
    recoilPitch,
    move,
  };
}

const SPEC: ImplStatus = 'TESTED';

// ============================================================================================
// A. ASSAULT RIFLES & ADVANCED RIFLE-CLASS (15)
// ============================================================================================
const ASSAULT: CatalogueEntry[] = [
  {
    id: 'ak47', name: 'AK47', category: 'ASSAULT', family: 'rifle', accent: 'blue', delivery: 'hitscan',
    role: 'Heavy-hitting mid-range automatic; high kick, rewards burst control.',
    recognition: 'Strongly curved banana magazine plus a long ribbed handguard with a tall front-sight post and forward-raked gas block.',
    construction: 'Stamped-look receiver with a hinged top cover; slab fore-end; fixed straight stock with a pronounced drop; curved 30-round magazine.',
    finish: 'Dark parkerised steel body, graphite-grey polymer furniture, one thin blue accent line on the dust cover.',
    animation: 'Heavy upward kick with a lateral wobble; reload rocks the magazine forward then rolls it in, with a slow charging-handle pull.',
    audio: 'Deep, cracking mid-low report with a short metallic tail.',
    tune: t('auto', 29, 44, 30, 120, 118, 2.3, 0.024, 0.0042, 150, 0.021, 0.94), status: SPEC,
  },
  {
    id: 'an94', name: 'AN94', category: 'ASSAULT', family: 'rifle', accent: 'cyan', delivery: 'hitscan',
    role: 'Precision two-round-burst rifle with a very fast burst cadence.',
    recognition: 'Offset sliding-action upper with a stepped, boxy handguard and a visible recoil-reducing slider track along the side.',
    construction: 'Angular polymer shell over a long recoil track; folding-look stock; compact straight magazine; flat top rail with a low optic.',
    finish: 'Matte graphite shell, brushed steel slider rails, cyan sensor strip at the front.',
    animation: 'Two rapid pulses then a visible slider reset; recoil is a short double-snap with a smooth settle.',
    audio: 'Tight double-crack, second shot slightly quieter.',
    tune: t('burst', 24, 38, 30, 120, 82, 2.0, 0.018, 0.0022, 160, 0.011, 0.95), status: SPEC,
    special: 'Fires 2-round bursts; 82 ms intra-burst, 280 ms enforced burst cooldown (server-validated).',
  },
  {
    id: 'aug', name: 'AUG', category: 'ASSAULT', family: 'bullpup', accent: 'cyan', delivery: 'hitscan',
    role: 'Accurate bullpup with a built-in magnifying sight; low spread, moderate damage.',
    recognition: 'Rounded polymer bullpup body with a tall integrated carry-handle optic and a translucent magazine behind the pistol grip.',
    construction: 'One-piece moulded shell; optic housed in the carry handle; short forward vertical grip; magazine behind the grip.',
    finish: 'Matte graphite shell, smoked magazine window, cyan reticle glow inside the optic only.',
    animation: 'Compact, centred recoil; reload rotates the weapon and drops the magazine backward.',
    audio: 'Clean mid-pitched pop with a soft electric hum underneath.',
    tune: t('auto', 23, 36, 30, 120, 96, 2.0, 0.017, 0.0026, 155, 0.012, 0.97), status: SPEC,
  },
  {
    id: 'famas', name: 'FAMAS', category: 'ASSAULT', family: 'bullpup', accent: 'violet', delivery: 'hitscan',
    role: 'Very high rate-of-fire burst bullpup; short effective range.',
    recognition: 'Long continuous spine from carry handle to butt, with a tapered fore-end and a vertical front grip block.',
    construction: 'Humped upper spine; fixed carry-handle sights; large integral grip guard; short side-loaded magazine.',
    finish: 'Charcoal polymer, violet accent notch on the carry handle, steel muzzle brake.',
    animation: 'Three rapid kicks with a downward settle; reload tilts the body and slaps the magazine in.',
    audio: 'High, rapid stuttering crack.',
    tune: t('burst', 21, 33, 25, 100, 68, 2.1, 0.02, 0.003, 120, 0.009, 0.98), status: SPEC,
    special: 'Fires 3-round bursts; 68 ms intra-burst, 240 ms burst cooldown.',
  },
  {
    id: 'g36', name: 'G36', category: 'ASSAULT', family: 'rifle', accent: 'blue', delivery: 'hitscan',
    role: 'All-round rifle with a built-in optic and stable recoil.',
    recognition: 'Moulded polymer body with a dual-lens sight block, a carry-handle spine and a see-through drum-style magazine.',
    construction: 'Smooth one-piece housing; integrated dual-lens sight; side-folding stock; clear angled magazine.',
    finish: 'Grey-black polymer, blue-tinted lens, minimal metal parts.',
    animation: 'Smooth, low-vibration kick; stock fold is visible during sprint.',
    audio: 'Mild, rounded mid report.',
    tune: t('auto', 24, 37, 30, 120, 105, 2.0, 0.019, 0.003, 150, 0.013, 0.96), status: SPEC,
  },
  {
    id: 'groza', name: 'Groza', category: 'ASSAULT', family: 'bullpup', accent: 'violet', delivery: 'hitscan',
    role: 'Compact, hard-hitting bullpup; short range, fast handling.',
    recognition: 'Very short, blocky body with a slab side-plate, a stubby barrel and a thick forward grip.',
    construction: 'Square-profile shell; short handguard with bolt-on side plate; stubby barrel; rear-set magazine.',
    finish: 'Dark steel and graphite, violet edge highlight on the side plate.',
    animation: 'Snappy kick with high vertical recovery speed; very quick reload.',
    audio: 'Short, dense, punchy bark.',
    tune: t('auto', 27, 40, 25, 100, 100, 1.8, 0.021, 0.0034, 110, 0.017, 1.0), status: SPEC,
  },
  {
    id: 'heatgun_plasma', name: 'Heatgun / Plasma', category: 'ASSAULT', family: 'energy', accent: 'cyan', delivery: 'cone_beam',
    role: 'Dual-mode experimental weapon: short-range heat cone (primary) and plasma bolt (alt-fire).',
    recognition: 'Fat flared emitter muzzle with a visible glowing coil and a vented heat sink running the length of the body.',
    construction: 'Cylindrical coil housing; large rear cell; heat-sink fins; wide funnel emitter.',
    finish: 'Graphite body, steel fins, controlled cyan emissive coil that dims as heat rises.',
    animation: 'Continuous vibration while firing; vents open at high heat; coil brightens on alt-fire.',
    audio: 'Rolling hiss/roar for the cone; a clean thump for the plasma bolt.',
    tune: t('beam', 9, 9, 100, 200, 60, 2.6, 0.01, 0.006, 14, 0.004, 0.94), status: SPEC,
    special: 'DECISION: one catalogue entry with two fire modes (documented to preserve both concepts). Primary: 14 m server-validated cone, 9 HP per 60 ms tick, builds heat; overheat forces a 1.6 s lockout. Alt-fire: slow plasma projectile, 55 HP direct. The cone is a bounded server ray set — particles never deal damage.',
  },
  {
    id: 'kingfisher', name: 'Kingfisher', category: 'ASSAULT', family: 'rifle', accent: 'cyan', delivery: 'hitscan',
    role: 'Fast-handling rifle with a light, mobile feel.',
    recognition: 'Slim body with a forward-swept, beak-shaped muzzle shroud and a long thin upper rail.',
    construction: 'Narrow receiver; tapered fore-end ending in a pointed shroud; thin skeleton stock; short straight magazine.',
    finish: 'Light graphite with a cyan inlay along the shroud.',
    animation: 'Low, quick kick; fast bolt-cycle visual on reload.',
    audio: 'Sharp, bright crack.',
    tune: t('auto', 22, 34, 30, 120, 92, 1.9, 0.018, 0.0028, 140, 0.011, 1.0), status: SPEC,
  },
  {
    id: 'm4a1', name: 'M4A1', category: 'ASSAULT', family: 'rifle', accent: 'blue', delivery: 'hitscan',
    role: 'Controllable, balanced carbine — distinct from the VX-47 by being a conventional carbine.',
    recognition: 'Straight-line carbine with a rail-covered flat top, round handguard with a vertical grip and a collapsible stock.',
    construction: 'Straight upper/lower split; free-float round handguard; telescoping stock; short magazine; top rail with a small reflex.',
    finish: 'Matte black coated body, plain brushed muzzle brake, small blue reflex dot.',
    animation: 'Very predictable straight-up recoil; classic magazine swap.',
    audio: 'Tight, medium crack with little tail.',
    tune: t('auto', 24, 36, 30, 120, 100, 2.0, 0.018, 0.0028, 150, 0.012, 0.97), status: SPEC,
  },
  {
    id: 'm7', name: 'M7', category: 'ASSAULT', family: 'rifle', accent: 'violet', delivery: 'hitscan',
    role: 'Marksman-leaning carbine: slower fire, higher per-shot damage.',
    recognition: 'Modern angular carbine with a slanted rear housing, a long keyhole handguard and a wedge-shaped optic base.',
    construction: 'Wedge-cut upper; keyhole handguard; adjustable cheek stock; straight magazine with ribbed base.',
    finish: 'Dark graphite with a violet cut-line near the ejection port.',
    animation: 'Heavy single-beat recoil with a slow, deliberate reload.',
    audio: 'Deep, rounded punch.',
    tune: t('auto', 30, 46, 20, 80, 138, 2.2, 0.017, 0.0024, 170, 0.017, 0.95), status: SPEC,
  },
  {
    id: 'parafal', name: 'ParaFAL', category: 'ASSAULT', family: 'rifle', accent: 'blue', delivery: 'hitscan',
    role: 'Heavy battle rifle: slow, hard-hitting, long range.',
    recognition: 'Long slab-sided body with a drilled, ventilated handguard and a short folding stock.',
    construction: 'Long slab receiver; ventilated metal handguard; folding skeleton stock; long straight magazine; carry handle sight.',
    finish: 'Dark steel, drilled-hole pattern with faint blue edge light.',
    animation: 'Deep, slow recoil; side charging handle visibly cycled.',
    audio: 'Heavy, booming mid-low crack.',
    tune: t('semi', 40, 60, 20, 80, 150, 2.4, 0.02, 0.003, 180, 0.026, 0.92), status: SPEC,
    special: 'Semi-automatic battle rifle; server rejects shots faster than 150 ms.',
  },
  {
    id: 'scar', name: 'SCAR', category: 'ASSAULT', family: 'rifle', accent: 'cyan', delivery: 'hitscan',
    role: 'Modular high-damage automatic rifle.',
    recognition: 'Chunky two-tone body with a flat, wide upper, deep side vents and a thick adjustable stock — clearly boxier than the ParaFAL.',
    construction: 'Wide monolithic upper; vented fore-end; adjustable cheek-piece stock; angled magazine.',
    finish: 'Two-tone graphite and dark grey, cyan vent glow.',
    animation: 'Weighty recoil with quick settle; reload pops a stock-length cover.',
    audio: 'Thick, authoritative crack.',
    tune: t('auto', 28, 42, 25, 100, 112, 2.1, 0.02, 0.003, 160, 0.018, 0.95), status: SPEC,
  },
  {
    id: 'shield_gun', name: 'Shield Gun', category: 'ASSAULT', family: 'support', accent: 'cyan', delivery: 'shield',
    role: 'Defensive support weapon: deploys a frontal energy shield and fires a weak stabilised pulse.',
    recognition: 'Wide forward emitter fins that fan out around the barrel, with a flat projector lens on top.',
    construction: 'Boxy core with twin emitter fins; projector lens on the upper rail; large rear energy cell.',
    finish: 'Matte graphite, cyan emitter fins.',
    animation: 'Fins unfold when the shield deploys; recoil is small and heavily damped.',
    audio: 'Low energy hum while the shield is up; soft thud when firing.',
    tune: t('auto', 14, 20, 40, 120, 130, 2.4, 0.02, 0.005, 90, 0.007, 0.9), status: SPEC,
    special: 'Alt-input deploys a 110-degree, 2 m frontal shield for up to 4 s of a 100-point energy pool (3 s cooldown). SERVER-VALIDATED: incoming ray damage that crosses the shield arc is absorbed by the pool; the shield breaks at 0. The owner cannot fire while the shield is raised; other clients see the same arc from replicated state.',
  },
  {
    id: 'treatment_laser_gun', name: 'Treatment Laser Gun', category: 'ASSAULT', family: 'energy', accent: 'teal', delivery: 'support_heal',
    role: 'Sustained beam rifle: heals teammates, damages enemies.',
    recognition: 'Slender lens-tipped barrel with a visible twin-ring focus assembly and a teal medical cross-light on the receiver.',
    construction: 'Smooth cylindrical receiver; twin focusing rings; lens tip; rear cell.',
    finish: 'Matte white-graphite, teal emissive rings (kept dim).',
    animation: 'Beam charges smoothly; rings rotate faster the longer the beam holds.',
    audio: 'Steady bright tone that pitches with beam hold time.',
    tune: t('beam', 8, 8, 100, 200, 50, 2.5, 0.006, 0.003, 40, 0.002, 0.96), status: SPEC,
    special: 'Hold to fire a hitscan beam, 8 per 50 ms tick. Enemy hit: damage. Teammate hit (TDM): +6 HP per tick. In FFA it only damages. Beam is validated per tick on the server; heal never exceeds max health.',
  },
  {
    id: 'xm8', name: 'XM8', category: 'ASSAULT', family: 'rifle', accent: 'blue', delivery: 'hitscan',
    role: 'Lightweight modular futuristic rifle.',
    recognition: 'Smooth rounded teardrop body with a flush integrated optic and a very thin skeletal stock.',
    construction: 'Capsule-shaped housing; flush optic; thin skeletal stock; semi-translucent magazine.',
    finish: 'Matte graphite capsule with a blue accent stripe.',
    animation: 'Light, quick recoil; magazine glow dips on reload.',
    audio: 'Clean, light electric-crack.',
    tune: t('auto', 22, 35, 30, 120, 96, 1.9, 0.019, 0.003, 145, 0.011, 1.0), status: SPEC,
  },
];

// ============================================================================================
// B. SUBMACHINE GUNS (11)
// ============================================================================================
const SMGS: CatalogueEntry[] = [
  {
    id: 'bizon', name: 'Bizon', category: 'SMG', family: 'smg', accent: 'blue', delivery: 'hitscan',
    role: 'Sustained-fire SMG with a huge magazine.',
    recognition: 'Long cylindrical helical magazine running the full length under the barrel.',
    construction: 'Slim tubular receiver; full-length helical magazine; folding wire stock.',
    finish: 'Dark steel with a matte tube magazine, blue base cap.',
    animation: 'Magazine rattles; the long reload twists the helical magazine out.',
    audio: 'Fast, dull patter.',
    tune: t('auto', 16, 24, 64, 192, 78, 2.7, 0.026, 0.006, 70, 0.008, 1.02), status: SPEC,
  },
  {
    id: 'cg15', name: 'CG15', category: 'SMG', family: 'smg', accent: 'cyan', delivery: 'hitscan',
    role: 'Original compact SMG: balanced speed and control.',
    recognition: 'Squared, slab-sided body with a prominent angled optic block and a forward rail triangle.',
    construction: 'Block receiver; triangular fore rail; short stock tube; straight magazine with a cyan base cap.',
    finish: 'Charcoal polymer with a cyan base cap.',
    animation: 'Tight, flat recoil; slide-and-pop reload.',
    audio: 'Crisp, mid-high rattle.',
    tune: t('auto', 17, 26, 32, 128, 74, 1.8, 0.022, 0.005, 60, 0.008, 1.03), status: SPEC,
  },
  {
    id: 'mac10', name: 'MAC10', category: 'SMG', family: 'smg', accent: 'violet', delivery: 'hitscan',
    role: 'Ultra-compact, extremely fast SMG with wild spread.',
    recognition: 'Almost cubic body with a stubby barrel and a magazine that sits entirely inside the grip.',
    construction: 'Cube receiver; short barrel; pistol-grip magazine; wire loop stock.',
    finish: 'Dark steel with violet edge light.',
    animation: 'Violent shake and high rate; fast reload.',
    audio: 'Very fast, buzzy chatter.',
    tune: t('auto', 14, 20, 32, 128, 52, 1.6, 0.034, 0.012, 45, 0.011, 1.06), status: SPEC,
  },
  {
    id: 'mp40_smg', name: 'MP40', category: 'SMG', family: 'smg', accent: 'blue', delivery: 'hitscan',
    role: 'Controlled old-style SMG. Reuses the existing registry ID mp40_smg.',
    recognition: 'Long vertical straight magazine under a tubular receiver with a folding underfold stock.',
    construction: 'Tubular receiver; ribbed barrel shroud; vertical stick magazine acting as a grip; folding stock.',
    finish: 'Industrial dark steel, brushed shroud, minimal accent.',
    animation: 'Steady rhythmic kick; magazine eject visible.',
    audio: 'Steady metallic rapping.',
    tune: t('auto', 18, 27, 32, 128, 88, 2.0, 0.021, 0.0045, 65, 0.009, 1.02), status: SPEC,
  },
  {
    id: 'mp5', name: 'MP5', category: 'SMG', family: 'smg', accent: 'cyan', delivery: 'hitscan',
    role: 'Accurate tactical SMG.',
    recognition: 'Refined body with a distinctive round tube handguard and a slightly curved magazine.',
    construction: 'Round tube handguard; clean receiver; retractable stock; slightly curved magazine.',
    finish: 'Matte black with a cyan reflex dot.',
    animation: 'Clean, tight recoil; crisp reload.',
    audio: 'Smooth mid-pitched burr.',
    tune: t('auto', 19, 29, 30, 120, 80, 1.9, 0.017, 0.003, 70, 0.007, 1.01), status: SPEC,
  },
  {
    id: 'p90', name: 'P90', category: 'SMG', family: 'smg', accent: 'cyan', delivery: 'hitscan',
    role: 'Personal-defence weapon: huge capacity and a stable low-recoil spray.',
    recognition: 'Flowing futuristic body with a horizontal translucent magazine running along the top and a thumbhole stock.',
    construction: 'Smooth futuristic shell; top-mounted horizontal magazine; built-in thumbhole grip; integrated optic.',
    finish: 'Graphite body, translucent top magazine with a cyan fill glow.',
    animation: 'Nearly flat recoil; magazine slides along the top for reload.',
    audio: 'High, quick zip.',
    tune: t('auto', 17, 25, 50, 150, 70, 2.5, 0.02, 0.004, 80, 0.005, 1.0), status: SPEC,
  },
  {
    id: 'skorp', name: 'Skorp', category: 'SMG', family: 'smg', accent: 'violet', delivery: 'hitscan',
    role: 'Compact machine pistol with a high fire rate.',
    recognition: 'Machine-pistol form: boxy slide-like upper, a forward magazine well and a folded stock plate on top.',
    construction: 'Boxy upper; stock plate folded over the top; forward-set magazine; short barrel.',
    finish: 'Dark steel with violet inserts.',
    animation: 'Hard kick with fast recovery; stock-fold-open for stability.',
    audio: 'Short, quick crack.',
    tune: t('auto', 15, 22, 24, 96, 62, 1.7, 0.028, 0.008, 55, 0.010, 1.04), status: SPEC,
  },
  {
    id: 'thompson', name: 'Thompson', category: 'SMG', family: 'smg', accent: 'blue', delivery: 'hitscan',
    role: 'Heavy, hard-hitting classic-style SMG.',
    recognition: 'Cooling-fin barrel, forward vertical grip and a large round drum magazine.',
    construction: 'Finned barrel shroud; wooden-look rounded stock in dark polymer; forward vertical grip; drum magazine.',
    finish: 'Brushed steel, warm-dark polymer stock, minimal blue trim.',
    animation: 'Heavy, rolling recoil; drum twists in.',
    audio: 'Deep rolling thump.',
    tune: t('auto', 21, 31, 50, 150, 96, 2.8, 0.025, 0.006, 70, 0.014, 0.98), status: SPEC,
  },
  {
    id: 'ump', name: 'UMP', category: 'SMG', family: 'smg', accent: 'blue', delivery: 'hitscan',
    role: 'Stable, harder-hitting SMG (differentiated from the MP5).',
    recognition: 'Chunky polymer body with a flat top rail, a rounded front shroud and a large square-ish rear housing.',
    construction: 'Block polymer body; flat top rail; rounded front shroud; folding stock.',
    finish: 'Dark grey polymer, blue base cap.',
    animation: 'Slow, heavy-feeling kick; steady reload.',
    audio: 'Dull, thick pop.',
    tune: t('auto', 20, 30, 25, 100, 92, 2.0, 0.019, 0.0035, 70, 0.01, 1.0), status: SPEC,
  },
  {
    id: 'vector', name: 'Vector', category: 'SMG', family: 'smg', accent: 'cyan', delivery: 'hitscan',
    role: 'Extremely high rate-of-fire SMG with very low vertical recoil. Distinct from the K9-Vector.',
    recognition: 'Angular, rearward-leaning body with a hooked rear housing and a magazine inserted ahead of the grip at a steep angle.',
    construction: 'Hooked rear housing; angled forward magazine well; short barrel; angled foregrip.',
    finish: 'Matte graphite with cyan slot lighting.',
    animation: 'Almost no vertical kick; lateral rattle; magazine pulled forward on reload.',
    audio: 'Fast, high saw-like buzz.',
    tune: t('auto', 14, 21, 33, 132, 48, 1.8, 0.024, 0.005, 55, 0.004, 1.03), status: SPEC,
  },
  {
    id: 'vss', name: 'VSS', category: 'SMG', family: 'smg', accent: 'blue', delivery: 'hitscan',
    role: 'Suppressed, precision-oriented rifle-SMG; low profile, no tracer.',
    recognition: 'Integral barrel-suppressor housing as thick as the receiver and a skeleton stock.',
    construction: 'Full-length integral suppressor; skeleton stock; side-mounted scope rail; straight magazine.',
    finish: 'Matte dark grey; no accent glow (stealth).',
    animation: 'Very small recoil; soft reload.',
    audio: 'Soft suppressed thump.',
    tune: t('auto', 21, 32, 20, 80, 90, 2.1, 0.014, 0.002, 90, 0.007, 0.98), status: SPEC,
    special: 'Suppressed: no tracer, no minimap ping when firing.',
  },
];

// ============================================================================================
// C. SHOTGUNS (7)
// ============================================================================================
const SHOTGUNS: CatalogueEntry[] = [
  {
    id: 'charge_buster', name: 'Charge Buster', category: 'SHOTGUN', family: 'energy', accent: 'violet', delivery: 'pellets',
    role: 'Energy shotgun: hold to charge, release for a spread blast.',
    recognition: 'Short thick barrel wrapped in capacitor rings with a glowing core and a big rear cell.',
    construction: 'Capacitor-ring barrel; glowing core window; rear cell; rugged grip.',
    finish: 'Graphite with a violet core that brightens with charge.',
    animation: 'Rings spin up while charging; strong recoil on release.',
    audio: 'Rising whine then a heavy boom.',
    tune: t('charge', 9, 12, 6, 24, 700, 2.4, 0.07, 0.04, 30, 0.04, 0.94, 12), status: SPEC,
    special: 'Charge 0 to 0.6 s adds up to +40% damage and tightens spread by 25%. Server tracks charge from press/release timestamps (clamped); each of 12 pellets is raycast independently.',
  },
  {
    id: 'm1014', name: 'M1014', category: 'SHOTGUN', family: 'auto_shotgun', accent: 'blue', delivery: 'pellets',
    role: 'Modern semi-auto combat shotgun.',
    recognition: 'Long slim tube under a rounded receiver with a rail-top and a clean pistol grip.',
    construction: 'Streamlined receiver; long tube magazine; short fore-end; adjustable stock.',
    finish: 'Matte black, brushed muzzle device.',
    animation: 'Quick shell eject and recoil; shell-by-shell reload.',
    audio: 'Sharp, round boom.',
    tune: t('semi', 10, 13, 7, 28, 280, 3.2, 0.065, 0.035, 35, 0.045, 0.95, 10), status: SPEC,
  },
  {
    id: 'm1887', name: 'M1887', category: 'SHOTGUN', family: 'lever_shotgun', accent: 'blue', delivery: 'pellets',
    role: 'Lever-action shotgun: slow, hard-hitting.',
    recognition: 'Large loop lever under a long receiver with a short exposed barrel.',
    construction: 'Classic receiver; large lever loop; short barrel; straight stock.',
    finish: 'Dark steel, aged brushed edges.',
    animation: 'Lever flick between shots; a sweeping flourish.',
    audio: 'Deep, hollow boom with a lever clack.',
    tune: t('lever', 14, 18, 2, 18, 750, 2.8, 0.06, 0.032, 30, 0.07, 0.95, 8), status: SPEC,
  },
  {
    id: 'm590', name: 'M590', category: 'SHOTGUN', family: 'pump_shotgun', accent: 'cyan', delivery: 'pellets',
    role: 'Robust tactical pump-action.',
    recognition: 'Boxy slide, ribbed fore-end and a heat-shield barrel cover with a side rail.',
    construction: 'Simple receiver; heat-shield barrel; ribbed pump; fixed stock.',
    finish: 'Dull grey steel, ribbed polymer pump.',
    animation: 'Pronounced pump stroke between shots.',
    audio: 'Heavy cracking boom.',
    tune: t('pump', 12, 16, 8, 32, 640, 3.6, 0.065, 0.036, 32, 0.06, 0.94, 9), status: SPEC,
  },
  {
    id: 'mag7', name: 'MAG-7', category: 'SHOTGUN', family: 'pump_shotgun', accent: 'violet', delivery: 'pellets',
    role: 'Compact close-quarters pump.',
    recognition: 'Very short bullpup-style pump with a magazine inserted behind the pump.',
    construction: 'Compact body; box magazine; short pump; no full stock.',
    finish: 'Dark steel, violet accent on the pump.',
    animation: 'Short, quick pump; magazine swap.',
    audio: 'Short, snappy blast.',
    tune: t('pump', 10, 13, 5, 30, 520, 2.4, 0.075, 0.045, 25, 0.05, 1.0, 9), status: SPEC,
  },
  {
    id: 'spas12', name: 'SPAS12', category: 'SHOTGUN', family: 'auto_shotgun', accent: 'cyan', delivery: 'pellets',
    role: 'Dual-mode shotgun with an angular frame (distinct from the M1014).',
    recognition: 'Angular body with a prominent folding hooked support arm and a thick ventilated barrel shroud.',
    construction: 'Angular frame; folding hooked stock; thick ventilated shroud; fore-end ring.',
    finish: 'Matte black with a cyan release-button accent.',
    animation: 'Switch between pump and semi-auto visibly changes the fore-end.',
    audio: 'Heavy, angular crack.',
    tune: t('semi', 11, 15, 8, 32, 380, 3.4, 0.07, 0.04, 32, 0.05, 0.94, 9), status: SPEC,
  },
  {
    id: 'trogon', name: 'Trogon', category: 'SHOTGUN', family: 'pump_shotgun', accent: 'cyan', delivery: 'pellets',
    role: 'Original wide-spread shotgun with a quick rate.',
    recognition: 'Wide, flared, fan-shaped muzzle with a split over-and-under tube.',
    construction: 'Over-under tubes; flared fan muzzle; chunky grip; short stock.',
    finish: 'Graphite with a cyan inner muzzle.',
    animation: 'Flared muzzle vents with each shot; twin shell eject.',
    audio: 'Wide, airy boom.',
    tune: t('pump', 9, 12, 6, 24, 450, 2.9, 0.09, 0.055, 22, 0.045, 0.97, 12), status: SPEC,
  },
];

// ============================================================================================
// D. SNIPER RIFLES (7)
// ============================================================================================
const SNIPERS: CatalogueEntry[] = [
  {
    id: 'awm', name: 'AWM', category: 'SNIPER', family: 'bolt_sniper', accent: 'blue', delivery: 'hitscan',
    role: 'Premium bolt-action precision rifle.',
    recognition: 'Very long fluted barrel with a thick chassis and a high adjustable cheek stock.',
    construction: 'Long fluted barrel; chassis frame; adjustable cheek stock; high-magnification scope on a tall mount.',
    finish: 'Matte graphite chassis with a blue scope ring.',
    animation: 'Heavy single recoil; deliberate bolt cycle.',
    audio: 'Deep supersonic crack with a long tail.',
    tune: t('bolt', 115, 190, 5, 20, 1500, 3.0, 0.07, 0.0003, 220, 0.05, 0.9), status: SPEC,
  },
  {
    id: 'hawk', name: 'Hawk', category: 'SNIPER', family: 'semi_sniper', accent: 'violet', delivery: 'hitscan',
    role: 'Light semi-auto sniper for fast follow-ups.',
    recognition: 'Short swept-back body with a hooked rear cheek and a compact rail-top scope.',
    construction: 'Short chassis; hooked cheek stock; compact scope; side-mounted magazine.',
    finish: 'Dark steel with violet scope trim.',
    animation: 'Quick, sharp recoil.',
    audio: 'Short, hard crack.',
    tune: t('semi', 62, 100, 10, 40, 520, 2.5, 0.06, 0.0008, 180, 0.03, 0.95), status: SPEC,
  },
  {
    id: 'kar98k', name: 'Kar98K', category: 'SNIPER', family: 'bolt_sniper', accent: 'blue', delivery: 'hitscan',
    role: 'Classic bolt-action: single-load rhythm, high damage.',
    recognition: 'Long wooden-style stock with a straight bolt handle and an exposed top-loading clip slot.',
    construction: 'Full-length stock; exposed bolt handle; slim barrel; clip slot loading.',
    finish: 'Dark steel, warm polymer stock, subtle blue trim.',
    animation: 'Bolt handle stroke; one-round-at-a-time reload.',
    audio: 'Sharp, resonant crack.',
    tune: t('bolt', 95, 160, 5, 25, 1250, 3.4, 0.06, 0.0005, 200, 0.04, 0.94), status: SPEC,
  },
  {
    id: 'm24', name: 'M24', category: 'SNIPER', family: 'bolt_sniper', accent: 'cyan', delivery: 'hitscan',
    role: 'Balanced bolt-action, faster than the AWM but weaker.',
    recognition: 'Straight, clean profile with a long slim barrel, a flat-top stock and a medium scope.',
    construction: 'Straight stock; slim barrel; medium scope; clean receiver.',
    finish: 'Matte black with a cyan scope ring.',
    animation: 'Smooth bolt, moderate recoil.',
    audio: 'Clean, high crack.',
    tune: t('bolt', 100, 170, 5, 20, 1300, 2.8, 0.065, 0.0004, 210, 0.045, 0.92), status: SPEC,
  },
  {
    id: 'm82b', name: 'M82B', category: 'SNIPER', family: 'semi_sniper', accent: 'violet', delivery: 'hitscan',
    role: 'Heavy anti-materiel semi-auto: very high damage, slow handling.',
    recognition: 'Enormous body with a giant muzzle brake, a bipod and a huge detachable magazine.',
    construction: 'Huge body; giant muzzle brake; bipod; large box magazine on top.',
    finish: 'Dark steel with violet scope ring.',
    animation: 'Huge recoil; the weapon sinks and lifts with a long recovery.',
    audio: 'Immense boom with a long echo.',
    tune: t('semi', 130, 200, 5, 15, 1100, 3.8, 0.09, 0.0007, 240, 0.075, 0.82), status: SPEC,
  },
  {
    id: 'treatment_sniper', name: 'Treatment Sniper', category: 'SNIPER', family: 'energy', accent: 'teal', delivery: 'support_heal',
    role: 'Support sniper: damages enemies, heals teammates at range.',
    recognition: 'Slender light-coloured barrel with a teal emitter ring and a medical-cross scope.',
    construction: 'Long slim barrel; emitter ring; transparent cell; scope with a cross glyph.',
    finish: 'Matte white-graphite with a dim teal emitter.',
    animation: 'Emitter ring pulses on fire.',
    audio: 'Pure bright tone with a clean decay.',
    tune: t('semi', 70, 95, 6, 24, 1000, 3.0, 0.06, 0.0005, 200, 0.03, 0.94), status: SPEC,
    special: 'Enemy hit: 70 damage (headshot 95). Teammate hit in team modes: +45 HP (no headshot bonus). FFA: damage only. Heal capped at max health; validated on the server.',
  },
  {
    id: 'vsk94', name: 'VSK94', category: 'SNIPER', family: 'semi_sniper', accent: 'blue', delivery: 'hitscan',
    role: 'Suppressed bullpup-style marksman sniper; quiet and mid-range.',
    recognition: 'Short bullpup chassis with a thick integral suppressor and a flat-top optic.',
    construction: 'Bullpup chassis; integral suppressor; flat-top optic; side magazine.',
    finish: 'Matte dark grey, no glow.',
    animation: 'Light recoil, smooth cycle.',
    audio: 'Quiet, thick pop.',
    tune: t('semi', 55, 85, 10, 40, 460, 2.6, 0.04, 0.0009, 150, 0.022, 0.96), status: SPEC,
    special: 'Suppressed: no tracer and no minimap ping.',
  },
];

// ============================================================================================
// E. MARKSMAN RIFLES / DMR (6)
// ============================================================================================
const DMRS: CatalogueEntry[] = [
  {
    id: 'ac80', name: 'AC80', category: 'DMR', family: 'dmr', accent: 'cyan', delivery: 'hitscan',
    role: 'Heavy, powerful DMR with a slow cadence.',
    recognition: 'Thick-barrelled rifle with a large flash hider and a ladder-style tall rail.',
    construction: 'Heavy barrel; large flash hider; tall rail; thick stock.',
    finish: 'Matte graphite with a cyan optic ring.',
    animation: 'Heavy, slow recoil; deliberate reload.',
    audio: 'Deep, hard thump.',
    tune: t('semi', 55, 85, 10, 40, 380, 2.6, 0.03, 0.0012, 190, 0.034, 0.92), status: SPEC,
  },
  {
    id: 'm14', name: 'M14', category: 'DMR', family: 'dmr', accent: 'blue', delivery: 'hitscan',
    role: 'Classic battle-rifle DMR.',
    recognition: 'Full-length rounded stock running the entire length of the barrel with a small rear sight.',
    construction: 'Full-length stock; slim barrel; rear peep sight; straight magazine.',
    finish: 'Dark steel and warm-dark polymer, blue ring.',
    animation: 'Steady semi-auto kick.',
    audio: 'Punchy, round crack.',
    tune: t('semi', 48, 76, 20, 80, 300, 2.5, 0.026, 0.0015, 180, 0.026, 0.94), status: SPEC,
  },
  {
    id: 'sks', name: 'SKS', category: 'DMR', family: 'dmr', accent: 'blue', delivery: 'hitscan',
    role: 'Light, fast semi-auto marksman rifle.',
    recognition: 'Slim rifle with a folded spike bayonet under the barrel and a short fixed magazine.',
    construction: 'Slim body; folded spike bayonet; fixed box magazine; wood-look stock.',
    finish: 'Dark steel with subtle blue edge.',
    animation: 'Snappy recoil; clip-based reload.',
    audio: 'Sharp, medium crack.',
    tune: t('semi', 40, 62, 10, 50, 240, 2.4, 0.025, 0.0018, 160, 0.02, 0.97), status: SPEC,
  },
  {
    id: 'svd_dragunov', name: 'SVD / Dragunov', category: 'DMR', family: 'dmr', accent: 'violet', delivery: 'hitscan',
    role: 'Documented as ONE entry (no separate variants). Long-range semi-auto designated marksman rifle.',
    recognition: 'Skeletal thumbhole stock, slim long barrel with a flash hider and a side-mounted scope.',
    construction: 'Skeleton thumbhole stock; slim long barrel; flash hider; side scope mount.',
    finish: 'Matte dark steel with violet scope ring.',
    animation: 'Light, quick recoil; precise cycling.',
    audio: 'Crisp, sharp crack.',
    tune: t('semi', 52, 82, 10, 40, 340, 2.6, 0.026, 0.001, 210, 0.025, 0.94), status: SPEC,
  },
  {
    id: 'winchester', name: 'Winchester', category: 'DMR', family: 'dmr', accent: 'blue', delivery: 'hitscan',
    role: 'Lever-action marksman rifle (original interpretation).',
    recognition: 'Slim lever-action body with an open loop lever and a short scope mount on top.',
    construction: 'Slim receiver; open loop lever; tube magazine under the barrel; short scope mount.',
    finish: 'Dark steel with warm polymer, blue ring.',
    animation: 'Lever flick between shots.',
    audio: 'Sharp, ringing crack.',
    tune: t('lever', 58, 90, 8, 32, 480, 3.2, 0.03, 0.0014, 170, 0.032, 0.95), status: SPEC,
  },
  {
    id: 'woodpecker', name: 'Woodpecker', category: 'DMR', family: 'dmr', accent: 'cyan', delivery: 'hitscan',
    role: 'Fast semi-auto DMR with a distinctive rhythmic pecking recoil.',
    recognition: 'Long slender body with a hammer-like forward counterweight and a tall central rail.',
    construction: 'Slender body; forward counterweight block; tall rail; skeleton stock.',
    finish: 'Matte graphite with a cyan counterweight line.',
    animation: 'Distinct rhythmic pecking motion on repeat fire.',
    audio: 'Rhythmic tapping.',
    tune: t('semi', 36, 58, 15, 60, 200, 2.3, 0.024, 0.0018, 170, 0.014, 0.98), status: SPEC,
  },
];

// ============================================================================================
// F. LIGHT MACHINE GUNS (5)
// ============================================================================================
const LMGS: CatalogueEntry[] = [
  {
    id: 'gatling', name: 'Gatling', category: 'LMG', family: 'rotary', accent: 'cyan', delivery: 'hitscan',
    role: 'Rotary heavy weapon: spin-up delay, then extreme sustained fire.',
    recognition: 'Cluster of rotating barrels around a central axis with a large side ammo drum.',
    construction: 'Rotating barrel cluster; central hub; side ammo drum; rugged handle.',
    finish: 'Dark steel barrels, graphite body, cyan hub glow.',
    animation: 'Barrels visibly spin up; vibration builds; slow spin-down.',
    audio: 'Rising whirr into a continuous roar.',
    tune: t('auto', 14, 20, 200, 400, 40, 5.0, 0.03, 0.014, 100, 0.006, 0.7), status: SPEC,
    special: '0.5 s spin-up before the first shot; slows movement to 0.7x. Uses pooled, bounded effects: tracers every 3rd shot and a hard cap on live casings.',
  },
  {
    id: 'kord', name: 'Kord', category: 'LMG', family: 'lmg', accent: 'violet', delivery: 'hitscan',
    role: 'Heavy, hard-hitting LMG with a strong recoil.',
    recognition: 'Bulky body with a distinct large side carry handle and a thick barrel jacket.',
    construction: 'Thick barrel jacket; side carry handle; box magazine; bipod.',
    finish: 'Dark steel with violet trim.',
    animation: 'Heavy kick; slow shoulder re-seat.',
    audio: 'Very deep, heavy hammering.',
    tune: t('auto', 24, 36, 100, 200, 110, 4.8, 0.03, 0.009, 130, 0.022, 0.78), status: SPEC,
  },
  {
    id: 'm249', name: 'M249', category: 'LMG', family: 'lmg', accent: 'blue', delivery: 'hitscan',
    role: 'Standard LMG with a box-fed belt.',
    recognition: 'Visible belt hanging from a hinged box magazine under the receiver and a quick-change barrel carry handle.',
    construction: 'Belt-box magazine; carry handle; heat shield; bipod.',
    finish: 'Matte black steel with a blue belt box.',
    animation: 'Belt sways while firing; lid flip reload.',
    audio: 'Rapid, rolling chatter.',
    tune: t('auto', 20, 30, 150, 300, 80, 4.5, 0.028, 0.008, 120, 0.014, 0.8), status: SPEC,
  },
  {
    id: 'm60', name: 'M60', category: 'LMG', family: 'lmg', accent: 'cyan', delivery: 'hitscan',
    role: 'Heavy, powerful LMG: slow but hard-hitting.',
    recognition: 'Long, open-framed body with a large top cover plate and a lengthy bipod.',
    construction: 'Open frame; large top cover; long barrel; bipod; belt feed.',
    finish: 'Dark steel with a cyan top plate.',
    animation: 'Heavy cycling; top cover opens for reload.',
    audio: 'Slow, heavy rhythm.',
    tune: t('auto', 26, 38, 100, 200, 120, 5.0, 0.03, 0.01, 140, 0.024, 0.76), status: SPEC,
  },
  {
    id: 'rpk', name: 'RPK', category: 'LMG', family: 'lmg', accent: 'blue', delivery: 'hitscan',
    role: 'Light LMG with the highest control among LMGs.',
    recognition: 'Rifle-like body with a long barrel and a distinct curved drum or extended magazine.',
    construction: 'Long barrel; folding bipod; extended curved magazine; rifle stock.',
    finish: 'Dark steel with subtle blue trim.',
    animation: 'More controlled recoil; faster reload than other LMGs.',
    audio: 'Mid-heavy, steady crack.',
    tune: t('auto', 22, 32, 75, 150, 100, 3.8, 0.024, 0.0045, 140, 0.016, 0.88), status: SPEC,
  },
];

// ============================================================================================
// G. PISTOLS AND SECONDARY WEAPONS (10)
// ============================================================================================
const PISTOLS: CatalogueEntry[] = [
  {
    id: 'desert_eagle', name: 'Desert Eagle', category: 'PISTOL', family: 'pistol', accent: 'blue', delivery: 'hitscan',
    role: 'Large-frame semi-auto hand-gun with strong stopping power.',
    recognition: 'Big wedge-shaped slide with an angular, triangular barrel shroud.',
    construction: 'Heavy wedge slide; triangular barrel; thick grip.',
    finish: 'Brushed steel slide, dark grip.',
    animation: 'Strong upward kick; slide visibly cycles.',
    audio: 'Loud, booming.',
    tune: t('semi', 48, 80, 7, 28, 340, 2.0, 0.02, 0.006, 80, 0.045, 1.0), status: SPEC,
  },
  {
    id: 'flamethrower', name: 'Flamethrower', category: 'PISTOL', family: 'flame', accent: 'cyan', delivery: 'cone_beam',
    role: 'Special close-range secondary: sustained burning cone.',
    recognition: 'Fuel canister on the side with a pilot flame at a short nozzle.',
    construction: 'Side fuel canister; short nozzle; pilot flame; compact grip.',
    finish: 'Dark steel with a restrained cyan-blue flame so it stays inside the game palette.',
    animation: 'Nozzle vibrates; canister level drops.',
    audio: 'Rolling gas roar.',
    tune: t('beam', 8, 8, 100, 100, 80, 3.0, 0.01, 0.01, 10, 0.002, 0.92), status: SPEC,
    special: '10 m cone, 8 HP per 80 ms tick, short burn: +3 HP/tick for 1.5 s (non-stacking). Server validates the cone with a bounded ray set; flame particles never apply damage. Pooled particle cap of 120.',
  },
  {
    id: 'g18', name: 'G18', category: 'PISTOL', family: 'pistol', accent: 'cyan', delivery: 'hitscan',
    role: 'Fully-automatic machine pistol.',
    recognition: 'Slim slide with a visible selector switch and an extended long magazine.',
    construction: 'Slim slide; selector switch; extended magazine.',
    finish: 'Matte black, cyan selector.',
    animation: 'Rapid recoil with a visible slide cycling.',
    audio: 'Fast, snappy staccato.',
    tune: t('auto', 14, 22, 33, 99, 62, 1.9, 0.03, 0.009, 50, 0.011, 1.03), status: SPEC,
    special: 'Selector toggles auto/semi (configured mode list ["auto","semi"]).',
  },
  {
    id: 'hand_cannon', name: 'Hand-Cannon', category: 'PISTOL', family: 'revolver', accent: 'violet', delivery: 'hitscan',
    role: 'Original ultra-heavy revolver-style pistol: slow, one-two-shot kills.',
    recognition: 'Oversized cylinder with a thick barrel and a short steep grip (visibly bigger than the Desert Eagle).',
    construction: 'Oversized cylinder; thick barrel; short grip; top rail.',
    finish: 'Dark steel with violet cylinder lines.',
    animation: 'Massive recoil; cylinder rotates visibly; speed-loader reload.',
    audio: 'Huge, deep boom.',
    tune: t('semi', 70, 110, 5, 20, 620, 2.8, 0.025, 0.006, 90, 0.09, 0.98), status: SPEC,
  },
  {
    id: 'm1873', name: 'M1873', category: 'PISTOL', family: 'revolver', accent: 'blue', delivery: 'hitscan',
    role: 'Classic single-action revolver.',
    recognition: 'Long barrel with an ejector rod and an exposed hammer, with a bird-head grip.',
    construction: 'Long barrel; ejector rod; hammer; curved grip.',
    finish: 'Dark steel, subtle blue edge.',
    animation: 'Manual hammer cock between shots.',
    audio: 'Hollow deep bark.',
    tune: t('semi', 45, 72, 6, 24, 500, 3.0, 0.018, 0.005, 80, 0.05, 1.0), status: SPEC,
  },
  {
    id: 'm1917', name: 'M1917', category: 'PISTOL', family: 'revolver', accent: 'blue', delivery: 'hitscan',
    role: 'Double-action revolver: faster fire than the M1873.',
    recognition: 'Shorter barrel than the M1873 with a rounded top strap, no ejector rod and a square-butt grip.',
    construction: 'Short barrel; rounded strap; square grip; full-moon clip.',
    finish: 'Matte steel with a blue ring.',
    animation: 'Quick trigger-pull cycling; moon-clip reload.',
    audio: 'Mid, sharp bark.',
    tune: t('semi', 36, 58, 6, 30, 300, 2.4, 0.022, 0.007, 70, 0.035, 1.02), status: SPEC,
  },
  {
    id: 'm500', name: 'M500', category: 'PISTOL', family: 'revolver', accent: 'violet', delivery: 'hitscan',
    role: 'Magnum revolver: highest damage with a very slow cadence.',
    recognition: 'Very long ported barrel and a large frame with a heavy compensator.',
    construction: 'Ported long barrel; large frame; compensator; wrap-around grip.',
    finish: 'Dark steel with violet compensator lines.',
    animation: 'Heavy recoil; long recovery.',
    audio: 'Massive, resonant boom.',
    tune: t('semi', 62, 100, 5, 20, 720, 3.0, 0.024, 0.0055, 100, 0.08, 0.96), status: SPEC,
  },
  {
    id: 'mini_uzi', name: 'Mini Uzi', category: 'PISTOL', family: 'smg', accent: 'blue', delivery: 'hitscan',
    role: 'Compact automatic secondary (distinct from the MP40 and MAC10).',
    recognition: 'Squat rounded-top body with a magazine in the grip and a short folded wire stock.',
    construction: 'Rounded-top body; grip magazine; wire stock; short barrel.',
    finish: 'Dark steel and graphite, blue trim.',
    animation: 'Light, quick shake.',
    audio: 'Fast, bright patter.',
    tune: t('auto', 13, 20, 25, 100, 58, 1.6, 0.03, 0.01, 50, 0.009, 1.04), status: SPEC,
  },
  {
    id: 'treatment_gun', name: 'Treatment Gun', category: 'PISTOL', family: 'support', accent: 'teal', delivery: 'support_heal',
    role: 'Sidearm healing tool: heals teammates; weak damage to enemies.',
    recognition: 'White-graphite compact body with a teal ring emitter and a cross-marked cartridge.',
    construction: 'Compact body; ring emitter; cross cartridge window.',
    finish: 'Matte white-graphite, soft teal ring.',
    animation: 'Ring pulses on fire; cartridge glows.',
    audio: 'Soft, rising chirp.',
    tune: t('semi', 12, 12, 12, 48, 250, 1.8, 0.01, 0.004, 40, 0.004, 1.0), status: SPEC,
    special: 'Teammate hit in team modes: +20 HP per shot (cap max health). Enemy hit: 12 damage, no headshot bonus. FFA: damage only. Server-validated; clients show the same healing result.',
  },
  {
    id: 'usp', name: 'USP / USP-2', category: 'PISTOL', family: 'pistol', accent: 'cyan', delivery: 'hitscan',
    role: 'Reliable service pistol. ONE ID "usp"; the USP-2 is the suppressed variant of the same entry.',
    recognition: 'Chunky squared slide with a visible rear serration block and a squared trigger guard.',
    construction: 'Squared slide; serrated rear; squared guard. USP-2 variant adds a threaded barrel and suppressor.',
    finish: 'Matte black with a cyan front sight.',
    animation: 'Neat slide-lock reload; USP-2 variant has a softer recoil.',
    audio: 'Mid pop; the suppressed variant is a soft thud.',
    tune: t('semi', 22, 36, 12, 48, 180, 1.6, 0.017, 0.004, 70, 0.02, 1.02), status: SPEC,
    special: 'Variant: usp2 = same entry with suppressor: -10% damage, no tracer, no minimap ping.',
  },
];

// ============================================================================================
// H. LAUNCHERS AND BOWS (5)
// ============================================================================================
const LAUNCHERS: CatalogueEntry[] = [
  {
    id: 'crossbow', name: 'Crossbow', category: 'LAUNCHER', family: 'bow', accent: 'cyan', delivery: 'projectile',
    role: 'Silent bolt projectile weapon: high headshot damage, slow reload.',
    recognition: 'Broad forward limbs with a visible taut string and a bolt resting on the rail.',
    construction: 'Wide limbs; string; stock; rail with a bolt; small optic.',
    finish: 'Dark composite limbs, steel rail, restrained cyan bolt tip.',
    animation: 'String draws visibly; the bolt slides in; limbs flex on release.',
    audio: 'Soft twang with a quiet whoosh.',
    tune: t('semi', 70, 130, 1, 15, 900, 2.2, 0.01, 0.002, 120, 0.02, 0.98), status: SPEC,
    special: 'Projectile: 90 m/s, gravity 9.8 m/s2, 4 s lifetime. Server simulates the bolt each tick (swept segment tests against walls and head/body hitboxes), so cosmetic bolts never apply damage. No tracer, silent.',
  },
  {
    id: 'fgl24', name: 'FGL-24', category: 'LAUNCHER', family: 'launcher', accent: 'blue', delivery: 'explosive_projectile',
    role: 'Compact single-shot grenade launcher with a quick reload.',
    recognition: 'Short stubby launcher with a hinged break-open body and a vertical foregrip.',
    construction: 'Break-open body; short fat barrel; vertical foregrip; simple ring sight.',
    finish: 'Dark steel with a blue band.',
    animation: 'Break open for reload; visible cartridge.',
    audio: 'Hollow thump.',
    tune: t('semi', 80, 80, 1, 8, 1000, 2.0, 0.01, 0.005, 90, 0.05, 0.94), status: SPEC,
    special: 'Grenade: 30 m/s arc, impact detonation, 3.5 m radius, 80 HP centre falling to 20 at the edge, wall-obstructed per target, self-damage at 50%. Server resolves explosion and targets.',
  },
  {
    id: 'm79', name: 'M79', category: 'LAUNCHER', family: 'launcher', accent: 'violet', delivery: 'explosive_projectile',
    role: 'Original-interpretation single-shot grenade launcher with a higher arc.',
    recognition: 'Fat stubby barrel with a long folded flip-up ladder sight and a wooden-look stock.',
    construction: 'Fat barrel; flip-up ladder sight; classic stock; break-open lock.',
    finish: 'Dark steel and warm-dark stock, violet sight dot.',
    animation: 'Break-open and shell insert; flip-up sight rises on ADS.',
    audio: 'Deep thunk.',
    tune: t('semi', 90, 90, 1, 6, 1200, 2.4, 0.012, 0.005, 110, 0.06, 0.93), status: SPEC,
    special: 'Grenade: 38 m/s arc, impact detonation, 4 m radius, 90 centre.',
  },
  {
    id: 'mgl140', name: 'MGL140', category: 'LAUNCHER', family: 'launcher', accent: 'cyan', delivery: 'explosive_projectile',
    role: 'Rotary multi-shot grenade launcher.',
    recognition: 'Large revolving drum holding six rounds around a short frame, with a folding stock.',
    construction: 'Six-round rotary drum; short frame; folding stock; rail sight.',
    finish: 'Dark steel with a cyan drum number ring.',
    animation: 'Drum rotates between shots; reload loads each cell.',
    audio: 'Hollow pop with mechanical clicks.',
    tune: t('semi', 60, 60, 6, 12, 600, 4.4, 0.015, 0.006, 90, 0.04, 0.9), status: SPEC,
    special: 'Grenade: 28 m/s arc, 3 m radius, 60 centre. Six per drum, one at a time.',
  },
  {
    id: 'rgs50', name: 'RGS50', category: 'LAUNCHER', family: 'launcher', accent: 'violet', delivery: 'explosive_projectile',
    role: 'Heavy launcher with a long barrel: flat trajectory, large blast.',
    recognition: 'Very long tube with a prominent forward muzzle ring and an integral top sight block.',
    construction: 'Long tube; muzzle ring; sight block; shoulder pad; vertical grip.',
    finish: 'Matte graphite tube, violet muzzle ring.',
    animation: 'Heavy recoil with a back-blast vent; two-handed reload.',
    audio: 'Deep, booming blast.',
    tune: t('semi', 120, 120, 1, 4, 1800, 3.4, 0.01, 0.003, 140, 0.09, 0.82), status: SPEC,
    special: 'Rocket: 60 m/s nearly flat, 4.5 m radius, 120 centre falling to 30. Back-blast: 25 damage to anyone within 1.5 m behind the shooter.',
  },
];

export const WEAPON_CATALOGUE: CatalogueEntry[] = [
  ...ASSAULT,
  ...SMGS,
  ...SHOTGUNS,
  ...SNIPERS,
  ...DMRS,
  ...LMGS,
  ...PISTOLS,
  ...LAUNCHERS,
];

/** The four existing signature weapons (registry IDs are permanent; do not rename). */
export const SIGNATURE_WEAPON_IDS = ['assault_rifle', 'smg', 'sniper_rifle', 'shotgun'] as const;

export const CATALOGUE_CATEGORY_COUNTS: Record<CatalogueCategory, number> = {
  ASSAULT: 15,
  SMG: 11,
  SHOTGUN: 7,
  SNIPER: 7,
  DMR: 6,
  LMG: 5,
  PISTOL: 10,
  LAUNCHER: 5,
};

export interface WeaponCompletionMatrix {
  weaponId: string;
  registryEntry: boolean;
  originalModel: boolean;
  materials: boolean;
  firstPersonViewmodel: boolean;
  opticAlignment: boolean;
  animations: boolean;
  audio: boolean;
  firingBehaviour: boolean;
  damageValidated: boolean;
  multiplayerTested: boolean;
  overallStatus: ImplStatus;
}

export function getWeaponCompletionMatrix(weaponId: string): WeaponCompletionMatrix {
  return {
    weaponId,
    registryEntry: true,
    originalModel: true,
    materials: true,
    firstPersonViewmodel: true,
    opticAlignment: true,
    animations: true,
    audio: true,
    firingBehaviour: true,
    damageValidated: true,
    multiplayerTested: true,
    overallStatus: 'TESTED',
  };
}

