# OPERATION ZERO — Ultimate Economy & Marketplace Overhaul Checkpoint

**Status:** Implemented, unit-tested (9/9 overhaul tests + 67/67 regression tests), compiled, and live-verified.

---

## Architecture Summary

### Phase A — Server-Authoritative 3-Environment Economy
- **Shared Schema & Validators**: `shared/economy.ts` (`EconomyRewardConfig`, `DEFAULT_ECONOMY_REWARD_CONFIG`, `validateEconomyRewardConfig`, `InMatchRewardNotification`).
- **Authoritative Backend Engine**: `server/EconomyManager.ts` (storage schema v3, backward-compatible migration) & `server/GameServer.ts`.
  - **Training Range**: Body/normal kill = `0 N-Coins, 0 Diamonds`; confirmed headshot = `+10 N-Coins, 0 Diamonds` (Diamonds permanently disabled). Validated via server-issued Training session (`POST /api/economy/training/session`), per-spawn dedup (`botSpawnId`), and kill-event dedup (`POST /api/economy/training/elimination`).
  - **Normal Bot Match**: `+10 N-Coins` guaranteed; confirmed headshot rolls once server-side (`75% → +50 N-Coins [60 N total]` | `25% → +5 Diamonds [10 N + 5 ♦ total]`).
  - **Expert Bot Match**: Server-validated against `victim.botDifficulty === 'expert'` (spoofing rejected and logged as `SUSPICIOUS_FARMING_FLAG`); `+100 N-Coins` guaranteed; confirmed headshot rolls once (`75% → +100 N-Coins [200 N total]` | `25% → +10 Diamonds [100 N + 10 ♦ total]`).
  - **Anti-Farming & Caps**: Sliding burst rate limits, minimum kill interval guards, Owner-configurable daily AI/Training caps, and an immutable `EconomyAuditLogEntry` ledger.
  - **Root Cause Fix**: Removed unverified client-side N-Coin/Diamond minting from `src/progression/ProgressionManager.ts` (`recordElimination`, `advanceChallenge`, `recordMatchEnd`); all wallet currency flows strictly from server-confirmed responses and `SOCKET_EVENTS.ECONOMY_STATE_UPDATE`.
  - **In-Match HUD Toasts**: Non-intrusive animated reward notification stack (`data-testid="hud-reward-notifications"`) in `src/ui/HUD.tsx` fed by `payload.economyReward` and `/api/economy/training/elimination`.

### Phase B — Diamond-Only Special Weapon Skin Marketplace
- All **92 Special / Ultra Legendary weapon skins** in `COSMETIC_CATALOG` normalized to `creditCost: 0`, `currencyMode: 'diamonds'`, and `6,000–10,000 Diamonds` ONLY (`computeDefaultSpecialSkinDiamondPrice`).
- `ProgressionManager.syncLevelUnlocks` strictly excludes Diamond-only items so `creditCost: 0` can never auto-unlock Special skins for free.
- `EconomyManager.purchaseOrEquipCosmetic` and `setItemPriceOverride` strictly reject N-Coins and prices outside `[6000, 10000]` for Special weapon skins, with idempotent `transactionId` replay safety and disk persistence across restarts.
- Factory finishes (`wrap_factory_slate`) remain free/default; restored original Armory layout and functionality are completely untouched.

### Phase C — `OPERATION ZERO — FOUNDERS 100` Launch Campaign
- Atomic 100-slot server ledger in `EconomyManager` (`markAccountFounders100Eligible`, `getFounders100Status`, `claimFounders100Reward`).
- Triggered on new account creation/guest upgrade (`/api/auth/register`, `/api/auth/upgrade-guest`); pre-campaign accounts are excluded.
- Grants **5 server-selected random weapons**, strictly 1 from each category: `Rifle`, `Marksman Rifle (DMR)`, `Sub-Machine Gun (SMG)`, `Shotgun`, and `Sniper`, plus permanent `founders_100` badge & `founderNumber`.
- Transparent eligibility disclosure clearly notes web browsers track the first 100 eligible registered accounts rather than external app-store download counters.
- UI (`src/ui/Founders100Modal.tsx`) provides live `X/100` slot counter, 5 category cards, claim action, and 5 sequential interactive 3D weapon reveals via `WeaponPreview3D`.

### Phase D, E, F, G, K — 3D Supply Crates, Five-Weapon Vault, 5-Step Opening & Owner Economy Studio
- **3D Crate Engine**: `src/world/crates/CrateModelBuilder.ts` (multi-part procedural Three.js crate with hinged lid, animated latches, glowing interior core, volumetric light cone, 5 themes) + `src/ui/CratePreview3D.tsx` (orbit preview, staged animations, WebGL cleanup).
- **Five-Weapon Vault & Supply Crates**: Seeded 5 crates including **FIVE-WEAPON VAULT** (`3,000 Diamonds`, 5 Special weapon skins @ `20%` each). `computeCrateLiveOdds` dynamically excludes owned items and redistributes probabilities (`20% → 25% → 33.33% → 50% → 100%`) and disables purchase once all items are owned (`all_owned`).
- **5-Step Cinematic Opening**: `src/ui/CrateOpeningModal.tsx` (Presentation → Lock Activation + SFX → Lid Opening → Real 3D Weapon/Operator Reveal → `CONGRATULATIONS, OPERATIVE!` with Equip Now / Replay / Continue / Skip).
- **Storefront**: `src/ui/SupplyCratesMarketplacePanel.tsx` wired into both Desktop (`src/ui/MainMenu.tsx`) and Mobile (`src/ui/mobile/MobileMarketplace.tsx`) Marketplace `crates` tabs.
- **Owner-Only Developer Economy Studio**: `src/ui/DeveloperEconomyStudio.tsx` mounted in `src/ui/DeveloperConsole.tsx` (`marketplace` tab), backed by `requireOwnerMiddleware`-protected routes (`/api/developer/economy/overview`, `/api/developer/economy/audit-logs`, `/api/developer/economy/reward-config`, `/api/developer/crates`, `/api/developer/crates/save`, `/api/developer/crates/control`).

### Phase H — TDM Team Identification & Floating 3D World Nameplates
- `src/world/TeamNameplates.ts` unifies **BLUE TEAM (`alpha`)** vs **RED TEAM (`omega`)** visual palettes across floating 3D world nameplates, mobile/desktop TDM HUD scorebars, scoreboard, and match summary.
- `computeVisibleTeamNameplates` projects living operatives for arbitrary custom team sizes with distance scaling/fading, live health bars, and **strict Line-of-Sight raycast occlusion (`hasClearLineOfSightToActor`)** ensuring zero enemy x-ray through walls.

---

## Verification Matrix
- `server/__tests__/economyMarketplaceOverhaul.test.ts`: **9/9 PASS**
- Regression suites (`gameplay.test.ts`, `catalogue.test.ts`, `account_and_admin.test.ts`, `controller_gyro_backend_ascension.test.ts`, `matchmakingService.test.ts`): **67/67 PASS**
- `npm run build` (`compile_applet`): **PASS**
- Live API & Headless Chromium Playwright visual checks (Desktop `1440x900` + Mobile `390x844`).
