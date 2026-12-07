# OPERATION ZERO — Ultimate Experience Overhaul: Part 0 Project Audit

## 1. Architecture & System Inventory

| Subsystem | Canonical Files | Runtime & Persistence |
|---|---|---|
| HTTP & Socket.IO Server | `server.ts`, `server/GameServer.ts`, `server/IdentityStore.ts`, `server/PlatformStore.ts` | Express + Socket.IO on port 3000; JSON persistence in `data/*.json` + Firebase Auth/Firestore config (`firebase-applet-config.json`) |
| Matchmaking | `shared/matchmaking.ts`, `server/MatchmakingService.ts`, `src/ui/matchmaking/MatchmakingHub.tsx`, `src/ui/matchmaking/MatchLoadingScreen.tsx` | Server-authoritative 1Hz matchmaking loop; dedicated Bot Match isolated from live queues |
| Social & Party | `server/SocialManager.ts`, `shared/protocol.ts`, `src/networking/NetworkClient.ts`, `src/ui/SocialChatDrawer.tsx`, `src/ui/MainMenu.tsx` | Socket.IO + REST `/api/social/*`; persisted in `data/social.json` |
| Economy & Progression | `server/EconomyManager.ts`, `src/progression/ProgressionManager.ts`, `src/progression/CelebrationQueue.ts`, `src/ui/ProgressionCelebrationOverlay.tsx`, `src/ui/HUD.tsx`, `src/App.tsx` | Server-authoritative `data/economy.json` + client `PlayerProfileData` |
| Controls & Input | `src/input/InputManager.ts`, `src/core/SettingsManager.ts`, `src/ui/matchmaking/AdaptiveControlsBriefing.tsx` | KBM (`settings.keybinds`), Gamepad (`GamepadManager` + honest VID/PID identification), Touch (`settings.touch.customLayout`) |
| 3D Maps & Audio | `shared/mapData.ts`, `src/world/ArenaBuilder.ts`, `src/world/NeonFoundryRemaster.ts`, `src/world/DustlineOutpostRemaster.ts`, `src/world/SkyportTerminalRemaster.ts`, `src/world/CyberiaArchitectureKit.ts`, `src/world/CyberiaCityRenderer.ts`, `src/world/CyberiaTextures.ts`, `src/core/AudioManager.ts` | Three.js WebGL PBR + GPU-instanced batches + procedural canvas PBR maps + Web Audio API synthesis |
| Mobile Navigation | `src/ui/mobile/MobileBottomNav.tsx`, `src/ui/MainMenu.tsx` | Persistent mobile bottom navigation (`z-30`, safe-area padded, MUST remain visible) |

---

## 2. Confirmed Root Causes & Defects Identified

### A. Four Legendary Maps (Parts 1–4)
1. **NEO-CYBERIA 1999 Phase 2 incomplete**: Phase 1 established the 1200m×1200m megacity structure, districts, Tower 01, and 19 enterable buildings. Phase 2 atmospheric & finishing pass is needed: distinct interior furnishings across Tower 01's 4 floors and key district interiors, rooftop mechanical details, street-level weathered urban micro-details, district-keyed atmospheric beacons/signage animations, and urban ambient soundscape (`AudioManager.ts:231` currently skips `cyberia_1999`).
2. **Neon Foundry, Dustline Outpost, Skyport Terminal**: Already remastered, with clear opportunities for targeted master-pass upgrades (layered reactor containment consoles & conduit clusters in Foundry; desert rock formations, tire tracks & watchtower observation consoles in Dustline; gleaming boarding-bridge glass/steel truss detailing, security scanner portals & orbital departure concourse machinery in Skyport) while preserving 100% of existing colliders, spawns, 1.3m slide duct clearances, and GPU disposal.

### B. Matchmaking Multi-Page Flow & Instant 2-Player Launch (Parts 5–6)
1. `MatchmakingHub.tsx` splits matchmaking across 3 sequential wizard screens (`online_hub` → `mode_select` → `map_config`) instead of a single unified Matchmaking page.
2. `server/MatchmakingService.ts:610-702` immediately transitions to `PLAYER_FOUND` the instant `totalHumans >= 2` (`0s` elapsed) — missing:
   - Mandatory **server-authoritative 15-second minimum preparation window** (`minPrepWindowSec = 15`, configurable for unit tests).
   - Configurable **low-population grace period** when only 2 humans are queued so matchmaking keeps searching for additional operatives before launching a 2-player match (while never injecting AI bots into live matches).
3. Waiting screen lacks rotating real OPERATION ZERO gameplay tips, map previews, and weapon/operator briefings paired with live prep countdown and low-pop search explanation.

### C. Controls Guide Visual Hardware Gap (Part 7)
1. `AdaptiveControlsBriefing.tsx` renders plain text lists for PC and Controller instead of recognizable full hardware SVG illustrations (physical Keyboard + Mouse with interactive key highlighting & callout arrows; full Controller SVG with sticks/D-pad/face buttons/bumpers/triggers & callout arrows; Mobile chassis layout synced to `settings.touch.customLayout`).

### D. Comms Link Overlap, Social Sync Gaps, Discovery & Missing 8-Player Party System (Parts 9–13)
1. **Persistent Bottom Nav Overlap**: `SocialChatDrawer.tsx:310` uses `h-[min(440px,calc(100dvh-50px))]` at `z-50`, extending directly over `MobileBottomNav` (`z-30`) and ignoring `window.visualViewport` keyboard height on mobile.
2. **Social Backend Gaps**:
   - `SocialManager.ts` emits mismatched event names (`SOCIAL_GLOBAL_MESSAGE` / `SOCIAL_DIRECT_MESSAGE`) when triggered outside `server.ts`, does not persist Global Chat history to `data/social.json`, lacks unread DM counts/read receipts, lacks cancel outgoing friend request, lacks deterministic **RECOMMENDED OPERATIVES** discovery + filters + pagination, and lacks recent-teammate tracking.
   - No dedicated server-authoritative **up-to-8-player Party Manager** (`PartyManager.ts`), no dedicated **Party Lobby Page** with 8 real slots & ready state & leader controls & leader auto-transfer, no isolated **Party Chat**, and no consistent real-time **Social Notification Toasts**.

### E. Mid-Match Progression Interruptions & Missing Cinematic Post-Match Flow (Parts 14–15)
1. **Mid-Match Interruption Root Cause**: `src/App.tsx:329-351` watches `profile.level` unconditionally and mounts `<ProgressionCelebrationOverlay />` immediately even during `shellState === 'playing'` (triggered by `ProgressionManager.recordElimination` inside `onHitConfirmed`).
2. **Missing Server-Authoritative Idempotent Match Settlement**: `server/GameServer.ts:2213-2248` emits `MATCH_ENDED` without computing/persisting idempotent match rewards (`matchSettlementId`) via `EconomyManager`.
3. **Static Post-Match Screen**: `src/ui/HUD.tsx:2617-2701` shows a compact static box with zero count-up animations, no XP bar fill / multi-level-up transition, no separate N-Coins & Diamonds count-ups, no mission completion animations, and no 3D operator/weapon finish reveal.

---

## 3. Recovery Backup Created
All critical files were backed up prior to modification at `.backups/pre-ultimate-overhaul/` (repository has no `.git`).

## 4. Protected Invariants
- Zero changes to existing accounts, Firebase config, 92 weapons, 92 factory + 92 Ultra finishes, 7 operators, currency ratios (N-Coins common / Diamonds rare), Armory layout, Marketplace, Gunsmith, Locker, Command Center, first-person camera, physics/colliders, or persistent `MobileBottomNav`.
- Zero fake players, zero hidden bots in live queues, zero fake hardware detection.
