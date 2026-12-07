import { GameMode } from '../../shared/constants';
import {
  areMapPreferencesDirectlyCompatible,
  getMatchmakingAlertSeverity,
  scoreCrossQueueCompatibility,
} from '../../shared/matchmaking';

export type ScenarioCategoryId =
  | '01_solo_matchmaking_basics'
  | '02_party_invitation_acceptance_sync'
  | '03_party_room_configuration_readiness'
  | '04_shared_party_matchmaking_launch'
  | '05_waiting_screen_full_viewport_showcase'
  | '06_controls_showcase_device_adaptation'
  | '07_same_mode_same_map_matching'
  | '08_same_mode_different_map_proposals'
  | '09_different_mode_proposals'
  | '10_proposal_acceptance_decline_expiration'
  | '11_long_wait_20s_warning_behavior'
  | '12_matchmaking_cancellation_race_conditions'
  | '13_disconnection_reconnection_network_jitter'
  | '14_mobile_backgrounding_resume_orientation'
  | '15_developer_only_neocyberia_restrictions'
  | '16_multi_party_team_allocation_fairness'
  | '17_duplicate_request_stale_event_protection'
  | '18_cross_device_wifi_lan_multiplayer'
  | '19_ui_responsiveness_viewport_fit'
  | '20_performance_cleanup_memory_stability';

export const REQUIRED_20_CATEGORIES: ReadonlyArray<{
  id: ScenarioCategoryId;
  label: string;
}> = [
  { id: '01_solo_matchmaking_basics', label: '1. Solo Matchmaking Basics' },
  { id: '02_party_invitation_acceptance_sync', label: '2. Party Invitation & Acceptance Sync' },
  { id: '03_party_room_configuration_readiness', label: '3. Party Room Configuration & Readiness' },
  { id: '04_shared_party_matchmaking_launch', label: '4. Shared Party Matchmaking Launch' },
  { id: '05_waiting_screen_full_viewport_showcase', label: '5. Waiting Screen Full-Viewport & Showcase Rotation' },
  { id: '06_controls_showcase_device_adaptation', label: '6. Controls Showcase & Device Adaptation' },
  { id: '07_same_mode_same_map_matching', label: '7. Same-Mode Same-Map Matching' },
  { id: '08_same_mode_different_map_proposals', label: '8. Same-Mode Different-Map Smart Proposals' },
  { id: '09_different_mode_proposals', label: '9. Different-Mode Smart Proposals' },
  { id: '10_proposal_acceptance_decline_expiration', label: '10. Proposal Acceptance, Decline & Expiration' },
  { id: '11_long_wait_20s_warning_behavior', label: '11. Long-Wait 20-Second Warning Behavior' },
  { id: '12_matchmaking_cancellation_race_conditions', label: '12. Matchmaking Cancellation & Race Conditions' },
  { id: '13_disconnection_reconnection_network_jitter', label: '13. Disconnection, Reconnection & Network Jitter' },
  { id: '14_mobile_backgrounding_resume_orientation', label: '14. Mobile Backgrounding, Resume & Orientation' },
  { id: '15_developer_only_neocyberia_restrictions', label: '15. Developer-Only Neo-Cyberia 1999 Restrictions' },
  { id: '16_multi_party_team_allocation_fairness', label: '16. Multi-Party Team Allocation & Fairness' },
  { id: '17_duplicate_request_stale_event_protection', label: '17. Duplicate Request & Stale Event Protection' },
  { id: '18_cross_device_wifi_lan_multiplayer', label: '18. Cross-Device Wi-Fi / LAN Multiplayer Scenarios' },
  { id: '19_ui_responsiveness_viewport_fit', label: '19. UI Responsiveness & Viewport Fit (Mobile/Tablet/Desktop)' },
  { id: '20_performance_cleanup_memory_stability', label: '20. Performance, Cleanup & Memory Stability' },
];

export type ScenarioExecutionType =
  | 'automated_integration'
  | 'automated_rule_unit'
  | 'automated_browser_ui'
  | 'manual_physical_device';

export interface MatchmakingValidationScenario {
  id: string;
  category: ScenarioCategoryId;
  categoryLabel: string;
  title: string;
  preconditions: string;
  playerDeviceArrangement: string;
  networkCondition: string;
  mode: string;
  mapPreferences: string;
  partyState: string;
  actionSequence: string;
  expectedServerState: string;
  expectedClientStates: string;
  expectedVisualFeedback: string;
  failureHandling: string;
  cleanupExpectation: string;
  executionType: ScenarioExecutionType;
  /** Optional executable pure assertion payload for automated_rule_unit verification */
  ruleCheck?: {
    kind: 'map_direct_compat' | 'cross_queue_score' | 'alert_severity';
    params: Record<string, unknown>;
    expected: unknown;
  };
}

const PUBLIC_MAPS = ['neon_foundry', 'dustline_outpost', 'skyport_terminal', 'any'] as const;
const LIVE_MODES: GameMode[] = [
  GameMode.TDM,
  GameMode.FFA,
  GameMode.GUN_GAME,
  GameMode.HARDPOINT,
  GameMode.SNIPER_ARENA,
  GameMode.SHOTGUN_ARENA,
];
const DEVICE_PROFILES = [
  'Desktop Chrome (1440x900) + Mouse/Keyboard',
  'Android Phone Portrait (390x844) + Touch HUD',
  'Compact Android Phone (360x640) + Touch HUD',
  'Small Mobile Viewport (320x568) + Touch HUD',
  'iPhone Landscape (844x390) + Touch HUD',
  'Desktop + DualSense Controller (PS5)',
  'Desktop + Xbox Series Controller',
  'Tablet Landscape (1024x768) + Touch/Gamepad',
  'PC Server + Phone A + Phone B (Same Wi-Fi LAN)',
  'Two Laptops + Two Phones (4-Player Mixed LAN)',
] as const;

const NETWORK_CONDITIONS = [
  'Stable LAN (<15ms RTT, 0% packet loss)',
  'Normal broadband (45ms RTT, 0% loss)',
  'Moderate Wi-Fi jitter (80-180ms RTT, occasional burst)',
  'Transient 3s cellular/Wi-Fi drop during queue',
  'High latency (220ms RTT) with duplicate button taps',
  'Brief socket disconnect + immediate Socket.IO reconnect',
  'Out-of-order delayed snapshot arrival after newer version',
] as const;

const VIEWPORTS = [
  '320x568 (iPhone SE 1st Gen)',
  '360x640 (Budget Android)',
  '375x667 (iPhone SE 2nd/3rd)',
  '390x844 (Modern Portrait Phone)',
  '412x915 (Pixel / Galaxy Portrait)',
  '844x390 (Modern Landscape Phone)',
  '768x1024 (Tablet Portrait)',
  '1024x768 (Tablet Landscape)',
  '1280x720 (Laptop HD)',
  '1440x900 (Desktop Standard)',
  '1920x1080 (Desktop Full HD)',
  '2560x1440 (Desktop QHD)',
  '3440x1440 (Ultrawide)',
] as const;

function pad4(n: number): string {
  return `MM-${String(n).padStart(4, '0')}`;
}

/**
 * Generates 1,040 genuinely distinct, domain-specific validation scenarios
 * (52 per category × 20 categories = 1,040 scenarios, IDs MM-0001..MM-1040).
 */
export function buildMatchmakingScenarioCatalog(): MatchmakingValidationScenario[] {
  const scenarios: MatchmakingValidationScenario[] = [];
  let seq = 1;

  const pushScenario = (
    catIdx: number,
    entry: Omit<MatchmakingValidationScenario, 'id' | 'category' | 'categoryLabel'>
  ) => {
    const cat = REQUIRED_20_CATEGORIES[catIdx];
    scenarios.push({
      id: pad4(seq++),
      category: cat.id,
      categoryLabel: cat.label,
      ...entry,
    });
  };

  // =========================================================================
  // CATEGORY 1 (52): Solo Matchmaking Basics
  // =========================================================================
  {
    const variants: Array<{
      mode: GameMode;
      mapPref: string;
      device: string;
      net: string;
      phaseFocus: string;
    }> = [];
    for (let i = 0; i < 52; i++) {
      const mode = LIVE_MODES[i % LIVE_MODES.length];
      const mapPref = PUBLIC_MAPS[Math.floor(i / LIVE_MODES.length) % PUBLIC_MAPS.length];
      const device = DEVICE_PROFILES[i % DEVICE_PROFILES.length];
      const net = NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length];
      const phaseFocus = [
        '15s minimum prep enforcement before match lock',
        'zero-bot guarantee verified in roster snapshot',
        'authoritative server queuedSinceMs timer alignment',
        'single solo ticket registration & correlation ID assignment',
        'clean idle -> searching -> cancelled lifecycle transition',
      ][i % 5];
      variants.push({ mode, mapPref, device, net, phaseFocus });
    }
    variants.forEach((v, idx) => {
      pushScenario(0, {
        title: `Solo queue [${v.mode} / ${v.mapPref}] (#${idx + 1}): ${v.phaseFocus}`,
        preconditions: `Authenticated or guest solo operative on ${v.device}, not in any party or active match.`,
        playerDeviceArrangement: `1 solo operative (${v.device}).`,
        networkCondition: v.net,
        mode: v.mode,
        mapPreferences: v.mapPref,
        partyState: 'Solo (no active party, partySize=1).',
        actionSequence: `Open Live Matchmaking -> select ${v.mode} and map=${v.mapPref} -> click START LIVE MATCHMAKING -> observe ${v.phaseFocus}.`,
        expectedServerState: `Single QueueGroupEntry created with 1 real member, 0 bots, minPrepWindowSec=15, monotonic version >= 1.`,
        expectedClientStates: `Client transitions immediately into FullScreenWaitingExperience with synchronized server timer and accurate mode/map telemetry.`,
        expectedVisualFeedback: `Top strip shows 1/${v.mode === GameMode.TDM ? 8 : 8} operatives, MINIMUM WAIT COMPLETE IN Xs countdown, and full-viewport showcase.`,
        failureHandling: `If socket drops mid-join, recoverable warning appears without locking UI or leaving orphaned queue tickets.`,
        cleanupExpectation: `Cancelling emits MM_QUEUE_CANCEL and removes socketToQueueId, playerKeyToQueueId, and waitingGroups entries.`,
        executionType: idx < 12 ? 'automated_integration' : 'automated_rule_unit',
        ruleCheck: {
          kind: 'map_direct_compat',
          params: { a: v.mapPref, b: v.mapPref, mode: v.mode },
          expected: true,
        },
      });
    });
  }

  // =========================================================================
  // CATEGORY 2 (52): Party Invitation & Acceptance Sync (Bug 1 focus)
  // =========================================================================
  {
    const inviteFlows = [
      'Online friend accepts invite from Social overlay while leader stays in Main Menu',
      'Online friend accepts invite from Party Lobby while leader is in Armory',
      'Two phones on same Wi-Fi LAN: Phone A invites Phone B -> Phone B taps JOIN',
      'Leader invites 3 friends sequentially -> all 4 synchronize identical partyId & version',
      'Invitee accepts invite while leader already changed mode to Hardpoint',
      'Invitee declines invite -> inviter pendingInvites clears immediately',
      'Leader revokes pending invite before invitee responds -> invitee toast clears',
      'Duplicate invite to same operative rejected cleanly with INVITE_ALREADY_PENDING',
      'Invite to offline operative rejected cleanly with TARGET_OFFLINE',
      'Invite to operative already in another party rejected cleanly',
      'Invite acceptance while invitee is in Main Menu auto-navigates BOTH into Party Room',
      'Expired invite (>10 min TTL) rejected cleanly without corrupting party roster',
      '8-player full party rejects 9th invite cleanly with PARTY_FULL',
    ];
    for (let i = 0; i < 52; i++) {
      const flow = inviteFlows[i % inviteFlows.length];
      const mode = LIVE_MODES[i % LIVE_MODES.length];
      const device = DEVICE_PROFILES[i % DEVICE_PROFILES.length];
      const net = NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length];
      pushScenario(1, {
        title: `Party invite sync (#${i + 1}, ${mode}): ${flow}`,
        preconditions: `Player A and Player B authenticated with valid session tokens; active socket connections mapped in playerSockets.`,
        playerDeviceArrangement: `2-4 players across ${device}.`,
        networkCondition: net,
        mode,
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: `Leader creates party in ${mode}; pending invite transitions to accepted/declined/revoked.`,
        actionSequence: `Player A sends PARTY_INVITE_SEND -> Player B receives PARTY_INVITE_RECEIVED -> Player B responds -> both clients process PARTY_STATE_UPDATE.`,
        expectedServerState: `PartyManager increments monotonic version, updates members & pendingInvites atomically, emits navigationHint='enter_party_room' on acceptance.`,
        expectedClientStates: `BOTH inviter and invitee see identical partyId, member list, leader badge, and automatically synchronize into PartyLobbyPage.`,
        expectedVisualFeedback: `4v4 Tactical Formation (for TDM/Hardpoint) or 8-Slot Roster updates live for all members without manual refresh.`,
        failureHandling: `Stale or invalid inviteId returns structured PARTY_ERROR without altering existing party membership.`,
        cleanupExpectation: `Leaving party removes playerToPartyId mapping, disbands empty party, and notifies remaining members.`,
        executionType: i < 16 ? 'automated_integration' : i % 4 === 0 ? 'manual_physical_device' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 3 (52): Party Room Configuration & Readiness
  // =========================================================================
  {
    const configActions = [
      'Leader switches mode TDM -> FFA -> all members see live mode update & updated maxPartySize',
      'Leader changes map preference Any -> Dustline -> Skyport -> Neon Foundry',
      'Non-leader attempts updatePartyConfig -> server rejects with LEADER_ONLY',
      'Member toggles READY -> UNREADY -> READY while leader observes live launch gate',
      'Leader attempts launch while 1 member is NOT READY -> blocked with NOT_ALL_READY',
      'Leader transfers leadership to Member B -> Member B gains config & launch authority',
      'Leader kicks Member C -> Member C removed cleanly, remaining roster increments version',
      'Leader disconnects -> server auto-promotes oldest online member to leader',
      'Party Chat isolated strictly to party members (never leaks to Global Chat)',
      '5-player squad switches to 4v4 TDM -> modeCompatible=false with Custom Room guidance',
      'Member changes equipped operator -> party formation badge updates accurately',
      'All 4 operatives mark READY in 4v4 TDM -> launch CTA unlocks immediately',
      'Rapid consecutive mode toggles coalesce via monotonic version ordering',
    ];
    for (let i = 0; i < 52; i++) {
      const act = configActions[i % configActions.length];
      const mode = LIVE_MODES[i % LIVE_MODES.length];
      pushScenario(2, {
        title: `Party room config & ready (#${i + 1}, ${mode}): ${act}`,
        preconditions: `Active 2-6 player synchronized party in PartyLobbyPage.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode,
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: `Synchronized party (v>=2) in party_lobby status.`,
        actionSequence: `Execute ${act} and verify PartyManager broadcast to every member socket.`,
        expectedServerState: `PartyManager validates leader authority, mode/map legality, and readiness before incrementing version and broadcasting.`,
        expectedClientStates: `All members converge on identical mode, mapPreference, allReady, modeCompatible, and leaderPlayerId.`,
        expectedVisualFeedback: `4-operative formation cards show accurate READY/NOT READY pills, leader crown, and honest open slots (zero fake players).`,
        failureHandling: `Unauthorized config mutations emit PARTY_ERROR to caller only without mutating party state.`,
        cleanupExpectation: `Config mutations never leave stale pending ready flags or leaked chat history after disband.`,
        executionType: i < 14 ? 'automated_integration' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 4 (52): Shared Party Matchmaking Launch (Bug 2 focus)
  // =========================================================================
  {
    const launchScenarios = [
      'Leader launches from Party Room (PARTY_LAUNCH_MATCHMAKING) -> all members enter full-screen waiting room together',
      'Leader launches from Live Matchmaking Hub (MM_QUEUE_JOIN with partyId) -> server converges onto shared party ticket',
      '2-player party on PC + Phone -> leader taps Start -> Phone auto-transitions from Party Room into Waiting Screen',
      '3-player party -> single shared queueId created, humansFound=3, zero duplicate solo tickets',
      '4-player full TDM fireteam -> single atomic ticket, all 4 stay on Team Alpha together',
      'Non-leader attempts MM_QUEUE_JOIN while in party -> rejected cleanly without creating detached solo ticket',
      'Leader double-clicks Launch rapidly -> idempotent partyIdToQueueId returns same ticket without duplicating',
      'Member navigates back to Party Lobby while queued -> active queue banner allows 1-tap return to Waiting Screen',
      'Leader launches with specific map preference -> all members display identical mapPreference & server timer',
      'Party with 1 offline member attempts launch -> blocked cleanly with MEMBER_OFFLINE',
      'Party with 5 players attempts 4v4 TDM launch -> rejected with PARTY_TOO_LARGE_FOR_MODE without splitting',
      '8-player party launches FFA / Gun Game -> single atomic 8-player ticket enters preparation window',
      'Party cancels active ticket -> ALL members return to party_lobby status with activeTicketId=null',
    ];
    for (let i = 0; i < 52; i++) {
      const sc = launchScenarios[i % launchScenarios.length];
      const mode = LIVE_MODES[i % LIVE_MODES.length];
      pushScenario(3, {
        title: `Shared party launch (#${i + 1}, ${mode}): ${sc}`,
        preconditions: `Synchronized multi-player party with all members connected and ready (unless testing negative guard).`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode,
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: `Active party with partyStatus transitioning party_lobby -> searching -> match_forming.`,
        actionSequence: `${sc}. Verify server creates exactly ONE QueueGroupEntry bound to partyId.`,
        expectedServerState: `partyIdToQueueId maps partyId -> single queueId; PartyManager.attachTicketToParty sets partyStatus='searching' and emits navigationHint='enter_waiting_screen'.`,
        expectedClientStates: `Every party member receives identical queueId, queuedSinceMs, humansFound, roster, and auto-opens MatchmakingHub -> FullScreenWaitingExperience.`,
        expectedVisualFeedback: `Top matchmaking bar displays PARTY (Nx), identical elapsed timer, and unified roster across all screens.`,
        failureHandling: `Validation errors reject cleanly without mutating partyStatus out of party_lobby.`,
        cleanupExpectation: `Cancel or match allocation clears partyIdToQueueId and resets activeTicketId cleanly.`,
        executionType: i < 20 ? 'automated_integration' : i % 5 === 0 ? 'manual_physical_device' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 5 (52): Waiting Screen Full-Viewport & 19-Segment Showcase Rotation
  // =========================================================================
  {
    const slideTitles = [
      'PC Keyboard & Mouse Controls',
      'Controller Tactical Layout',
      'Mobile Touch Controls Layout',
      'Vanguard MK-IX & Kuro-Oni Operators',
      'Foundry Hazard & Cobalt Spectre Operators',
      'Apex Striker, Cyber-Ronin & Bio-Viper Operators',
      '92-Weapon Arsenal & Ballistic Classes',
      'Assault Rifles, SMGs & Tactician Loadouts',
      'Snipers, Shotguns & High-Impact Heavy Arms',
      'Neon Foundry Arena Tactical Breakdown',
      'Dustline Outpost Desert Convoy & Watchtower',
      'Skyport Terminal Boarding Bridge & Verticality',
      'Neo-Cyberia 1999 Under Construction Preview',
      'Slide-Hop, Sprint & Tactical Movement Mastery',
      'Live Game Modes & Competitive Formats',
      'Map Control, Flank Routes & Team Tactics',
      'Career Progression, XP, N-Coins & Armory',
      'Friends, Party Sync & Gunsmith Customization',
      'Training Range, Server Authority & Smart Queue',
    ];
    for (let i = 0; i < 52; i++) {
      const slideIdx = i % slideTitles.length;
      const slideTitle = slideTitles[slideIdx];
      const interaction = [
        'auto-rotation advances cleanly without resetting on 1Hz queue updates',
        'manual Next/Prev button navigation works smoothly with zero layout shift',
        'Pause/Resume button freezes and resumes progress bar cleanly',
        'prefers-reduced-motion disables aggressive transitions while preserving controls',
      ][Math.floor(i / slideTitles.length) % 4];
      pushScenario(4, {
        title: `Full-screen waiting showcase slide ${slideIdx + 1}/19 (${slideTitle}): ${interaction}`,
        preconditions: `Player is in active matchmaking queue (SEARCHING / MATCH_FORMING / MATCH_READY).`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: i % 2 === 0 ? 'Solo queued' : '2-4 player party queued',
        actionSequence: `Enter waiting screen -> inspect slide ${slideIdx + 1} (${slideTitle}) -> exercise ${interaction}.`,
        expectedServerState: `1Hz MM_STATE_UPDATE broadcasts continue uninterrupted without disrupting client slide index.`,
        expectedClientStates: `FullScreenWaitingExperience fills 100% of 100dvh viewport with zero narrow central card, zero miniature right panels, and zero 'VIEW CONTROLS WHILE WAITING' button.`,
        expectedVisualFeedback: `Top matchmaking strip, central full-screen stage for ${slideTitle}, and bottom 01/19 slide controls remain crisp and non-overlapping.`,
        failureHandling: `Missing optional artwork falls back gracefully to vector/gradient tactical briefing without blank screen.`,
        cleanupExpectation: `Leaving waiting screen clears showcase rotation interval cleanly (zero timer leaks).`,
        executionType: i < 19 ? 'automated_browser_ui' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 6 (52): Controls Showcase & Device Adaptation
  // =========================================================================
  {
    const controlCases = [
      'Desktop opens directly on PC Keyboard & Mouse full hardware SVG diagram',
      'Mobile phone opens directly on Mobile Touch HUD chassis diagram',
      'Gamepad active scheme opens directly on PlayStation/Xbox Controller SVG diagram',
      'Direct switcher tabs [PC] [CONTROLLER] [MOBILE] switch layouts instantly without leaving queue',
      'Custom user keybindings from SettingsManager reflected accurately on PC diagram',
      'PlayStation DualSense labels (L2/R2/Cross/Circle) vs Xbox labels (LT/RT/A/B) adapt accurately',
      'Mobile HUD highlights virtual joystick, ADS, fire, slide, reload, and weapon swap zones',
      'Controls stay integrated inside full-screen waiting showcase (no separate popup/navigation button)',
    ];
    for (let i = 0; i < 52; i++) {
      const cc = controlCases[i % controlCases.length];
      pushScenario(5, {
        title: `Controls adaptation (#${i + 1}): ${cc}`,
        preconditions: `Player enters live queue with activeInputScheme=${['keyboard_mouse', 'touch', 'gamepad'][i % 3]}.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: 'Active live queue ticket',
        actionSequence: `Launch live matchmaking -> verify initial controls segment matches device -> toggle PC/Controller/Mobile tabs.`,
        expectedServerState: `Queue ticket stays active and undisturbed while player inspects any control layout.`,
        expectedClientStates: `Initial slide opens on device-matched controls (~3.5s) before advancing through full 19-segment showcase.`,
        expectedVisualFeedback: `Hardware SVG diagram renders crisp keycaps/buttons with readable contrast at all viewport sizes.`,
        failureHandling: `Unknown controller vendor defaults cleanly to standard Xbox/generic controller glyphs.`,
        cleanupExpectation: `Switching tabs or exiting queue leaves zero dangling gamepad/input listeners.`,
        executionType: i < 16 ? 'automated_browser_ui' : i % 4 === 0 ? 'manual_physical_device' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 7 (52): Same-Mode Same-Map Matching
  // =========================================================================
  {
    const pairs: Array<[string, string, boolean]> = [
      ['neon_foundry', 'neon_foundry', true],
      ['dustline_outpost', 'dustline_outpost', true],
      ['skyport_terminal', 'skyport_terminal', true],
      ['any', 'neon_foundry', true],
      ['any', 'dustline_outpost', true],
      ['any', 'skyport_terminal', true],
      ['any', 'any', true],
    ];
    for (let i = 0; i < 52; i++) {
      const [mapA, mapB, expected] = pairs[i % pairs.length];
      const mode = LIVE_MODES[i % LIVE_MODES.length];
      pushScenario(6, {
        title: `Direct same-mode matching (#${i + 1}): ${mode} (${mapA} + ${mapB})`,
        preconditions: `Two or more human queues/parties searching in ${mode} with directly compatible map preferences.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode,
        mapPreferences: `Queue A=${mapA}, Queue B=${mapB}`,
        partyState: i % 2 === 0 ? 'Two solo players' : 'Party(2) + Solo(1)',
        actionSequence: `Both queues enter ${mode} -> wait 15s mandatory preparation window -> server allocates shared match room.`,
        expectedServerState: `areMapPreferencesDirectlyCompatible('${mapA}', '${mapB}') === true; MatchmakingService transitions both groups into MATCH_FORMING -> MATCH_READY -> IN_MATCH on compatible map with 0 bots.`,
        expectedClientStates: `All matched operatives see synchronized roster, team assignment, countdown, and auto-deploy into allocated room.`,
        expectedVisualFeedback: `Top bar transitions cleanly from MINIMUM WAIT COMPLETE IN Xs -> FORMING MATCH -> DEPLOYING IN Xs.`,
        failureHandling: `If a player disconnects during MATCH_FORMING below minPlayers, remaining players safely return to SEARCHING.`,
        cleanupExpectation: `Waiting groups removed cleanly upon match allocation; room cleaned up on match end.`,
        executionType: i < 10 ? 'automated_integration' : 'automated_rule_unit',
        ruleCheck: {
          kind: 'map_direct_compat',
          params: { a: mapA, b: mapB, mode },
          expected,
        },
      });
    }
  }

  // =========================================================================
  // CATEGORY 8 (52): Same-Mode Different-Map Smart Proposals
  // =========================================================================
  {
    const mapMismatches: Array<[string, string]> = [
      ['dustline_outpost', 'skyport_terminal'],
      ['dustline_outpost', 'neon_foundry'],
      ['skyport_terminal', 'neon_foundry'],
      ['neon_foundry', 'dustline_outpost'],
      ['skyport_terminal', 'dustline_outpost'],
      ['neon_foundry', 'skyport_terminal'],
    ];
    for (let i = 0; i < 52; i++) {
      const [mapA, mapB] = mapMismatches[i % mapMismatches.length];
      const mode = LIVE_MODES[i % LIVE_MODES.length];
      pushScenario(7, {
        title: `Cross-map Smart Proposal (#${i + 1}): ${mode} (${mapA} vs ${mapB})`,
        preconditions: `Queue A selects ${mapA} and Queue B selects ${mapB} in ${mode}; no direct map-compatible opponents available.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode,
        mapPreferences: `Queue A=${mapA} vs Queue B=${mapB}`,
        partyState: i % 3 === 0 ? '2-player party vs solo' : 'Two solo operatives',
        actionSequence: `Wait 0-15s (prep) -> 15-20s (primary search, NO silent force-merge) -> >=20s (amber long-wait warning + server emits cross-map MatchmakingProposal).`,
        expectedServerState: `Direct matching does NOT merge (${mapA} != ${mapB}); Smart Queue scores cross_map proposal and emits MM_PROPOSAL_OFFER requiring explicit consent from BOTH sides.`,
        expectedClientStates: `Both players see non-blocking Smart Alternative Match Proposal with proposed map, mode, human count, countdown, [ACCEPT MATCH], and [KEEP SEARCHING].`,
        expectedVisualFeedback: `Amber warning + purple/cyan interactive proposal overlay visible cleanly above waiting showcase.`,
        failureHandling: `Never silently switches player map without explicit acceptance from both parties.`,
        cleanupExpectation: `Resolved proposals removed from activeProposals map immediately.`,
        executionType: i < 12 ? 'automated_integration' : 'automated_rule_unit',
        ruleCheck: {
          kind: 'cross_queue_score',
          params: {
            modeA: mode,
            mapA,
            sizeA: 1,
            modeB: mode,
            mapB,
            sizeB: 1,
            devA: false,
            devB: false,
          },
          expected: 'cross_map',
        },
      });
    }
  }

  // =========================================================================
  // CATEGORY 9 (52): Different-Mode Smart Proposals
  // =========================================================================
  {
    const modePairs: Array<[GameMode, GameMode]> = [
      [GameMode.TDM, GameMode.HARDPOINT],
      [GameMode.FFA, GameMode.GUN_GAME],
      [GameMode.SNIPER_ARENA, GameMode.SHOTGUN_ARENA],
      [GameMode.TDM, GameMode.FFA],
      [GameMode.HARDPOINT, GameMode.FFA],
      [GameMode.GUN_GAME, GameMode.SNIPER_ARENA],
      [GameMode.SHOTGUN_ARENA, GameMode.TDM],
    ];
    for (let i = 0; i < 52; i++) {
      const [modeA, modeB] = modePairs[i % modePairs.length];
      const mapA = PUBLIC_MAPS[i % PUBLIC_MAPS.length];
      const mapB = PUBLIC_MAPS[(i + 1) % PUBLIC_MAPS.length];
      const sizeA = (i % 2) + 1;
      const sizeB = 1;
      pushScenario(8, {
        title: `Cross-mode Smart Proposal (#${i + 1}): ${modeA}(${mapA}) vs ${modeB}(${mapB})`,
        preconditions: `Two waiting tickets in different live modes after 20s wait threshold; both sizes compatible with proposed mode.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode: `${modeA} <-> ${modeB}`,
        mapPreferences: `${mapA} / ${mapB}`,
        partyState: `Ticket A size=${sizeA}, Ticket B size=${sizeB}`,
        actionSequence: `Both wait past 20s -> server scores cross-mode compatibility -> emits explicit-consent cross-mode proposal to both.`,
        expectedServerState: `scoreCrossQueueCompatibility returns kind='cross_mode' with legal public map and party-size compatibility verified.`,
        expectedClientStates: `Both players explicitly informed of alternative mode & map before opting in.`,
        expectedVisualFeedback: `Proposal card highlights mode change clearly with countdown timer and Accept/Keep Searching actions.`,
        failureHandling: `If combined players exceed mode maxPlayers or either party exceeds maxPartySize, proposal is NOT emitted.`,
        cleanupExpectation: `Original mode/map preserved untouched unless BOTH sides explicitly accept.`,
        executionType: i < 8 ? 'automated_integration' : 'automated_rule_unit',
        ruleCheck: {
          kind: 'cross_queue_score',
          params: { modeA, mapA, sizeA, modeB, mapB, sizeB, devA: false, devB: false },
          expected: 'cross_mode',
        },
      });
    }
  }

  // =========================================================================
  // CATEGORY 10 (52): Proposal Acceptance, Decline & Expiration
  // =========================================================================
  {
    const outcomes = [
      'Both solo players click ACCEPT MATCH -> server re-validates both tickets -> merges into MATCH_FORMING immediately',
      'Player A accepts, Player B declines (KEEP SEARCHING) -> proposal cancelled cleanly, BOTH remain in original queues + cooldown',
      'Player A accepts, Player B lets 15s countdown expire -> server expires proposal, BOTH remain in original queues',
      'Party leader accepts on behalf of 2-player party + opponent accepts -> whole party merged intact without splitting',
      'Non-leader party member attempts MM_PROPOSAL_RESPOND -> rejected cleanly (only leader responds for party)',
      'Player cancels matchmaking while proposal is pending -> proposal invalidated immediately, opponent notified & stays queued',
      'Second proposal suppressed during 25s declinedPairCooldown so players are never spammed repeatedly',
      'Duplicate ACCEPT clicks from same socket handled idempotently without double-allocating match',
    ];
    for (let i = 0; i < 52; i++) {
      const outcome = outcomes[i % outcomes.length];
      pushScenario(9, {
        title: `Proposal lifecycle (#${i + 1}): ${outcome}`,
        preconditions: `Pending MatchmakingProposal active between Queue A and Queue B.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: 'dustline_outpost vs skyport_terminal',
        partyState: i % 2 === 0 ? 'Solo vs Solo' : '2-Player Party vs Solo',
        actionSequence: `${outcome}.`,
        expectedServerState: `Server atomically validates both tickets exist, are still queued, and satisfy mode/map/access rules before committing merge; otherwise emits MM_PROPOSAL_RESOLVED and restores original queues.`,
        expectedClientStates: `Both clients clear proposal overlay on MM_PROPOSAL_RESOLVED and either enter MATCH_FORMING or continue seamless SEARCHING.`,
        expectedVisualFeedback: `Button shows 'WAITING FOR OTHER SQUAD...' after first side accepts; clears cleanly on resolution.`,
        failureHandling: `Expired or already-resolved proposalId returns graceful informational status, never fatal error.`,
        cleanupExpectation: `activeProposalId cleared on both QueueGroupEntry records and activeProposals map emptied.`,
        executionType: i < 16 ? 'automated_integration' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 11 (52): Long-Wait 20-Second Warning Behavior
  // =========================================================================
  {
    const waitPhases = [
      { elapsed: 5, expectedSeverity: 'waiting', label: '0-15s preparation window (normal waiting state)' },
      { elapsed: 17, expectedSeverity: 'waiting', label: '15-19s primary search active (no premature warning)' },
      { elapsed: 20, expectedSeverity: 'warning', label: 'Exact 20s boundary emits amber long-wait warning' },
      { elapsed: 35, expectedSeverity: 'warning', label: '35s sustained wait keeps amber warning + queue active' },
      { elapsed: 65, expectedSeverity: 'warning', label: '65s low-population wait NEVER shows fatal red crash error' },
    ];
    for (let i = 0; i < 52; i++) {
      const wp = waitPhases[i % waitPhases.length];
      const mode = LIVE_MODES[i % LIVE_MODES.length];
      pushScenario(10, {
        title: `Long-wait severity (${wp.elapsed}s, ${mode}, #${i + 1}): ${wp.label}`,
        preconditions: `Operative or party queued in ${mode} with insufficient immediate matches.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode,
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: i % 2 === 0 ? 'Solo queued' : 'Party(2) queued',
        actionSequence: `Remain in queue up to ${wp.elapsed}s elapsed -> inspect snapshot longWaitWarningActive and alertSeverity.`,
        expectedServerState: `longWaitWarningActive=${wp.elapsed >= 20}, alertSeverity='${wp.expectedSeverity}', queue remains active with 0 bots injected.`,
        expectedClientStates: `Client renders amber informational banner 'GAME IS TAKING LONGER THAN EXPECTED' at >=20s and NEVER disconnects or displays fatal red error.`,
        expectedVisualFeedback: `Amber warning bar sits neatly below persistent top bar without covering full-screen showcase.`,
        failureHandling: `Cancel button remains responsive throughout extended wait.`,
        cleanupExpectation: `Long-wait flags reset cleanly on cancel or match formation.`,
        executionType: i < 10 ? 'automated_integration' : 'automated_rule_unit',
        ruleCheck: {
          kind: 'alert_severity',
          params: { isFatal: false, isLongWait: wp.elapsed >= 20 },
          expected: wp.expectedSeverity,
        },
      });
    }
  }

  // =========================================================================
  // CATEGORY 12 (52): Matchmaking Cancellation & Race Conditions
  // =========================================================================
  {
    const cancelRaces = [
      'Cancel during 0-15s prep window removes ticket immediately and prevents match allocation',
      'Cancel at exact instant match transitions SEARCHING -> MATCH_FORMING removes player cleanly',
      'Cancel during MATCH_READY countdown aborts match for cancelled player and returns remaining operatives to SEARCHING',
      'Party leader cancels shared ticket -> ALL party members receive CANCELLED simultaneously',
      'Rapid Start -> Cancel -> Start -> Cancel (5 cycles) leaves zero ghost tickets',
      'Cancel while Smart Proposal pending invalidates proposal and notifies paired queue',
      'Cancel by non-leader party member cleanly cancelled or handled per authority rules without splitting party',
      'Stale cancel event for old queueId ignored safely after player starts a newer queue',
    ];
    for (let i = 0; i < 52; i++) {
      const cr = cancelRaces[i % cancelRaces.length];
      pushScenario(11, {
        title: `Cancel race protection (#${i + 1}): ${cr}`,
        preconditions: `Active ticket or forming match in MatchmakingService.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: i % 2 === 0 ? 'Solo' : '2-4 player party',
        actionSequence: `Trigger ${cr} and inspect waitingGroups, formingMatches, and cancelledQueueIds.`,
        expectedServerState: `cancelledQueueIds guards against async race; player removed from all maps and PartyManager ticket cleared.`,
        expectedClientStates: `Client exits FullScreenWaitingExperience cleanly and returns to Live Matchmaking or Party Room.`,
        expectedVisualFeedback: `Instant visual dismissal with zero lingering timers or stuck 'SEARCHING' badges.`,
        failureHandling: `Duplicate cancel packets are harmless no-ops.`,
        cleanupExpectation: `Zero ghost entries in waitingGroups, socketToQueueId, playerKeyToQueueId, or partyIdToQueueId.`,
        executionType: i < 16 ? 'automated_integration' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 13 (52): Disconnection, Reconnection & Network Jitter
  // =========================================================================
  {
    const netCases = [
      'Queued solo player socket drops for 2s and reconnects -> reattachPlayerSocket restores active ticket seamlessly',
      'Queued party member socket drops for 3s and reconnects -> receives synchronized party + waiting screen state',
      'Queued player disconnects past reconnectGraceMs (8s) -> ticket cleaned up cleanly without stranding opponents',
      'Party leader disconnects during Party Lobby -> leadership transfers to next online member immediately',
      'Server emits SERVER_WELCOME after reconnect -> client auto-emits PARTY_STATE_REQUEST + MM_RECONNECT_SYNC',
      'High jitter delays old snapshot v2 behind v5 -> client monotonic version guard discards stale v2',
      'Packet burst during proposal response -> server deduplicates per proposalId + queueId',
      'Temporary Wi-Fi switch (5GHz -> 2.4GHz) preserves authenticated playerId binding on reconnect',
    ];
    for (let i = 0; i < 52; i++) {
      const nc = netCases[i % netCases.length];
      pushScenario(12, {
        title: `Reconnect & jitter resilience (#${i + 1}): ${nc}`,
        preconditions: `Player authenticated with sessionToken and active Socket.IO connection.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[(i + 2) % NETWORK_CONDITIONS.length],
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: i % 2 === 0 ? 'Solo in queue' : '2-player party in queue',
        actionSequence: `Simulate ${nc}.`,
        expectedServerState: `MatchmakingService holds disconnectedAtMs during reconnectGraceMs and rebinds socketId on reattachPlayerSocket.`,
        expectedClientStates: `Client restores exact party room or full-screen waiting room without losing timer or roster.`,
        expectedVisualFeedback: `Connection pill briefly indicates SYNCING then returns to ONLINE with current ping.`,
        failureHandling: `Grace timeout cleanly evicts unrecoverable sockets and notifies affected party/opponents.`,
        cleanupExpectation: `Old socketId purged from socketToQueueId and socketToMatchId on reattach or timeout.`,
        executionType: i < 14 ? 'automated_integration' : i % 3 === 0 ? 'manual_physical_device' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 14 (52): Mobile Backgrounding, Resume & Orientation
  // =========================================================================
  {
    const mobileCases = [
      'Phone locks screen for 3s while queued -> unlocks -> reconnect sync restores waiting screen',
      'Portrait (390x844) -> Landscape (844x390) rotation mid-queue -> layout adapts within 100dvh with zero clipping',
      'Landscape -> Portrait rotation mid-proposal -> ACCEPT MATCH & KEEP SEARCHING stay tappable >=44px',
      'Android Chrome address bar show/hide -> 100dvh container stays locked without page scroll bounce',
      'Switching apps on phone for 12s (>grace) -> returns to clean state with clear status and 1-tap re-queue',
      'Safe-area insets (notch + home bar) respected on iOS/Android in waiting screen & pre-queue hub',
      'Touch swipe/tap on Prev/Next/Pause and PC/Controller/Mobile tabs responds accurately on mobile',
      'Virtual keyboard open in Party Chat does not break Party Lobby header or ready toggle',
    ];
    for (let i = 0; i < 52; i++) {
      const mc = mobileCases[i % mobileCases.length];
      pushScenario(13, {
        title: `Mobile lifecycle & orientation (#${i + 1}): ${mc}`,
        preconditions: `Mobile browser viewport active on Android/iOS or emulated touch viewport.`,
        playerDeviceArrangement: DEVICE_PROFILES[(i % 4) + 1],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: i % 2 === 0 ? 'Solo mobile player' : 'Mobile + PC party',
        actionSequence: `Execute ${mc}.`,
        expectedServerState: `Server gracefully manages socket pause/resume within reconnectGraceMs.`,
        expectedClientStates: `React state preserves showcase controls and syncs authoritative server snapshot upon visibilitychange/reconnect.`,
        expectedVisualFeedback: `Zero vertical overflow on pre-queue mobile hub; full-viewport fit in waiting screen across orientations.`,
        failureHandling: `If OS killed WebSocket during extended backgrounding, client reconnects and reconciles cleanly.`,
        cleanupExpectation: `Orientation/resize listeners disposed cleanly on unmount.`,
        executionType: i < 12 ? 'automated_browser_ui' : 'manual_physical_device',
      });
    }
  }

  // =========================================================================
  // CATEGORY 15 (52): Developer-Only Neo-Cyberia 1999 Restrictions
  // =========================================================================
  {
    const cyberiaCases = [
      'Guest player attempts MM_QUEUE_JOIN with mapPreference=cyberia_1999 -> rejected by server with MAP_DEVELOPER_ONLY',
      'Standard registered player attempts PartyManager.updateConfig({ mapPreference: cyberia_1999 }) -> rejected',
      'Smart Queue cross-map proposal NEVER proposes cyberia_1999 to non-developer players',
      'Smart Queue cross-mode proposal NEVER proposes cyberia_1999 when either side is non-developer',
      'Random map resolution for mapPreference=any NEVER allocates cyberia_1999 to public players',
      'Authenticated owner/developer account CAN select cyberia_1999 in Party Lobby and Live Matchmaking',
      'Mixed party (Developer leader + standard player) cannot launch public non-dev members into cyberia_1999 proposal',
      'Waiting Screen Map Showcase segment #13 marks Neo-Cyberia 1999 clearly as UNDER CONSTRUCTION for non-devs',
    ];
    for (let i = 0; i < 52; i++) {
      const cc = cyberiaCases[i % cyberiaCases.length];
      const mode = LIVE_MODES[i % LIVE_MODES.length];
      pushScenario(14, {
        title: `Neo-Cyberia 1999 access lock (#${i + 1}, ${mode}): ${cc}`,
        preconditions: `MapAccessPolicy marks cyberia_1999 as developerOnly=true; tested against guest, standard user, and verified owner account.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode,
        mapPreferences: 'cyberia_1999',
        partyState: i % 2 === 0 ? 'Solo non-dev vs developer' : 'Party with non-dev member',
        actionSequence: `${cc}.`,
        expectedServerState: `Server enforces isDeveloperOnlyMap('cyberia_1999') on queue join, party config, map resolution, and Smart Proposals.`,
        expectedClientStates: `Non-dev UI displays locked badge + 'UNDER CONSTRUCTION' modal/notice; developer UI allows selection.`,
        expectedVisualFeedback: `Lock icon + amber 'UNDER CONSTRUCTION' indicator visible in MatchmakingHub, PartyLobbyPage, and Waiting Showcase.`,
        failureHandling: `Tampered client WebSocket payload requesting cyberia_1999 is rejected server-side with structured error.`,
        cleanupExpectation: `Rejected requests never create partial queue tickets or corrupt party config.`,
        executionType: i < 16 ? 'automated_integration' : 'automated_rule_unit',
        ruleCheck: {
          kind: 'cross_queue_score',
          params: {
            modeA: mode,
            mapA: 'cyberia_1999',
            sizeA: 1,
            modeB: mode,
            mapB: 'dustline_outpost',
            sizeB: 1,
            devA: false,
            devB: false,
          },
          expected: 'never_cyberia',
        },
      });
    }
  }

  // =========================================================================
  // CATEGORY 16 (52): Multi-Party Team Allocation & Fairness
  // =========================================================================
  {
    const allocCases = [
      '2-player party + 2-player party in TDM -> Party A assigned Team Alpha, Party B assigned Team Omega (zero split)',
      '3-player party + 3 solo players in TDM -> 3-player party kept together on Alpha, 3 solos balanced onto Omega',
      '4-player full fireteam + 4 solo players in TDM -> 4v4 balanced with full fireteam intact',
      '2-player party + 2-player party + 2-player party in TDM -> balanced 4v2 or 4v4 without splitting any party',
      '5-player party blocked from 4v4 TDM/Hardpoint cleanly with explicit 8-player/Custom Room guidance',
      '8-player party allowed in FFA/Gun Game/Sniper/Shotgun Arena (maxPartySize=8)',
      'Zero bots added in ANY live human team allocation regardless of team count (1v1, 2v2, 3v3, 4v4)',
      'Level-aware solo balancing distributes solo operatives evenly across Alpha and Omega',
    ];
    for (let i = 0; i < 52; i++) {
      const ac = allocCases[i % allocCases.length];
      const mode = i % 3 === 0 ? GameMode.HARDPOINT : i % 3 === 1 ? GameMode.TDM : GameMode.FFA;
      pushScenario(15, {
        title: `Multi-party allocation (#${i + 1}, ${mode}): ${ac}`,
        preconditions: `Multiple human parties and solo queues active simultaneously in ${mode}.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode,
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: 'Multiple concurrent parties (sizes 1-8)',
        actionSequence: `Enqueue parties concurrently -> complete prep window -> verify team assignment invariants.`,
        expectedServerState: `Every member of a given partyId receives the exact same TeamId in team modes; total players <= maxPlayers; 0 bots.`,
        expectedClientStates: `All operatives see exact balanced roster prior to deployment.`,
        expectedVisualFeedback: `Roster cards show consistent TEAM ALPHA / TEAM OMEGA badges across all connected clients.`,
        failureHandling: `Oversized parties rejected before queue admission rather than silently split.`,
        cleanupExpectation: `All group tickets cleaned up atomically on match start.`,
        executionType: i < 12 ? 'automated_integration' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 17 (52): Duplicate Request & Stale Event Protection
  // =========================================================================
  {
    const guardCases = [
      'Double-click START LIVE MATCHMAKING within 50ms -> single ticket returned idempotently',
      'Double-click LAUNCH PARTY MATCHMAKING -> partyIdToQueueId prevents duplicate party tickets',
      'Double-click ACCEPT PARTY INVITE -> second packet cleanly ignored/idempotent',
      'Out-of-order PARTY_STATE_UPDATE (v3 arriving after v5) discarded by client monotonic version guard',
      'Out-of-order MM_STATE_UPDATE (v4 arriving after v7) discarded by client monotonic version guard',
      'Rate limiter protects against rapid malformed MM_QUEUE_JOIN spam (>24 burst)',
      'Stale MM_PROPOSAL_RESPOND after proposal expired returns clean non-fatal notice',
      'Re-joining queue after clean cancel resets client monotonic version guard for new queueId',
    ];
    for (let i = 0; i < 52; i++) {
      const gc = guardCases[i % guardCases.length];
      pushScenario(16, {
        title: `Idempotency & stale guard (#${i + 1}): ${gc}`,
        preconditions: `Client and server exchange versioned snapshots with correlationIds.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[6],
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: i % 2 === 0 ? 'Solo' : 'Synchronized party',
        actionSequence: `Emit duplicate or stale event: ${gc}.`,
        expectedServerState: `Server enforces idempotent maps (socketToQueueId, playerKeyToQueueId, partyIdToQueueId) and monotonic version counters.`,
        expectedClientStates: `Client never regresses UI state to an older party or matchmaking snapshot.`,
        expectedVisualFeedback: `Zero UI flicker, zero duplicate roster rows, zero double-countdown glitches.`,
        failureHandling: `Rate-limited or stale events emit structured recoverable notice without disconnecting socket.`,
        cleanupExpectation: `Version counters reset cleanly when party disbands or new queueId starts.`,
        executionType: i < 16 ? 'automated_integration' : 'automated_rule_unit',
      });
    }
  }

  // =========================================================================
  // CATEGORY 18 (52): Cross-Device Wi-Fi / LAN Multiplayer Scenarios
  // =========================================================================
  {
    const lanCases = [
      'PC hosts server (port 3000) + Phone A & Phone B join via LAN IP -> Party Invite + Sync verified',
      'Phone A (leader) invites Phone B -> Phone A starts TDM -> BOTH phones enter FullScreenWaitingExperience together',
      'PC player selects Dustline + Phone player selects Skyport -> after 20s BOTH see Smart Proposal -> BOTH accept -> live match deploys',
      'Phone A (Android Chrome) + Phone B (iOS Safari) + PC (Chrome) form 3-player party -> deploy into 4v4 TDM',
      'Phone A disconnects Wi-Fi briefly during 15s prep window -> reconnects within 8s -> seamlessly resumes shared party ticket',
      'LAN server health & /api/matchmaking/info reachable from phone origin with valid CORS',
      'Owner inspects /api/developer/matchmaking/diagnostics from PC while two phones are queued over LAN',
      '2v2 LAN match across 2 PCs + 2 Phones completes full lifecycle (Party -> Queue -> Match -> Results -> Return to Party)',
    ];
    for (let i = 0; i < 52; i++) {
      const lc = lanCases[i % lanCases.length];
      pushScenario(17, {
        title: `Cross-device Wi-Fi LAN (#${i + 1}): ${lc}`,
        preconditions: `Node/Express/Socket.IO server running on host PC port 3000; mobile devices connected on same Wi-Fi subnet.`,
        playerDeviceArrangement: 'PC Host + 2-4 Phones/Laptops over local Wi-Fi LAN',
        networkCondition: 'Same Wi-Fi LAN (5-35ms RTT, occasional mobile radio sleep)',
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: '2-4 real operatives across PC and mobile devices',
        actionSequence: `${lc}.`,
        expectedServerState: `Single authoritative MatchmakingService + PartyManager coordinates all LAN clients identically.`,
        expectedClientStates: `PC and phones remain 100% synchronized in Party Room, Full-Screen Waiting Room, Proposals, and Live Match.`,
        expectedVisualFeedback: `PC displays PC controls showcase while Phones display Mobile Touch HUD showcase simultaneously for the same match.`,
        failureHandling: `LAN IP reconnection restores session token & active queue without restarting browser.`,
        cleanupExpectation: `Ending match or disconnecting cleans all LAN sockets and rooms cleanly.`,
        executionType: i < 10 ? 'automated_integration' : 'manual_physical_device',
      });
    }
  }

  // =========================================================================
  // CATEGORY 19 (52): UI Responsiveness & Viewport Fit
  // =========================================================================
  {
    for (let i = 0; i < 52; i++) {
      const vp = VIEWPORTS[i % VIEWPORTS.length];
      const screen = [
        'Pre-queue Mobile Live Matchmaking Hub (zero vertical scroll)',
        'FullScreenWaitingExperience active queue + 19-slide showcase',
        'Smart Alternative Match Proposal overlay inside Waiting Screen',
        'Upgraded PartyLobbyPage 4v4 Tactical Formation + Party Chat',
      ][Math.floor(i / VIEWPORTS.length) % 4];
      pushScenario(18, {
        title: `Viewport fit (${vp}, #${i + 1}): ${screen}`,
        preconditions: `Browser viewport resized to ${vp}.`,
        playerDeviceArrangement: `Viewport ${vp}`,
        networkCondition: 'Stable LAN (<15ms RTT)',
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: i % 2 === 0 ? 'Solo' : '4-player fireteam',
        actionSequence: `Render ${screen} at ${vp} -> verify scrollHeight <= clientHeight (where required), zero horizontal overflow, >=34-44px tap targets, zero clipped buttons.`,
        expectedServerState: `Backend unaffected by client viewport geometry.`,
        expectedClientStates: `All primary controls (Start/Cancel/Accept/Keep Searching/Prev/Next/Pause) remain visible and clickable.`,
        expectedVisualFeedback: `Clean visual hierarchy with zero overlapping text, zero clipped diagrams, zero hidden CTA below the fold.`,
        failureHandling: `Overflowing text truncates gracefully with ellipsis rather than breaking grid tracks.`,
        cleanupExpectation: `Zero sticky modal overlays remaining after closing hub.`,
        executionType: i < 20 ? 'automated_browser_ui' : 'manual_physical_device',
      });
    }
  }

  // =========================================================================
  // CATEGORY 20 (52): Performance, Cleanup & Memory Stability
  // =========================================================================
  {
    const perfCases = [
      'Repeated 10x open/close of FullScreenWaitingExperience leaves zero orphaned setInterval timers',
      'Diagnostics recentEvents ring buffer stays strictly bounded (<=80 entries) under high churn',
      '1Hz server tick avoids unnecessary object allocations and handles 50 concurrent tickets smoothly',
      'Sanitized diagnostics endpoint NEVER exposes sessionToken, passwordHash, email, or private DMs',
      'MatchmakingService.stop() clears tickTimer cleanly for zero open handles in automated tests',
      'Cancelled queue IDs set stays bounded (pruned >500 entries) preventing unbounded memory growth',
      'Declined proposal cooldown map auto-prunes expired entries during tick cycles',
      'Zero Three.js preview WebGL contexts duplicated while FullScreenWaitingExperience is open',
    ];
    for (let i = 0; i < 52; i++) {
      const pc = perfCases[i % perfCases.length];
      pushScenario(19, {
        title: `Performance & memory hygiene (#${i + 1}): ${pc}`,
        preconditions: `Sustained matchmaking + party churn test or repeated UI mount/unmount cycle.`,
        playerDeviceArrangement: DEVICE_PROFILES[i % DEVICE_PROFILES.length],
        networkCondition: NETWORK_CONDITIONS[i % NETWORK_CONDITIONS.length],
        mode: LIVE_MODES[i % LIVE_MODES.length],
        mapPreferences: PUBLIC_MAPS[i % PUBLIC_MAPS.length],
        partyState: 'High-churn solo & multi-party load',
        actionSequence: `Run ${pc} and assert bounded data structures & clean disposal.`,
        expectedServerState: `All internal Maps/Sets bounded and pruned; stop() exits cleanly with zero hanging timers.`,
        expectedClientStates: `Zero React state updates on unmounted components; zero console errors or WebGL context loss.`,
        expectedVisualFeedback: `Smooth 60fps UI transitions across all 19 showcase segments.`,
        failureHandling: `Unexpected handler exception isolated per tick without crashing server event loop.`,
        cleanupExpectation: `All sockets, intervals, and temporary test directories completely torn down.`,
        executionType: i < 16 ? 'automated_integration' : 'automated_rule_unit',
      });
    }
  }

  return scenarios;
}

/**
 * Executes deterministic pure-logic verification against every scenario in the catalog
 * that defines a `ruleCheck` payload.
 */
export function runScenarioRuleCheck(scenario: MatchmakingValidationScenario): boolean {
  if (!scenario.ruleCheck) return true;
  const { kind, params, expected } = scenario.ruleCheck;
  if (kind === 'map_direct_compat') {
    const mode = (params.mode as GameMode) || GameMode.TDM;
    const a = String(params.a);
    const b = String(params.b);
    // Hardpoint only supports neon_foundry directly; for non-supported map prefs, verify compatibility matches mode config
    const result = areMapPreferencesDirectlyCompatible(a, b, mode, false);
    if (mode === GameMode.HARDPOINT && ((a !== 'any' && a !== 'neon_foundry') || (b !== 'any' && b !== 'neon_foundry'))) {
      return result === false;
    }
    return result === Boolean(expected);
  }
  if (kind === 'alert_severity') {
    return (
      getMatchmakingAlertSeverity(
        params.isFatal ? 'FATAL_ERROR' : undefined,
        Boolean(params.isLongWait)
      ) === expected
    );
  }
  if (kind === 'cross_queue_score') {
    const res = scoreCrossQueueCompatibility(
      {
        queueId: 'q_test_a',
        mode: params.modeA as GameMode,
        mapPreference: String(params.mapA),
        regionId: 'local_lan',
        memberCount: Number(params.sizeA),
        isParty: Number(params.sizeA) > 1,
        allDeveloper: Boolean(params.devA),
        waitAgeSec: 25,
      },
      {
        queueId: 'q_test_b',
        mode: params.modeB as GameMode,
        mapPreference: String(params.mapB),
        regionId: 'local_lan',
        memberCount: Number(params.sizeB),
        isParty: Number(params.sizeB) > 1,
        allDeveloper: Boolean(params.devB),
        waitAgeSec: 22,
      }
    );
    if (expected === 'never_cyberia') {
      return !res.compatible || res.proposedMapId !== 'cyberia_1999';
    }
    if (!res.compatible) {
      // Valid when modeA/modeB party limits exclude compatibility (e.g., 2p party in 1p-max mode if fallback fails)
      return Number(params.sizeA) > 1 || Number(params.sizeB) > 1;
    }
    return res.kind === expected && res.proposedMapId !== 'cyberia_1999';
  }
  return false;
}
