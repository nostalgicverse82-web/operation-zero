# OPERATION ZERO — Smart Queue & Explicit-Consent Proposal Rules

## 1. Core Invariants
1. **Zero Hidden Bots**: Live matchmaking queues (`MatchmakingService`) NEVER inject AI bots. Dedicated bot practice remains strictly isolated in the `BOTS` tab.
2. **Never Silently Override Player Choice**: During direct primary matching (`tryFormMatchesForMode`), two queues with conflicting specific map preferences (e.g., `dustline_outpost` vs `skyport_terminal`) are NEVER silently merged (`areMapPreferencesDirectlyCompatible` returns `false`).
3. **Never Split Parties**: Every party enters as one atomic `QueueGroupEntry` and is evaluated against `modeCfg.maxPartySize` before queue entry and before any cross-queue proposal.
4. **Strict Developer-Only Map Lock**: `cyberia_1999` is NEVER proposed in a Smart Alternative Match Proposal unless EVERY participant in both tickets holds verified developer access.

## 2. Queue Wait Escalation Timeline
| Elapsed Wait | Server State | UI Presentation |
| --- | --- | --- |
| **0s – 15s** | Mandatory preparation window (`minPrepWindowSec = 15`) | `MINIMUM WAIT COMPLETE IN Xs` (cyan/info) |
| **15s – 20s** | Primary direct map-compatible matching active | Searching same mode + directly compatible maps |
| **20s+** | `longWaitWarningActive = true`, `alertSeverity = 'warning'` | Non-fatal amber banner: `"GAME IS TAKING LONGER THAN EXPECTED"` |
| **20s+ (Pair Available)** | `evaluateCrossQueueProposals()` scores compatible cross-map or cross-mode pairs | Interactive Smart Alternative Match Proposal card with countdown |

## 3. Compatibility Scoring (`scoreCrossQueueCompatibility` in `shared/matchmaking.ts`)
- **Cross-Map Priority (`kind: 'cross_map'`)**: Two queues in the SAME mode with different specific maps (e.g., Dustline vs Skyport) score highest (~90). The proposed map is chosen deterministically from legal public maps compatible with that mode (never `cyberia_1999` for non-devs).
- **Cross-Mode Fallback (`kind: 'cross_mode'`)**: Two queues in DIFFERENT modes can be paired only if:
  - Combined player count fits within the proposed mode's `minPlayers..maxPlayers`.
  - Both party sizes satisfy `<= proposedModeCfg.maxPartySize`.
  - A legal compatible map exists respecting developer-only map locks.
- **Cooldown Protection**: Declined or expired ticket pairs enter a `25s` cooldown (`declinedPairCooldown`) so operatives are never spammed repeatedly with the same declined offer.

## 4. Explicit-Consent Acceptance State Machine
1. Server creates an `ActiveProposalRecord` (`expiresAtMs = now + 15s`), marks `activeProposalId` on both `QueueGroupEntry` tickets, and emits `SOCKET_EVENTS.MM_PROPOSAL_OFFER` to all members of both tickets.
2. Only a solo operative or a party's **leader** may respond via `SOCKET_EVENTS.MM_PROPOSAL_RESPOND { proposalId, accept }`.
3. **If Side 1 Accepts (`accept: true`)**: Server records acceptance in `acceptedQueueIds`, updates the proposal snapshot (`WAITING FOR OTHER SQUAD...`), and waits for Side 2.
4. **If Both Sides Accept**:
   - Server atomically **re-validates** that both tickets still exist in `waitingGroups`, no member cancelled/disconnected past grace, combined size fits mode limits, and map access policy is satisfied.
   - Server removes both tickets from `waitingGroups`, creates a `FormingMatchSession` on the agreed mode & map, emits `MM_PROPOSAL_RESOLVED { status: 'accepted' }`, and transitions all operatives into `MATCH_FORMING -> MATCH_READY -> IN_MATCH`.
5. **If Either Side Declines (`accept: false`) or Countdown Expires**:
   - Server marks the proposal `declined` or `expired`, clears `activeProposalId`, records the pair cooldown, emits `MM_PROPOSAL_RESOLVED`, and leaves BOTH tickets untouched in their original queues with their original map/mode preferences and accumulated wait times intact.
