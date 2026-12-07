# OPERATION ZERO — Mobile Live Matchmaking Architecture

## 1. Objective & Design Constraints
On mobile viewports (`< 1024px`, `< lg`), clicking **Start Live Match** previously stacked desktop cards vertically and forced players to scroll below the fold to reach map selection, party status, and the primary **Start Live Matchmaking** button.

The redesigned mobile Live Matchmaking screen (`src/ui/matchmaking/MatchmakingHub.tsx`) enforces a **strict single-viewport, zero-page-scroll architecture** using `h-[100dvh]` (with `overflow-hidden`) and CSS safe-area insets (`safe-area-pad`), without `transform: scale()` shrinking hacks or clipped text.

## 2. Single-Screen Structural Hierarchy (`< lg`)
All essential matchmaking controls are permanently visible simultaneously inside one mobile viewport:

1. **Compact Header**: Back to Lobby action, selected Game Mode title, real-time Socket.IO connection + RTT badge, and live queue tab toggle (`LIVE` / `BOTS`).
2. **Mode Selector Grid (3×2)**: Compact visual tactical buttons for all 6 competitive modes (`TDM`, `FFA`, `DOMINATION`, `HARDPOINT`, `KILL CONFIRMED`, `SEARCH & DESTROY`), paired with an on-demand **Mode Intel** modal (`?` button) so detailed descriptions never bloat the main screen.
3. **Map Selector Grid (2×2) + `★ ANY COMPATIBLE` Toggle**:
   - Displays all 3 public playable arenas (`Neon Foundry`, `Dustline Outpost`, `Skyport Terminal`) plus `Neo-Cyberia 1999`.
   - For guests and standard players, `Neo-Cyberia 1999` renders as a locked **UNDER CONSTRUCTION** card (clicking opens `NeoCyberiaLockedModal`).
   - Selecting `★ ANY COMPATIBLE` rotates across authorized playable maps only (`shared/matchmaking.ts` strictly excludes developer-only maps for non-developers).
4. **Compact Party & Live Server Strip**: Single horizontal status row displaying current squad member count, quick **Invite / Party** trigger, and live region/ping telemetry from `/api/matchmaking/info`.
5. **Anchored Primary CTA (`START LIVE MATCHMAKING`)**: Permanently pinned at the bottom of the `100dvh` layout above safe-area bottom insets, never hidden behind navigation or requiring vertical scrolling.

## 3. Desktop Preservation (`lg+`)
On desktop viewports (`>= 1024px`), the spacious 12-column command grid (`MatchmakingHub.tsx`) remains intact with full mode briefings, tactical map preview cards, and side-by-side squad telemetry.

## 4. Target Mobile Viewport Matrix
The single-screen zero-scroll layout (`scrollHeight <= clientHeight` and `CTA.bottom <= innerHeight`) is verified via automated Playwright browser checks across:
- `320 × 568` (compact portrait)
- `360 × 640` (standard compact Android)
- `360 × 800` (mid-range Android)
- `390 × 844` (modern iOS/Android)
- `412 × 915` (large Android)
- `1440 × 900` (desktop 12-column regression check)
