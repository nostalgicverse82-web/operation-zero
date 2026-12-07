# OPERATION ZERO — Full-Screen Cinematic Waiting Experience

## 1. Visual Architecture Overhaul
The legacy narrow central queue panel (`mm-active-queue-panel`), the two miniature right-hand cards (Tactical Briefing + Deployment Loadout), and the separate `"VIEW CONTROLS WHILE WAITING"` button have been completely removed from `src/ui/matchmaking/MatchmakingHub.tsx`.

Whenever a live queue or match formation is active (`isQueueActive && mmSnapshot`), `MatchmakingHub` renders `src/ui/matchmaking/FullScreenWaitingExperience.tsx` across **100% of the viewport (`fixed inset-0 h-[100dvh] w-full`)** with safe-area inset support and zero wasted side space.

## 2. Three-Zone Viewport Layout
1. **Persistent Top Matchmaking Status Strip**:
   - Displays local callsign, party indicator (`SOLO` or `PARTY · Nx`), real-human count (`humansFound / maxPlayers` with Min/Target), live mode, map preference/assigned map, server-synced elapsed timer (`MM:SS`), unambiguous countdown (`MINIMUM WAIT COMPLETE IN Xs` / `GRACE SEARCH Xs` / `DEPLOYING IN Xs`), connection state (`ONLINE / SYNCING` + `RTT ms`), and an always-accessible `CANCEL MATCHMAKING` button (`data-testid="cancel-matchmaking-btn"`).
   - Directly below the strip (only when triggered):
     - Non-fatal **amber** warning bar (`longWaitWarningActive`) displaying `"GAME IS TAKING LONGER THAN EXPECTED"`.
     - Interactive **Smart Alternative Match Proposal** card with proposed mode/map, participant count, live expiry countdown, `[ ACCEPT MATCH ]`, and `[ KEEP SEARCHING ]`.
2. **Full-Viewport Central Cinematic Stage**:
   - Renders one full-screen showcase segment at a time with real game assets and live telemetry.
   - **Integrated Device-Adaptive Controls**: Directly embeds the interactive vector hardware diagrams (`KeyboardMouseDiagram`, `ControllerHardwareDiagram`, `MobileChassisDiagram` from `src/ui/matchmaking/ControlsHardwareDiagrams.tsx`) wired to the player's actual `SettingsManager` bindings, plus direct `[ PC ] [ CONTROLLER ] [ MOBILE ]` switcher buttons (`data-testid="waiting-controls-tab-*"`).
3. **Bottom Showcase Navigation Rail**:
   - Slide counter (`01 / 19`), animated progress bar, category jump pills (`CONTROLS`, `OPERATORS`, `ARSENAL`, `MAPS`, `COMBAT`, `SYSTEMS`), and `Prev` / `Pause-Resume` / `Next` controls (`data-testid="waiting-slide-prev|pause|next"`).

## 3. Data-Driven 19-Segment Showcase (`src/ui/matchmaking/WaitingShowcaseData.ts`)
Wired directly to live game catalogs (`ALL_WEAPONS_LIST`, `COSMETIC_CATALOG`, `MATCHMAKING_MAP_PROFILES`, `LIVE_MATCHMAKING_MODES`, `MAP_VISUAL_ASSETS`):
1. PC Keyboard & Mouse Controls (live custom keybinds)
2. Controller Tactical Layout (PlayStation / Xbox auto-adapted glyphs)
3. Mobile Touch Controls Layout (multi-touch HUD zones)
4. Operators Showcase 1: Vanguard MK-IX & Kuro-Oni MK-X (real owned/equipped badges)
5. Operators Showcase 2: Foundry Hazard & Cobalt Spectre
6. Operators Showcase 3: Apex Striker, Cyber-Ronin 1999 & Bio-Viper
7. 92-Weapon Arsenal Overview (real category totals & equipped weapon stats)
8. Close-to-Mid Loadouts (Assault Rifles, SMGs, Tacticals)
9. Long-Range & Heavy Arms (Snipers, Shotguns, Heavy Weapons)
10. Map Intel: Neon Foundry (verified artwork + real dimensions & routes)
11. Map Intel: Dustline Outpost (verified artwork + watchtower/convoy intel)
12. Map Intel: Skyport Terminal (verified artwork + boarding bridge intel)
13. Map Intel: Neo-Cyberia 1999 (`UNDER CONSTRUCTION` lock badge for non-developers)
14. Tactical Movement & Slide-Hop Mastery (1.3m clearance ducts)
15. Live Competitive Game Modes (TDM, FFA, Gun Game, Hardpoint, Sniper/Shotgun Arena)
16. Map Control, Flank Routes & Team Tactics
17. Career Progression, XP, N-Coins, Diamonds & Armory
18. Social Friends, Synchronized Party Rooms & Gunsmith
19. Training Range, Server Authority & Smart Queue Fair Play

## 4. Rotation & Reduced-Motion Discipline
- Opens immediately on the player's active input scheme (`keyboard_mouse` -> Slide 1, `gamepad` -> Slide 2, `touch` -> Slide 3) for ~3.5 seconds, then rotates every ~6.0 seconds across all 19 segments.
- Rotation timer is decoupled from 1Hz `MM_STATE_UPDATE` ticks so server updates **never** reset the active slide or interrupt reading.
- Respects `prefers-reduced-motion: reduce` by pausing automatic rotation while keeping manual Prev/Next/tab controls active.
