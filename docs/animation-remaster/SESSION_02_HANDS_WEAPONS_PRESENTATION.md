# OPERATION ZERO — SESSION 02: HANDS, WEAPON GRIPPING, ARMORY "HOLD ON OPERATOR" & PRESENTATION REMASTER

**Date:** 2026-11-16
**Scope:** Character-Specific Forearms/Wrists/Hands/Gloves (3P & 1P), Armory `HOLD ON OPERATOR` Preview Mode, Game-Wide Cinematic & Interactive Presentation System, and Synchronized Synthesized Audio.

---

## 1. Root-Cause Audit of User-Attached Screenshots

### A. `Screenshot 2026-11-15 230750.png` (1P M416 Viewmodel & Forearms)
- **Root Cause Identified:**
  1. `buildArticulatedTacticalHand` in `src/world/weaponGripSystem.ts` used a generic dark charcoal sleeve (`0x1b2432`) and olive drab glove back (`0x263128`) regardless of the equipped operator suit (`Vanguard Mk-IX Aegis`, `Kuro-Oni Mk-X Shogun`, etc.).
  2. `LEFT_HAND_FOREARM_AXIS` was angled nearly flat (`rotation.set(0.18, -0.14, 0)`) and short (`0.22m`), causing the left support forearm to point inward toward the M416 magazine well or terminate abruptly in mid-air rather than reaching anatomically from the lower-left viewport corner (the operator's left shoulder/elbow).
- **Engineering Fix:**
  1. Added `FP_OPERATOR_HAND_THEMES` and `applyOperatorStyleToFirstPersonHands(root, operatorSkinId)` in `src/world/weaponGripSystem.ts` supporting all 7 operator suits (`Vanguard Mk-IX Aegis`, `Kuro-Oni Mk-X Shogun`, `Foundry Hazard Spec`, `Cobalt Spectre`, `Apex Striker Chassis`, `Cyber-Ronin 1999`, `Bio-Viper Operative`).
  2. Added dorsal *Tekko*/Aegis metacarpal hand armor plates (`dorsalPlate`, `dorsalCrest`), metallic knuckle bridges, and 3-ring segmented forearm vambraces (`sharedForearmVambraceGeo` + `sharedForearmRingTrimGeo`) along a full-reach `0.36m` forearm sleeve.
  3. Re-oriented `LEFT_HAND_FOREARM_AXIS` to `rotation.set(0.34, -0.38, 0)` so the left support forearm extends naturally outward-left (`-X`) and downward (`-Y`) from the lower-left shoulder/elbow into the forward handguard/foregrip without crossing into the magazine well.

### B. `Screenshot 2026-11-15 231054.png` (Kuro-Oni Mk-X Shogun Forearms & Hands) & `Screenshot 2026-11-15 231209.png` (Vanguard Mk-IX Aegis Forearms & Hands)
- **Root Cause Identified:**
  1. In `WeaponPreview3D.tsx`, when the user toggled `RIFLE` off (`!holdWeaponInPreview`), the code manually overwrote `leftArm.rotation` and `rightArm.rotation` after `CharacterAnimator.updateActorAnimation(...)` had already solved two-handed rifle grip IK onto `leftWrist`, `rightWrist`, and all 10 fingers. As a result, when the rifle was hidden, the operator's wrists and fingers stayed twisted in mid-air as if clutching an invisible rifle (`rightWrist.rotation.y = -0.62`, fingers curled at `1.25 rad`).
  2. In `scripts/buildVanguardSkinnedAsset.mjs` and `scripts/buildKuroOniSkinnedAsset.mjs`, the underlying `Soldier.glb` forearm cuff (`y = 0.88..1.16` weighted to `leftForearm` / `rightForearm`) had a wide flared bell-cuff silhouette, and Vanguard lacked dedicated rigid-skinned forearm vambraces and dorsal hand armor plates.
- **Engineering Fix:**
  1. Tapered the `Soldier.glb` forearm vertices (`y = 0.88..1.16` weighted to `leftForearm` / `rightForearm`) by `0.72x` around the forearm axis `(±0.1918, y, 0.0275)` in both `scripts/buildVanguardSkinnedAsset.mjs` and `scripts/buildKuroOniSkinnedAsset.mjs`.
  2. Added **Section F** to `scripts/buildVanguardSkinnedAsset.mjs`: 3-tier Carbon-Titanium Aegis forearm vambrace shells + Sovereign Gold articulation rings + outer ballistic forearm shield + wrist collar (`bone0: 9, 27`) + dorsal Aegis metacarpal hand armor plate & gold knuckle bridge (`bone0: 10, 28`).
  3. Upgraded **Section 6.A** in `scripts/buildKuroOniSkinnedAsset.mjs`: centered 4-tier Obsidian & Imperial Crimson *Oda-Gote* forearm bracers on `armX = side * 0.1918, armZ = 0.0275` (`bone0: 9, 27`) with Gold *Bushido* trim rings, outer Crimson/Gold splint guards, and dorsal *Tekko* hand armor with gold knuckle ridge (`bone0: 10, 28`).
  4. Added `isUnarmed?: boolean` to `ActorAnimUpdateInput` in `src/world/CharacterAnimator.ts`. When `input.isUnarmed || (rig.gunProp && !rig.gunProp.visible)` is true, `CharacterAnimator.updateActorAnimation` smoothly poses `leftArm`, `rightArm`, `leftForearm`, `rightForearm`, `leftWrist` (`rotation.set(0.04, 1.38, -0.06)`), `rightWrist` (`rotation.set(0.04, 0.06, 0.06)`), and all 5 fingers (`0.20..0.40 rad` natural anatomical cascade) into a symmetrical relaxed posture.

---

## 2. Armory: `HOLD ON OPERATOR` Preview Mode

- Added a prominent two-mode preview selector directly in the Armory (`src/ui/MainMenu.tsx`):
  - **`WEAPON STAND`** (`data-testid="armory-mode-weapon-stand"`): Displays the isolated 3D weapon on the inspection stand with optional `HANDS` toggle, `ORBIT`, and `CALLOUTS`.
  - **`HOLD ON OPERATOR`** (`data-testid="armory-mode-hold-operator"`): Displays the player's currently equipped operator (`Vanguard Mk-IX Aegis`, `Kuro-Oni Mk-X Shogun`, or any of the 7 suits) holding the exact previewed weapon with its currently previewed weapon skin (`Factory` or any of the 92 Ultra Legendary cosmetics) and Gunsmith attachments.
- **Strict Non-Auto-Equip Guarantee:** Switching between `WEAPON STAND` and `HOLD ON OPERATOR` only changes `armoryOperatorHoldMode` in local preview state; it never calls `onEquip`, never modifies `S1–S4` loadout slots, and never spends currency.

---

## 3. Game-Wide Cinematic & UI Presentation Animations + Synchronized Audio

1. **Startup Introduction (`!bootComplete` in `src/App.tsx`)**:
   - 5.6-second multi-phase cinematic intro (`atmosphere` → `silhouette` → `lighting` → `logo` → `ready`) featuring a live 3D `WeaponPreview3D` showcase of the player's equipped operator & weapon, volumetric stage lighting, animated progress bar, synchronized synthesized audio (`audio.playIntroAtmosphere()`, `audio.playLogoReveal()`), and an instant **SKIP INTRO [ESC / SPACE]** button (`data-testid="skip-startup-intro-btn"`).
   - Plays once per browser session (`sessionStorage.getItem('oz_boot_intro_played')`) and can be replayed anytime from Settings.
2. **Account / Guest / Login 3D Welcome Overlay (`accountWelcomeBanner` in `src/App.tsx`)**:
   - Features a live 3D operator portrait on the left, personalized welcome headline & role badge, synchronized audio cue (`audio.playWelcomeReveal()`), and instant click-to-skip dismissal.
3. **Smooth Page Transitions (`src/ui/MainMenu.tsx`)**:
   - Navigation across Lobby, Armory, Loadout, Locker, Marketplace, Missions, Friends, and Owner Command Center triggers `audio.playPageTransition()` and a crisp 220ms tactical sweep transition.
4. **3D Level-Up Celebration (`levelUpCelebration` in `src/App.tsx`) & 3D Mission / Unlock Reward Reveal (`rewardRevealCelebration` in `src/App.tsx`)**:
   - Driven strictly by server-authoritative progression, mission claims, marketplace purchases, and redeem claims, featuring live 3D previews of the unlocked weapon/skin/operator, synchronized celebration fanfare (`audio.playLevelUpCelebration()`, `audio.playRewardReveal()`), and instant skip controls.
