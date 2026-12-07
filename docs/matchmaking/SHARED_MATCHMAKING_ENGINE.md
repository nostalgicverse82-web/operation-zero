# OPERATION ZERO — Shared Matchmaking Engine

## 1. Single Shared Atomic Party Ticket (Bug 2 Fix)
Whether a party leader starts matchmaking from the **Party Room** (`PARTY_LAUNCH_MATCHMAKING`) or from the **Live Matchmaking Hub** (`MM_QUEUE_JOIN` with `partyId`), both paths converge on the exact same authoritative pipeline in `server/MatchmakingService.ts`:

1. `handleQueueJoin()` checks `partyId` (or looks up `partyManager.getPartyForPlayer(callerId)`).
2. If the caller belongs to a `PartyManager` party:
   - Only the **party leader** may launch matchmaking; non-leaders receive a structured rejection without spawning detached solo tickets.
   - Party mode/map updates are applied atomically through `PartyManager.updateConfig(..., { allowDeveloperOnlyMaps })`.
   - `PartyManager.validateLaunch()` verifies all members are online, ready, and within `modeCfg.maxPartySize` (never splitting parties).
   - `enqueuePartyFromPartyManager()` checks `partyIdToQueueId` for idempotency (preventing double-click duplicate tickets), then creates **ONE `QueueGroupEntry`** containing all real party members.
3. `onPartyTicketChanged(partyId, queueId, 'searching')` updates `PartyManager.attachTicketToParty()` and broadcasts `PARTY_STATE_UPDATE` with `navigationHint: 'enter_waiting_screen'` alongside `MM_STATE_UPDATE` (`SEARCHING`) to every party member's socket.
4. `src/App.tsx` automatically opens `MatchmakingHub` -> `FullScreenWaitingExperience` for ALL party members simultaneously, displaying the identical `queueId`, server `queuedSinceMs` timer, roster, mode, and map preference.

## 2. Queue Lifecycle & Timing Architecture
- **0s – 15s (Mandatory Preparation Window)**: Enforces `minPrepWindowSec = 15` so early human arrivals can group together cleanly before any match locks. Zero bots are ever inserted into live queues.
- **15s – 20s (Primary Map-Compatible Search)**: Matches queues sharing the same mode and directly compatible map preferences (`areMapPreferencesDirectlyCompatible`).
- **20s+ (Long-Wait Amber Warning & Smart Proposals)**: Emits non-fatal `longWaitWarningActive = true` (`alertSeverity = 'warning'`) with `"GAME IS TAKING LONGER THAN EXPECTED"`, keeps the queue active, and evaluates explicit-consent Smart Alternative Match Proposals.
- **Match Formation (`MATCH_FORMING` -> `BALANCING_TEAMS` -> `ALLOCATING_SERVER` -> `MATCH_READY` -> `IN_MATCH`)**: Allocates a real `GameServer` room with `0` AI bots, keeps every party intact on the same team in team modes, and deploys all players atomically.

## 3. Cancellation & Reconnect Safety
- **Atomic Cancellation**: Cancelling a shared party ticket removes the `QueueGroupEntry` from `waitingGroups`, clears `partyIdToQueueId`, `socketToQueueId`, and `playerKeyToQueueId`, invalidates any pending Smart Proposal involving that ticket, calls `PartyManager.clearTicketFromParty()`, and notifies all party members simultaneously.
- **Race Guard**: `cancelledQueueIds` (bounded pruning > 500 entries) prevents late async ticks from allocating a recently cancelled ticket.
- **Mobile Reconnect Grace Window**: When an authenticated player disconnects while queued, `disconnectedAtMs` is stamped and held for `reconnectGraceMs` (8,000 ms default). Reconnecting via `MM_RECONNECT_SYNC` or `PARTY_STATE_REQUEST` invokes `reattachPlayerSocket()`, rebinding the new socket ID and pushing the latest authoritative snapshot with zero lost queue time.

## 4. Sanitized Owner Diagnostics
- Endpoint: `GET /api/developer/matchmaking/diagnostics` protected by `requireOwnerMiddleware` in `server.ts`.
- UI: Tab `16. Matchmaking Diagnostics` inside `src/ui/DeveloperConsole.tsx`.
- Exposes active tickets, active parties, active proposals, forming matches, lifetime counters, and a bounded ring buffer (`<= 80`) of recent correlation-ID events.
- Strictly excludes session tokens, passwords, emails, and private direct messages.
