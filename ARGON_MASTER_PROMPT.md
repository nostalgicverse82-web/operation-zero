# ARGON 4 MAX — OPERATION ZERO WEAPON UNIVERSE: IMPLEMENTATION MASTER PROMPT

You are modifying an EXISTING, WORKING project (OPERATION ZERO). Do not rebuild it. Do not start a second engine or server. Everything below was derived from reading the real source and running its own tooling (`tsc --noEmit` clean, 21/21 original tests passing, `vite build` succeeding).

Attached alongside this prompt (read these first, they are verified drop-in files):
- `code/shared/weaponCatalogue.ts` — design data for the 66 requested weapons (single source of truth, NOT yet wired into `WEAPONS`).
- `code/src/world/weaponParts.ts` — shared geometry/material cache + hands + muzzle-flash helpers.
- `code/src/world/SignatureWeapons.ts` — original viewmodel builders for VX-47, K9 Vector, SR-90, SG-12.
- `code/src/tests/catalogue.test.ts` — catalogue + rig tests.
- `patches/*.diff` — three small verified patches.
- `WEAPON_DESIGN_BIBLE.md` — generated from the catalogue; per-weapon design, tuning, special behaviour.

---

## 0. PROTECT THE PROJECT (do this first)

1. Create a checkpoint/backup of the project before editing.
2. Preserve: desktop UI/HUD, the configured default FOV (`settings.fov`, camera is created from `settingsRef.current.fov`), Training Range, `neon_foundry`, current multiplayer protocol/handlers, saves and loadout settings.
3. Do NOT rename existing weapon IDs: `assault_rifle` (VX-47), `smg` (K9 Vector), `sniper_rifle` (SR-90), `shotgun` (SG-12 Breacher), nor any of the other 23 existing IDs. Settings, loadout presets, the server and tests reference them.
4. Do not add dependencies. Three.js is `^0.170.0`; React 19; Vite 8; Socket.IO 4; `tsx` runs server + tests.
5. Do not delete unrelated files. Do not touch `.aistudio/`.
6. Never claim a weapon is "done" unless its status flags below are truly met.

## 1. VERIFIED PROJECT FACTS

- Entry: `server.ts` (Express + Socket.IO, 30 Hz authoritative loop in `server/GameServer.ts`), client `src/main.tsx` -> `src/App.tsx` (2939 lines, owns the Three.js scene, sim loop and fire logic).
- `shared/weapons.ts`: `WeaponId` is a CLOSED union of 27 IDs; `WEAPONS: Record<WeaponId, WeaponDefinition>`; `archetype` is one of `assault_rifle | smg | sniper_rifle | shotgun | pistol | experimental`; `DEFAULT_LOADOUT_PRESETS` has 10 presets; `calculateWeaponDamage`, `generateShotDirections` (seeded, per-pellet), `createSeededRandom`.
- Server pipeline: `GameServer` `PLAYER_FIRE` -> `WeaponSystem.canFire` / `consumeAmmoForShot` -> `processRoomShot` -> `CombatSystem.resolveAuthoritativeShot` (world raycast first, then `raycastPlayerHitboxes` head sphere + body AABB up to wall distance, per-pellet, aggregated damage). Damage is server-authoritative; the client only sends `{seq, weaponId, aimDir, origin, targetHints, isAds}`. Training mode runs the SAME `CombatSystem` locally.
- Viewmodels: `createWeaponModel(weaponId)` in `src/world/ProceduralModels.ts` builds ONE model per archetype (6 builders for 27 weapons) so all 5 rifles look alike, etc. `App.tsx` caches rigs in `weaponModels` Map and animates `muzzleFlash`, `magazineMesh`, `boltOrPumpMesh`, `leftHandGroup` using the `WeaponViewmodelRig` shape.
- Viewmodel container: position `(0.23, -0.155, -0.44)`, scale `0.76`; ADS target position is a single hard-coded `(0, -0.068, -0.3)` for every weapon (App.tsx ~line 2379).
- Existing test `gameplay.test.ts` asserts exactly 27 weapons, 6 categories, 10 presets, and `rig.group.children.length >= 12` for the four signatures (`>= 6` for all weapons).
- Only ONE map exists in this build: `neon_foundry` (`shared/mapData.ts`). DUSTLINE OUTPOST and SKYPORT TERMINAL are NOT in this archive; do not invent them here.

## 2. CONFIRMED / HYPOTHESIS FINDINGS (priority order)

| # | Pri | Finding | Evidence | Status |
|---|-----|---------|----------|--------|
| 1 | P1 | Shots are fired up to ~1.1 degrees ABOVE the crosshair. `aimDir` used `pitch + recoilPitchOffset * 0.35` AFTER the new kick was added. For SR-90 (`recoilPitchRad` 0.055) that is 0.0193 rad ≈ 0.96 m high at 50 m, which passes over a standing target; SR-90 ADS spread is only 0.0004. Likely cause of "sniper shots sometimes fail". | `App.tsx` fire block (~lines 1894-1905) vs `camera.rotation.x = pitch + recoilPitchOffset` (~2265) | Confirmed by source and arithmetic; runtime feel UNVERIFIED. Patch supplied: `patches/src_App.tsx.diff` |
| 2 | P1 | Fresh `npm install` fails with ERESOLVE: root devDependency `esbuild ^0.25.0` conflicts with Vite 8's peerOptional `esbuild ^0.27 \|\| ^0.28`. | Reproduced on the pristine zip; after the patch a clean install succeeds (222 packages) | Confirmed. Patch: `patches/package.json.diff` |
| 3 | P1 | `fireMode: 'burst'` / `burstCount` are never consumed by gameplay (only shown in UI). `burst_rifle` fires as full auto. | `grep` of `fireMode\|burstCount` outside `shared/weapons.ts` finds only UI labels | Confirmed. Needs implementation (section 6.4) |
| 4 | P1 | Server fire handler "auto-sync" assigns `currentWeaponId` directly, bypassing `selectWeapon` (no switch duration, no `lastFireTimeMs` reset). A client can swap-and-fire with no switch delay. | `GameServer.ts` ~lines 818-832 | Confirmed by reading; exploit not run |
| 5 | P2 | Server does not enforce the player's loadout: in non-restricted modes `getAllowedWeaponForMode` returns whatever `WeaponId` is requested, so any client can pick any of the 27 weapons (including snipers) regardless of preset. | `GameServer.ts` ~321-329 | Confirmed by reading; may be intended — ASK the owner via the settings/lobby design; implement as an optional `room.enforceLoadout` rule, off by default |
| 6 | P2 | Fire-rate tolerance is `min(interval-16, interval*0.74)`, i.e. up to 26% faster than configured (SR-90 can fire at 740 ms instead of 1000 ms). | `WeaponSystem.canFire` | Confirmed by reading |
| 7 | P2 | `generateShotDirections` seeds the PRNG with `weapon.slot`; weapons sharing a slot share the same pattern for a given sequence number. | `shared/weapons.ts` line ~1253 | Confirmed (low impact) |
| 8 | P2 | One hard-coded ADS pose for every weapon: there is no per-weapon sight alignment, so optics/barrel will not line up as models diverge. | `App.tsx` ~2379-2386 | Confirmed |
| 9 | P3 | `createWeaponModel` allocates new emissive/glass/flash materials on every call and rigs are never disposed on unmount (only `renderer.dispose()`). | `ProceduralModels.ts` top of `createWeaponModel`; `App.tsx` cleanup ~2730 | Confirmed. New builders use shared caches |
| 10 | P3 | README says a "4-weapon arsenal"; the registry has 27 weapons. | README vs `shared/weapons.ts` | Confirmed (doc drift) |
| 11 | P3 | Server-side mapping of burst/charge/hold weapons, projectiles, shields, healing does not exist (`CombatSystem` is hitscan-only, damage only). | `CombatSystem.ts` | Confirmed — required for Phase 4 below |

NOT AUDITED in this pass (do not assume they are fine or broken): mobile touch/multitouch behaviour, Gamepad/haptics runtime behaviour, collision/traversal of `neon_foundry`, audio runtime, remote-player interpolation, sniper scope overlay rendering in `HUD.tsx`. Audit these before changing them; report findings first.

## 3. APPLY THE VERIFIED FIXES FIRST (small, isolated commits)

1. `patches/package.json.diff` — esbuild `^0.27.0`; also adds `src/tests/catalogue.test.ts` to `npm test`.
2. `patches/src_App.tsx.diff` — compute `aimDir` from `pitch + recoilPitchOffset` / `yaw + recoilYawOffset` BEFORE adding the new kick (shots go where the crosshair shows). Keep the recoil recovery model unchanged.
3. `patches/src_world_ProceduralModels.ts.diff` — `createWeaponModel` delegates to `createSignatureModel(weaponId)` first; every other weapon still uses its archetype builder.
4. Copy the four new files from `code/`.
5. Run `npx tsc --noEmit` and `npm test`. Expected: 0 type errors, 23/23 tests pass. If not, fix before continuing.

## 4. SIGNATURE WEAPONS — WHAT THE SUPPLIED BUILDERS DEFINE

All four keep their IDs and registry stats. Models are original procedural builds from `weaponParts.ts` with the stable hierarchy `BODY, BARREL_ASSEMBLY, STOCK_ASSEMBLY, MAGAZINE, OPTIC, BOLT_OR_PUMP, RIGHT_HAND, LEFT_HAND, MUZZLE_EFFECT_ORIGIN`; muzzle origins: VX-47 z=-0.73, K9 -0.39, SR-90 -0.99, SG-12 -0.70 (verified against bounding box by test).

- **VX-47 `assault_rifle`**: split receivers, slotted handguard with 4 vents, one thin cyan "pulse conduit", integrated low-profile optic, ramped brake, wedge stock with cheek riser, two-segment curved magazine.
- **K9 `smg`**: cube-ish compact receiver, FORWARD-angled stick magazine ahead of the grip, side-folded stock plate, angled foregrip, micro sight, violet accent band.
- **SR-90 `sniper_rifle`**: fluted barrel in a rail shroud with 5 rings, two-port brake, tubular scope with objective bell/turret/rings, cheek-riser stock, folded bipod, side bolt lever.
- **SG-12 `shotgun`**: twin-tube silhouette (barrel over magazine tube), 5-band vented shroud, slab pump with grooves (this is `boltOrPumpMesh`), side-saddle shells, cyan bead sight.

TASKS FOR YOU (not yet done):
1. Visually check each signature in the real game from the normal pose, ADS, sprint, reload, inspect. Adjust local transforms ONLY inside `SignatureWeapons.ts`. The scope-ADS hides the viewmodel (`entry.group.visible = isEquipped && !(isAds && hasScope)`) — keep that.
2. Introduce a per-weapon viewmodel config (see 6.2) so ADS sight alignment is per weapon instead of the single hard-coded pose.
3. Report honestly what you visually verified. I (the prompt author) rendered nothing: models were checked by bounding boxes, finite transforms, hierarchy and muzzle alignment only.

## 5. THE 66-WEAPON CATALOGUE — RULES

`code/shared/weaponCatalogue.ts` + `WEAPON_DESIGN_BIBLE.md` define every entry: ID, family, silhouette "recognition test", construction, finish, animation, audio, delivery type, full tuning, special behaviour. 15 assault, 11 SMG, 7 shotgun, 7 sniper, 6 DMR, 5 LMG, 10 pistol/secondary, 5 launcher/bow = 66. With the 4 signatures: 70 identities (the registry already also contains 23 other generic legacy IDs — keep them).

Documented decisions you must preserve: Heatgun/Plasma = ONE entry with two modes; SVD/Dragunov = one entry; USP/USP-2 = one entry `usp` with a suppressed variant; `mp40_smg` reuses the existing ID (do NOT create a duplicate MP40); Vector (`vector`) is separate from K9 (`smg`).

Do not make shallow placeholders. A weapon may appear in the armory/loadout UI only when it has at least: registry definition + its own viewmodel builder + server-validated gameplay. Until then it stays in the catalogue file with status `SPECIFICATION COMPLETE` and is NOT selectable.

## 6. IMPLEMENTATION PHASES (stop and report after each; do not skip ahead)

### 6.1 Registry (smallest safe step)
- Extend `WeaponId` and `WEAPONS` for a first batch only (recommend: `ak47`, `m4a1`, `mp5`, `awm`, `m1014`, `desert_eagle`). Generate `WeaponDefinition` objects FROM the catalogue tuning (mapping: `body->bodyDamage`, `head->headshotDamage`, `pellets->pelletsPerShot`, `mag->magazineSize`, `reserve->reserveAmmo`, `intervalMs->fireIntervalMs` and `rpm = round(60000/intervalMs)`, `reloadSec->reloadDurationSec`, `hip/ads->hipSpreadRad/adsSpreadRad`, `range->maxRange`, `falloffStart/End`, `recoilPitch->recoilPitchRad`, `move->moveSpeedMultiplier`). Do not duplicate numbers by hand in HUD/server/models.
- Add `rpm`-consistent values, `slot`, `Automatic`, `minDamageRatio`, `adsFov`, `accentColor`, `tracerColor`, `switchDurationSec`, `recoilYawRad`, `recoilKickback` with sensible defaults per family; document them.
- Update `gameplay.test.ts` ONLY where it hard-codes `27` / `6` categories: replace with `Object.keys(WEAPONS).length` comparisons and keep every other assertion.
- `createInitialWeaponState` already iterates all `WEAPONS` IDs — verify server ammo state still works for the new IDs.

### 6.2 Per-weapon viewmodel config
Add a `viewmodel` entry per weapon (idle offset, ADS offset `(x,y,z)`, sprint pose, reload pitch, recoil kick scale). Replace the single hard-coded `(0, -0.068, -0.3)` ADS target and `0.23/-0.155/-0.44` hip pose in `App.tsx` with values read from this config. Defaults must reproduce today's values so nothing changes for existing weapons.

### 6.3 Models
One builder per new weapon in new files under `src/world/weapons/<id>.ts` using `weaponParts.ts`. No archetype re-skins: each entry's `recognition` sentence in the catalogue must be visibly true. Use the shared caches; never allocate geometry/materials per frame; do not dispose shared resources when a single rig is removed. Keep `>= 12` root components for rigs (existing test) or update that test deliberately.

### 6.4 Server gameplay (the real work)
Extend `WeaponSystem` / `CombatSystem` — keep them authoritative and keep Training Range using the same code:
- **Burst** (`AN94`, `FAMAS`, legacy `burst_rifle`): add `burstCount`, `burstIntervalMs`, `burstCooldownMs` to the definition; server validates per-shot interval within a burst and the cooldown between bursts. Client uses the same function for gating.
- **Semi/bolt/pump/lever**: enforce `mode` on the server (reject faster-than-`intervalMs*0.9` shots). Tighten tolerance from 26% to <=10% and keep a small jitter allowance.
- **Charge** (`charge_buster`): server records press/release timestamps (clamped to max charge), scales damage and spread; no client-supplied damage.
- **Projectiles** (`crossbow`, `fgl24`, `m79`, `mgl140`, `rgs50`): create `server/ProjectileSystem.ts` ticked inside the existing 30 Hz loop. Swept-segment tests vs `raycastWorld` and player hitboxes each tick; gravity, speed, lifetime from the catalogue `special` text; explosions resolved server-side with per-target line-of-sight obstruction and the documented radii/falloff; friendly-fire rules identical to hitscan. Broadcast projectile spawn/impact events for cosmetics only; cosmetic objects never apply damage; clamp live projectile count per player.
- **Cone/beam** (`flamethrower`, `heatgun_plasma`, `treatment_laser_gun`): bounded ray fan per tick, per-tick rate limit, heat/overheat state on the server. Particles are pooled and capped (<=120) and never apply damage.
- **Healing** (`treatment_*`): add `healAmount` and teammate eligibility; heal only in team modes, never above `maxHealth`, validated on the server; emit the same health result to all clients. In FFA these weapons only damage.
- **Shield Gun**: server-owned shield state `{active, pool, arc, cooldown}` replicated in snapshots; in `resolveAuthoritativeShot` absorb damage from rays whose segment crosses the arc; the owner cannot fire while it is raised.
- **Suppressed** (`vss`, `vsk94`, `usp2`): no tracer in `WEAPON_FIRED_BROADCAST`; no minimap ping.
- Pellet weapons: reuse `generateShotDirections`; fix the PRNG seed to mix `weapon.id` (hash) instead of `weapon.slot` so patterns differ per weapon. Update `generateShotDirections` pellet distribution only if a weapon's pellet count differs from 13 (the stratified ring formula already takes `count`).
- Keep one `shotSeq` dedupe path; never apply damage twice for one shot.
- Fix finding #4: replace the direct `currentWeaponId` assignment in the fire handler with `WeaponSystem.selectWeapon(...)` and accept the fire only if the switch time has elapsed (keep the 140 ms leniency already in `canFire`). Fix finding #6 as above. Finding #5: add an optional room rule `enforceLoadout`, default off.

### 6.5 Audio and haptics
Use `AudioManager` synthesis (no external files). Add per-family firing voices keyed by weapon ID with a fallback to the archetype sound. `HapticsManager.triggerWeaponFire` / `pulseShot` already take a weapon ID — add family-based patterns; never spam overlapping vibration requests. Report adaptive triggers as unsupported.

### 6.6 Armory, loadouts, mobile
Preserve the existing armory (`MainMenu.tsx`) and the 10 presets; show only weapons that satisfy the 6.x gate. Keep keys 1-4 behaviour. Do not redesign menus. Mobile weapon picker and custom HUD work are a SEPARATE later task after the touch controller has been audited.

## 7. OUT OF SCOPE (document, do not build)
New maps (DUSTLINE OUTPOST / SKYPORT TERMINAL are not in this archive), new characters, branding rename (proposed name ARCVERSE: OPERATION ZERO is display-only and must not change package names, IDs, URLs), graphics-preset redesign, replacing the multiplayer architecture.

## 8. ACCEPTANCE TESTS (automated unless marked MANUAL)
1. `npx tsc --noEmit` = 0 errors. `npm test` all pass (supplied suite is 23 tests). `npx vite build` succeeds. Fresh `npm install` succeeds without `--legacy-peer-deps`.
2. Registry: every `WEAPONS` entry has a unique ID, valid numbers (head >= body, reserve >= mag, falloffStart < falloffEnd <= range), a builder or archetype fallback, and loadout presets only reference existing IDs.
3. Aim fix: unit test that, with `recoilPitchOffset = 0.04` and the weapon's kick `0.055`, the generated `aimDir` pitch equals `pitch + 0.04` (not +0.35*kick). MANUAL: in Training Range, an SR-90 shot at a bot's chest 50 m away registers a body hit; headshot on the head sphere registers `isHeadshot`; a shot behind `neon_foundry` cover deals no damage.
4. Server: tests for burst cooldown, bolt interval (reject at 0.5x interval), duplicate `shotSeq`, weapon-switch-then-fire rejected before `switchDurationSec`, shotgun pellets <= `pelletsPerShot` and independent hits, heal cap, shield absorption, projectile single-impact, explosion obstruction.
5. Rigs: for each builder — finite transforms, stable hierarchy names, muzzle origin within 0.12 m of the barrel tip (existing test pattern), no per-call material allocation (count materials before/after building 20 rigs), no dispose of shared cache.
6. MANUAL visual (required before any "VIEWMODEL IMPLEMENTED" claim): each weapon in idle, ADS, sprint, reload, inspect; no clipping through the camera; crosshair not obscured; FOV restored after scope exit.
7. MANUAL multiplayer with two real clients: weapon select, firing, damage, kill, respawn, scoreboard agree with the server.

## 9. REPORTING RULES
For every weapon report exactly which flags are TRUE: SPECIFICATION COMPLETE / MODEL / VIEWMODEL / ANIMATIONS / AUDIO / GAMEPLAY / MULTIPLAYER VALIDATED / TESTED. Do not mark MODEL IMPLEMENTED until the builder exists; do not mark TESTED without a passing automated test and a recorded manual check. List anything not tested. Work in the order 3 -> 4 -> 6.1 -> 6.2 -> first batch 6.3/6.4 and stop for review before the remaining weapons.
