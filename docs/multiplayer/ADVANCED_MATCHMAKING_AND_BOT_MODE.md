# OPERATION ZERO — Next-Generation Multiplayer Matchmaking & Dedicated Bot Mode

## 1. Executive Summary
OPERATION ZERO's online entry flow has been upgraded from an immediate room-join shortcut (which previously auto-injected AI bots into empty public rooms) into a full server-authoritative multiplayer matchmaking platform and a strictly isolated Dedicated Bot Mode:

```text
LOBBY
  -> ONLINE PLAY HUB (Live Multiplayer vs. Play With Bots vs. Private Match / Party / Training)
     ├─ LIVE MULTIPLAYER
     │    -> GAME MODE SELECTION (6 PvP Modes + Training Range redirect)
     │    -> MAP & MATCHMAKING CONFIG (Mode-Compatible Maps Only + Real Server/LAN Info)
     │    -> LIVE MATCHMAKING TERMINAL (Real Human Queue · Zero AI Bots · Party-Safe Team Formation)
     │    -> DEDICATED MATCH LOADING SCREEN (Real Initialization Milestones + Controls Briefing)
     │    -> GAMEPLAY
     └─ PLAY WITH BOTS (ISOLATED)
          -> BOT PRACTICE CONFIG (Mode, Guaranteed Map, 1–7 Bots, Easy/Normal/Hard/Expert, Team Arrangement)
          -> DEDICATED MATCH LOADING SCREEN (Clearly Labeled AI Combatants)
          -> PRIVATE BOT ROOM GAMEPLAY (BOT-XXXXXX)
```

---

## 2. Architecture Overview

| Layer | File(s) | Responsibility |
| --- | --- | --- |
| Shared Contracts | `/shared/matchmaking.ts`, `/shared/protocol.ts` | Canonical `MatchmakingPhase` state machine, legal transitions, strict map-mode compatibility matrix, map preference resolver, Socket.IO event constants (`MM_*`, `BOT_MATCH_*`), and payload contracts. |
| Authoritative Backend Queue | `/server/MatchmakingService.ts` | Server-authoritative human-only queue, atomic party grouping, team balancing (max 4 per side in TDM, never splitting parties), duplicate-request guards, race-safe cancellation (`cancelledQueueIds`), mid-formation disconnect recovery, queue timeout notices without bot injection, and `MM_CLIENT_LOADED` room join handshake. |
| Authoritative Game Server | `/server/GameServer.ts`, `/server.ts` | Room isolation (`isLiveMatchmaking` vs `isBotPracticeRoom`), hard rejection of `LOBBY_ADD_BOT` on live matchmaking rooms (`LIVE_MATCH_NO_BOTS`), `BOT_MATCH_LAUNCH` -> `BOT_MATCH_READY` isolated private `BOT-XXXXXX` room provisioning, and `/api/server-info` real online human & per-mode queue telemetry. |
| Client Networking & Audio | `/src/networking/NetworkClient.ts`, `/src/core/AudioManager.ts` | Socket.IO emitters/listeners for live matchmaking & bot mode, automatic `MM_QUEUE_STATUS_REQUEST` re-sync on reconnect, and volume/mute-respecting procedural Web Audio matchmaking cues. |
| Modular Matchmaking UI | `/src/ui/matchmaking/MatchmakingHub.tsx`, `MatchLoadingScreen.tsx`, `AdaptiveControlsBriefing.tsx`, `mapArtwork.ts` | Multi-step full-screen matchmaking flow, high-resolution 16:9 map artworks (`/src/assets/images/map_*.jpg`), adaptive PC / Mobile / Controller controls briefing reading real saved bindings, and milestone-driven match loading screen. |
| Runtime Integration | `/src/App.tsx`, `/src/index.css` | Rewired Lobby `LIVE MATCH` / `QUICK MATCH` / `TEAM TDM` triggers into `MatchmakingHub`, removed legacy auto-bot timer (`mpSpawnTimerRef`), wired genuine 3D arena + weapon rig preloading (`preloadArenaForMapRef`) into the loading screen milestones, and added compositor-only `ozSlowPan` keyframes respecting `prefers-reduced-motion`. |

---

## 3. Authoritative Backend State Machine
Every live matchmaking session progresses strictly on the server through validated transitions (`canTransitionMatchmakingPhase`):

- `IDLE` -> `QUEUE_REQUESTED` -> `SEARCHING`
- `SEARCHING` -> `PLAYER_FOUND` -> `MATCH_FORMING` -> `TEAM_BALANCING` -> `SERVER_ALLOCATING` -> `MATCH_READY` -> `LOADING` -> `IN_MATCH`
- Recovery / Escape paths: `CANCELLED`, `FAILED`, and automatic return to `SEARCHING` if a peer disconnects during formation and drops the session below `minHumanPlayers`.

---

## 4. Real Human Matchmaking Rules (Zero Bots Guarantee)
- **Zero Bots in Live Queues**: `MatchmakingService` only accepts live connected human sockets (`isBot: false`). Empty queues wait honestly in `SEARCHING` and surface a transparent timeout choice (`Keep Waiting`, `Switch Mode`, or `Return to Online Play`) without ever injecting AI bots.
- **Hard Server Enforcement**: `GameServer` marks every matchmaking-allocated room with `isLiveMatchmaking: true` and explicitly rejects `LOBBY_ADD_BOT` with error code `LIVE_MATCH_NO_BOTS`.
- **Legacy Auto-Bot Removal**: Removed the legacy 350ms `setTimeout` inside `src/App.tsx` (`startMultiplayerMode`) that previously spawned 2 bots into empty online rooms.
- **Party Preservation**: When a party leader queues from an active human party room, `MatchmakingService` validates all connected human party members as an atomic group and assigns the entire party to the same team in team-based modes.

---

## 5. Map & Mode Compatibility Matrix
Derived directly from `shared/mapData.ts` and `shared/constants.ts`:

| Mode | Format | Compatible Maps | Rationale |
| --- | --- | --- | --- |
| Team Deathmatch (`tdm`) | Up to 4v4 (2–8) | Neon Foundry, Dustline Outpost, Skyport Terminal, Neo-Cyberia 1999 | All 4 arenas support team spawns and combat. |
| Free For All (`ffa`) | 2–8 Solo | Neon Foundry, Dustline Outpost, Skyport Terminal, Neo-Cyberia 1999 | All 4 arenas support solo spawns. |
| Gun Game (`gun_game`) | 2–8 Solo | Neon Foundry, Dustline Outpost, Skyport Terminal, Neo-Cyberia 1999 | Randomized 18-stage weapon ladder works on all 4 arenas. |
| Hardpoint Control (`hardpoint`) | 2–8 Objective | Neon Foundry only | `HARDPOINT_ZONES` coordinates are engineered specifically for Neon Foundry's central reactor & side catwalks. |
| Sniper Arena (`sniper_arena`) | 2–8 Precision | Neon Foundry, Dustline Outpost, Skyport Terminal, Neo-Cyberia 1999 | All 4 arenas support long-sightline marksman duels. |
| Shotgun Breacher (`shotgun_arena`) | 2–8 CQC | Neon Foundry, Dustline Outpost, Skyport Terminal | Excludes 1200m × 1200m Neo-Cyberia 1999 megacity for tight CQC pacing. |
| Training Range (`training`) | Solo Offline | Neon Foundry | Excluded from Live Queue (`isLiveQueueEligible: false`); accessible directly via Training Range shortcut. |

---

## 6. Dedicated Play With Bots Mode
- Visually and structurally separated from Live Multiplayer on the Online Play Hub.
- Supports Mode selection, Guaranteed compatible Map selection, Bot Count (`1–7`), real AI Difficulty tiers (`Easy`, `Normal`, `Hard`, `Expert` tied to `GameServer.tickBotAI` fire cadence, accuracy dispersion, and movement speed), and Team Arrangement (`Balanced Teams`, `1 vs All Bots`, or `Free For All`).
- Allocates isolated private `BOT-XXXXXX` rooms (`isBotPracticeRoom: true`) via `BOT_MATCH_LAUNCH` -> `BOT_MATCH_READY`, clearly labels every AI participant as `AI Bot`, and never increments live matchmaking queue counts.

---

## 7. Adaptive Controls Briefing & Real Loading Screen
- **Adaptive Controls Briefing**: Auto-detects `keyboard_mouse`, `touch`, or `gamepad` with manual tab switching (`PC`, `Mobile`, `Controller`). Reads actual player-configured bindings from `settings.keybinds`, plots the real touch layout coordinates from `settings.touch.customLayout`, and displays real gamepad button mappings from `settings.controller.bindings`.
- **Dedicated Match Loading Screen**: Displays full-bleed map artwork, map name, mode objective, confirmed human or AI roster + teams, tactical tips, compact controls briefing, real server connection/ping telemetry, and 6 real initialization milestones (`Session Verified`, `Server Allocated / Bot Room Ready`, `Arena Geometry`, `Loadout & Rig`, `Network Synced`, `Gameplay Ready`) backed by actual `ArenaBuilder` compilation and `MM_CLIENT_LOADED` synchronization, plus a 10-second stall recovery path.

---

## 8. Verification & Test Results

### Automated Unit & Socket.IO Integration Tests (`server/__tests__/matchmakingService.test.ts`)
Executed via `npx --yes tsx --test server/__tests__/matchmakingService.test.ts`: **8 / 8 Passed (0 Failed)**:
1. Strict map-mode compatibility across all 4 maps and 6 PvP modes.
2. Authoritative map resolution from mixed player preferences (`any` + specific map + incompatible fallback).
3. Legal & illegal `MatchmakingPhase` state machine transition checks.
4. Solo human stays in honest `SEARCHING` with 0 bots, rejects conflicting duplicate queue (`DUPLICATE_QUEUE_REQUEST`), fires `queueTimeoutReached` without bot injection, and cancels race-safely.
5. Real two-human Socket.IO matchmaking into identical `matchId`, `roomId`, `assignedMapId`, balanced Alpha/Omega teams, `MM_CLIENT_LOADED` handshake, and `LIVE_MATCH_NO_BOTS` enforcement on live matchmaking rooms.
6. Atomic party preservation keeping 2 party members on the same team in TDM against a solo human opponent.
7. Mid-formation disconnect recovery cleanly returning the surviving human to `SEARCHING`.
8. Isolated Dedicated Bot Mode (`BOT_MATCH_LAUNCH` -> `BOT_MATCH_READY`) spawning exact `botCount`, `botDifficulty`, and `solo_vs_bots` teams with zero leakage into live queue counts.

### Live Browser Verification (Headless Chromium via `playwright-cli`)
- **Desktop (1440×900)**:
  - Verified Lobby `LIVE MATCH` opens Online Play Hub (never jumping directly into gameplay).
  - Verified 6 PvP mode cards, Hardpoint single-map filtering (`neon_foundry`), TDM 4-map artwork loading (`naturalWidth > 0`), honest solo live search (1 human, 0 bots), and safe Cancel Search.
  - Verified **real two-human live matchmaking** by connecting a live second Socket.IO client (`STRIKER_02`) to `http://localhost:3000` while the browser client (`VANGUARD_01`) queued TDM on `skyport_terminal` — confirmed Authoritative Team Formation (`TEAM ALPHA` vs `TEAM OMEGA`, 0 bots) -> Dedicated Match Loading Screen (real milestones) -> active 3D Skyport Terminal TDM gameplay.
  - Verified Dedicated Bot Mode (`Dustline Outpost`, `3 Hard Bots`) -> Bot Loading Screen (`BOT-XXXXXX`, clearly labeled `AI Bot` roster) -> active gameplay.
  - Verified Adaptive Controls Briefing across `PC`, `Mobile` (live saved touch diagram), and `Controller` tabs.
- **Mobile (390×844)**:
  - Verified zero horizontal overflow (`scrollWidth <= innerWidth`) and clean vertical stacking on Online Play Hub and polished compact mobile header.
- **Build & Typecheck**:
  - `compile_applet` (Vite production bundle) and `lint_applet` (`tsc --noEmit`) passed with 0 errors.

### Honest Scope & Environment Limitations
- **Physical Multi-Device Wi-Fi LAN Testing**: The containerized workspace cannot physically connect a separate phone or laptop over a physical home Wi-Fi router. Multi-client matching and same-origin Socket.IO / `/api/server-info` LAN URL discovery were verified with real concurrent Socket.IO clients against the live local server on port 3000; physical cross-device Wi-Fi play requires opening the displayed `http://<HOST_LAN_IP>:3000` URL from a second device on the same network.
