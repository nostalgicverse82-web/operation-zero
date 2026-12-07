# OPERATION ZERO — Root Cause Audit (Matchmaking, Party Sync & Waiting Screen)

## 1. Executive Summary
This audit documents the real networking, party synchronization, matchmaking queue, and waiting-screen issues identified during multi-device Wi-Fi LAN testing (PC server + mobile phones) and details the architectural fixes implemented inside the existing OPERATION ZERO codebase.

---

## 2. Root Causes Identified & Resolved

### Defect A — Inviter & Invitee Did Not Synchronize Into Shared Party Room (Bug 1)
- **Observed Symptom**: Player A invited Player B; Player B accepted the invite, yet Player A and Player B remained on separate screens or held out-of-sync party views.
- **Root Cause in Existing Code**:
  1. `PartyManager.respondToInvite()` updated the party roster server-side, and `server.ts` emitted `PARTY_STATE_UPDATE`, but the snapshot carried neither a monotonic `version` counter nor a structured `navigationHint`.
  2. `src/App.tsx` stored `activeParty` on `PARTY_STATE_UPDATE` without transitioning the inviter/invitee UI into the shared Party Room (`friends_lobby`) when acceptance completed, and lacked monotonic version checks against out-of-order packets.
- **Implemented Fix**:
  - Added monotonic `version`, `partyStatus`, `activeTicketId`, `correlationId`, and `navigationHint` (`'enter_party_room' | 'enter_waiting_screen'`) to `PartyStateSnapshot` in `shared/protocol.ts` and `server/PartyManager.ts`.
  - Updated `server.ts` (`PARTY_INVITE_RESPOND` handler) to broadcast `PARTY_STATE_UPDATE` with `navigationHint: 'enter_party_room'` to BOTH inviter and invitee sockets immediately.
  - Updated `src/App.tsx` with `lastPartySyncRef` monotonic version guards and automatic transition into `friends_lobby` when `navigationHint === 'enter_party_room'` or when a party expands while in menu.

### Defect B — Party Leader Launching Matchmaking Left Other Party Members Behind (Bug 2)
- **Observed Symptom**: When the party leader started matchmaking (especially from Live Matchmaking Hub), only the leader entered the waiting screen while squadmates remained stranded in the Party Lobby or Main Menu.
- **Root Cause in Existing Code**:
  1. Two disconnected matchmaking entry paths existed: `PARTY_LAUNCH_MATCHMAKING` (used `PartyManager` -> `enqueuePartyFromPartyManager`) and `MM_QUEUE_JOIN` (used `GameServer` room-based `partyRoomId` lookup, completely bypassing `PartyManager` parties!).
  2. When a leader opened Live Matchmaking Hub and clicked `START LIVE MATCHMAKING`, `MM_QUEUE_JOIN` created a solo ticket for the leader instead of a shared atomic ticket for the `PartyManager` party.
  3. Non-leader clients did not auto-open `MatchmakingHub` upon receiving a party-wide `MM_STATE_UPDATE`.
- **Implemented Fix**:
  - Added `partyId` to `MatchmakingQueueJoinPayload` (`shared/matchmaking.ts`) and converged `MatchmakingService.handleQueueJoin()` (`server/MatchmakingService.ts`) onto `PartyManager` — when a party leader joins via `MM_QUEUE_JOIN`, the server updates party mode/map atomically, enforces readiness/size/map rules, and calls `enqueuePartyFromPartyManager()` to produce ONE shared ticket bound to `partyIdToQueueId`.
  - Wired `onPartyTicketChanged` in `server.ts` to call `PartyManager.attachTicketToParty()` and broadcast `navigationHint: 'enter_waiting_screen'` to all member sockets.
  - Updated `src/App.tsx` so `onMatchmakingState` automatically opens `MatchmakingHub` (`setMatchmakingOpen(true)`) for ALL party members whenever an active phase (`SEARCHING`, `MATCH_FORMING`, `BALANCING_TEAMS`, `ALLOCATING_SERVER`, `MATCH_READY`) arrives.

### Defect C — Cramped Waiting Screen & Separate Controls Navigation
- **Observed Symptom**: Active matchmaking rendered a narrow central card (`mm-active-queue-panel`), two small right-hand cards (Tactical Briefing + Deployment Loadout), and a separate `"VIEW CONTROLS WHILE WAITING"` toggle button, wasting most of the viewport.
- **Root Cause**: `MatchmakingHub.tsx` rendered active queue status inside a constrained `max-w-5xl` dashboard grid inside the hub's outer header/scroll shell.
- **Implemented Fix**:
  - Replaced `mm-active-queue-panel` completely with `src/ui/matchmaking/FullScreenWaitingExperience.tsx` (100% `100dvh` full-viewport layout) powered by a 19-segment data-driven showcase (`src/ui/matchmaking/WaitingShowcaseData.ts`) that opens directly on the player's active device controls (`PC`, `Controller`, or `Mobile`) with interactive hardware diagrams built in.

### Defect D — Silent Cross-Map Mismatches & Lack of Smart Queue Proposals
- **Observed Symptom**: Two players searching for different maps (e.g., Dustline Outpost vs Skyport Terminal) either stalled indefinitely without guidance or risked unexpected map mismatches, and extended waits lacked non-fatal amber feedback.
- **Implemented Fix**:
  - Enforced strict direct map compatibility (`areMapPreferencesDirectlyCompatible`) during primary search so players are never silently moved to a map they did not select.
  - Preserved the 15-second minimum preparation window (`0–15s`), continued primary search (`15–20s`), emitted a non-fatal amber `"GAME IS TAKING LONGER THAN EXPECTED"` warning at `20s`, and introduced server-authoritative explicit-consent Smart Alternative Match Proposals (`MM_PROPOSAL_OFFER`, `MM_PROPOSAL_RESPOND`, `MM_PROPOSAL_RESOLVED`) requiring acceptance from BOTH sides before merging.

### Defect E — Reconnection Drops on Mobile Wi-Fi
- **Observed Symptom**: Brief mobile screen locks or Wi-Fi hiccups dropped active queue tickets and left clients desynchronized.
- **Implemented Fix**:
  - Added `reconnectGraceMs` (8s server default), `playerKeyToQueueId`/`playerKeyToMatchId` bindings, `MatchmakingService.reattachPlayerSocket()`, and `SOCKET_EVENTS.MM_RECONNECT_SYNC`.
  - Updated `src/App.tsx` (`onWelcome`) to automatically emit `requestPartyState` and `requestReconnectSync` upon reconnect.
