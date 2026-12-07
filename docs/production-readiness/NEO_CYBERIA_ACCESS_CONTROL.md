# OPERATION ZERO — Neo-Cyberia 1999 Developer-Exclusive Access Control

## 1. Access Policy Definition (`shared/mapAccessPolicy.ts`)
`cyberia_1999` (**Neo-Cyberia 1999**) is designated as `developer_only` with status `under_construction`:

| Role | `neon_foundry` | `dustline_outpost` | `skyport_terminal` | `cyberia_1999` |
| --- | :---: | :---: | :---: | :---: |
| Guest (`guest`) | Allowed | Allowed | Allowed | **Denied (403 / Locked)** |
| Standard Player (`player`) | Allowed | Allowed | Allowed | **Denied (403 / Locked)** |
| Verified Developer/Owner (`developer`) | Allowed | Allowed | Allowed | **Allowed** |

Authorization is **never** derived from client-side localStorage flags, URL query parameters (`?map=cyberia_1999`), or unverified UI state. The server verifies every session token against `platformStore.verifyOwnerSession(token).authorized` (server-side authenticated owner account).

## 2. Server-Side Enforcement Points
Every HTTP and real-time Socket.IO entry point enforces `validateMapSelectionForRole` / `assertSocketCanAccessMap` and returns structured `MAP_UNDER_CONSTRUCTION` errors without leaking internal account identifiers:

- **HTTP API (`server.ts`)**:
  - `GET /api/maps/access` — returns authoritative `isDeveloper`, `role`, and per-map access manifest for the caller's Bearer token.
  - `GET /api/maps/:mapId/config` — returns **HTTP 403** (`MAP_UNDER_CONSTRUCTION`) when an unauthenticated or non-developer caller requests `cyberia_1999`.
- **Multiplayer & Custom Lobbies (`server/GameServer.ts`)**:
  - `LOBBY_CREATE` — rejects creating rooms on `cyberia_1999` unless verified developer.
  - `LOBBY_JOIN` & `PLAYER_JOIN` — blocks joining or switching into a `cyberia_1999` room unless verified developer.
  - `LOBBY_UPDATE_RULES` — blocks changing a room's map to `cyberia_1999` unless verified developer.
  - `BOT_MATCH_LAUNCH` — blocks bot matches on `cyberia_1999` unless verified developer.
  - `allocateLiveMatchRoom` — filters unauthorized maps before allocating room instances.
- **Live Matchmaking & Party Squads (`server/MatchmakingService.ts`, `server.ts`, `shared/matchmaking.ts`)**:
  - `handleQueueJoin` & `enqueuePartyFromPartyManager` reject explicit `cyberia_1999` selections for non-developers.
  - `PARTY_UPDATE_CONFIG` & `PARTY_LAUNCH_MATCHMAKING` validate party map lists server-side.
  - `resolveMatchMapFromPreferences` (`'any'` / random / public votes) excludes `cyberia_1999` whenever `allowDeveloperOnlyMaps` is `false` (default), guaranteeing public players are never accidentally routed into Neo-Cyberia.

## 3. Client Defense-in-Depth & Lazy Asset Isolation
- **UI Presentation**: Normal players see a locked **NEO-CYBERIA 1999 — UNDER CONSTRUCTION** card across Live Matchmaking, Bot Practice, Main Lobby quick-select, Deploy Configurator, and Custom Games. Clicking opens `src/ui/NeoCyberiaLockedModal.tsx` (with zero fabricated completion percentages).
- **URL Bypass Prevention (`src/App.tsx`)**: Attempting to boot with `?map=cyberia_1999` automatically falls back to `neon_foundry` unless `/api/maps/access` confirms verified developer access; `ensureArenaLoaded` performs a secondary guard before constructing any geometry.
- **Code-Split Asset Isolation (`src/world/ArenaBuilder.ts`)**: `CyberiaCityRenderer` is dynamically imported via `ArenaBuilder.preloadMapVisuals('cyberia_1999')` only when an authorized developer loads `cyberia_1999`. Standard players never download Neo-Cyberia's 3D city geometry bundle.
