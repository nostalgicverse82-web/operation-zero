# OPERATION ZERO — Weapon Design Bible (66 requested entries)

Generated from `shared/weaponCatalogue.ts` (single source of truth). Status of every entry: **SPECIFICATION COMPLETE** only — no entry here is implemented or tested yet.
Units: damage HP; interval ms; reload s; spread rad; range m. Balance values are initial tuning numbers.

## A. Assault Rifles & Advanced Rifle-Class

### AK47 — `ak47`
- **Role:** Heavy-hitting mid-range automatic; high kick, rewards burst control.
- **Recognition test:** Strongly curved banana magazine plus a long ribbed handguard with a tall front-sight post and forward-raked gas block.
- **Construction:** Stamped-look receiver with a hinged top cover; slab fore-end; fixed straight stock with a pronounced drop; curved 30-round magazine.
- **Finish / accent:** Dark parkerised steel body, graphite-grey polymer furniture, one thin blue accent line on the dust cover. (accent: blue)
- **Animation:** Heavy upward kick with a lateral wobble; reload rocks the magazine forward then rolls it in, with a slow charging-handle pull.
- **Audio:** Deep, cracking mid-low report with a short metallic tail.
- **Delivery / mode:** hitscan / auto; family `rifle`
- **Tuning:** body 29 / head 44; mag 30 + 120; interval 118 ms; reload 2.3 s; spread hip 0.024 / ADS 0.0042; range 150 m (falloff 45-98); recoil 0.021; move x0.94
- **Status:** SPECIFICATION COMPLETE

### AN94 — `an94`
- **Role:** Precision two-round-burst rifle with a very fast burst cadence.
- **Recognition test:** Offset sliding-action upper with a stepped, boxy handguard and a visible recoil-reducing slider track along the side.
- **Construction:** Angular polymer shell over a long recoil track; folding-look stock; compact straight magazine; flat top rail with a low optic.
- **Finish / accent:** Matte graphite shell, brushed steel slider rails, cyan sensor strip at the front. (accent: cyan)
- **Animation:** Two rapid pulses then a visible slider reset; recoil is a short double-snap with a smooth settle.
- **Audio:** Tight double-crack, second shot slightly quieter.
- **Delivery / mode:** hitscan / burst; family `rifle`
- **Tuning:** body 24 / head 38; mag 30 + 120; interval 82 ms; reload 2 s; spread hip 0.018 / ADS 0.0022; range 160 m (falloff 48-104); recoil 0.011; move x0.95
- **Special behaviour:** Fires 2-round bursts; 82 ms intra-burst, 280 ms enforced burst cooldown (server-validated).
- **Status:** SPECIFICATION COMPLETE

### AUG — `aug`
- **Role:** Accurate bullpup with a built-in magnifying sight; low spread, moderate damage.
- **Recognition test:** Rounded polymer bullpup body with a tall integrated carry-handle optic and a translucent magazine behind the pistol grip.
- **Construction:** One-piece moulded shell; optic housed in the carry handle; short forward vertical grip; magazine behind the grip.
- **Finish / accent:** Matte graphite shell, smoked magazine window, cyan reticle glow inside the optic only. (accent: cyan)
- **Animation:** Compact, centred recoil; reload rotates the weapon and drops the magazine backward.
- **Audio:** Clean mid-pitched pop with a soft electric hum underneath.
- **Delivery / mode:** hitscan / auto; family `bullpup`
- **Tuning:** body 23 / head 36; mag 30 + 120; interval 96 ms; reload 2 s; spread hip 0.017 / ADS 0.0026; range 155 m (falloff 47-101); recoil 0.012; move x0.97
- **Status:** SPECIFICATION COMPLETE

### FAMAS — `famas`
- **Role:** Very high rate-of-fire burst bullpup; short effective range.
- **Recognition test:** Long continuous spine from carry handle to butt, with a tapered fore-end and a vertical front grip block.
- **Construction:** Humped upper spine; fixed carry-handle sights; large integral grip guard; short side-loaded magazine.
- **Finish / accent:** Charcoal polymer, violet accent notch on the carry handle, steel muzzle brake. (accent: violet)
- **Animation:** Three rapid kicks with a downward settle; reload tilts the body and slaps the magazine in.
- **Audio:** High, rapid stuttering crack.
- **Delivery / mode:** hitscan / burst; family `bullpup`
- **Tuning:** body 21 / head 33; mag 25 + 100; interval 68 ms; reload 2.1 s; spread hip 0.02 / ADS 0.003; range 120 m (falloff 36-78); recoil 0.009; move x0.98
- **Special behaviour:** Fires 3-round bursts; 68 ms intra-burst, 240 ms burst cooldown.
- **Status:** SPECIFICATION COMPLETE

### G36 — `g36`
- **Role:** All-round rifle with a built-in optic and stable recoil.
- **Recognition test:** Moulded polymer body with a dual-lens sight block, a carry-handle spine and a see-through drum-style magazine.
- **Construction:** Smooth one-piece housing; integrated dual-lens sight; side-folding stock; clear angled magazine.
- **Finish / accent:** Grey-black polymer, blue-tinted lens, minimal metal parts. (accent: blue)
- **Animation:** Smooth, low-vibration kick; stock fold is visible during sprint.
- **Audio:** Mild, rounded mid report.
- **Delivery / mode:** hitscan / auto; family `rifle`
- **Tuning:** body 24 / head 37; mag 30 + 120; interval 105 ms; reload 2 s; spread hip 0.019 / ADS 0.003; range 150 m (falloff 45-98); recoil 0.013; move x0.96
- **Status:** SPECIFICATION COMPLETE

### Groza — `groza`
- **Role:** Compact, hard-hitting bullpup; short range, fast handling.
- **Recognition test:** Very short, blocky body with a slab side-plate, a stubby barrel and a thick forward grip.
- **Construction:** Square-profile shell; short handguard with bolt-on side plate; stubby barrel; rear-set magazine.
- **Finish / accent:** Dark steel and graphite, violet edge highlight on the side plate. (accent: violet)
- **Animation:** Snappy kick with high vertical recovery speed; very quick reload.
- **Audio:** Short, dense, punchy bark.
- **Delivery / mode:** hitscan / auto; family `bullpup`
- **Tuning:** body 27 / head 40; mag 25 + 100; interval 100 ms; reload 1.8 s; spread hip 0.021 / ADS 0.0034; range 110 m (falloff 33-72); recoil 0.017; move x1
- **Status:** SPECIFICATION COMPLETE

### Heatgun / Plasma — `heatgun_plasma`
- **Role:** Dual-mode experimental weapon: short-range heat cone (primary) and plasma bolt (alt-fire).
- **Recognition test:** Fat flared emitter muzzle with a visible glowing coil and a vented heat sink running the length of the body.
- **Construction:** Cylindrical coil housing; large rear cell; heat-sink fins; wide funnel emitter.
- **Finish / accent:** Graphite body, steel fins, controlled cyan emissive coil that dims as heat rises. (accent: cyan)
- **Animation:** Continuous vibration while firing; vents open at high heat; coil brightens on alt-fire.
- **Audio:** Rolling hiss/roar for the cone; a clean thump for the plasma bolt.
- **Delivery / mode:** cone_beam / beam; family `energy`
- **Tuning:** body 9 / head 9; mag 100 + 200; interval 60 ms; reload 2.6 s; spread hip 0.01 / ADS 0.006; range 14 m (falloff 4-9); recoil 0.004; move x0.94
- **Special behaviour:** DECISION: one catalogue entry with two fire modes (documented to preserve both concepts). Primary: 14 m server-validated cone, 9 HP per 60 ms tick, builds heat; overheat forces a 1.6 s lockout. Alt-fire: slow plasma projectile, 55 HP direct. The cone is a bounded server ray set — particles never deal damage.
- **Status:** SPECIFICATION COMPLETE

### Kingfisher — `kingfisher`
- **Role:** Fast-handling rifle with a light, mobile feel.
- **Recognition test:** Slim body with a forward-swept, beak-shaped muzzle shroud and a long thin upper rail.
- **Construction:** Narrow receiver; tapered fore-end ending in a pointed shroud; thin skeleton stock; short straight magazine.
- **Finish / accent:** Light graphite with a cyan inlay along the shroud. (accent: cyan)
- **Animation:** Low, quick kick; fast bolt-cycle visual on reload.
- **Audio:** Sharp, bright crack.
- **Delivery / mode:** hitscan / auto; family `rifle`
- **Tuning:** body 22 / head 34; mag 30 + 120; interval 92 ms; reload 1.9 s; spread hip 0.018 / ADS 0.0028; range 140 m (falloff 42-91); recoil 0.011; move x1
- **Status:** SPECIFICATION COMPLETE

### M4A1 — `m4a1`
- **Role:** Controllable, balanced carbine — distinct from the VX-47 by being a conventional carbine.
- **Recognition test:** Straight-line carbine with a rail-covered flat top, round handguard with a vertical grip and a collapsible stock.
- **Construction:** Straight upper/lower split; free-float round handguard; telescoping stock; short magazine; top rail with a small reflex.
- **Finish / accent:** Matte black coated body, plain brushed muzzle brake, small blue reflex dot. (accent: blue)
- **Animation:** Very predictable straight-up recoil; classic magazine swap.
- **Audio:** Tight, medium crack with little tail.
- **Delivery / mode:** hitscan / auto; family `rifle`
- **Tuning:** body 24 / head 36; mag 30 + 120; interval 100 ms; reload 2 s; spread hip 0.018 / ADS 0.0028; range 150 m (falloff 45-98); recoil 0.012; move x0.97
- **Status:** SPECIFICATION COMPLETE

### M7 — `m7`
- **Role:** Marksman-leaning carbine: slower fire, higher per-shot damage.
- **Recognition test:** Modern angular carbine with a slanted rear housing, a long keyhole handguard and a wedge-shaped optic base.
- **Construction:** Wedge-cut upper; keyhole handguard; adjustable cheek stock; straight magazine with ribbed base.
- **Finish / accent:** Dark graphite with a violet cut-line near the ejection port. (accent: violet)
- **Animation:** Heavy single-beat recoil with a slow, deliberate reload.
- **Audio:** Deep, rounded punch.
- **Delivery / mode:** hitscan / auto; family `rifle`
- **Tuning:** body 30 / head 46; mag 20 + 80; interval 138 ms; reload 2.2 s; spread hip 0.017 / ADS 0.0024; range 170 m (falloff 51-111); recoil 0.017; move x0.95
- **Status:** SPECIFICATION COMPLETE

### ParaFAL — `parafal`
- **Role:** Heavy battle rifle: slow, hard-hitting, long range.
- **Recognition test:** Long slab-sided body with a drilled, ventilated handguard and a short folding stock.
- **Construction:** Long slab receiver; ventilated metal handguard; folding skeleton stock; long straight magazine; carry handle sight.
- **Finish / accent:** Dark steel, drilled-hole pattern with faint blue edge light. (accent: blue)
- **Animation:** Deep, slow recoil; side charging handle visibly cycled.
- **Audio:** Heavy, booming mid-low crack.
- **Delivery / mode:** hitscan / semi; family `rifle`
- **Tuning:** body 40 / head 60; mag 20 + 80; interval 150 ms; reload 2.4 s; spread hip 0.02 / ADS 0.003; range 180 m (falloff 54-117); recoil 0.026; move x0.92
- **Special behaviour:** Semi-automatic battle rifle; server rejects shots faster than 150 ms.
- **Status:** SPECIFICATION COMPLETE

### SCAR — `scar`
- **Role:** Modular high-damage automatic rifle.
- **Recognition test:** Chunky two-tone body with a flat, wide upper, deep side vents and a thick adjustable stock — clearly boxier than the ParaFAL.
- **Construction:** Wide monolithic upper; vented fore-end; adjustable cheek-piece stock; angled magazine.
- **Finish / accent:** Two-tone graphite and dark grey, cyan vent glow. (accent: cyan)
- **Animation:** Weighty recoil with quick settle; reload pops a stock-length cover.
- **Audio:** Thick, authoritative crack.
- **Delivery / mode:** hitscan / auto; family `rifle`
- **Tuning:** body 28 / head 42; mag 25 + 100; interval 112 ms; reload 2.1 s; spread hip 0.02 / ADS 0.003; range 160 m (falloff 48-104); recoil 0.018; move x0.95
- **Status:** SPECIFICATION COMPLETE

### Shield Gun — `shield_gun`
- **Role:** Defensive support weapon: deploys a frontal energy shield and fires a weak stabilised pulse.
- **Recognition test:** Wide forward emitter fins that fan out around the barrel, with a flat projector lens on top.
- **Construction:** Boxy core with twin emitter fins; projector lens on the upper rail; large rear energy cell.
- **Finish / accent:** Matte graphite, cyan emitter fins. (accent: cyan)
- **Animation:** Fins unfold when the shield deploys; recoil is small and heavily damped.
- **Audio:** Low energy hum while the shield is up; soft thud when firing.
- **Delivery / mode:** shield / auto; family `support`
- **Tuning:** body 14 / head 20; mag 40 + 120; interval 130 ms; reload 2.4 s; spread hip 0.02 / ADS 0.005; range 90 m (falloff 27-59); recoil 0.007; move x0.9
- **Special behaviour:** Alt-input deploys a 110-degree, 2 m frontal shield for up to 4 s of a 100-point energy pool (3 s cooldown). SERVER-VALIDATED: incoming ray damage that crosses the shield arc is absorbed by the pool; the shield breaks at 0. The owner cannot fire while the shield is raised; other clients see the same arc from replicated state.
- **Status:** SPECIFICATION COMPLETE

### Treatment Laser Gun — `treatment_laser_gun`
- **Role:** Sustained beam rifle: heals teammates, damages enemies.
- **Recognition test:** Slender lens-tipped barrel with a visible twin-ring focus assembly and a teal medical cross-light on the receiver.
- **Construction:** Smooth cylindrical receiver; twin focusing rings; lens tip; rear cell.
- **Finish / accent:** Matte white-graphite, teal emissive rings (kept dim). (accent: teal)
- **Animation:** Beam charges smoothly; rings rotate faster the longer the beam holds.
- **Audio:** Steady bright tone that pitches with beam hold time.
- **Delivery / mode:** support_heal / beam; family `energy`
- **Tuning:** body 8 / head 8; mag 100 + 200; interval 50 ms; reload 2.5 s; spread hip 0.006 / ADS 0.003; range 40 m (falloff 12-26); recoil 0.002; move x0.96
- **Special behaviour:** Hold to fire a hitscan beam, 8 per 50 ms tick. Enemy hit: damage. Teammate hit (TDM): +6 HP per tick. In FFA it only damages. Beam is validated per tick on the server; heal never exceeds max health.
- **Status:** SPECIFICATION COMPLETE

### XM8 — `xm8`
- **Role:** Lightweight modular futuristic rifle.
- **Recognition test:** Smooth rounded teardrop body with a flush integrated optic and a very thin skeletal stock.
- **Construction:** Capsule-shaped housing; flush optic; thin skeletal stock; semi-translucent magazine.
- **Finish / accent:** Matte graphite capsule with a blue accent stripe. (accent: blue)
- **Animation:** Light, quick recoil; magazine glow dips on reload.
- **Audio:** Clean, light electric-crack.
- **Delivery / mode:** hitscan / auto; family `rifle`
- **Tuning:** body 22 / head 35; mag 30 + 120; interval 96 ms; reload 1.9 s; spread hip 0.019 / ADS 0.003; range 145 m (falloff 44-94); recoil 0.011; move x1
- **Status:** SPECIFICATION COMPLETE

## B. Submachine Guns

### Bizon — `bizon`
- **Role:** Sustained-fire SMG with a huge magazine.
- **Recognition test:** Long cylindrical helical magazine running the full length under the barrel.
- **Construction:** Slim tubular receiver; full-length helical magazine; folding wire stock.
- **Finish / accent:** Dark steel with a matte tube magazine, blue base cap. (accent: blue)
- **Animation:** Magazine rattles; the long reload twists the helical magazine out.
- **Audio:** Fast, dull patter.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 16 / head 24; mag 64 + 192; interval 78 ms; reload 2.7 s; spread hip 0.026 / ADS 0.006; range 70 m (falloff 21-46); recoil 0.008; move x1.02
- **Status:** SPECIFICATION COMPLETE

### CG15 — `cg15`
- **Role:** Original compact SMG: balanced speed and control.
- **Recognition test:** Squared, slab-sided body with a prominent angled optic block and a forward rail triangle.
- **Construction:** Block receiver; triangular fore rail; short stock tube; straight magazine with a cyan base cap.
- **Finish / accent:** Charcoal polymer with a cyan base cap. (accent: cyan)
- **Animation:** Tight, flat recoil; slide-and-pop reload.
- **Audio:** Crisp, mid-high rattle.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 17 / head 26; mag 32 + 128; interval 74 ms; reload 1.8 s; spread hip 0.022 / ADS 0.005; range 60 m (falloff 18-39); recoil 0.008; move x1.03
- **Status:** SPECIFICATION COMPLETE

### MAC10 — `mac10`
- **Role:** Ultra-compact, extremely fast SMG with wild spread.
- **Recognition test:** Almost cubic body with a stubby barrel and a magazine that sits entirely inside the grip.
- **Construction:** Cube receiver; short barrel; pistol-grip magazine; wire loop stock.
- **Finish / accent:** Dark steel with violet edge light. (accent: violet)
- **Animation:** Violent shake and high rate; fast reload.
- **Audio:** Very fast, buzzy chatter.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 14 / head 20; mag 32 + 128; interval 52 ms; reload 1.6 s; spread hip 0.034 / ADS 0.012; range 45 m (falloff 14-29); recoil 0.011; move x1.06
- **Status:** SPECIFICATION COMPLETE

### MP40 — `mp40_smg`
- **Role:** Controlled old-style SMG. Reuses the existing registry ID mp40_smg.
- **Recognition test:** Long vertical straight magazine under a tubular receiver with a folding underfold stock.
- **Construction:** Tubular receiver; ribbed barrel shroud; vertical stick magazine acting as a grip; folding stock.
- **Finish / accent:** Industrial dark steel, brushed shroud, minimal accent. (accent: blue)
- **Animation:** Steady rhythmic kick; magazine eject visible.
- **Audio:** Steady metallic rapping.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 18 / head 27; mag 32 + 128; interval 88 ms; reload 2 s; spread hip 0.021 / ADS 0.0045; range 65 m (falloff 20-42); recoil 0.009; move x1.02
- **Status:** SPECIFICATION COMPLETE

### MP5 — `mp5`
- **Role:** Accurate tactical SMG.
- **Recognition test:** Refined body with a distinctive round tube handguard and a slightly curved magazine.
- **Construction:** Round tube handguard; clean receiver; retractable stock; slightly curved magazine.
- **Finish / accent:** Matte black with a cyan reflex dot. (accent: cyan)
- **Animation:** Clean, tight recoil; crisp reload.
- **Audio:** Smooth mid-pitched burr.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 19 / head 29; mag 30 + 120; interval 80 ms; reload 1.9 s; spread hip 0.017 / ADS 0.003; range 70 m (falloff 21-46); recoil 0.007; move x1.01
- **Status:** SPECIFICATION COMPLETE

### P90 — `p90`
- **Role:** Personal-defence weapon: huge capacity and a stable low-recoil spray.
- **Recognition test:** Flowing futuristic body with a horizontal translucent magazine running along the top and a thumbhole stock.
- **Construction:** Smooth futuristic shell; top-mounted horizontal magazine; built-in thumbhole grip; integrated optic.
- **Finish / accent:** Graphite body, translucent top magazine with a cyan fill glow. (accent: cyan)
- **Animation:** Nearly flat recoil; magazine slides along the top for reload.
- **Audio:** High, quick zip.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 17 / head 25; mag 50 + 150; interval 70 ms; reload 2.5 s; spread hip 0.02 / ADS 0.004; range 80 m (falloff 24-52); recoil 0.005; move x1
- **Status:** SPECIFICATION COMPLETE

### Skorp — `skorp`
- **Role:** Compact machine pistol with a high fire rate.
- **Recognition test:** Machine-pistol form: boxy slide-like upper, a forward magazine well and a folded stock plate on top.
- **Construction:** Boxy upper; stock plate folded over the top; forward-set magazine; short barrel.
- **Finish / accent:** Dark steel with violet inserts. (accent: violet)
- **Animation:** Hard kick with fast recovery; stock-fold-open for stability.
- **Audio:** Short, quick crack.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 15 / head 22; mag 24 + 96; interval 62 ms; reload 1.7 s; spread hip 0.028 / ADS 0.008; range 55 m (falloff 17-36); recoil 0.01; move x1.04
- **Status:** SPECIFICATION COMPLETE

### Thompson — `thompson`
- **Role:** Heavy, hard-hitting classic-style SMG.
- **Recognition test:** Cooling-fin barrel, forward vertical grip and a large round drum magazine.
- **Construction:** Finned barrel shroud; wooden-look rounded stock in dark polymer; forward vertical grip; drum magazine.
- **Finish / accent:** Brushed steel, warm-dark polymer stock, minimal blue trim. (accent: blue)
- **Animation:** Heavy, rolling recoil; drum twists in.
- **Audio:** Deep rolling thump.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 21 / head 31; mag 50 + 150; interval 96 ms; reload 2.8 s; spread hip 0.025 / ADS 0.006; range 70 m (falloff 21-46); recoil 0.014; move x0.98
- **Status:** SPECIFICATION COMPLETE

### UMP — `ump`
- **Role:** Stable, harder-hitting SMG (differentiated from the MP5).
- **Recognition test:** Chunky polymer body with a flat top rail, a rounded front shroud and a large square-ish rear housing.
- **Construction:** Block polymer body; flat top rail; rounded front shroud; folding stock.
- **Finish / accent:** Dark grey polymer, blue base cap. (accent: blue)
- **Animation:** Slow, heavy-feeling kick; steady reload.
- **Audio:** Dull, thick pop.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 20 / head 30; mag 25 + 100; interval 92 ms; reload 2 s; spread hip 0.019 / ADS 0.0035; range 70 m (falloff 21-46); recoil 0.01; move x1
- **Status:** SPECIFICATION COMPLETE

### Vector — `vector`
- **Role:** Extremely high rate-of-fire SMG with very low vertical recoil. Distinct from the K9-Vector.
- **Recognition test:** Angular, rearward-leaning body with a hooked rear housing and a magazine inserted ahead of the grip at a steep angle.
- **Construction:** Hooked rear housing; angled forward magazine well; short barrel; angled foregrip.
- **Finish / accent:** Matte graphite with cyan slot lighting. (accent: cyan)
- **Animation:** Almost no vertical kick; lateral rattle; magazine pulled forward on reload.
- **Audio:** Fast, high saw-like buzz.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 14 / head 21; mag 33 + 132; interval 48 ms; reload 1.8 s; spread hip 0.024 / ADS 0.005; range 55 m (falloff 17-36); recoil 0.004; move x1.03
- **Status:** SPECIFICATION COMPLETE

### VSS — `vss`
- **Role:** Suppressed, precision-oriented rifle-SMG; low profile, no tracer.
- **Recognition test:** Integral barrel-suppressor housing as thick as the receiver and a skeleton stock.
- **Construction:** Full-length integral suppressor; skeleton stock; side-mounted scope rail; straight magazine.
- **Finish / accent:** Matte dark grey; no accent glow (stealth). (accent: blue)
- **Animation:** Very small recoil; soft reload.
- **Audio:** Soft suppressed thump.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 21 / head 32; mag 20 + 80; interval 90 ms; reload 2.1 s; spread hip 0.014 / ADS 0.002; range 90 m (falloff 27-59); recoil 0.007; move x0.98
- **Special behaviour:** Suppressed: no tracer, no minimap ping when firing.
- **Status:** SPECIFICATION COMPLETE

## C. Shotguns

### Charge Buster — `charge_buster`
- **Role:** Energy shotgun: hold to charge, release for a spread blast.
- **Recognition test:** Short thick barrel wrapped in capacitor rings with a glowing core and a big rear cell.
- **Construction:** Capacitor-ring barrel; glowing core window; rear cell; rugged grip.
- **Finish / accent:** Graphite with a violet core that brightens with charge. (accent: violet)
- **Animation:** Rings spin up while charging; strong recoil on release.
- **Audio:** Rising whine then a heavy boom.
- **Delivery / mode:** pellets / charge; family `energy`
- **Tuning:** body 9 / head 12 x12 pellets; mag 6 + 24; interval 700 ms; reload 2.4 s; spread hip 0.07 / ADS 0.04; range 30 m (falloff 9-20); recoil 0.04; move x0.94
- **Special behaviour:** Charge 0 to 0.6 s adds up to +40% damage and tightens spread by 25%. Server tracks charge from press/release timestamps (clamped); each of 12 pellets is raycast independently.
- **Status:** SPECIFICATION COMPLETE

### M1014 — `m1014`
- **Role:** Modern semi-auto combat shotgun.
- **Recognition test:** Long slim tube under a rounded receiver with a rail-top and a clean pistol grip.
- **Construction:** Streamlined receiver; long tube magazine; short fore-end; adjustable stock.
- **Finish / accent:** Matte black, brushed muzzle device. (accent: blue)
- **Animation:** Quick shell eject and recoil; shell-by-shell reload.
- **Audio:** Sharp, round boom.
- **Delivery / mode:** pellets / semi; family `auto_shotgun`
- **Tuning:** body 10 / head 13 x10 pellets; mag 7 + 28; interval 280 ms; reload 3.2 s; spread hip 0.065 / ADS 0.035; range 35 m (falloff 11-23); recoil 0.045; move x0.95
- **Status:** SPECIFICATION COMPLETE

### M1887 — `m1887`
- **Role:** Lever-action shotgun: slow, hard-hitting.
- **Recognition test:** Large loop lever under a long receiver with a short exposed barrel.
- **Construction:** Classic receiver; large lever loop; short barrel; straight stock.
- **Finish / accent:** Dark steel, aged brushed edges. (accent: blue)
- **Animation:** Lever flick between shots; a sweeping flourish.
- **Audio:** Deep, hollow boom with a lever clack.
- **Delivery / mode:** pellets / lever; family `lever_shotgun`
- **Tuning:** body 14 / head 18 x8 pellets; mag 2 + 18; interval 750 ms; reload 2.8 s; spread hip 0.06 / ADS 0.032; range 30 m (falloff 9-20); recoil 0.07; move x0.95
- **Status:** SPECIFICATION COMPLETE

### M590 — `m590`
- **Role:** Robust tactical pump-action.
- **Recognition test:** Boxy slide, ribbed fore-end and a heat-shield barrel cover with a side rail.
- **Construction:** Simple receiver; heat-shield barrel; ribbed pump; fixed stock.
- **Finish / accent:** Dull grey steel, ribbed polymer pump. (accent: cyan)
- **Animation:** Pronounced pump stroke between shots.
- **Audio:** Heavy cracking boom.
- **Delivery / mode:** pellets / pump; family `pump_shotgun`
- **Tuning:** body 12 / head 16 x9 pellets; mag 8 + 32; interval 640 ms; reload 3.6 s; spread hip 0.065 / ADS 0.036; range 32 m (falloff 10-21); recoil 0.06; move x0.94
- **Status:** SPECIFICATION COMPLETE

### MAG-7 — `mag7`
- **Role:** Compact close-quarters pump.
- **Recognition test:** Very short bullpup-style pump with a magazine inserted behind the pump.
- **Construction:** Compact body; box magazine; short pump; no full stock.
- **Finish / accent:** Dark steel, violet accent on the pump. (accent: violet)
- **Animation:** Short, quick pump; magazine swap.
- **Audio:** Short, snappy blast.
- **Delivery / mode:** pellets / pump; family `pump_shotgun`
- **Tuning:** body 10 / head 13 x9 pellets; mag 5 + 30; interval 520 ms; reload 2.4 s; spread hip 0.075 / ADS 0.045; range 25 m (falloff 8-16); recoil 0.05; move x1
- **Status:** SPECIFICATION COMPLETE

### SPAS12 — `spas12`
- **Role:** Dual-mode shotgun with an angular frame (distinct from the M1014).
- **Recognition test:** Angular body with a prominent folding hooked support arm and a thick ventilated barrel shroud.
- **Construction:** Angular frame; folding hooked stock; thick ventilated shroud; fore-end ring.
- **Finish / accent:** Matte black with a cyan release-button accent. (accent: cyan)
- **Animation:** Switch between pump and semi-auto visibly changes the fore-end.
- **Audio:** Heavy, angular crack.
- **Delivery / mode:** pellets / semi; family `auto_shotgun`
- **Tuning:** body 11 / head 15 x9 pellets; mag 8 + 32; interval 380 ms; reload 3.4 s; spread hip 0.07 / ADS 0.04; range 32 m (falloff 10-21); recoil 0.05; move x0.94
- **Status:** SPECIFICATION COMPLETE

### Trogon — `trogon`
- **Role:** Original wide-spread shotgun with a quick rate.
- **Recognition test:** Wide, flared, fan-shaped muzzle with a split over-and-under tube.
- **Construction:** Over-under tubes; flared fan muzzle; chunky grip; short stock.
- **Finish / accent:** Graphite with a cyan inner muzzle. (accent: cyan)
- **Animation:** Flared muzzle vents with each shot; twin shell eject.
- **Audio:** Wide, airy boom.
- **Delivery / mode:** pellets / pump; family `pump_shotgun`
- **Tuning:** body 9 / head 12 x12 pellets; mag 6 + 24; interval 450 ms; reload 2.9 s; spread hip 0.09 / ADS 0.055; range 22 m (falloff 7-14); recoil 0.045; move x0.97
- **Status:** SPECIFICATION COMPLETE

## D. Sniper Rifles

### AWM — `awm`
- **Role:** Premium bolt-action precision rifle.
- **Recognition test:** Very long fluted barrel with a thick chassis and a high adjustable cheek stock.
- **Construction:** Long fluted barrel; chassis frame; adjustable cheek stock; high-magnification scope on a tall mount.
- **Finish / accent:** Matte graphite chassis with a blue scope ring. (accent: blue)
- **Animation:** Heavy single recoil; deliberate bolt cycle.
- **Audio:** Deep supersonic crack with a long tail.
- **Delivery / mode:** hitscan / bolt; family `bolt_sniper`
- **Tuning:** body 115 / head 190; mag 5 + 20; interval 1500 ms; reload 3 s; spread hip 0.07 / ADS 0.0003; range 220 m (falloff 66-143); recoil 0.05; move x0.9
- **Status:** SPECIFICATION COMPLETE

### Hawk — `hawk`
- **Role:** Light semi-auto sniper for fast follow-ups.
- **Recognition test:** Short swept-back body with a hooked rear cheek and a compact rail-top scope.
- **Construction:** Short chassis; hooked cheek stock; compact scope; side-mounted magazine.
- **Finish / accent:** Dark steel with violet scope trim. (accent: violet)
- **Animation:** Quick, sharp recoil.
- **Audio:** Short, hard crack.
- **Delivery / mode:** hitscan / semi; family `semi_sniper`
- **Tuning:** body 62 / head 100; mag 10 + 40; interval 520 ms; reload 2.5 s; spread hip 0.06 / ADS 0.0008; range 180 m (falloff 54-117); recoil 0.03; move x0.95
- **Status:** SPECIFICATION COMPLETE

### Kar98K — `kar98k`
- **Role:** Classic bolt-action: single-load rhythm, high damage.
- **Recognition test:** Long wooden-style stock with a straight bolt handle and an exposed top-loading clip slot.
- **Construction:** Full-length stock; exposed bolt handle; slim barrel; clip slot loading.
- **Finish / accent:** Dark steel, warm polymer stock, subtle blue trim. (accent: blue)
- **Animation:** Bolt handle stroke; one-round-at-a-time reload.
- **Audio:** Sharp, resonant crack.
- **Delivery / mode:** hitscan / bolt; family `bolt_sniper`
- **Tuning:** body 95 / head 160; mag 5 + 25; interval 1250 ms; reload 3.4 s; spread hip 0.06 / ADS 0.0005; range 200 m (falloff 60-130); recoil 0.04; move x0.94
- **Status:** SPECIFICATION COMPLETE

### M24 — `m24`
- **Role:** Balanced bolt-action, faster than the AWM but weaker.
- **Recognition test:** Straight, clean profile with a long slim barrel, a flat-top stock and a medium scope.
- **Construction:** Straight stock; slim barrel; medium scope; clean receiver.
- **Finish / accent:** Matte black with a cyan scope ring. (accent: cyan)
- **Animation:** Smooth bolt, moderate recoil.
- **Audio:** Clean, high crack.
- **Delivery / mode:** hitscan / bolt; family `bolt_sniper`
- **Tuning:** body 100 / head 170; mag 5 + 20; interval 1300 ms; reload 2.8 s; spread hip 0.065 / ADS 0.0004; range 210 m (falloff 63-137); recoil 0.045; move x0.92
- **Status:** SPECIFICATION COMPLETE

### M82B — `m82b`
- **Role:** Heavy anti-materiel semi-auto: very high damage, slow handling.
- **Recognition test:** Enormous body with a giant muzzle brake, a bipod and a huge detachable magazine.
- **Construction:** Huge body; giant muzzle brake; bipod; large box magazine on top.
- **Finish / accent:** Dark steel with violet scope ring. (accent: violet)
- **Animation:** Huge recoil; the weapon sinks and lifts with a long recovery.
- **Audio:** Immense boom with a long echo.
- **Delivery / mode:** hitscan / semi; family `semi_sniper`
- **Tuning:** body 130 / head 200; mag 5 + 15; interval 1100 ms; reload 3.8 s; spread hip 0.09 / ADS 0.0007; range 240 m (falloff 72-156); recoil 0.075; move x0.82
- **Status:** SPECIFICATION COMPLETE

### Treatment Sniper — `treatment_sniper`
- **Role:** Support sniper: damages enemies, heals teammates at range.
- **Recognition test:** Slender light-coloured barrel with a teal emitter ring and a medical-cross scope.
- **Construction:** Long slim barrel; emitter ring; transparent cell; scope with a cross glyph.
- **Finish / accent:** Matte white-graphite with a dim teal emitter. (accent: teal)
- **Animation:** Emitter ring pulses on fire.
- **Audio:** Pure bright tone with a clean decay.
- **Delivery / mode:** support_heal / semi; family `energy`
- **Tuning:** body 70 / head 95; mag 6 + 24; interval 1000 ms; reload 3 s; spread hip 0.06 / ADS 0.0005; range 200 m (falloff 60-130); recoil 0.03; move x0.94
- **Special behaviour:** Enemy hit: 70 damage (headshot 95). Teammate hit in team modes: +45 HP (no headshot bonus). FFA: damage only. Heal capped at max health; validated on the server.
- **Status:** SPECIFICATION COMPLETE

### VSK94 — `vsk94`
- **Role:** Suppressed bullpup-style marksman sniper; quiet and mid-range.
- **Recognition test:** Short bullpup chassis with a thick integral suppressor and a flat-top optic.
- **Construction:** Bullpup chassis; integral suppressor; flat-top optic; side magazine.
- **Finish / accent:** Matte dark grey, no glow. (accent: blue)
- **Animation:** Light recoil, smooth cycle.
- **Audio:** Quiet, thick pop.
- **Delivery / mode:** hitscan / semi; family `semi_sniper`
- **Tuning:** body 55 / head 85; mag 10 + 40; interval 460 ms; reload 2.6 s; spread hip 0.04 / ADS 0.0009; range 150 m (falloff 45-98); recoil 0.022; move x0.96
- **Special behaviour:** Suppressed: no tracer and no minimap ping.
- **Status:** SPECIFICATION COMPLETE

## E. Marksman Rifles / DMR

### AC80 — `ac80`
- **Role:** Heavy, powerful DMR with a slow cadence.
- **Recognition test:** Thick-barrelled rifle with a large flash hider and a ladder-style tall rail.
- **Construction:** Heavy barrel; large flash hider; tall rail; thick stock.
- **Finish / accent:** Matte graphite with a cyan optic ring. (accent: cyan)
- **Animation:** Heavy, slow recoil; deliberate reload.
- **Audio:** Deep, hard thump.
- **Delivery / mode:** hitscan / semi; family `dmr`
- **Tuning:** body 55 / head 85; mag 10 + 40; interval 380 ms; reload 2.6 s; spread hip 0.03 / ADS 0.0012; range 190 m (falloff 57-124); recoil 0.034; move x0.92
- **Status:** SPECIFICATION COMPLETE

### M14 — `m14`
- **Role:** Classic battle-rifle DMR.
- **Recognition test:** Full-length rounded stock running the entire length of the barrel with a small rear sight.
- **Construction:** Full-length stock; slim barrel; rear peep sight; straight magazine.
- **Finish / accent:** Dark steel and warm-dark polymer, blue ring. (accent: blue)
- **Animation:** Steady semi-auto kick.
- **Audio:** Punchy, round crack.
- **Delivery / mode:** hitscan / semi; family `dmr`
- **Tuning:** body 48 / head 76; mag 20 + 80; interval 300 ms; reload 2.5 s; spread hip 0.026 / ADS 0.0015; range 180 m (falloff 54-117); recoil 0.026; move x0.94
- **Status:** SPECIFICATION COMPLETE

### SKS — `sks`
- **Role:** Light, fast semi-auto marksman rifle.
- **Recognition test:** Slim rifle with a folded spike bayonet under the barrel and a short fixed magazine.
- **Construction:** Slim body; folded spike bayonet; fixed box magazine; wood-look stock.
- **Finish / accent:** Dark steel with subtle blue edge. (accent: blue)
- **Animation:** Snappy recoil; clip-based reload.
- **Audio:** Sharp, medium crack.
- **Delivery / mode:** hitscan / semi; family `dmr`
- **Tuning:** body 40 / head 62; mag 10 + 50; interval 240 ms; reload 2.4 s; spread hip 0.025 / ADS 0.0018; range 160 m (falloff 48-104); recoil 0.02; move x0.97
- **Status:** SPECIFICATION COMPLETE

### SVD / Dragunov — `svd_dragunov`
- **Role:** Documented as ONE entry (no separate variants). Long-range semi-auto designated marksman rifle.
- **Recognition test:** Skeletal thumbhole stock, slim long barrel with a flash hider and a side-mounted scope.
- **Construction:** Skeleton thumbhole stock; slim long barrel; flash hider; side scope mount.
- **Finish / accent:** Matte dark steel with violet scope ring. (accent: violet)
- **Animation:** Light, quick recoil; precise cycling.
- **Audio:** Crisp, sharp crack.
- **Delivery / mode:** hitscan / semi; family `dmr`
- **Tuning:** body 52 / head 82; mag 10 + 40; interval 340 ms; reload 2.6 s; spread hip 0.026 / ADS 0.001; range 210 m (falloff 63-137); recoil 0.025; move x0.94
- **Status:** SPECIFICATION COMPLETE

### Winchester — `winchester`
- **Role:** Lever-action marksman rifle (original interpretation).
- **Recognition test:** Slim lever-action body with an open loop lever and a short scope mount on top.
- **Construction:** Slim receiver; open loop lever; tube magazine under the barrel; short scope mount.
- **Finish / accent:** Dark steel with warm polymer, blue ring. (accent: blue)
- **Animation:** Lever flick between shots.
- **Audio:** Sharp, ringing crack.
- **Delivery / mode:** hitscan / lever; family `dmr`
- **Tuning:** body 58 / head 90; mag 8 + 32; interval 480 ms; reload 3.2 s; spread hip 0.03 / ADS 0.0014; range 170 m (falloff 51-111); recoil 0.032; move x0.95
- **Status:** SPECIFICATION COMPLETE

### Woodpecker — `woodpecker`
- **Role:** Fast semi-auto DMR with a distinctive rhythmic pecking recoil.
- **Recognition test:** Long slender body with a hammer-like forward counterweight and a tall central rail.
- **Construction:** Slender body; forward counterweight block; tall rail; skeleton stock.
- **Finish / accent:** Matte graphite with a cyan counterweight line. (accent: cyan)
- **Animation:** Distinct rhythmic pecking motion on repeat fire.
- **Audio:** Rhythmic tapping.
- **Delivery / mode:** hitscan / semi; family `dmr`
- **Tuning:** body 36 / head 58; mag 15 + 60; interval 200 ms; reload 2.3 s; spread hip 0.024 / ADS 0.0018; range 170 m (falloff 51-111); recoil 0.014; move x0.98
- **Status:** SPECIFICATION COMPLETE

## F. Light Machine Guns

### Gatling — `gatling`
- **Role:** Rotary heavy weapon: spin-up delay, then extreme sustained fire.
- **Recognition test:** Cluster of rotating barrels around a central axis with a large side ammo drum.
- **Construction:** Rotating barrel cluster; central hub; side ammo drum; rugged handle.
- **Finish / accent:** Dark steel barrels, graphite body, cyan hub glow. (accent: cyan)
- **Animation:** Barrels visibly spin up; vibration builds; slow spin-down.
- **Audio:** Rising whirr into a continuous roar.
- **Delivery / mode:** hitscan / auto; family `rotary`
- **Tuning:** body 14 / head 20; mag 200 + 400; interval 40 ms; reload 5 s; spread hip 0.03 / ADS 0.014; range 100 m (falloff 30-65); recoil 0.006; move x0.7
- **Special behaviour:** 0.5 s spin-up before the first shot; slows movement to 0.7x. Uses pooled, bounded effects: tracers every 3rd shot and a hard cap on live casings.
- **Status:** SPECIFICATION COMPLETE

### Kord — `kord`
- **Role:** Heavy, hard-hitting LMG with a strong recoil.
- **Recognition test:** Bulky body with a distinct large side carry handle and a thick barrel jacket.
- **Construction:** Thick barrel jacket; side carry handle; box magazine; bipod.
- **Finish / accent:** Dark steel with violet trim. (accent: violet)
- **Animation:** Heavy kick; slow shoulder re-seat.
- **Audio:** Very deep, heavy hammering.
- **Delivery / mode:** hitscan / auto; family `lmg`
- **Tuning:** body 24 / head 36; mag 100 + 200; interval 110 ms; reload 4.8 s; spread hip 0.03 / ADS 0.009; range 130 m (falloff 39-85); recoil 0.022; move x0.78
- **Status:** SPECIFICATION COMPLETE

### M249 — `m249`
- **Role:** Standard LMG with a box-fed belt.
- **Recognition test:** Visible belt hanging from a hinged box magazine under the receiver and a quick-change barrel carry handle.
- **Construction:** Belt-box magazine; carry handle; heat shield; bipod.
- **Finish / accent:** Matte black steel with a blue belt box. (accent: blue)
- **Animation:** Belt sways while firing; lid flip reload.
- **Audio:** Rapid, rolling chatter.
- **Delivery / mode:** hitscan / auto; family `lmg`
- **Tuning:** body 20 / head 30; mag 150 + 300; interval 80 ms; reload 4.5 s; spread hip 0.028 / ADS 0.008; range 120 m (falloff 36-78); recoil 0.014; move x0.8
- **Status:** SPECIFICATION COMPLETE

### M60 — `m60`
- **Role:** Heavy, powerful LMG: slow but hard-hitting.
- **Recognition test:** Long, open-framed body with a large top cover plate and a lengthy bipod.
- **Construction:** Open frame; large top cover; long barrel; bipod; belt feed.
- **Finish / accent:** Dark steel with a cyan top plate. (accent: cyan)
- **Animation:** Heavy cycling; top cover opens for reload.
- **Audio:** Slow, heavy rhythm.
- **Delivery / mode:** hitscan / auto; family `lmg`
- **Tuning:** body 26 / head 38; mag 100 + 200; interval 120 ms; reload 5 s; spread hip 0.03 / ADS 0.01; range 140 m (falloff 42-91); recoil 0.024; move x0.76
- **Status:** SPECIFICATION COMPLETE

### RPK — `rpk`
- **Role:** Light LMG with the highest control among LMGs.
- **Recognition test:** Rifle-like body with a long barrel and a distinct curved drum or extended magazine.
- **Construction:** Long barrel; folding bipod; extended curved magazine; rifle stock.
- **Finish / accent:** Dark steel with subtle blue trim. (accent: blue)
- **Animation:** More controlled recoil; faster reload than other LMGs.
- **Audio:** Mid-heavy, steady crack.
- **Delivery / mode:** hitscan / auto; family `lmg`
- **Tuning:** body 22 / head 32; mag 75 + 150; interval 100 ms; reload 3.8 s; spread hip 0.024 / ADS 0.0045; range 140 m (falloff 42-91); recoil 0.016; move x0.88
- **Status:** SPECIFICATION COMPLETE

## G. Pistols & Secondary Weapons

### Desert Eagle — `desert_eagle`
- **Role:** Large-frame semi-auto hand-gun with strong stopping power.
- **Recognition test:** Big wedge-shaped slide with an angular, triangular barrel shroud.
- **Construction:** Heavy wedge slide; triangular barrel; thick grip.
- **Finish / accent:** Brushed steel slide, dark grip. (accent: blue)
- **Animation:** Strong upward kick; slide visibly cycles.
- **Audio:** Loud, booming.
- **Delivery / mode:** hitscan / semi; family `pistol`
- **Tuning:** body 48 / head 80; mag 7 + 28; interval 340 ms; reload 2 s; spread hip 0.02 / ADS 0.006; range 80 m (falloff 24-52); recoil 0.045; move x1
- **Status:** SPECIFICATION COMPLETE

### Flamethrower — `flamethrower`
- **Role:** Special close-range secondary: sustained burning cone.
- **Recognition test:** Fuel canister on the side with a pilot flame at a short nozzle.
- **Construction:** Side fuel canister; short nozzle; pilot flame; compact grip.
- **Finish / accent:** Dark steel with a restrained cyan-blue flame so it stays inside the game palette. (accent: cyan)
- **Animation:** Nozzle vibrates; canister level drops.
- **Audio:** Rolling gas roar.
- **Delivery / mode:** cone_beam / beam; family `flame`
- **Tuning:** body 8 / head 8; mag 100 + 100; interval 80 ms; reload 3 s; spread hip 0.01 / ADS 0.01; range 10 m (falloff 3-7); recoil 0.002; move x0.92
- **Special behaviour:** 10 m cone, 8 HP per 80 ms tick, short burn: +3 HP/tick for 1.5 s (non-stacking). Server validates the cone with a bounded ray set; flame particles never apply damage. Pooled particle cap of 120.
- **Status:** SPECIFICATION COMPLETE

### G18 — `g18`
- **Role:** Fully-automatic machine pistol.
- **Recognition test:** Slim slide with a visible selector switch and an extended long magazine.
- **Construction:** Slim slide; selector switch; extended magazine.
- **Finish / accent:** Matte black, cyan selector. (accent: cyan)
- **Animation:** Rapid recoil with a visible slide cycling.
- **Audio:** Fast, snappy staccato.
- **Delivery / mode:** hitscan / auto; family `pistol`
- **Tuning:** body 14 / head 22; mag 33 + 99; interval 62 ms; reload 1.9 s; spread hip 0.03 / ADS 0.009; range 50 m (falloff 15-33); recoil 0.011; move x1.03
- **Special behaviour:** Selector toggles auto/semi (configured mode list ["auto","semi"]).
- **Status:** SPECIFICATION COMPLETE

### Hand-Cannon — `hand_cannon`
- **Role:** Original ultra-heavy revolver-style pistol: slow, one-two-shot kills.
- **Recognition test:** Oversized cylinder with a thick barrel and a short steep grip (visibly bigger than the Desert Eagle).
- **Construction:** Oversized cylinder; thick barrel; short grip; top rail.
- **Finish / accent:** Dark steel with violet cylinder lines. (accent: violet)
- **Animation:** Massive recoil; cylinder rotates visibly; speed-loader reload.
- **Audio:** Huge, deep boom.
- **Delivery / mode:** hitscan / semi; family `revolver`
- **Tuning:** body 70 / head 110; mag 5 + 20; interval 620 ms; reload 2.8 s; spread hip 0.025 / ADS 0.006; range 90 m (falloff 27-59); recoil 0.09; move x0.98
- **Status:** SPECIFICATION COMPLETE

### M1873 — `m1873`
- **Role:** Classic single-action revolver.
- **Recognition test:** Long barrel with an ejector rod and an exposed hammer, with a bird-head grip.
- **Construction:** Long barrel; ejector rod; hammer; curved grip.
- **Finish / accent:** Dark steel, subtle blue edge. (accent: blue)
- **Animation:** Manual hammer cock between shots.
- **Audio:** Hollow deep bark.
- **Delivery / mode:** hitscan / semi; family `revolver`
- **Tuning:** body 45 / head 72; mag 6 + 24; interval 500 ms; reload 3 s; spread hip 0.018 / ADS 0.005; range 80 m (falloff 24-52); recoil 0.05; move x1
- **Status:** SPECIFICATION COMPLETE

### M1917 — `m1917`
- **Role:** Double-action revolver: faster fire than the M1873.
- **Recognition test:** Shorter barrel than the M1873 with a rounded top strap, no ejector rod and a square-butt grip.
- **Construction:** Short barrel; rounded strap; square grip; full-moon clip.
- **Finish / accent:** Matte steel with a blue ring. (accent: blue)
- **Animation:** Quick trigger-pull cycling; moon-clip reload.
- **Audio:** Mid, sharp bark.
- **Delivery / mode:** hitscan / semi; family `revolver`
- **Tuning:** body 36 / head 58; mag 6 + 30; interval 300 ms; reload 2.4 s; spread hip 0.022 / ADS 0.007; range 70 m (falloff 21-46); recoil 0.035; move x1.02
- **Status:** SPECIFICATION COMPLETE

### M500 — `m500`
- **Role:** Magnum revolver: highest damage with a very slow cadence.
- **Recognition test:** Very long ported barrel and a large frame with a heavy compensator.
- **Construction:** Ported long barrel; large frame; compensator; wrap-around grip.
- **Finish / accent:** Dark steel with violet compensator lines. (accent: violet)
- **Animation:** Heavy recoil; long recovery.
- **Audio:** Massive, resonant boom.
- **Delivery / mode:** hitscan / semi; family `revolver`
- **Tuning:** body 62 / head 100; mag 5 + 20; interval 720 ms; reload 3 s; spread hip 0.024 / ADS 0.0055; range 100 m (falloff 30-65); recoil 0.08; move x0.96
- **Status:** SPECIFICATION COMPLETE

### Mini Uzi — `mini_uzi`
- **Role:** Compact automatic secondary (distinct from the MP40 and MAC10).
- **Recognition test:** Squat rounded-top body with a magazine in the grip and a short folded wire stock.
- **Construction:** Rounded-top body; grip magazine; wire stock; short barrel.
- **Finish / accent:** Dark steel and graphite, blue trim. (accent: blue)
- **Animation:** Light, quick shake.
- **Audio:** Fast, bright patter.
- **Delivery / mode:** hitscan / auto; family `smg`
- **Tuning:** body 13 / head 20; mag 25 + 100; interval 58 ms; reload 1.6 s; spread hip 0.03 / ADS 0.01; range 50 m (falloff 15-33); recoil 0.009; move x1.04
- **Status:** SPECIFICATION COMPLETE

### Treatment Gun — `treatment_gun`
- **Role:** Sidearm healing tool: heals teammates; weak damage to enemies.
- **Recognition test:** White-graphite compact body with a teal ring emitter and a cross-marked cartridge.
- **Construction:** Compact body; ring emitter; cross cartridge window.
- **Finish / accent:** Matte white-graphite, soft teal ring. (accent: teal)
- **Animation:** Ring pulses on fire; cartridge glows.
- **Audio:** Soft, rising chirp.
- **Delivery / mode:** support_heal / semi; family `support`
- **Tuning:** body 12 / head 12; mag 12 + 48; interval 250 ms; reload 1.8 s; spread hip 0.01 / ADS 0.004; range 40 m (falloff 12-26); recoil 0.004; move x1
- **Special behaviour:** Teammate hit in team modes: +20 HP per shot (cap max health). Enemy hit: 12 damage, no headshot bonus. FFA: damage only. Server-validated; clients show the same healing result.
- **Status:** SPECIFICATION COMPLETE

### USP / USP-2 — `usp`
- **Role:** Reliable service pistol. ONE ID "usp"; the USP-2 is the suppressed variant of the same entry.
- **Recognition test:** Chunky squared slide with a visible rear serration block and a squared trigger guard.
- **Construction:** Squared slide; serrated rear; squared guard. USP-2 variant adds a threaded barrel and suppressor.
- **Finish / accent:** Matte black with a cyan front sight. (accent: cyan)
- **Animation:** Neat slide-lock reload; USP-2 variant has a softer recoil.
- **Audio:** Mid pop; the suppressed variant is a soft thud.
- **Delivery / mode:** hitscan / semi; family `pistol`
- **Tuning:** body 22 / head 36; mag 12 + 48; interval 180 ms; reload 1.6 s; spread hip 0.017 / ADS 0.004; range 70 m (falloff 21-46); recoil 0.02; move x1.02
- **Special behaviour:** Variant: usp2 = same entry with suppressor: -10% damage, no tracer, no minimap ping.
- **Status:** SPECIFICATION COMPLETE

## H. Launchers & Bows

### Crossbow — `crossbow`
- **Role:** Silent bolt projectile weapon: high headshot damage, slow reload.
- **Recognition test:** Broad forward limbs with a visible taut string and a bolt resting on the rail.
- **Construction:** Wide limbs; string; stock; rail with a bolt; small optic.
- **Finish / accent:** Dark composite limbs, steel rail, restrained cyan bolt tip. (accent: cyan)
- **Animation:** String draws visibly; the bolt slides in; limbs flex on release.
- **Audio:** Soft twang with a quiet whoosh.
- **Delivery / mode:** projectile / semi; family `bow`
- **Tuning:** body 70 / head 130; mag 1 + 15; interval 900 ms; reload 2.2 s; spread hip 0.01 / ADS 0.002; range 120 m (falloff 36-78); recoil 0.02; move x0.98
- **Special behaviour:** Projectile: 90 m/s, gravity 9.8 m/s2, 4 s lifetime. Server simulates the bolt each tick (swept segment tests against walls and head/body hitboxes), so cosmetic bolts never apply damage. No tracer, silent.
- **Status:** SPECIFICATION COMPLETE

### FGL-24 — `fgl24`
- **Role:** Compact single-shot grenade launcher with a quick reload.
- **Recognition test:** Short stubby launcher with a hinged break-open body and a vertical foregrip.
- **Construction:** Break-open body; short fat barrel; vertical foregrip; simple ring sight.
- **Finish / accent:** Dark steel with a blue band. (accent: blue)
- **Animation:** Break open for reload; visible cartridge.
- **Audio:** Hollow thump.
- **Delivery / mode:** explosive_projectile / semi; family `launcher`
- **Tuning:** body 80 / head 80; mag 1 + 8; interval 1000 ms; reload 2 s; spread hip 0.01 / ADS 0.005; range 90 m (falloff 27-59); recoil 0.05; move x0.94
- **Special behaviour:** Grenade: 30 m/s arc, impact detonation, 3.5 m radius, 80 HP centre falling to 20 at the edge, wall-obstructed per target, self-damage at 50%. Server resolves explosion and targets.
- **Status:** SPECIFICATION COMPLETE

### M79 — `m79`
- **Role:** Original-interpretation single-shot grenade launcher with a higher arc.
- **Recognition test:** Fat stubby barrel with a long folded flip-up ladder sight and a wooden-look stock.
- **Construction:** Fat barrel; flip-up ladder sight; classic stock; break-open lock.
- **Finish / accent:** Dark steel and warm-dark stock, violet sight dot. (accent: violet)
- **Animation:** Break-open and shell insert; flip-up sight rises on ADS.
- **Audio:** Deep thunk.
- **Delivery / mode:** explosive_projectile / semi; family `launcher`
- **Tuning:** body 90 / head 90; mag 1 + 6; interval 1200 ms; reload 2.4 s; spread hip 0.012 / ADS 0.005; range 110 m (falloff 33-72); recoil 0.06; move x0.93
- **Special behaviour:** Grenade: 38 m/s arc, impact detonation, 4 m radius, 90 centre.
- **Status:** SPECIFICATION COMPLETE

### MGL140 — `mgl140`
- **Role:** Rotary multi-shot grenade launcher.
- **Recognition test:** Large revolving drum holding six rounds around a short frame, with a folding stock.
- **Construction:** Six-round rotary drum; short frame; folding stock; rail sight.
- **Finish / accent:** Dark steel with a cyan drum number ring. (accent: cyan)
- **Animation:** Drum rotates between shots; reload loads each cell.
- **Audio:** Hollow pop with mechanical clicks.
- **Delivery / mode:** explosive_projectile / semi; family `launcher`
- **Tuning:** body 60 / head 60; mag 6 + 12; interval 600 ms; reload 4.4 s; spread hip 0.015 / ADS 0.006; range 90 m (falloff 27-59); recoil 0.04; move x0.9
- **Special behaviour:** Grenade: 28 m/s arc, 3 m radius, 60 centre. Six per drum, one at a time.
- **Status:** SPECIFICATION COMPLETE

### RGS50 — `rgs50`
- **Role:** Heavy launcher with a long barrel: flat trajectory, large blast.
- **Recognition test:** Very long tube with a prominent forward muzzle ring and an integral top sight block.
- **Construction:** Long tube; muzzle ring; sight block; shoulder pad; vertical grip.
- **Finish / accent:** Matte graphite tube, violet muzzle ring. (accent: violet)
- **Animation:** Heavy recoil with a back-blast vent; two-handed reload.
- **Audio:** Deep, booming blast.
- **Delivery / mode:** explosive_projectile / semi; family `launcher`
- **Tuning:** body 120 / head 120; mag 1 + 4; interval 1800 ms; reload 3.4 s; spread hip 0.01 / ADS 0.003; range 140 m (falloff 42-91); recoil 0.09; move x0.82
- **Special behaviour:** Rocket: 60 m/s nearly flat, 4.5 m radius, 120 centre falling to 30. Back-blast: 25 damage to anyone within 1.5 m behind the shooter.
- **Status:** SPECIFICATION COMPLETE


