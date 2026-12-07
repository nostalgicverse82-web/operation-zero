# OPERATION ZERO — Synchronized Party Architecture

## 1. Authoritative Data Model
Party state is owned exclusively by `server/PartyManager.ts` and serialized to clients via `PartyStateSnapshot` (`shared/protocol.ts`):

- **`partyId`**: Unique stable identifier for the squad (`pty_*`).
- **`version`**: Monotonically increasing integer incremented on every state mutation (create, invite, accept, decline, revoke, ready toggle, config update, leader transfer, kick, leave, ticket attach/clear, presence change).
- **`partyStatus`**: Authoritative lifecycle state (`'party_lobby' | 'searching' | 'match_forming' | 'match_ready' | 'in_match'`).
- **`activeTicketId`**: Current shared `MatchmakingService` queue ID (`mmq_*`) when queued, or `null` when idle.
- **`correlationId`**: Trace ID linking party transitions to matchmaking logs and owner diagnostics.
- **`navigationHint`**: Server-issued UI convergence hint (`'none' | 'enter_party_room' | 'enter_waiting_screen'`).

## 2. Synchronized Invitation & Acceptance Flow (Bug 1 Fix)
1. Leader emits `PARTY_INVITE_SEND { sessionToken, targetPlayerId }`.
2. Server verifies online presence, party capacity (max 8 real operatives), duplicate-invite rules, and existing party membership.
3. Server emits `PARTY_INVITE_RECEIVED` to the target's active sockets and `PARTY_STATE_UPDATE` to the leader.
4. Target accepts via `PARTY_INVITE_RESPOND { sessionToken, inviteId, accept: true }`.
5. `PartyManager.respondToInvite()` atomically adds the target to `party.members`, removes the invite, increments `party.version`, and returns `navigationHint: 'enter_party_room'` with `affectedPlayerIds` containing ALL party members (inviter + invitee).
6. `server.ts` broadcasts the identical versioned `PartyStateSnapshot` with `navigationHint: 'enter_party_room'` to every member's active sockets.
7. `src/App.tsx` validates `party.version >= lastPartySyncRef` and transitions BOTH inviter and invitee into the synchronized Party Room (`friends_lobby`).

## 3. Party Room UI & 4v4 Tactical Formation Showcase
`src/ui/PartyLobbyPage.tsx` provides:
- **4v4 Tactical Fireteam Formation** (`data-testid="party-tactical-formation"`) for 4v4 team modes (`TDM`, `HARDPOINT`): displays 4 structured operative slots (`ALPHA-1..ALPHA-4`) with operator suit accent badge, callsign, level, leader crown, live online indicator, and `READY / NOT READY` status. Empty slots remain honest open slots (zero fake players).
- **Oversized Party Protection**: If 5–8 operatives are assembled while a 4v4 mode is selected, the UI explicitly displays custom-room / 8-player Arena guidance and the server rejects 4v4 launch with `PARTY_TOO_LARGE_FOR_MODE` rather than splitting the squad.
- **Active Synchronized Ticket Banner** (`data-testid="party-active-queue-banner"`): If a member views the Party Lobby while their shared party ticket is active, a live banner displays the ticket ID and offers a 1-tap `OPEN WAITING SCREEN` return CTA.
- **Developer-Only Map Enforcement**: `cyberia_1999` is visibly locked (`UNDER CONSTRUCTION`) for all non-developers in the Party Lobby map picker and strictly rejected server-side inside `PartyManager.updateConfig()` unless `allowDeveloperOnlyMaps === true`.

## 4. Reconnection & Presence Resilience
- On socket reconnect (`SERVER_WELCOME`), `src/App.tsx` automatically triggers `net.requestPartyState(sessionToken)` and `net.requestReconnectSync(sessionToken)`.
- Client-side monotonic version guards (`lastPartySyncRef` and `lastMmSyncRef`) discard delayed/out-of-order snapshots so older packets never overwrite newer state.
- If the party leader disconnects permanently, `PartyManager` automatically promotes the next online operative to leader and broadcasts the updated snapshot to the squad.
