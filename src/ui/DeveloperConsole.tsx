import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { ALL_WEAPONS_LIST } from '../../shared/weapons';
import { GAME_MODE_CATALOG } from '../../shared/constants';
import type { MatchmakingDiagnosticsSnapshot } from '../../shared/matchmaking';
import {
  SOCKET_EVENTS,
  type OwnerDirectoryUserDto,
} from '../../shared/protocol';
import { AudioManager } from '../core/AudioManager';
import { apiUrl, SOCKET_BASE_URL } from '../networking/apiConfig';
import {
  COSMETIC_CATALOG,
  MARKETPLACE_SUPPLY_BUNDLES,
} from '../progression/ProgressionManager';
import { RecipientResolver } from './RecipientResolver';
import { DeveloperEconomyStudio } from './DeveloperEconomyStudio';

interface DeveloperConsoleProps {
  isOpen: boolean;
  sessionToken: string;
  onClose: () => void;
  onRequestDeveloperLogin: () => void;
}

type DevTabId =
  | 'overview'
  | 'users'
  | 'roles'
  | 'wallets'
  | 'marketplace'
  | 'campaigns'
  | 'gifts'
  | 'gift_requests'
  | 'reports'
  | 'chat'
  | 'announcements'
  | 'catalogue'
  | 'pages_101'
  | 'creator_studio'
  | 'errors'
  | 'audit'
  | 'matchmaking';

type CreatorPageId =
  | 'creator_overview'
  | 'redeem_generator'
  | 'campaign_creator'
  | 'gift_creator'
  | 'reward_catalogue'
  | 'campaign_history'
  | 'claim_analytics'
  | 'my_activity';

export interface CommandCenterPageEntry {
  pageNumber: number;
  categoryCode: string;
  categoryTitle: string;
  title: string;
  routeSlug: string;
  linkedTab: DevTabId;
  summary: string;
}

export const OWNER_COMMAND_CENTER_101_PAGES: CommandCenterPageEntry[] = [
  // Category A — Executive & Live Operations (1–8)
  { pageNumber: 1, categoryCode: 'A', categoryTitle: 'Executive & Live Operations', title: 'Executive Command Overview', routeSlug: 'executive-overview', linkedTab: 'overview', summary: 'Real-time platform KPIs, online operatives, active rooms, and economy pulse.' },
  { pageNumber: 2, categoryCode: 'A', categoryTitle: 'Executive & Live Operations', title: 'Live Player Presence Monitor', routeSlug: 'live-presence', linkedTab: 'overview', summary: 'Active player sessions, room distribution, and region latency.' },
  { pageNumber: 3, categoryCode: 'A', categoryTitle: 'Executive & Live Operations', title: 'Active Multiplayer Rooms Inspector', routeSlug: 'active-rooms', linkedTab: 'overview', summary: 'Live match lobbies, custom rules, host callsigns, and room join codes.' },
  { pageNumber: 4, categoryCode: 'A', categoryTitle: 'Executive & Live Operations', title: 'Server Health & Tick Telemetry', routeSlug: 'server-telemetry', linkedTab: 'overview', summary: 'Authoritative 30Hz physics loop, snapshot rate, and memory footprint.' },
  { pageNumber: 5, categoryCode: 'A', categoryTitle: 'Executive & Live Operations', title: 'Global Emergency Broadcast Control', routeSlug: 'emergency-broadcast', linkedTab: 'announcements', summary: 'Instant priority dispatches to all connected lobby clients.' },
  { pageNumber: 6, categoryCode: 'A', categoryTitle: 'Executive & Live Operations', title: 'Platform Feature Flags & Kill-Switches', routeSlug: 'feature-flags', linkedTab: 'overview', summary: 'Toggle live matchmaking, redeem claims, or marketplace checkout.' },
  { pageNumber: 7, categoryCode: 'A', categoryTitle: 'Executive & Live Operations', title: 'Daily Operational Digest', routeSlug: 'daily-digest', linkedTab: 'overview', summary: '24-hour signup velocity, match completions, and support queue delta.' },
  { pageNumber: 8, categoryCode: 'A', categoryTitle: 'Executive & Live Operations', title: 'Owner Session & Authority Status', routeSlug: 'owner-authority', linkedTab: 'overview', summary: 'Verified Owner session state for Sufiyan (Developer).' },

  // Category B — Player Accounts & Identity (9–18)
  { pageNumber: 9, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Master Operative Directory', routeSlug: 'user-directory', linkedTab: 'users', summary: 'Searchable registry of all registered, guest, creator, and owner accounts.' },
  { pageNumber: 10, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Operative Profile Deep Inspector', routeSlug: 'profile-inspector', linkedTab: 'users', summary: 'Inspect career stats, loadouts S1–S4, inventory, and wallet history.' },
  { pageNumber: 11, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Guest-to-Permanent Conversion Tracker', routeSlug: 'guest-migrations', linkedTab: 'users', summary: 'Audit guest sessions upgraded to permanent cloud accounts.' },
  { pageNumber: 12, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Callsign Reservation & Rename Control', routeSlug: 'callsign-control', linkedTab: 'users', summary: 'Force-rename inappropriate callsigns and enforce reserved Developer identity.' },
  { pageNumber: 13, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Email Verification & Security Status', routeSlug: 'email-verification', linkedTab: 'users', summary: 'Review email verification status and manual verification overrides.' },
  { pageNumber: 14, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Password Recovery & Reset Audit', routeSlug: 'password-recovery', linkedTab: 'users', summary: 'Monitor rate-limited password recovery requests and single-use tokens.' },
  { pageNumber: 15, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Active Device Sessions & Revocation', routeSlug: 'device-sessions', linkedTab: 'users', summary: 'Inspect active bearer tokens and force-revoke compromised sessions.' },
  { pageNumber: 16, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Account Suspension & Ban Registry', routeSlug: 'ban-registry', linkedTab: 'users', summary: 'Manage temporary suspensions, permanent bans, and appeals.' },
  { pageNumber: 17, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Progression & Level 20x Curve Monitor', routeSlug: 'progression-monitor', linkedTab: 'users', summary: 'Track v2 XP curve progression (10,000 XP/level) across operatives.' },
  { pageNumber: 18, categoryCode: 'B', categoryTitle: 'Player Accounts & Identity', title: 'Account Data Export & Compliance', routeSlug: 'account-exports', linkedTab: 'users', summary: 'Generate structured JSON snapshots of operative records.' },

  // Category C — Five-Tier Permissions & Creator Management (19–26)
  { pageNumber: 19, categoryCode: 'C', categoryTitle: 'Permissions & Staff Roles', title: 'Five-Tier Access Matrix Control', routeSlug: 'tier-matrix', linkedTab: 'roles', summary: 'Assign Standard, Free Access, Unlimited Wallet, Creator, or Owner tiers.' },
  { pageNumber: 20, categoryCode: 'C', categoryTitle: 'Permissions & Staff Roles', title: 'Free Access Member Entitlements', routeSlug: 'free-access-members', linkedTab: 'roles', summary: 'Manage Tier 2 operatives eligible for 0-cost Marketplace item claims.' },
  { pageNumber: 21, categoryCode: 'C', categoryTitle: 'Permissions & Staff Roles', title: 'Unlimited Wallet Member Registry', routeSlug: 'unlimited-wallet-members', linkedTab: 'roles', summary: 'Manage Tier 3 operatives with server-verified unlimitedWallet flag.' },
  { pageNumber: 22, categoryCode: 'C', categoryTitle: 'Permissions & Staff Roles', title: 'Creator Roster & Appointments', routeSlug: 'creator-roster', linkedTab: 'roles', summary: 'Appoint trusted friends to Level 4 Creator status with time-bound expiry.' },
  { pageNumber: 23, categoryCode: 'C', categoryTitle: 'Permissions & Staff Roles', title: 'Creator Quota & Rate-Limit Policy', routeSlug: 'creator-quotas', linkedTab: 'roles', summary: 'Configure daily campaign caps, max claims, and per-code coin/diamond limits.' },
  { pageNumber: 24, categoryCode: 'C', categoryTitle: 'Permissions & Staff Roles', title: 'Granular Custom Permission Overrides', routeSlug: 'custom-permissions', linkedTab: 'roles', summary: 'Toggle per-account overrides on top of base tier capabilities.' },
  { pageNumber: 25, categoryCode: 'C', categoryTitle: 'Permissions & Staff Roles', title: 'Time-Bound Role Expiration Scheduler', routeSlug: 'role-expirations', linkedTab: 'roles', summary: 'Track 7d, 30d, 90d, and custom role expirations.' },
  { pageNumber: 26, categoryCode: 'C', categoryTitle: 'Permissions & Staff Roles', title: 'Creator Studio Live Preview', routeSlug: 'creator-studio-preview', linkedTab: 'creator_studio', summary: 'Inspect the 8-page Creator Studio workspace as seen by Level 4 Creators.' },

  // Category D — Economy, Wallets & Ledger (27–36)
  { pageNumber: 27, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'Central Treasury & Circulation Overview', routeSlug: 'treasury-overview', linkedTab: 'wallets', summary: 'Total N-Coins and Diamonds in circulation across all player wallets.' },
  { pageNumber: 28, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'Direct Wallet Grant & Deduction Tool', routeSlug: 'wallet-grants', linkedTab: 'wallets', summary: 'Credit or debit N-Coins and Diamonds with mandatory audit reason.' },
  { pageNumber: 29, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'Immutable Wallet Transaction Ledger', routeSlug: 'wallet-ledger', linkedTab: 'wallets', summary: 'Append-only ledger of purchases, match rewards, and admin grants.' },
  { pageNumber: 30, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'Marketplace Pricing & Discount Matrix', routeSlug: 'marketplace-pricing', linkedTab: 'wallets', summary: 'Inspect cosmetic and bundle pricing across rarity tiers.' },
  { pageNumber: 31, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'Free-Access Eligible Item Designation', routeSlug: 'free-access-items', linkedTab: 'wallets', summary: 'Designate which Marketplace cosmetics are claimable at 0 cost by Tier 2.' },
  { pageNumber: 32, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'Supply Bundle & Crate Configuration', routeSlug: 'supply-bundles', linkedTab: 'wallets', summary: 'Review multi-item supply bundles and drop tables.' },
  { pageNumber: 33, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'Match Reward & Victory Payout Tuning', routeSlug: 'match-payouts', linkedTab: 'wallets', summary: 'Server-authoritative coin and XP payout multipliers per game mode.' },
  { pageNumber: 34, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'Level-Up Milestone Reward Table', routeSlug: 'level-milestones', linkedTab: 'wallets', summary: 'Non-duplicate milestone rewards granted on authoritative level-ups.' },
  { pageNumber: 35, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'High-Value Transaction Anomaly Detector', routeSlug: 'economy-anomalies', linkedTab: 'wallets', summary: 'Monitor rapid redemptions or unusual currency velocity.' },
  { pageNumber: 36, categoryCode: 'D', categoryTitle: 'Economy & Wallet Ledger', title: 'Player Inventory & Ownership Inspector', routeSlug: 'inventory-inspector', linkedTab: 'users', summary: 'Verify owned weapons, Ultra skins, and operator suits per operative.' },

  // Category E — Redeem Codes, Gifts & Campaigns (37–46)
  { pageNumber: 37, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: '6-Digit Promotional Code Generator', routeSlug: 'promo-code-generator', linkedTab: 'campaigns', summary: 'Generate 6-digit numeric redeem codes with max claim limits.' },
  { pageNumber: 38, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: 'Active Redeem Campaigns Manager', routeSlug: 'active-campaigns', linkedTab: 'campaigns', summary: 'Enable, pause, or inspect claim progress on active campaigns.' },
  { pageNumber: 39, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: 'Redeem Claim History & Redemptions', routeSlug: 'claim-history', linkedTab: 'campaigns', summary: 'Per-code redemption log showing claiming operatives and timestamps.' },
  { pageNumber: 40, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: 'Personalized Gift Studio (From Sufiyan)', routeSlug: 'personalized-gift-studio', linkedTab: 'gifts', summary: 'Send direct animated gifts with custom messages to any operative.' },
  { pageNumber: 41, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: 'Sent Gifts & Delivery Status Tracker', routeSlug: 'sent-gifts-tracker', linkedTab: 'gifts', summary: 'Track pending vs. claimed personalized gifts and 5-second reveal playback.' },
  { pageNumber: 42, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: 'Player Gift Request Inbox', routeSlug: 'gift-request-inbox', linkedTab: 'gift_requests', summary: 'Review player gift requests and Approve, Decline, or Grant Alternative.' },
  { pageNumber: 43, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: 'Approved Gift Fulfilment Log', routeSlug: 'gift-fulfilment-log', linkedTab: 'gift_requests', summary: 'Historical log of fulfilled player gift requests and attached notes.' },
  { pageNumber: 44, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: 'First-50 Rapid Drop Event Launcher', routeSlug: 'first-50-drops', linkedTab: 'campaigns', summary: 'Launch limited-quantity 50-claim community drop codes.' },
  { pageNumber: 45, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: 'Creator-Generated Campaign Audit', routeSlug: 'creator-campaigns-audit', linkedTab: 'campaigns', summary: 'Review campaigns and gifts created by Level 4 Creators.' },
  { pageNumber: 46, categoryCode: 'E', categoryTitle: 'Redeem Codes & Personalized Gifts', title: 'Anti-Bruteforce Redeem Rate Limiter', routeSlug: 'redeem-rate-limits', linkedTab: 'campaigns', summary: 'Monitor failed 6-digit code attempts and rate-limit lockouts.' },

  // Category F — Weapons, Gunsmith & Ultra Skins (47–56)
  { pageNumber: 47, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: '92-Weapon Master Arsenal Registry', routeSlug: 'weapons-registry', linkedTab: 'catalogue', summary: 'Complete specification table for all 92 registered firearms and melee.' },
  { pageNumber: 48, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: '92 Ultra-Legendary Cosmetics Binding Map', routeSlug: 'ultra-skins-registry', linkedTab: 'catalogue', summary: 'Verify strict 1:1 targetWeaponId binding for all 92 Ultra Legendary skins.' },
  { pageNumber: 49, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: '7 Operator Suits & Rig Hierarchy', routeSlug: 'operator-suits-registry', linkedTab: 'catalogue', summary: 'Inspect the 7 articulated tactical operator suits and material palettes.' },
  { pageNumber: 50, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: 'Gunsmith Optics & Reticle Calibration', routeSlug: 'gunsmith-optics', linkedTab: 'catalogue', summary: 'ADS sight alignment and procedural optic magnification profiles.' },
  { pageNumber: 51, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: 'Ballistics, TTK & Recoil Curves', routeSlug: 'ballistics-ttk', linkedTab: 'catalogue', summary: 'Damage falloff, fire rate, and recoil bloom telemetry across categories.' },
  { pageNumber: 52, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: 'Two-Handed IK Grip & Shoulder Alignment', routeSlug: 'weapon-ik-grips', linkedTab: 'catalogue', summary: 'Right-hand pistol grip and left-hand foregrip contact coordinates.' },
  { pageNumber: 53, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: 'Loadout Slots S1–S4 Default Presets', routeSlug: 'loadout-presets', linkedTab: 'catalogue', summary: 'Default tactical presets for Loadout Slots S1, S2, S3, and S4.' },
  { pageNumber: 54, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: 'Cosmetic Rarity & Shader Pipeline', routeSlug: 'shader-pipeline', linkedTab: 'catalogue', summary: 'Procedural metallic, emissive, and reactive skin parameters.' },
  { pageNumber: 55, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: 'Weapon Audio & Muzzle Flash Profiles', routeSlug: 'weapon-audio-fx', linkedTab: 'catalogue', summary: 'Synthesized gunshot acoustics and tracer particle pools.' },
  { pageNumber: 56, categoryCode: 'F', categoryTitle: 'Weapons & Cosmetics Registry', title: 'Armory Preview Camera Framing', routeSlug: 'armory-camera', linkedTab: 'catalogue', summary: '3D showroom lighting and camera framing bounds.' },

  // Category G — Combat Maps, Modes & Physics (57–64)
  { pageNumber: 57, categoryCode: 'G', categoryTitle: 'Maps, Modes & Physics', title: '4 Combat Arenas Geometry & Colliders', routeSlug: 'combat-maps', linkedTab: 'catalogue', summary: 'Neon Foundry, Dustline Outpost, Skyport Terminal, and Neo-Cyberia 1999.' },
  { pageNumber: 58, categoryCode: 'G', categoryTitle: 'Maps, Modes & Physics', title: 'Ramp & Stair Walkability Verification', routeSlug: 'ramp-verification', linkedTab: 'catalogue', summary: 'Automated physics step-up and headroom clearance across all 4 maps.' },
  { pageNumber: 59, categoryCode: 'G', categoryTitle: 'Maps, Modes & Physics', title: '7 Game Modes Rule Matrix', routeSlug: 'game-modes-matrix', linkedTab: 'catalogue', summary: 'Training, FFA, TDM, Gun Game, Hardpoint, Custom Match, and Practice Bots.' },
  { pageNumber: 60, categoryCode: 'G', categoryTitle: 'Maps, Modes & Physics', title: 'Spawn Point Safety & Line-of-Sight', routeSlug: 'spawn-safety', linkedTab: 'catalogue', summary: 'Team Alpha, Team Omega, and FFA spawn pool distribution.' },
  { pageNumber: 61, categoryCode: 'G', categoryTitle: 'Maps, Modes & Physics', title: 'Hardpoint Rotation & Zone Bounds', routeSlug: 'hardpoint-zones', linkedTab: 'catalogue', summary: 'Capture zone coordinates and rotation timers per arena.' },
  { pageNumber: 62, categoryCode: 'G', categoryTitle: 'Maps, Modes & Physics', title: 'Gun Game 20-Tier Weapon Ladder', routeSlug: 'gun-game-ladder', linkedTab: 'catalogue', summary: 'Ordered weapon progression sequence for Gun Game mode.' },
  { pageNumber: 63, categoryCode: 'G', categoryTitle: 'Maps, Modes & Physics', title: 'Bot AI Archetypes & Difficulty Tuning', routeSlug: 'bot-ai-tuning', linkedTab: 'catalogue', summary: 'Stationary, Strafer, Charger, and Flanker tactical bot parameters.' },
  { pageNumber: 64, categoryCode: 'G', categoryTitle: 'Maps, Modes & Physics', title: 'Custom Match Ruleset Validator', routeSlug: 'custom-match-validator', linkedTab: 'catalogue', summary: 'Gravity, speed, health, and weapon restriction bounds.' },

  // Category H — Social, Friends, Chat & Parties (65–72)
  { pageNumber: 65, categoryCode: 'H', categoryTitle: 'Social, Chat & Party Systems', title: 'Global Chat Live Moderation Feed', routeSlug: 'global-chat-mod', linkedTab: 'chat', summary: 'Real-time lobby chat stream with one-click message deletion.' },
  { pageNumber: 66, categoryCode: 'H', categoryTitle: 'Social, Chat & Party Systems', title: 'Operative Mute & Chat Restrictions', routeSlug: 'chat-mutes', linkedTab: 'users', summary: 'Apply or lift global and private chat mutes on disruptive accounts.' },
  { pageNumber: 67, categoryCode: 'H', categoryTitle: 'Social, Chat & Party Systems', title: '6-Digit Party & Squad Lobby Monitor', routeSlug: 'party-monitor', linkedTab: 'overview', summary: 'Active 6-digit squad rooms, host reassignment, and ready states.' },
  { pageNumber: 68, categoryCode: 'H', categoryTitle: 'Social, Chat & Party Systems', title: 'Friend Graph & Relationship Integrity', routeSlug: 'friend-graph', linkedTab: 'users', summary: 'Friend requests, accepted friendships, and blocklists.' },
  { pageNumber: 69, categoryCode: 'H', categoryTitle: 'Social, Chat & Party Systems', title: 'Private Whisper Abuse Escalations', routeSlug: 'whisper-escalations', linkedTab: 'reports', summary: 'Investigate reported direct messages while preserving privacy.' },
  { pageNumber: 70, categoryCode: 'H', categoryTitle: 'Social, Chat & Party Systems', title: 'Profanity & Spam Filter Rules', routeSlug: 'chat-filters', linkedTab: 'chat', summary: 'Automated rate-limiting and payload sanitization rules.' },
  { pageNumber: 71, categoryCode: 'H', categoryTitle: 'Social, Chat & Party Systems', title: 'LAN & Public Room Discovery Health', routeSlug: 'room-discovery', linkedTab: 'overview', summary: 'Socket.IO room broadcast and quick-join synchronization.' },
  { pageNumber: 72, categoryCode: 'H', categoryTitle: 'Social, Chat & Party Systems', title: 'Social Presence & Status Broadcasts', routeSlug: 'social-presence', linkedTab: 'overview', summary: 'Online, In-Lobby, and In-Match status synchronization.' },

  // Category I — Player Support, Reports & Help Centre (73–80)
  { pageNumber: 73, categoryCode: 'I', categoryTitle: 'Player Support & Reports', title: 'Incident & Cheating Report Queue', routeSlug: 'incident-reports', linkedTab: 'reports', summary: 'Triage player reports by priority: Low, Normal, High, Critical.' },
  { pageNumber: 74, categoryCode: 'I', categoryTitle: 'Player Support & Reports', title: 'Technical Support & Account Tickets', routeSlug: 'support-tickets', linkedTab: 'reports', summary: 'Resolve login, cloud sync, or marketplace support inquiries.' },
  { pageNumber: 75, categoryCode: 'I', categoryTitle: 'Player Support & Reports', title: 'Public Resolution Note Publisher', routeSlug: 'resolution-notes', linkedTab: 'reports', summary: 'Send official command responses directly to the reporting player.' },
  { pageNumber: 76, categoryCode: 'I', categoryTitle: 'Player Support & Reports', title: 'Internal Investigation Notes Vault', routeSlug: 'internal-notes', linkedTab: 'reports', summary: 'Private staff-only annotations attached to player reports.' },
  { pageNumber: 77, categoryCode: 'I', categoryTitle: 'Player Support & Reports', title: 'Harassment & Toxicity Enforcement', routeSlug: 'toxicity-enforcement', linkedTab: 'reports', summary: 'Cross-reference chat logs and apply immediate mutes or suspensions.' },
  { pageNumber: 78, categoryCode: 'I', categoryTitle: 'Player Support & Reports', title: 'Exploit & Map Bug Triage Board', routeSlug: 'bug-triage', linkedTab: 'reports', summary: 'Track reported geometry or weapon issues to resolution.' },
  { pageNumber: 79, categoryCode: 'I', categoryTitle: 'Player Support & Reports', title: 'Player Help Centre FAQ & Guides', routeSlug: 'help-centre-guides', linkedTab: 'announcements', summary: 'Manage self-service player documentation and troubleshooting.' },
  { pageNumber: 80, categoryCode: 'I', categoryTitle: 'Player Support & Reports', title: 'Support SLA & Resolution Metrics', routeSlug: 'support-metrics', linkedTab: 'reports', summary: 'Open vs. resolved ticket ratios and response turnaround.' },

  // Category J — News, Announcements & Live Events (81–86)
  { pageNumber: 81, categoryCode: 'J', categoryTitle: 'Announcements & Live Events', title: 'Official News & Patch Notes Publisher', routeSlug: 'news-publisher', linkedTab: 'announcements', summary: 'Publish pinned dispatches, patch notes, and security advisories.' },
  { pageNumber: 82, categoryCode: 'J', categoryTitle: 'Announcements & Live Events', title: 'Pinned Lobby Banner Configuration', routeSlug: 'pinned-banners', linkedTab: 'announcements', summary: 'Manage top-priority headlines displayed in the Player News Center.' },
  { pageNumber: 83, categoryCode: 'J', categoryTitle: 'Announcements & Live Events', title: 'Seasonal Event & Double-XP Scheduler', routeSlug: 'event-scheduler', linkedTab: 'announcements', summary: 'Coordinate community events and promotional drops.' },
  { pageNumber: 84, categoryCode: 'J', categoryTitle: 'Announcements & Live Events', title: 'Maintenance Window Advisory Control', routeSlug: 'maintenance-advisories', linkedTab: 'announcements', summary: 'Notify players ahead of scheduled server deployments.' },
  { pageNumber: 85, categoryCode: 'J', categoryTitle: 'Announcements & Live Events', title: 'Promotional Drop Announcements', routeSlug: 'promo-announcements', linkedTab: 'announcements', summary: 'Announce new 6-digit redeem campaigns to the community.' },
  { pageNumber: 86, categoryCode: 'J', categoryTitle: 'Announcements & Live Events', title: 'Announcement Archive & Revision History', routeSlug: 'announcement-archive', linkedTab: 'announcements', summary: 'Review or remove historical dispatches.' },

  // Category K — UI/UX, Animations & Responsive Calibration (87–91)
  { pageNumber: 87, categoryCode: 'K', categoryTitle: 'Animations & Responsive UX', title: 'Cinematic Animation Sequence Monitor', routeSlug: 'animation-sequences', linkedTab: 'catalogue', summary: 'Verify Startup, Welcome, Level-Up, Gift Reveal, and Owner Command animations.' },
  { pageNumber: 88, categoryCode: 'K', categoryTitle: 'Animations & Responsive UX', title: 'Desktop & Mobile Landscape Viewport Matrix', routeSlug: 'viewport-matrix', linkedTab: 'catalogue', summary: '1920×1080, 1440×900, 1366×768, 844×390, 915×412, and 932×430 calibration.' },
  { pageNumber: 89, categoryCode: 'K', categoryTitle: 'Animations & Responsive UX', title: 'Touch HUD & Gyroscope Calibration', routeSlug: 'touch-hud-calibration', linkedTab: 'catalogue', summary: 'Mobile landscape touch target bounds and safe-area insets.' },
  { pageNumber: 90, categoryCode: 'K', categoryTitle: 'Animations & Responsive UX', title: 'Reduced-Motion & Accessibility Compliance', routeSlug: 'accessibility-compliance', linkedTab: 'catalogue', summary: 'Instant animation skip controls and high-contrast readability.' },
  { pageNumber: 91, categoryCode: 'K', categoryTitle: 'Animations & Responsive UX', title: 'Audio Synthesizer & Cue Gain Staging', routeSlug: 'audio-gain-staging', linkedTab: 'catalogue', summary: 'UI click, confirm, level-up fanfare, and combat SFX balance.' },

  // Category L — Diagnostics, Performance & Error Telemetry (92–96)
  { pageNumber: 92, categoryCode: 'L', categoryTitle: 'Diagnostics & Error Telemetry', title: 'Structured Runtime Error Monitor', routeSlug: 'runtime-errors', linkedTab: 'errors', summary: 'Inspect server and client exceptions with occurrence counters.' },
  { pageNumber: 93, categoryCode: 'L', categoryTitle: 'Diagnostics & Error Telemetry', title: 'WebGL & Three.js Resource Disposal Audit', routeSlug: 'webgl-disposal', linkedTab: 'errors', summary: 'Ensure single-active-preview discipline and zero GPU memory leaks.' },
  { pageNumber: 94, categoryCode: 'L', categoryTitle: 'Diagnostics & Error Telemetry', title: 'Socket.IO Reconnection & Snapshot Resilience', routeSlug: 'socket-resilience', linkedTab: 'errors', summary: 'Monitor packet validation, room restoration, and disconnect recovery.' },
  { pageNumber: 95, categoryCode: 'L', categoryTitle: 'Diagnostics & Error Telemetry', title: 'Persistence & Atomic Store Checkpoints', routeSlug: 'persistence-checkpoints', linkedTab: 'errors', summary: 'Verify JSON datastore integrity and schema version v2.' },
  { pageNumber: 96, categoryCode: 'L', categoryTitle: 'Diagnostics & Error Telemetry', title: 'Automated Test Suite Status Board', routeSlug: 'test-suite-status', linkedTab: 'errors', summary: '92 weapons, 92 Ultra skins, ramps, sights, network, and admin tests.' },

  // Category M — Security, Compliance & Immutable Audit Logs (97–101)
  { pageNumber: 97, categoryCode: 'M', categoryTitle: 'Security & Audit Logs', title: 'Append-Only Administrative Audit Log', routeSlug: 'admin-audit-log', linkedTab: 'audit', summary: 'Every Owner and Creator action recorded with actor, target, and timestamp.' },
  { pageNumber: 98, categoryCode: 'M', categoryTitle: 'Security & Audit Logs', title: 'Owner Identity Lock (Sufiyan / Developer)', routeSlug: 'owner-identity-lock', linkedTab: 'audit', summary: 'Strict email + verified session enforcement for sufiyanmemon02072011@gmail.com.' },
  { pageNumber: 99, categoryCode: 'M', categoryTitle: 'Security & Audit Logs', title: 'Authentication Rate-Limit & Brute-Force Shield', routeSlug: 'auth-rate-shield', linkedTab: 'audit', summary: 'Scrypt password hashing and IP/identifier login attempt throttling.' },
  { pageNumber: 100, categoryCode: 'M', categoryTitle: 'Security & Audit Logs', title: 'Zero-Trust Payload & Price Authority Guard', routeSlug: 'zero-trust-guard', linkedTab: 'audit', summary: 'Server-authoritative validation rejecting client-supplied prices or roles.' },
  { pageNumber: 101, categoryCode: 'M', categoryTitle: 'Security & Audit Logs', title: 'Platform Security Constitution & Sign-Off', routeSlug: 'security-constitution', linkedTab: 'audit', summary: 'Complete architectural verification of Operation Zero Ultimate Evolution.' },
];

const CREATOR_STUDIO_8_PAGES: Array<{
  id: CreatorPageId;
  num: number;
  label: string;
  desc: string;
}> = [
  { id: 'creator_overview', num: 1, label: '1. Creator Overview', desc: 'Your Creator tier status, daily quotas, and active campaign metrics.' },
  { id: 'redeem_generator', num: 2, label: '2. Redeem Code Generator', desc: 'Generate 6-digit promotional codes within Owner-approved reward caps.' },
  { id: 'campaign_creator', num: 3, label: '3. Reward Campaign Creator', desc: 'Launch community drop campaigns for up to 250 players.' },
  { id: 'gift_creator', num: 4, label: '4. Personalized Gift Creator', desc: 'Send direct animated reward packages to players with a custom note.' },
  { id: 'reward_catalogue', num: 5, label: '5. Reward Catalogue', desc: 'Browse all 92 weapons, 92 Ultra skins, and 7 operator suits unlocked on your account.' },
  { id: 'campaign_history', num: 6, label: '6. Campaign History', desc: 'Inspect all promotional campaigns you have created.' },
  { id: 'claim_analytics', num: 7, label: '7. Claim Analytics', desc: 'Track redemption velocity and remaining claims across your codes.' },
  { id: 'my_activity', num: 8, label: '8. My Activity', desc: 'Your Creator Studio audit trail and sent gift log.' },
];

export const DeveloperConsole: React.FC<DeveloperConsoleProps> = ({
  isOpen,
  sessionToken,
  onClose,
  onRequestDeveloperLogin,
}) => {
  const [activeTab, setActiveTab] = useState<DevTabId>('overview');
  const [creatorPage, setCreatorPage] = useState<CreatorPageId>('creator_overview');
  const [selectedPageNum, setSelectedPageNum] = useState<number>(1);
  const [pageSearchQuery, setPageSearchQuery] = useState<string>('');
  const [pageCategoryFilter, setPageCategoryFilter] = useState<string>('ALL');

  const [loading, setLoading] = useState<boolean>(false);
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [accessRole, setAccessRole] = useState<'owner' | 'creator' | 'none'>('none');
  const [dashboard, setDashboard] = useState<any | null>(null);
  const [creatorDashboard, setCreatorDashboard] = useState<any | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [mmDiagnostics, setMmDiagnostics] = useState<MatchmakingDiagnosticsSnapshot | null>(null);
  const [mmDiagLoading, setMmDiagLoading] = useState<boolean>(false);
  const [mmDiagError, setMmDiagError] = useState<string | null>(null);

  const loadMatchmakingDiagnostics = useCallback(async () => {
    if (!sessionToken) return;
    setMmDiagLoading(true);
    setMmDiagError(null);
    try {
      const resp = await fetch(apiUrl('/api/developer/matchmaking/diagnostics'), {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      const data = await resp.json().catch(() => null);
      if (!resp.ok || !data?.ok) {
        setMmDiagError(data?.error || `Diagnostics request failed (${resp.status})`);
      } else {
        setMmDiagnostics(data.diagnostics as MatchmakingDiagnosticsSnapshot);
      }
    } catch (err: any) {
      setMmDiagError(err?.message || 'Unable to load matchmaking diagnostics.');
    } finally {
      setMmDiagLoading(false);
    }
  }, [sessionToken]);

  useEffect(() => {
    if (isOpen && authorized && accessRole === 'owner' && activeTab === 'matchmaking') {
      void loadMatchmakingDiagnostics();
    }
  }, [isOpen, authorized, accessRole, activeTab, loadMatchmakingDiagnostics]);

  // Once-per-session Owner Welcome Animation ("WELCOME BACK, SUFIYAN")
  const [showOwnerWelcomeAnim, setShowOwnerWelcomeAnim] = useState<boolean>(false);

  // Live Socket.IO Owner Directory Sync
  const [liveSyncConnected, setLiveSyncConnected] = useState<boolean>(false);
  const [lastLiveSyncLabel, setLastLiveSyncLabel] = useState<string>('');
  const [sidebarFilter, setSidebarFilter] = useState<string>('');
  const ownerSocketRef = useRef<Socket | null>(null);

  // Server-driven paginated Users Directory & Moderation
  const [userSearch, setUserSearch] = useState('');
  const [dirUsers, setDirUsers] = useState<OwnerDirectoryUserDto[]>([]);
  const [dirLoading, setDirLoading] = useState<boolean>(false);
  const [dirError, setDirError] = useState<string | null>(null);
  const [dirPage, setDirPage] = useState<number>(1);
  const [dirTotal, setDirTotal] = useState<number>(0);
  const [dirTotalPages, setDirTotalPages] = useState<number>(1);
  const [dirAccountFilter, setDirAccountFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [dirTierFilter, setDirTierFilter] = useState<string>('all');
  const [dirStatusFilter, setDirStatusFilter] = useState<string>('all');
  const [dirSortBy, setDirSortBy] = useState<'lastActive' | 'createdAt' | 'username' | 'level'>('lastActive');
  const [selectedUser, setSelectedUser] = useState<OwnerDirectoryUserDto | null>(null);
  const [modReason, setModReason] = useState('Administrative review by Owner');
  const [modAction, setModAction] = useState<
    | 'ban'
    | 'unban'
    | 'suspend_24h'
    | 'mute_24h'
    | 'unmute'
    | 'force_rename'
    | 'reset_progression'
    | 'revoke_sessions'
    | 'unlock_all_items'
    | 'verify_email'
  >('unlock_all_items');
  const [modNewUsername, setModNewUsername] = useState('');

  // 5-Tier Role Assignment & Granular Entitlements state (Direct Recipient Resolver)
  const [roleResolvedRecipient, setRoleResolvedRecipient] = useState<OwnerDirectoryUserDto | null>(null);
  const [roleTargetPlayerId, setRoleTargetPlayerId] = useState('');
  const [roleTier, setRoleTier] = useState<'standard' | 'free_access' | 'unlimited_wallet' | 'creator' | 'owner'>('creator');
  const [roleDuration, setRoleDuration] = useState<'permanent' | '24h' | '7d' | '30d' | '90d' | 'custom'>('permanent');
  const [roleCustomDays, setRoleCustomDays] = useState<number>(14);
  const [roleUnlimitedCoins, setRoleUnlimitedCoins] = useState<boolean>(true);
  const [roleUnlimitedDiamonds, setRoleUnlimitedDiamonds] = useState<boolean>(true);
  const [roleFullInventory, setRoleFullInventory] = useState<boolean>(true);
  const [roleReason, setRoleReason] = useState('Trusted operative privilege assignment by Sufiyan');

  // Wallet grant form (Direct Recipient Resolver)
  const [grantResolvedRecipient, setGrantResolvedRecipient] = useState<OwnerDirectoryUserDto | null>(null);
  const [grantPlayerId, setGrantPlayerId] = useState('');
  const [grantCoins, setGrantCoins] = useState<number>(5000);
  const [grantDiamonds, setGrantDiamonds] = useState<number>(250);
  const [grantReason, setGrantReason] = useState('Official Owner promotional grant');

  // Marketplace Price Control & Special Offer Campaign Builder state
  const [mpSearch, setMpSearch] = useState('');
  const [mpCategoryFilter, setMpCategoryFilter] = useState<'ALL' | 'character_skin' | 'weapon_skin' | 'ultra_legendary' | 'emblem' | 'banner' | 'bundle'>('ALL');
  const [selectedMpItemId, setSelectedMpItemId] = useState<string>('char_cyber_ronin_99');
  const [mpEditCoins, setMpEditCoins] = useState<number>(1800);
  const [mpEditDiamonds, setMpEditDiamonds] = useState<number>(700);
  const [mpEditMode, setMpEditMode] = useState<'both' | 'coins' | 'diamonds' | 'preview_only'>('both');
  const [mpEditAvailable, setMpEditAvailable] = useState<boolean>(true);

  const [offerTitle, setOfferTitle] = useState('NEO-CYBERIA FLASH SALE');
  const [offerSubtitle, setOfferSubtitle] = useState('OWNER SPECIAL OFFER');
  const [offerBadge, setOfferBadge] = useState('50% OFF LIMITED TIME');
  const [offerDesc, setOfferDesc] = useState('Special Owner-curated discount campaign on flagship Operator Suits and animated weapon skins.');
  const [offerTheme, setOfferTheme] = useState<'cyber_cyan' | 'crimson_overlord' | 'solar_gold' | 'emerald_matrix' | 'violet_mythic'>('cyber_cyan');
  const [offerDiscountPct, setOfferDiscountPct] = useState<number>(50);
  const [offerDuration, setOfferDuration] = useState<'permanent' | '24h' | '7d' | '30d' | 'custom'>('7d');
  const [offerCustomHours, setOfferCustomHours] = useState<number>(48);
  const [offerSelectedItems, setOfferSelectedItems] = useState<string[]>([
    'char_cyber_ronin',
    'wrap_aurora_synth',
  ]);

  // Campaign creation form (6-digit code, default 50 max claims)
  const [campName, setCampName] = useState('First 50 Operatives Drop');
  const [campDesc, setCampDesc] = useState('Special promotional reward from Sufiyan');
  const [campCustomCode, setCampCustomCode] = useState('');
  const [campCoins, setCampCoins] = useState<number>(2500);
  const [campDiamonds, setCampDiamonds] = useState<number>(150);
  const [campMaxClaims, setCampMaxClaims] = useState<number>(50);
  const [lastGeneratedPlainCode, setLastGeneratedPlainCode] = useState<string | null>(null);

  // Personalized Gift creation form (Direct Recipient Resolver)
  const [giftResolvedRecipient, setGiftResolvedRecipient] = useState<OwnerDirectoryUserDto | null>(null);
  const [giftRecipientId, setGiftRecipientId] = useState('');
  const [giftTitle, setGiftTitle] = useState('SPECIAL GIFT FROM SUFIYAN');
  const [giftSenderName, setGiftSenderName] = useState('Sufiyan');
  const [giftOccasion, setGiftOccasion] = useState<
    | 'special_drop'
    | 'celebration'
    | 'seasonal_reward'
    | 'legendary_delivery'
    | 'anniversary'
    | 'welcome_gift'
    | 'custom_occasion'
    | 'tournament_champion'
    | 'vip_honor'
    | 'creator_tribute'
  >('special_drop');
  const [giftMessage, setGiftMessage] = useState('Thank you for playing Operation Zero! Enjoy this personal reward drop.');
  const [giftCoins, setGiftCoins] = useState<number>(5000);
  const [giftDiamonds, setGiftDiamonds] = useState<number>(250);
  const [giftXp, setGiftXp] = useState<number>(0);
  const [giftCosmeticId, setGiftCosmeticId] = useState<string>('');
  const [giftUnlimitedCoins, setGiftUnlimitedCoins] = useState<boolean>(false);
  const [giftUnlimitedDiamonds, setGiftUnlimitedDiamonds] = useState<boolean>(false);
  const [giftFullInventory, setGiftFullInventory] = useState<boolean>(false);
  const [giftEntitlementDuration, setGiftEntitlementDuration] = useState<'permanent' | '24h' | '7d' | '30d' | '90d' | 'custom'>('permanent');
  const [giftEntitlementHours, setGiftEntitlementHours] = useState<number>(24);
  const [giftExpiresInHours, setGiftExpiresInHours] = useState<number>(0);
  const [giftIdempotencyKey, setGiftIdempotencyKey] = useState<string>(() => `gkey_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  // Gift Request resolution state
  const [selectedGiftReq, setSelectedGiftReq] = useState<any | null>(null);
  const [giftReqStatus, setGiftReqStatus] = useState<'approved' | 'declined' | 'granted_alternative' | 'clarification_requested'>('approved');
  const [giftReqNote, setGiftReqNote] = useState('Approved by Sufiyan — enjoy your reward!');
  const [giftReqCoins, setGiftReqCoins] = useState<number>(2500);
  const [giftReqDiamonds, setGiftReqDiamonds] = useState<number>(100);

  // Announcement creation form
  const [annTitle, setAnnTitle] = useState('');
  const [annCategory, setAnnCategory] = useState<
    'update' | 'patch_notes' | 'maintenance' | 'security' | 'event' | 'promo'
  >('update');
  const [annSummary, setAnnSummary] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annPinned, setAnnPinned] = useState(true);

  // Report update state
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [reportStatusDraft, setReportStatusDraft] = useState<string>('Reviewing');
  const [reportPriorityDraft, setReportPriorityDraft] = useState<string>('high');
  const [reportInternalNote, setReportInternalNote] = useState<string>('');
  const [reportPublicNote, setReportPublicNote] = useState<string>('');

  const fetchDashboard = useCallback(
    async (silent = false) => {
      if (!sessionToken) {
        setAuthorized(false);
        setAccessRole('none');
        return;
      }
      if (!silent) setLoading(true);
      try {
        const resp = await fetch(apiUrl('/api/developer/dashboard'), {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (resp.status === 403) {
          // Check if user is a Level 4 Creator who can access Creator Studio
          const creatorResp = await fetch(apiUrl('/api/creator/dashboard'), {
            headers: { Authorization: `Bearer ${sessionToken}` },
          });
          if (creatorResp.ok) {
            const cData = await creatorResp.json();
            if (cData?.ok) {
              setCreatorDashboard(cData);
              setAuthorized(true);
              setAccessRole('creator');
              setActiveTab('creator_studio');
              return;
            }
          }
          setAuthorized(false);
          setAccessRole('none');
          setDashboard(null);
          return;
        }
        const data = await resp.json();
        if (data?.ok) {
          const ov = data.overview || {};
          const normalizedMetrics = {
            totalUsers:
              data.metrics?.totalUsers ??
              ov.totalAccounts ??
              (Array.isArray(data.users) ? data.users.length : 0),
            registeredUsers: data.metrics?.registeredUsers ?? ov.totalRegistered ?? 0,
            guestUsers: data.metrics?.guestUsers ?? ov.totalGuests ?? 0,
            onlinePlayers: data.metrics?.onlinePlayers ?? ov.onlinePlayers ?? 0,
            activeRooms:
              data.metrics?.activeRooms ??
              ov.activeRoomsCount ??
              (Array.isArray(data.rooms) ? data.rooms.length : 0),
            openReports:
              data.metrics?.openReports ??
              ov.openReportsCount ??
              (Array.isArray(data.reports) ? data.reports.length : 0),
            bannedUsers: data.metrics?.bannedUsers ?? ov.bannedOrSuspendedCount ?? 0,
            unresolvedErrors:
              data.metrics?.unresolvedErrors ??
              ov.unresolvedErrorsCount ??
              (Array.isArray(data.errors) ? data.errors.length : 0),
            totalCoinsInCirculation:
              data.metrics?.totalCoinsInCirculation ?? ov.economy?.totalCoinsInCirculation ?? 0,
            totalDiamondsInCirculation:
              data.metrics?.totalDiamondsInCirculation ??
              ov.economy?.totalDiamondsInCirculation ??
              0,
          };
          const normalizedUsers: OwnerDirectoryUserDto[] = Array.isArray(data.users)
            ? data.users
            : [];
          const normalizedData = {
            ...data,
            metrics: normalizedMetrics,
            users: normalizedUsers,
            liveRooms: Array.isArray(data.liveRooms)
              ? data.liveRooms
              : Array.isArray(data.rooms)
              ? data.rooms
              : [],
          };
          setDashboard(normalizedData);
          setAuthorized(true);
          setAccessRole('owner');
          // Keep currently selected user summary fresh after live mutations
          setSelectedUser((prev) =>
            prev ? normalizedUsers.find((u) => u.playerId === prev.playerId) || prev : null
          );
          setRoleResolvedRecipient((prev) =>
            prev ? normalizedUsers.find((u) => u.playerId === prev.playerId) || prev : null
          );
          setGrantResolvedRecipient((prev) =>
            prev ? normalizedUsers.find((u) => u.playerId === prev.playerId) || prev : null
          );
          setGiftResolvedRecipient((prev) =>
            prev ? normalizedUsers.find((u) => u.playerId === prev.playerId) || prev : null
          );
          // Trigger once-per-session Owner Welcome Animation
          try {
            const welcomed = window.sessionStorage.getItem('oz_owner_welcomed_session');
            if (!welcomed) {
              window.sessionStorage.setItem('oz_owner_welcomed_session', '1');
              setShowOwnerWelcomeAnim(true);
            }
          } catch {
            // ignore storage errors
          }
        } else {
          setAuthorized(false);
          setAccessRole('none');
        }
      } catch {
        if (!silent) {
          setAuthorized(false);
          setAccessRole('none');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [sessionToken]
  );

  const fetchDirectoryUsers = useCallback(
    async (opts?: { pageOverride?: number; silent?: boolean }) => {
      if (!sessionToken || accessRole !== 'owner') return;
      const targetPage = opts?.pageOverride ?? dirPage;
      if (!opts?.silent) setDirLoading(true);
      setDirError(null);
      try {
        const params = new URLSearchParams();
        if (userSearch.trim()) params.set('q', userSearch.trim());
        params.set('page', String(targetPage));
        params.set('pageSize', '25');
        params.set('accountType', dirAccountFilter);
        params.set('tier', dirTierFilter);
        params.set('status', dirStatusFilter);
        params.set('sortBy', dirSortBy);

        const resp = await fetch(apiUrl(`/api/developer/users?${params.toString()}`), {
          headers: { Authorization: `Bearer ${sessionToken}` },
        });
        if (!resp.ok) {
          throw new Error(`Directory request failed (HTTP ${resp.status})`);
        }
        const data = await resp.json();
        if (!data?.ok) {
          throw new Error(data?.message || 'Failed to load player directory.');
        }
        const list: OwnerDirectoryUserDto[] = Array.isArray(data.users) ? data.users : [];
        setDirUsers(list);
        setDirTotal(typeof data.total === 'number' ? data.total : list.length);
        setDirTotalPages(typeof data.totalPages === 'number' ? Math.max(1, data.totalPages) : 1);
      } catch (err) {
        setDirError(
          err instanceof Error
            ? err.message
            : 'Unable to reach central backend player directory.'
        );
      } finally {
        if (!opts?.silent) setDirLoading(false);
      }
    },
    [
      sessionToken,
      accessRole,
      dirPage,
      userSearch,
      dirAccountFilter,
      dirTierFilter,
      dirStatusFilter,
      dirSortBy,
    ]
  );

  useEffect(() => {
    if (isOpen) {
      fetchDashboard();
    }
  }, [isOpen, sessionToken, fetchDashboard]);

  // Debounced server-side directory fetch whenever search/filters/page change
  useEffect(() => {
    if (!isOpen || !authorized || accessRole !== 'owner') return;
    const timer = window.setTimeout(() => {
      fetchDirectoryUsers();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [isOpen, authorized, accessRole, fetchDirectoryUsers]);

  // Dedicated real-time Owner Socket.IO channel for live cross-device account/gift/wallet sync
  useEffect(() => {
    if (!isOpen || !authorized || accessRole !== 'owner' || !sessionToken) {
      if (ownerSocketRef.current) {
        ownerSocketRef.current.disconnect();
        ownerSocketRef.current = null;
      }
      setLiveSyncConnected(false);
      return;
    }

    const sock = io(SOCKET_BASE_URL || undefined, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      auth: { sessionToken },
    });
    ownerSocketRef.current = sock;

    let refreshDebounce: number | null = null;
    const scheduleLiveRefresh = (label: string) => {
      setLastLiveSyncLabel(label);
      if (refreshDebounce !== null) window.clearTimeout(refreshDebounce);
      refreshDebounce = window.setTimeout(() => {
        fetchDashboard(true);
        fetchDirectoryUsers({ silent: true });
      }, 220);
    };

    sock.on('connect', () => {
      setLiveSyncConnected(true);
      sock.emit(SOCKET_EVENTS.OWNER_SUBSCRIBE, { sessionToken });
    });

    sock.on('disconnect', () => {
      setLiveSyncConnected(false);
    });

    sock.on(
      SOCKET_EVENTS.OWNER_DIRECTORY_UPDATE,
      (evt: { reason?: string; username?: string; timestampMs?: number }) => {
        const tag = evt?.reason
          ? `${evt.reason}${evt.username ? ` · ${evt.username}` : ''}`
          : 'directory sync';
        scheduleLiveRefresh(tag);
      }
    );

    return () => {
      if (refreshDebounce !== null) window.clearTimeout(refreshDebounce);
      sock.disconnect();
      ownerSocketRef.current = null;
      setLiveSyncConnected(false);
    };
  }, [isOpen, authorized, accessRole, sessionToken, fetchDashboard, fetchDirectoryUsers]);

  useEffect(() => {
    if (!showOwnerWelcomeAnim) return;
    const timer = window.setTimeout(() => {
      setShowOwnerWelcomeAnim(false);
    }, 3800);
    return () => window.clearTimeout(timer);
  }, [showOwnerWelcomeAnim]);

  const filteredUsers: OwnerDirectoryUserDto[] = useMemo(() => {
    return dirUsers;
  }, [dirUsers]);

  const filtered101Pages = useMemo(() => {
    const q = pageSearchQuery.trim().toLowerCase();
    return OWNER_COMMAND_CENTER_101_PAGES.filter((p) => {
      if (pageCategoryFilter !== 'ALL' && p.categoryCode !== pageCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(p.pageNumber).includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.categoryTitle.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q)
      );
    });
  }, [pageSearchQuery, pageCategoryFilter]);

  const [isMobileDev, setIsMobileDev] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 || window.innerHeight <= 560 : false
  );
  const [mobileDevDrawerOpen, setMobileDevDrawerOpen] = useState<boolean>(false);

  useEffect(() => {
    const onResize = () => {
      setIsMobileDev(window.innerWidth < 1024 || window.innerHeight <= 560);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!isOpen) return null;

  const handleUserModeration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) {
      setFeedback({ ok: false, text: 'Resolve or select a target player first.' });
      return;
    }
    setFeedback(null);
    try {
      const resp = await fetch(apiUrl('/api/developer/users/action'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          targetPlayerId: selectedUser.playerId,
          action: modAction,
          reason: modReason,
          newUsername: modAction === 'force_rename' ? modNewUsername : undefined,
        }),
      });
      const data = await resp.json();
      setFeedback({ ok: Boolean(data.ok), text: data.message || 'Action processed.' });
      if (data.ok) {
        AudioManager.playUiConfirm();
        fetchDashboard(true);
        fetchDirectoryUsers({ silent: true });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error executing moderation action.' });
    }
  };

  const handleAssignTier = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = roleResolvedRecipient?.playerId || roleTargetPlayerId;
    if (!targetId) {
      setFeedback({ ok: false, text: 'Resolve and verify a recipient account first.' });
      return;
    }
    setFeedback(null);
    try {
      const resp = await fetch(apiUrl('/api/developer/users/assign-tier'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          targetPlayerId: targetId,
          tier: roleTier,
          durationPreset: roleDuration,
          customDays: roleDuration === 'custom' ? roleCustomDays : undefined,
          unlimitedCoins: roleUnlimitedCoins,
          unlimitedDiamonds: roleUnlimitedDiamonds,
          fullInventoryUnlock: roleFullInventory,
          reason: roleReason,
        }),
      });
      const data = await resp.json();
      setFeedback({ ok: Boolean(data.ok), text: data.message || 'Tier updated.' });
      if (data.ok) {
        AudioManager.playUiConfirm();
        fetchDashboard(true);
        fetchDirectoryUsers({ silent: true });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error assigning account tier.' });
    }
  };

  const handleSaveMarketplacePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMpItemId) return;
    setFeedback(null);
    try {
      const resp = await fetch(apiUrl('/api/developer/marketplace/price'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          itemId: selectedMpItemId,
          creditCost: Number(mpEditCoins),
          diamondCost: Number(mpEditDiamonds),
          currencyMode: mpEditMode,
          available: mpEditAvailable,
        }),
      });
      const data = await resp.json();
      setFeedback({ ok: Boolean(data.ok), text: data.message || 'Item price updated.' });
      if (data.ok) {
        AudioManager.playUiConfirm();
        fetchDashboard(true);
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error updating Marketplace price.' });
    }
  };

  const handleResetMarketplacePrice = async (itemId: string) => {
    setFeedback(null);
    try {
      const resp = await fetch(apiUrl('/api/developer/marketplace/price'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ itemId, reset: true }),
      });
      const data = await resp.json();
      setFeedback({ ok: Boolean(data.ok), text: data.message || 'Item price reset.' });
      if (data.ok) {
        AudioManager.playUiConfirm();
        fetchDashboard(true);
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error resetting Marketplace price.' });
    }
  };

  const handleCreateOfferCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const resp = await fetch(apiUrl('/api/developer/marketplace/offers/save'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          title: offerTitle,
          subtitle: offerSubtitle,
          badgeText: offerBadge,
          description: offerDesc,
          bannerTheme: offerTheme,
          discountPercent: Number(offerDiscountPct),
          durationPreset: offerDuration,
          customDurationHours: offerDuration === 'custom' ? Number(offerCustomHours) : undefined,
          itemIds: offerSelectedItems,
          active: true,
        }),
      });
      const data = await resp.json();
      setFeedback({ ok: Boolean(data.ok), text: data.message || 'Special Offer saved.' });
      if (data.ok) {
        AudioManager.playUiConfirm();
        fetchDashboard(true);
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error creating Special Offer campaign.' });
    }
  };

  const handleControlOfferCampaign = async (
    campaignId: string,
    action: 'pause' | 'resume' | 'terminate' | 'extend_24h' | 'extend_7d' | 'delete'
  ) => {
    try {
      const resp = await fetch(apiUrl('/api/developer/marketplace/offers/control'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ campaignId, action }),
      });
      const data = await resp.json();
      setFeedback({ ok: Boolean(data.ok), text: data.message || 'Offer updated.' });
      fetchDashboard(true);
    } catch {
      // ignore
    }
  };

  const handleWalletGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = grantResolvedRecipient?.playerId || grantPlayerId;
    if (!targetId) {
      setFeedback({ ok: false, text: 'Resolve and verify a recipient account first.' });
      return;
    }
    setFeedback(null);
    try {
      const resp = await fetch(apiUrl('/api/developer/wallet/grant'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          targetPlayerId: targetId,
          deltaCoins: Number(grantCoins),
          deltaDiamonds: Number(grantDiamonds),
          reason: grantReason,
        }),
      });
      const data = await resp.json();
      setFeedback({
        ok: Boolean(data.ok),
        text: data.ok
          ? `Wallet updated! Balance: ${(data.wallet?.credits ?? data.wallet?.coins ?? 0).toLocaleString()} N-Coins, ${(data.wallet?.diamonds ?? 0).toLocaleString()} Diamonds.`
          : data.message || 'Grant failed.',
      });
      if (data.ok) {
        AudioManager.playUiConfirm();
        fetchDashboard(true);
        fetchDirectoryUsers({ silent: true });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error applying wallet grant.' });
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setLastGeneratedPlainCode(null);
    const endpoint =
      accessRole === 'creator'
        ? apiUrl('/api/creator/campaigns/create')
        : apiUrl('/api/developer/campaigns/create');
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          name: campName,
          description: campDesc,
          customCode: campCustomCode.trim() || undefined,
          rewardCoins: Number(campCoins),
          rewardDiamonds: Number(campDiamonds),
          maxClaims: Number(campMaxClaims),
        }),
      });
      const data = await resp.json();
      if (data.ok) {
        AudioManager.playUiConfirm();
        setLastGeneratedPlainCode(data.plainCode);
        setFeedback({
          ok: true,
          text: `${data.message} Share 6-digit code: ${data.plainCode}`,
        });
        setCampCustomCode('');
        fetchDashboard(true);
      } else {
        setFeedback({ ok: false, text: data.message || 'Could not create campaign.' });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error creating campaign.' });
    }
  };

  const handleCreatePersonalizedGift = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = giftResolvedRecipient?.playerId || giftRecipientId;
    if (!targetId) {
      setFeedback({ ok: false, text: 'Resolve and verify a recipient account before sending.' });
      return;
    }
    setFeedback(null);
    const endpoint =
      accessRole === 'creator'
        ? apiUrl('/api/creator/gifts/create')
        : apiUrl('/api/developer/gifts/create');
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          recipientPlayerId: targetId,
          title: giftTitle,
          headline: giftTitle,
          senderDisplayName: giftSenderName,
          occasionTheme: giftOccasion,
          message: giftMessage,
          rewardCoins: Number(giftCoins),
          rewardDiamonds: Number(giftDiamonds),
          rewardXp: Number(giftXp) || 0,
          rewardCosmeticId: giftCosmeticId || undefined,
          grantUnlimitedCoins: giftUnlimitedCoins,
          grantUnlimitedDiamonds: giftUnlimitedDiamonds,
          grantFullInventory: giftFullInventory,
          entitlementDurationPreset: giftEntitlementDuration,
          entitlementDurationHours:
            giftEntitlementDuration === 'custom' ? Number(giftEntitlementHours) : undefined,
          expiresInHours: Number(giftExpiresInHours) > 0 ? Number(giftExpiresInHours) : undefined,
          idempotencyKey: giftIdempotencyKey,
        }),
      });
      const data = await resp.json();
      setFeedback({ ok: Boolean(data.ok), text: data.message || 'Gift dispatched.' });
      if (data.ok) {
        AudioManager.playUiConfirm();
        setGiftIdempotencyKey(`gkey_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
        fetchDashboard(true);
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error sending personalized gift.' });
    }
  };

  const handleResolveGiftRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGiftReq) return;
    setFeedback(null);
    try {
      const resp = await fetch(apiUrl('/api/developer/gift-requests/resolve'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          requestId: selectedGiftReq.requestId,
          status: giftReqStatus,
          ownerNote: giftReqNote,
          rewardCoins: Number(giftReqCoins),
          rewardDiamonds: Number(giftReqDiamonds),
        }),
      });
      const data = await resp.json();
      setFeedback({ ok: Boolean(data.ok), text: data.message || 'Gift request resolved.' });
      if (data.ok) {
        AudioManager.playUiConfirm();
        fetchDashboard(true);
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error resolving gift request.' });
    }
  };

  const handleToggleCampaign = async (campaignId: string, active: boolean) => {
    try {
      await fetch(apiUrl('/api/developer/campaigns/toggle'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ campaignId, active }),
      });
      fetchDashboard(true);
    } catch {
      // ignore
    }
  };

  const handlePublishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const resp = await fetch(apiUrl('/api/developer/announcements/save'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          title: annTitle,
          category: annCategory,
          summary: annSummary,
          body: annBody,
          pinned: annPinned,
          published: true,
        }),
      });
      const data = await resp.json();
      if (data.ok) {
        AudioManager.playUiConfirm();
        setAnnTitle('');
        setAnnSummary('');
        setAnnBody('');
        setFeedback({ ok: true, text: 'Announcement published to all players.' });
        fetchDashboard(true);
      } else {
        setFeedback({ ok: false, text: data.message || 'Failed to publish.' });
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error.' });
    }
  };

  const handleDeleteAnnouncement = async (announcementId: string) => {
    try {
      await fetch(apiUrl('/api/developer/announcements/delete'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ announcementId }),
      });
      fetchDashboard(true);
    } catch {
      // ignore
    }
  };

  const handleUpdateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    try {
      const resp = await fetch(apiUrl('/api/developer/reports/update'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({
          reportId: selectedReport.reportId,
          status: reportStatusDraft,
          priority: reportPriorityDraft,
          internalNote: reportInternalNote.trim() || undefined,
          publicResolutionNote: reportPublicNote.trim() || undefined,
        }),
      });
      const data = await resp.json();
      if (data.ok) {
        AudioManager.playUiConfirm();
        setReportInternalNote('');
        setFeedback({ ok: true, text: `Report ${selectedReport.reportId} updated.` });
        fetchDashboard(true);
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteChatMessage = async (messageId: string) => {
    try {
      await fetch(apiUrl('/api/developer/chat/delete'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ messageId }),
      });
      fetchDashboard(true);
    } catch {
      // ignore
    }
  };

  const handleResolveError = async (errorId: string) => {
    try {
      const resp = await fetch(apiUrl('/api/developer/errors/resolve'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${sessionToken}`,
        },
        body: JSON.stringify({ errorId }),
      });
      const data = await resp.json();
      if (data.ok) {
        AudioManager.playUiConfirm();
        setFeedback({ ok: true, text: `Error ${errorId} marked resolved.` });
        fetchDashboard(true);
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error resolving diagnostic error.' });
    }
  };

  const jumpWithRecipient = (u: OwnerDirectoryUserDto, tab: 'roles' | 'gifts' | 'wallets') => {
    if (tab === 'roles') {
      setRoleResolvedRecipient(u);
      setRoleTargetPlayerId(u.playerId);
    } else if (tab === 'gifts') {
      setGiftResolvedRecipient(u);
      setGiftRecipientId(u.playerId);
    } else if (tab === 'wallets') {
      setGrantResolvedRecipient(u);
      setGrantPlayerId(u.playerId);
    }
    setActiveTab(tab);
  };

  const activePageEntry =
    OWNER_COMMAND_CENTER_101_PAGES.find((p) => p.pageNumber === selectedPageNum) ||
    OWNER_COMMAND_CENTER_101_PAGES[0];

  return (
    <div
      data-testid="developer-console-root"
      className="fixed inset-0 z-50 bg-[#090B14] text-slate-100 flex flex-col overflow-hidden pointer-events-auto select-none"
    >
      {/* ONCE-PER-SESSION OWNER COMMAND CENTER WELCOME OVERLAY */}
      {showOwnerWelcomeAnim && (
        <div
          data-testid="owner-welcome-overlay"
          className="fixed inset-0 z-50 bg-[#050811]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-fade-in"
        >
          <div className="max-w-xl w-full p-6 bg-[#0d1428] border-2 border-[#FFD21F] rounded-[2px] shadow-[0_0_50px_rgba(255,210,31,0.25)] space-y-3">
            <div className="text-xs font-mono text-cyan-400 tracking-[0.25em] uppercase">
              LEVEL 5 OWNER AUTHORITY VERIFIED · CALLSIGN: DEVELOPER
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-black tracking-wider text-[#FFD21F] uppercase">
              WELCOME BACK, SUFIYAN
            </h1>
            <p className="text-xs font-mono text-slate-300">
              OPERATION ZERO — 101-PAGE OWNER COMMAND CENTER &amp; LIVE ECONOMY AUTHORITY ONLINE
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowOwnerWelcomeAnim(false)}
                className="px-5 py-2 bg-[#FFD21F] text-[#050811] font-display font-black text-xs tracking-wider uppercase rounded-[2px] cursor-pointer"
              >
                ENTER COMMAND CENTER [SKIP]
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Command Header (Mobile Compact Single-Row vs Desktop Full Header) */}
      {isMobileDev ? (
        <header className="px-2.5 py-1.5 bg-[#111725] border-b border-[#16DDF0]/30 flex items-center justify-between gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            {authorized && (
              <button
                type="button"
                data-testid="mobile-dev-drawer-btn"
                onClick={() => setMobileDevDrawerOpen((v) => !v)}
                className="px-2 py-1 bg-[#181F2E] border border-[#16DDF0]/50 text-[#16DDF0] font-mono font-bold text-[10px] uppercase rounded-[2px] shrink-0 cursor-pointer"
              >
                ☰ NAV
              </button>
            )}
            <span className="px-1.5 py-0.5 bg-[#FFD21F] text-[#090B14] font-mono font-black text-[9px] uppercase rounded-[2px] shrink-0">
              {accessRole === 'creator' ? 'CREATOR' : 'OWNER'}
            </span>
            <div className="min-w-0 truncate">
              <div className="text-xs font-display font-black text-white uppercase truncate">
                {accessRole === 'creator' || activeTab === 'creator_studio'
                  ? CREATOR_STUDIO_8_PAGES.find((p) => p.id === creatorPage)?.label || 'CREATOR STUDIO'
                  : `P#${activePageEntry.pageNumber} · ${activeTab.toUpperCase()}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {authorized && accessRole === 'owner' && (
              <button
                type="button"
                onClick={() =>
                  setActiveTab(activeTab === 'creator_studio' ? 'overview' : 'creator_studio')
                }
                className="px-2 py-1 bg-purple-950/90 border border-purple-400/50 text-[9px] font-mono text-purple-200 rounded-[2px] cursor-pointer"
              >
                {activeTab === 'creator_studio' ? '101P' : '8P'}
              </button>
            )}
            {authorized && (
              <button
                type="button"
                onClick={() => {
                  fetchDashboard();
                  fetchDirectoryUsers();
                }}
                className="px-2 py-1 bg-[#181F2E] border border-[#16DDF0]/40 text-[9px] font-mono text-[#16DDF0] rounded-[2px] cursor-pointer flex items-center gap-1"
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    liveSyncConnected ? 'bg-emerald-400' : 'bg-slate-500'
                  }`}
                />
                SYNC
              </button>
            )}
            <button
              type="button"
              data-testid="close-developer-console-btn"
              onClick={onClose}
              className="px-2.5 py-1 bg-rose-900/90 border border-rose-500/60 text-[10px] font-display font-bold uppercase text-white rounded-[2px] cursor-pointer"
            >
              EXIT
            </button>
          </div>
        </header>
      ) : (
        <header className="px-5 py-3 bg-[#090e1c] border-b border-cyan-500/35 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="px-2.5 py-1 bg-[#facc15] text-[#050811] font-mono font-black text-xs uppercase rounded-[2px]">
              {accessRole === 'creator' ? 'CREATOR STUDIO · LVL 4' : 'OWNER COMMAND · 101 PAGES'}
            </span>
            <div>
              <h1 className="text-lg font-display font-black tracking-wider text-white uppercase">
                {accessRole === 'creator'
                  ? 'OPERATION ZERO — CREATOR STUDIO (8 PAGES)'
                  : 'OPERATION ZERO — OWNER COMMAND CENTER'}
              </h1>
              <div className="text-[11px] font-mono text-cyan-400">
                {accessRole === 'creator'
                  ? `Active Creator: ${creatorDashboard?.creator?.username || 'Creator'} · Quotas Enforced`
                  : `Authorized Owner: Sufiyan (Callsign: Developer · sufiyanmemon02072011@gmail.com) · Page #${activePageEntry.pageNumber}/101: ${activePageEntry.title}`}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {authorized && accessRole === 'owner' && (
              <button
                type="button"
                onClick={() =>
                  setActiveTab(activeTab === 'creator_studio' ? 'overview' : 'creator_studio')
                }
                className="px-3 py-1.5 bg-purple-950/80 hover:bg-purple-900 border border-purple-400/50 text-xs font-mono text-purple-200 rounded-[2px] cursor-pointer"
              >
                {activeTab === 'creator_studio' ? '← BACK TO OWNER 101' : 'PREVIEW CREATOR STUDIO (8P)'}
              </button>
            )}
            {authorized && accessRole === 'owner' && (
              <div
                data-testid="owner-live-sync-badge"
                title={lastLiveSyncLabel ? `Last event: ${lastLiveSyncLabel}` : 'Real-time Socket.IO sync'}
                className={`px-2.5 py-1.5 border text-[11px] font-mono rounded-[2px] flex items-center gap-1.5 ${
                  liveSyncConnected
                    ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    liveSyncConnected ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                  }`}
                />
                <span>{liveSyncConnected ? 'LIVE SYNC' : 'OFFLINE'}</span>
              </div>
            )}
            {authorized && (
              <button
                type="button"
                onClick={() => {
                  fetchDashboard();
                  fetchDirectoryUsers();
                }}
                className="px-3 py-1.5 bg-[#121a30] hover:bg-[#192442] border border-cyan-400/40 text-xs font-mono text-cyan-300 rounded-[2px] cursor-pointer"
              >
                REFRESH TELEMETRY
              </button>
            )}
            <button
              type="button"
              data-testid="close-developer-console-btn"
              onClick={onClose}
              className="px-4 py-1.5 bg-rose-900/80 hover:bg-rose-800 border border-rose-500/60 text-xs font-display font-bold tracking-wider uppercase text-white rounded-[2px] cursor-pointer"
            >
              RETURN TO LOBBY [ESC]
            </button>
          </div>
        </header>
      )}

      {/* Unauthorized Gate */}
      {authorized === false && (
        <div
          data-testid="developer-unauthorized-gate"
          className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4"
        >
          <div className="w-16 h-16 rounded-full bg-rose-950 border-2 border-rose-500 flex items-center justify-center text-2xl font-mono font-black text-rose-400">
            403
          </div>
          <h2 className="text-2xl font-display font-black text-white uppercase tracking-wide">
            RESTRICTED OWNER &amp; CREATOR COMMAND CENTER
          </h2>
          <p className="max-w-md text-xs font-mono text-slate-400 leading-relaxed">
            Access to <span className="text-cyan-300">/developer</span> is strictly enforced on the
            server. Only the verified Owner account (
            <span className="text-white">sufiyanmemon02072011@gmail.com</span>) or appointed Level
            4 Creators can access these workspaces.
          </p>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              data-testid="developer-login-gate-btn"
              onClick={onRequestDeveloperLogin}
              className="px-5 py-2.5 bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#050811] font-display font-black text-xs tracking-wider uppercase rounded-[2px] cursor-pointer"
            >
              AUTHENTICATE OWNER ACCOUNT
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-200 rounded-[2px] cursor-pointer"
            >
              BACK TO GAME
            </button>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && authorized === null && (
        <div className="flex-1 flex items-center justify-center text-sm font-mono text-cyan-400">
          VERIFYING SERVER-SIDE OWNER / CREATOR SESSION...
        </div>
      )}

      {/* CREATOR STUDIO 8-PAGE MODE (FOR LEVEL 4 CREATORS OR OWNER PREVIEW) */}
      {authorized && (accessRole === 'creator' || activeTab === 'creator_studio') && (
        <div className="flex-1 flex overflow-hidden min-h-0 relative">
          {(!isMobileDev || mobileDevDrawerOpen) && (
            <aside
              className={`${
                isMobileDev
                  ? 'fixed inset-y-0 left-0 z-50 w-64 bg-[#111725] border-r border-[#16DDF0]/40 p-3 flex flex-col gap-1.5 overflow-y-auto shadow-2xl'
                  : 'w-64 bg-[#080d1a] border-r border-white/10 p-3 flex flex-col gap-1.5 overflow-y-auto shrink-0'
              }`}
            >
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-[10px] font-mono text-purple-300 uppercase tracking-widest">
                  CREATOR STUDIO · 8 PAGES
                </span>
                {isMobileDev && (
                  <button
                    type="button"
                    onClick={() => setMobileDevDrawerOpen(false)}
                    className="px-2 py-0.5 bg-slate-800 text-xs font-mono text-white rounded-[2px]"
                  >
                    ✕
                  </button>
                )}
              </div>
              {CREATOR_STUDIO_8_PAGES.map((cp) => (
                <button
                  key={cp.id}
                  type="button"
                  data-testid={`creator-page-${cp.id}`}
                  onClick={() => {
                    setCreatorPage(cp.id);
                    setMobileDevDrawerOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-[2px] font-display font-bold text-xs tracking-wider uppercase transition-colors cursor-pointer ${
                    creatorPage === cp.id
                      ? 'bg-purple-500 text-[#050811]'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  {cp.label}
                </button>
              ))}
            </aside>
          )}

          <main className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4 sm:space-y-5">
            {feedback && (
              <div
                className={`p-3 rounded-[2px] text-xs font-mono border flex items-center justify-between ${
                  feedback.ok
                    ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
                    : 'bg-rose-950/70 border-rose-400/60 text-rose-200'
                }`}
              >
                <span>{feedback.text}</span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  [X]
                </button>
              </div>
            )}

            <div className="p-4 bg-[#0c1326] border border-purple-500/40 rounded-[2px] flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-mono text-purple-300 uppercase">
                  LEVEL 4 CREATOR AUTHORITY · UNLIMITED WALLET + ALL 92 WEAPONS &amp; 92 ULTRA SKINS UNLOCKED
                </div>
                <h2 className="text-lg font-display font-black text-white uppercase">
                  {CREATOR_STUDIO_8_PAGES.find((p) => p.id === creatorPage)?.label}
                </h2>
                <p className="text-xs font-mono text-slate-400">
                  {CREATOR_STUDIO_8_PAGES.find((p) => p.id === creatorPage)?.desc}
                </p>
              </div>
              <div className="text-right text-xs font-mono text-cyan-300">
                <div>Max Coins/Code: 5,000 N · Max Diamonds/Code: 250 ♦</div>
                <div>Max Claims/Campaign: 250 · Daily Limit: 10 Campaigns</div>
              </div>
            </div>

            {(creatorPage === 'creator_overview' ||
              creatorPage === 'claim_analytics' ||
              creatorPage === 'my_activity') && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-[#0c1326] border border-white/15 rounded-[2px]">
                  <div className="text-[10px] font-mono text-slate-400">ENTITLEMENTS</div>
                  <div className="text-xl font-display font-black text-emerald-400 mt-1">
                    ALL 92 ULTRA + UNLIMITED WALLET
                  </div>
                </div>
                <div className="p-4 bg-[#0c1326] border border-white/15 rounded-[2px]">
                  <div className="text-[10px] font-mono text-slate-400">CAMPAIGNS CREATED</div>
                  <div className="text-xl font-display font-black text-cyan-400 mt-1">
                    {creatorDashboard?.campaigns?.length ?? dashboard?.campaigns?.length ?? 0}
                  </div>
                </div>
                <div className="p-4 bg-[#0c1326] border border-white/15 rounded-[2px]">
                  <div className="text-[10px] font-mono text-slate-400">PERSONALIZED GIFTS SENT</div>
                  <div className="text-xl font-display font-black text-[#facc15] mt-1">
                    {creatorDashboard?.gifts?.length ?? dashboard?.personalizedGifts?.length ?? 0}
                  </div>
                </div>
              </div>
            )}

            {(creatorPage === 'redeem_generator' ||
              creatorPage === 'campaign_creator' ||
              creatorPage === 'campaign_history') && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handleCreateCampaign}
                  className="lg:col-span-5 p-4 bg-[#0b1122] border border-purple-400/50 rounded-[2px] space-y-3"
                >
                  <h3 className="text-sm font-display font-bold text-white uppercase">
                    CREATOR 6-DIGIT REDEEM CAMPAIGN
                  </h3>
                  {lastGeneratedPlainCode && (
                    <div className="p-3 bg-emerald-950/80 border border-emerald-400 rounded-[2px] text-center">
                      <div className="text-[10px] font-mono text-emerald-300">GENERATED 6-DIGIT CODE</div>
                      <div className="text-2xl font-mono font-black tracking-widest text-white">
                        {lastGeneratedPlainCode}
                      </div>
                    </div>
                  )}
                  <input
                    type="text"
                    required
                    value={campName}
                    onChange={(e) => setCampName(e.target.value)}
                    placeholder="Campaign Title"
                    className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="number"
                      min={0}
                      max={5000}
                      value={campCoins}
                      onChange={(e) => setCampCoins(Number(e.target.value))}
                      placeholder="Coins (Max 5000)"
                      className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      max={250}
                      value={campDiamonds}
                      onChange={(e) => setCampDiamonds(Number(e.target.value))}
                      placeholder="Diamonds (Max 250)"
                      className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-purple-500 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                  >
                    LAUNCH CREATOR CAMPAIGN
                  </button>
                </form>

                <div className="lg:col-span-7 p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-2">
                  <h3 className="text-sm font-display font-bold text-white uppercase">
                    CAMPAIGN HISTORY
                  </h3>
                  {(creatorDashboard?.campaigns || dashboard?.campaigns || []).map(
                    (c: any, idx: number) => (
                      <div
                        key={c.campaignId || c.id || `creator-camp-${idx}`}
                        className="p-2.5 bg-[#070b16] border border-white/10 text-xs font-mono flex items-center justify-between"
                      >
                        <div>
                          <div className="text-white font-bold">
                            {c.name} · Hint: {c.codeHint || c.codePreview}
                          </div>
                          <div className="text-slate-400">
                            Claims: {c.claimedCount}/{c.maxClaims} · +{c.rewardCoins} N / +
                            {c.rewardDiamonds} ♦
                          </div>
                        </div>
                        <span className="text-emerald-300">{c.active ? 'ACTIVE' : 'CLOSED'}</span>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            {creatorPage === 'gift_creator' && (
              <form
                onSubmit={handleCreatePersonalizedGift}
                className="max-w-xl p-4 bg-[#0b1122] border border-purple-400/50 rounded-[2px] space-y-3"
              >
                <h3 className="text-sm font-display font-bold text-white uppercase">
                  SEND PERSONALIZED GIFT PACKAGE
                </h3>
                <input
                  type="text"
                  required
                  value={giftRecipientId}
                  onChange={(e) => setGiftRecipientId(e.target.value)}
                  placeholder="Recipient Player ID"
                  className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                />
                <input
                  type="text"
                  required
                  value={giftTitle}
                  onChange={(e) => setGiftTitle(e.target.value)}
                  placeholder="Gift Headline"
                  className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                />
                <textarea
                  rows={3}
                  required
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  placeholder="Personal message to recipient..."
                  className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                />
                <button
                  type="submit"
                  className="w-full py-2.5 bg-purple-500 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                >
                  DISPATCH PERSONALIZED GIFT
                </button>
              </form>
            )}

            {creatorPage === 'reward_catalogue' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px]">
                  <div className="text-xs font-mono text-cyan-400">WEAPONS UNLOCKED</div>
                  <div className="text-2xl font-display font-black text-white">
                    {ALL_WEAPONS_LIST.length} / 92 WEAPONS
                  </div>
                </div>
                <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px]">
                  <div className="text-xs font-mono text-[#facc15]">ULTRA LEGENDARY SKINS</div>
                  <div className="text-2xl font-display font-black text-white">92 / 92 SKINS</div>
                </div>
                <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px]">
                  <div className="text-xs font-mono text-emerald-400">OPERATOR SUITS</div>
                  <div className="text-2xl font-display font-black text-white">7 / 7 SUITS</div>
                </div>
              </div>
            )}
          </main>
        </div>
      )}

      {/* Authorized Owner Workspace */}
      {authorized && accessRole === 'owner' && activeTab !== 'creator_studio' && dashboard && (
        <div className="flex-1 flex overflow-hidden min-h-0 relative">
          {/* Mobile Backdrop when Drawer Open */}
          {isMobileDev && mobileDevDrawerOpen && (
            <div
              className="fixed inset-0 z-40 bg-black/75"
              onClick={() => setMobileDevDrawerOpen(false)}
            />
          )}

          {/* Left Navigation Rail (Collapsible Drawer on Mobile, Fixed Rail on Desktop) */}
          {(!isMobileDev || mobileDevDrawerOpen) && (
            <aside
              data-testid="owner-command-sidebar"
              className={`${
                isMobileDev
                  ? 'fixed inset-y-0 left-0 z-50 w-72 max-w-[86vw] bg-[#111725] border-r border-[#16DDF0]/40 p-3 flex flex-col gap-1 overflow-y-auto shadow-2xl'
                  : 'w-60 bg-[#080d1a] border-r border-white/10 p-3 flex flex-col gap-1 overflow-y-auto shrink-0'
              }`}
            >
              {isMobileDev && (
                <div className="flex items-center justify-between pb-2 mb-1 border-b border-white/10">
                  <span className="text-[10px] font-mono font-bold text-[#FFD21F] uppercase tracking-wider">
                    OWNER COMMAND · 13 CATEGORIES
                  </span>
                  <button
                    type="button"
                    data-testid="mobile-dev-drawer-close-btn"
                    onClick={() => setMobileDevDrawerOpen(false)}
                    className="px-2 py-0.5 bg-[#181F2E] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                  >
                    ✕
                  </button>
                </div>
              )}
              <div className="mb-1.5">
                <input
                  type="text"
                  value={sidebarFilter}
                  onChange={(e) => setSidebarFilter(e.target.value)}
                  placeholder="Filter modules..."
                  aria-label="Filter Owner Command modules"
                  className="w-full px-2.5 py-1.5 bg-[#050811] border border-white/15 focus:border-cyan-400/60 focus:outline-none text-[11px] font-mono text-white rounded-[2px]"
                />
              </div>
              {(
                [
                  ['overview', '1. Overview & Live KPI'],
                  ['pages_101', '2. All 101 Owner Pages'],
                  ['users', `3. Users & Moderation (${dashboard.metrics?.totalUsers ?? 0})`],
                  ['roles', '4. 5-Tier Access & Roles'],
                  ['wallets', '5. Economy & Wallets'],
                  ['marketplace', `6. Marketplace & Special Offers (${(dashboard.marketplaceCatalog?.offers || []).length})`],
                  ['campaigns', `7. 6-Digit Promo Codes (${dashboard.campaigns?.length || 0})`],
                  ['gifts', `8. Personalized Gifts (${dashboard.personalizedGifts?.length || 0})`],
                  ['gift_requests', `9. Gift Requests (${dashboard.giftRequests?.length || 0})`],
                  ['reports', `10. Player Reports (${dashboard.metrics?.openReports ?? 0})`],
                  ['chat', '11. Chat Moderation'],
                  ['announcements', `12. News & Updates (${dashboard.announcements?.length || 0})`],
                  ['catalogue', '13. Game Catalogue'],
                  ['errors', `14. Error Monitor (${dashboard.metrics?.unresolvedErrors ?? 0})`],
                  ['audit', `15. Owner Audit Logs (${dashboard.auditLogs?.length || 0})`],
                  ['matchmaking', '16. Matchmaking Diagnostics'],
                ] as Array<[DevTabId, string]>
              )
                .filter(([, label]) =>
                  !sidebarFilter.trim()
                    ? true
                    : label.toLowerCase().includes(sidebarFilter.trim().toLowerCase())
                )
                .map(([tabId, label]) => (
                  <button
                    key={tabId}
                    type="button"
                    data-testid={`dev-tab-${tabId}`}
                    onClick={() => {
                      setActiveTab(tabId);
                      setMobileDevDrawerOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-[2px] font-display font-bold text-xs tracking-wider uppercase transition-colors cursor-pointer ${
                      activeTab === tabId
                        ? 'bg-cyan-500 text-[#050811]'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
            </aside>
          )}

          {/* Main Content Area */}
          <main className="flex-1 overflow-y-auto p-2.5 sm:p-5 space-y-3.5 sm:space-y-5 min-w-0">
            {/* Mobile Quick Horizontal Workspace Strip so Owner can also switch tabs in 1 tap */}
            {isMobileDev && (
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1 border-b border-white/10">
                {(
                  [
                    ['overview', 'KPI'],
                    ['pages_101', '101 Pages'],
                    ['users', 'Players'],
                    ['roles', 'Roles'],
                    ['wallets', 'Economy'],
                    ['marketplace', 'Pricing & Offers'],
                    ['campaigns', 'Redeem'],
                    ['gifts', 'Gifts'],
                    ['gift_requests', 'Requests'],
                    ['reports', 'Reports'],
                    ['chat', 'Chat'],
                    ['announcements', 'News'],
                    ['catalogue', 'Catalogue'],
                    ['errors', 'Errors'],
                    ['audit', 'Audit'],
                    ['matchmaking', 'MM Diag'],
                  ] as Array<[DevTabId, string]>
                ).map(([tabId, shortLabel]) => (
                  <button
                    key={`mob-strip-${tabId}`}
                    type="button"
                    onClick={() => setActiveTab(tabId)}
                    className={`px-2 py-1 rounded-[2px] font-mono font-bold text-[10px] uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                      activeTab === tabId
                        ? 'bg-[#FFD21F] text-[#090B14]'
                        : 'bg-[#181F2E] text-[#AAB6C8] border border-white/10'
                    }`}
                  >
                    {shortLabel}
                  </button>
                ))}
              </div>
            )}

            {/* Active Command Module Context Bar */}
            {activeTab !== 'pages_101' && (
              <div className="p-2.5 sm:p-3 bg-[#091124] border border-cyan-500/30 rounded-[2px] flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-[2px] bg-[#FFD21F]/15 border border-[#FFD21F]/60 flex items-center justify-center text-[#FFD21F] font-mono font-black text-xs shrink-0">
                    #{activePageEntry.pageNumber}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-wider truncate">
                      CAT {activePageEntry.categoryCode} · {activePageEntry.categoryTitle}
                    </div>
                    <div className="text-xs sm:text-sm font-display font-black text-white uppercase truncate">
                      {activePageEntry.title} — <span className="text-slate-400 font-mono font-normal text-[11px]">{activePageEntry.summary}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Quick Jump 101 Pages"
                    value={selectedPageNum}
                    onChange={(e) => {
                      const num = Number(e.target.value);
                      setSelectedPageNum(num);
                      const found = OWNER_COMMAND_CENTER_101_PAGES.find((p) => p.pageNumber === num);
                      if (found) setActiveTab(found.linkedTab);
                    }}
                    className="px-2 py-1 bg-[#050811] border border-white/20 text-[10px] font-mono text-white rounded-[2px] max-w-[210px]"
                  >
                    {OWNER_COMMAND_CENTER_101_PAGES.map((p) => (
                      <option key={p.pageNumber} value={p.pageNumber}>
                        #{p.pageNumber} [{p.categoryCode}] {p.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pages_101')}
                    className="px-2.5 py-1 bg-white/10 hover:bg-white/15 border border-white/20 text-[10px] font-mono text-cyan-300 uppercase rounded-[2px] cursor-pointer shrink-0"
                  >
                    ALL 101 PAGES
                  </button>
                </div>
              </div>
            )}

            {feedback && (
              <div
                className={`p-3 rounded-[2px] text-xs font-mono border flex items-center justify-between ${
                  feedback.ok
                    ? 'bg-emerald-950/70 border-emerald-400/60 text-emerald-200'
                    : 'bg-rose-950/70 border-rose-400/60 text-rose-200'
                }`}
              >
                <span>{feedback.text}</span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  [X]
                </button>
              </div>
            )}

            {/* 101-PAGE REGISTRY BROWSER */}
            {activeTab === 'pages_101' && (
              <div className="space-y-4" data-testid="owner-101-pages-browser">
                <div className="p-4 bg-[#0c1326] border border-cyan-500/40 rounded-[2px] flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-mono text-cyan-400 uppercase tracking-widest">
                      CATEGORIES A–M · 101 DEDICATED OWNER COMMAND PAGES
                    </div>
                    <h2 className="text-lg font-display font-black text-white uppercase">
                      ACTIVE PAGE #{activePageEntry.pageNumber}: {activePageEntry.title}
                    </h2>
                    <p className="text-xs font-mono text-slate-300">{activePageEntry.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab(activePageEntry.linkedTab)}
                    className="px-4 py-2 bg-[#FFD21F] text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                  >
                    OPEN LIVE WORKSPACE MODULE →
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={pageSearchQuery}
                    onChange={(e) => setPageSearchQuery(e.target.value)}
                    placeholder="Search 101 pages by number, title, or category..."
                    className="flex-1 min-w-[220px] px-3 py-2 bg-[#0b1122] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                  />
                  {['ALL', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'].map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setPageCategoryFilter(cat)}
                        className={`px-2.5 py-1.5 text-xs font-mono font-bold rounded-[2px] cursor-pointer ${
                          pageCategoryFilter === cat
                            ? 'bg-cyan-500 text-[#050811]'
                            : 'bg-[#0b1122] text-slate-300 border border-white/15'
                        }`}
                      >
                        {cat}
                      </button>
                    )
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[520px] overflow-y-auto pr-1">
                  {filtered101Pages.map((p) => (
                    <div
                      key={p.pageNumber}
                      onClick={() => {
                        setSelectedPageNum(p.pageNumber);
                        setActiveTab(p.linkedTab);
                      }}
                      className={`p-3 rounded-[2px] border cursor-pointer transition-colors ${
                        selectedPageNum === p.pageNumber
                          ? 'bg-[#132042] border-[#FFD21F]'
                          : 'bg-[#0b1122] border-white/15 hover:border-cyan-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[10px] font-mono text-cyan-400">
                        <span>
                          PAGE #{p.pageNumber} · CAT {p.categoryCode}
                        </span>
                        <span className="text-[#FFD21F] uppercase">{p.linkedTab}</span>
                      </div>
                      <div className="text-xs font-display font-bold text-white mt-1">
                        {p.title}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                        {p.summary}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 1: OVERVIEW */}
            {activeTab === 'overview' && (
              <div className="space-y-5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {[
                    ['TOTAL ACCOUNTS', dashboard.metrics?.totalUsers ?? 0, 'text-white'],
                    ['REGISTERED USERS', dashboard.metrics?.registeredUsers ?? 0, 'text-cyan-400'],
                    ['GUEST SESSIONS', dashboard.metrics?.guestUsers ?? 0, 'text-slate-300'],
                    ['ONLINE PLAYERS', dashboard.metrics?.onlinePlayers ?? 0, 'text-emerald-400'],
                    ['ACTIVE ROOMS', dashboard.metrics?.activeRooms ?? 0, 'text-[#facc15]'],
                    ['OPEN REPORTS', dashboard.metrics?.openReports ?? 0, 'text-amber-400'],
                    ['BANNED USERS', dashboard.metrics?.bannedUsers ?? 0, 'text-rose-400'],
                    [
                      'TOTAL N-COINS',
                      (dashboard.metrics?.totalCoinsInCirculation ?? 0).toLocaleString(),
                      'text-[#facc15]',
                    ],
                  ].map(([label, val, color], idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-[#0c1326] border border-white/15 rounded-[2px]"
                    >
                      <div className="text-[10px] font-mono text-slate-400 uppercase">{label}</div>
                      <div className={`text-2xl font-display font-black mt-1 ${color}`}>{val}</div>
                    </div>
                  ))}
                </div>

                {/* Live Rooms Table */}
                <div className="p-4 bg-[#0c1326] border border-white/15 rounded-[2px] space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-display font-bold text-white uppercase">
                      LIVE MULTIPLAYER ROOMS ({dashboard.liveRooms?.length || 0})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('pages_101')}
                      className="text-xs font-mono text-cyan-400 hover:underline cursor-pointer"
                    >
                      BROWSE ALL 101 OWNER PAGES →
                    </button>
                  </div>
                  {(dashboard.liveRooms || []).length === 0 ? (
                    <div className="text-xs font-mono text-slate-400">
                      No active multiplayer rooms right now.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {dashboard.liveRooms.map((r: any, idx: number) => (
                        <div
                          key={r.roomId || r.id || `room-${idx}`}
                          className="p-2.5 bg-[#070b16] border border-white/10 flex items-center justify-between text-xs font-mono"
                        >
                          <span>
                            <strong className="text-cyan-300">{r.name}</strong> (
                            {r.roomId || r.id}) · Mode: {r.mode} · Map: {r.mapId}
                          </span>
                          <span className="text-emerald-400">
                            {r.playerCount}/{r.maxPlayers} Players
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: 5-TIER ACCESS & ROLES */}
            {activeTab === 'roles' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handleAssignTier}
                  className="lg:col-span-5 p-4 bg-[#0b1122] border border-[#FFD21F]/50 rounded-[2px] space-y-3.5"
                >
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    ASSIGN FIVE-LEVEL ACCOUNT ACCESS TIER
                  </h3>
                  <RecipientResolver
                    sessionToken={sessionToken}
                    label="TARGET OPERATIVE (USERNAME, EMAIL, OR PLAYER ID)"
                    placeholder="Resolve exact player without dropdown..."
                    selectedRecipient={roleResolvedRecipient}
                    onSelect={(rec) => {
                      setRoleResolvedRecipient(rec);
                      setRoleTargetPlayerId(rec?.playerId || '');
                    }}
                  />

                  <div className="space-y-1">
                    <label className="block text-xs font-mono text-slate-300">
                      TARGET ACCESS TIER (LEVELS 1–5)
                    </label>
                    <select
                      data-testid="dev-role-tier-select"
                      value={roleTier}
                      onChange={(e) => {
                        const nextTier = e.target.value as any;
                        setRoleTier(nextTier);
                        if (nextTier === 'owner' || nextTier === 'creator') {
                          setRoleUnlimitedCoins(true);
                          setRoleUnlimitedDiamonds(true);
                          setRoleFullInventory(true);
                        } else if (nextTier === 'unlimited_wallet') {
                          setRoleUnlimitedCoins(true);
                          setRoleUnlimitedDiamonds(true);
                          setRoleFullInventory(false);
                        } else {
                          setRoleUnlimitedCoins(false);
                          setRoleUnlimitedDiamonds(false);
                          setRoleFullInventory(false);
                        }
                      }}
                      className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                    >
                      <option value="standard">Level 1 — Standard Operative</option>
                      <option value="free_access">
                        Level 2 — Free Access Member (0-Cost Eligible Marketplace Claims)
                      </option>
                      <option value="unlimited_wallet">
                        Level 3 — Unlimited Wallet Member (Server Unlimited Entitlement)
                      </option>
                      <option value="creator">
                        Level 4 — Creator / Limited Developer (All 92 Ultra + Creator Studio)
                      </option>
                      <option value="owner">Level 5 — Owner (Sufiyan Authority)</option>
                    </select>
                  </div>

                  {/* Granular Entitlement Separation (Section 8) */}
                  <div className="p-3 bg-[#070b16] border border-white/15 rounded-[2px] space-y-2">
                    <div className="text-[10px] font-mono font-bold text-[#FFD21F] uppercase">
                      GRANULAR ENTITLEMENT SEPARATION (SECTION 8)
                    </div>
                    <label className="flex items-center gap-2 text-xs font-mono text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={roleUnlimitedCoins}
                        onChange={(e) => setRoleUnlimitedCoins(e.target.checked)}
                      />
                      <span>Unlimited N-Coins (∞ Display &amp; No Coin Deduction)</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-mono text-cyan-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={roleUnlimitedDiamonds}
                        onChange={(e) => setRoleUnlimitedDiamonds(e.target.checked)}
                      />
                      <span>Unlimited Diamonds (∞ Display &amp; No Diamond Deduction)</span>
                    </label>
                    <label className="flex items-center gap-2 text-xs font-mono text-emerald-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={roleFullInventory}
                        onChange={(e) => setRoleFullInventory(e.target.checked)}
                      />
                      <span>Full Inventory Unlock (All 92 Weapons, 92 Ultra Skins &amp; 7 Suits)</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-slate-300">DURATION</label>
                      <select
                        value={roleDuration}
                        onChange={(e) => setRoleDuration(e.target.value as any)}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      >
                        <option value="permanent">Permanent</option>
                        <option value="24h">24 Hours</option>
                        <option value="7d">7 Days</option>
                        <option value="30d">30 Days</option>
                        <option value="90d">90 Days</option>
                        <option value="custom">Custom Days</option>
                      </select>
                    </div>
                    {roleDuration === 'custom' && (
                      <div className="space-y-1">
                        <label className="block text-xs font-mono text-slate-300">DAYS</label>
                        <input
                          type="number"
                          min={1}
                          max={3650}
                          value={roleCustomDays}
                          onChange={(e) => setRoleCustomDays(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-mono text-slate-300">AUDIT REASON</label>
                    <input
                      type="text"
                      required
                      value={roleReason}
                      onChange={(e) => setRoleReason(e.target.value)}
                      className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                    />
                  </div>

                  <button
                    type="submit"
                    data-testid="dev-role-assign-btn"
                    className="w-full py-2.5 bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                  >
                    APPLY TIER &amp; ENTITLEMENT ASSIGNMENT
                  </button>
                </form>

                <div className="lg:col-span-7 p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-3">
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    FIVE-TIER PERMISSION ARCHITECTURE OVERVIEW
                  </h3>
                  <div className="space-y-2 text-xs font-mono">
                    <div className="p-3 bg-[#070b16] border border-white/10">
                      <strong className="text-slate-200">TIER 1 · STANDARD OPERATIVE:</strong>{' '}
                      Standard progression, normal wallet deductions, and public redeem claims.
                    </div>
                    <div className="p-3 bg-[#070b16] border border-emerald-400/30">
                      <strong className="text-emerald-300">TIER 2 · FREE ACCESS MEMBER:</strong>{' '}
                      Claims Owner-designated eligible Marketplace cosmetics at 0 cost (must claim in
                      Marketplace; never auto-equipped).
                    </div>
                    <div className="p-3 bg-[#070b16] border border-cyan-400/30">
                      <strong className="text-cyan-300">TIER 3 · UNLIMITED WALLET MEMBER:</strong>{' '}
                      Server-side <code className="text-white">unlimitedCoins</code> /{' '}
                      <code className="text-white">unlimitedDiamonds</code> entitlement displaying{' '}
                      <code className="text-[#FFD21F]">∞</code> in UI while keeping inventory unlocks separate unless explicitly granted.
                    </div>
                    <div className="p-3 bg-[#070b16] border border-purple-400/40">
                      <strong className="text-purple-300">
                        TIER 4 · CREATOR / LIMITED DEVELOPER:
                      </strong>{' '}
                      Unlimited wallet + all 92 weapons, 92 Ultra skins &amp; 7 operator suits
                      unlocked + access to the 8-page Creator Studio within Owner quotas.
                    </div>
                    <div className="p-3 bg-[#070b16] border border-[#FFD21F]/60">
                      <strong className="text-[#FFD21F]">
                        TIER 5 · OWNER (SUFIYAN / DEVELOPER):
                      </strong>{' '}
                      Permanent supreme authority over all 101 Command Center pages, economy, and
                      role assignments.
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: USERS & MODERATION */}
            {activeTab === 'users' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 space-y-3">
                  {/* Authoritative Server Search + Filter Bar */}
                  <div className="p-3 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        data-testid="dev-user-search-input"
                        type="text"
                        value={userSearch}
                        onChange={(e) => {
                          setUserSearch(e.target.value);
                          setDirPage(1);
                        }}
                        placeholder="Search by username, email, Player ID, or Firebase UID..."
                        className="flex-1 min-w-[200px] px-3 py-2 bg-[#070b16] border border-white/20 focus:border-cyan-400 focus:outline-none text-xs font-mono text-white rounded-[2px]"
                      />
                      <button
                        type="button"
                        onClick={() => fetchDirectoryUsers({ pageOverride: 1 })}
                        className="px-3 py-2 bg-cyan-500 hover:bg-cyan-400 text-[#050811] font-mono font-bold text-xs uppercase rounded-[2px] cursor-pointer"
                      >
                        SEARCH
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                      <select
                        aria-label="Filter by account type"
                        value={dirAccountFilter}
                        onChange={(e) => {
                          setDirAccountFilter(e.target.value as any);
                          setDirPage(1);
                        }}
                        className="px-2 py-1.5 bg-[#070b16] border border-white/15 text-slate-200 rounded-[2px]"
                      >
                        <option value="all">All Accounts</option>
                        <option value="registered">Registered Only</option>
                        <option value="guest">Guests Only</option>
                      </select>
                      <select
                        aria-label="Filter by tier"
                        value={dirTierFilter}
                        onChange={(e) => {
                          setDirTierFilter(e.target.value);
                          setDirPage(1);
                        }}
                        className="px-2 py-1.5 bg-[#070b16] border border-white/15 text-slate-200 rounded-[2px]"
                      >
                        <option value="all">All Tiers</option>
                        <option value="owner">L5 Owner</option>
                        <option value="creator">L4 Creator</option>
                        <option value="unlimited_wallet">L3 Unlimited</option>
                        <option value="free_access">L2 Free Access</option>
                        <option value="standard">L1 Standard</option>
                      </select>
                      <select
                        aria-label="Filter by account status"
                        value={dirStatusFilter}
                        onChange={(e) => {
                          setDirStatusFilter(e.target.value);
                          setDirPage(1);
                        }}
                        className="px-2 py-1.5 bg-[#070b16] border border-white/15 text-slate-200 rounded-[2px]"
                      >
                        <option value="all">All Statuses</option>
                        <option value="active">Active</option>
                        <option value="suspended">Suspended</option>
                        <option value="banned">Banned</option>
                      </select>
                      <select
                        aria-label="Sort players"
                        value={dirSortBy}
                        onChange={(e) => {
                          setDirSortBy(e.target.value as any);
                          setDirPage(1);
                        }}
                        className="px-2 py-1.5 bg-[#070b16] border border-white/15 text-slate-200 rounded-[2px]"
                      >
                        <option value="lastActive">Sort: Last Active</option>
                        <option value="createdAt">Sort: Newest</option>
                        <option value="username">Sort: Callsign</option>
                        <option value="level">Sort: Level</option>
                      </select>
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                      <span data-testid="dev-directory-count" className="tabular-nums">
                        Showing {filteredUsers.length} of {dirTotal} verified backend accounts (Page{' '}
                        {dirPage}/{dirTotalPages})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={dirPage <= 1 || dirLoading}
                          onClick={() => setDirPage((p) => Math.max(1, p - 1))}
                          className="px-2 py-0.5 bg-[#070b16] border border-white/15 disabled:opacity-40 text-slate-200 rounded-[2px] cursor-pointer"
                        >
                          ← PREV
                        </button>
                        <button
                          type="button"
                          disabled={dirPage >= dirTotalPages || dirLoading}
                          onClick={() => setDirPage((p) => Math.min(dirTotalPages, p + 1))}
                          className="px-2 py-0.5 bg-[#070b16] border border-white/15 disabled:opacity-40 text-slate-200 rounded-[2px] cursor-pointer"
                        >
                          NEXT →
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Explicit Error / Loading / Empty States */}
                  {dirError && (
                    <div className="p-3 bg-rose-950/70 border border-rose-500/50 rounded-[2px] flex items-center justify-between gap-2 text-xs font-mono text-rose-200">
                      <span>{dirError}</span>
                      <button
                        type="button"
                        onClick={() => fetchDirectoryUsers()}
                        className="px-2.5 py-1 bg-rose-500/20 border border-rose-400/50 text-rose-100 rounded-[2px] cursor-pointer"
                      >
                        RETRY
                      </button>
                    </div>
                  )}

                  {dirLoading ? (
                    <div className="space-y-2">
                      {[1, 2, 3, 4].map((n) => (
                        <div
                          key={n}
                          className="h-16 bg-[#0b1122] border border-white/10 rounded-[2px] animate-pulse"
                        />
                      ))}
                    </div>
                  ) : filteredUsers.length === 0 ? (
                    <div
                      data-testid="dev-directory-empty"
                      className="p-6 bg-[#0b1122] border border-white/10 rounded-[2px] text-center text-xs font-mono text-slate-400"
                    >
                      No player accounts match the current search or filters.
                    </div>
                  ) : (
                    <div
                      data-testid="dev-directory-list"
                      className="space-y-2 max-h-[520px] overflow-y-auto pr-1"
                    >
                      {filteredUsers.map((u) => (
                        <div
                          key={u.playerId}
                          data-testid={`dev-user-row-${u.playerId}`}
                          onClick={() => {
                            setSelectedUser(u);
                            setModNewUsername(u.username);
                          }}
                          className={`p-3 rounded-[2px] border cursor-pointer transition-colors space-y-2 ${
                            selectedUser?.playerId === u.playerId
                              ? 'bg-[#121e3a] border-cyan-400'
                              : 'bg-[#0b1122] border-white/15 hover:border-white/30'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span
                                  className={`w-2 h-2 rounded-full shrink-0 ${
                                    u.online ? 'bg-emerald-400' : 'bg-slate-600'
                                  }`}
                                  title={u.online ? 'Online' : 'Offline'}
                                />
                                <span className="font-display font-bold text-sm text-white truncate">
                                  {u.username}
                                </span>
                                <span className="px-1.5 py-0.5 text-[10px] font-mono bg-white/10 text-cyan-300 uppercase">
                                  {u.tier}
                                </span>
                                <span className="px-1.5 py-0.5 text-[10px] font-mono bg-slate-800 text-slate-200 uppercase">
                                  {u.authProvider === 'firebase_google'
                                    ? 'GOOGLE'
                                    : u.authProvider === 'firebase_email'
                                    ? 'FIREBASE EMAIL'
                                    : u.accountType === 'guest'
                                    ? 'GUEST'
                                    : 'EMAIL'}
                                </span>
                                {u.accountType !== 'guest' && (
                                  <span
                                    className={`px-1.5 py-0.5 text-[10px] font-mono uppercase ${
                                      u.emailVerified
                                        ? 'bg-emerald-500/20 text-emerald-300'
                                        : 'bg-amber-500/20 text-amber-300'
                                    }`}
                                  >
                                    {u.emailVerified ? 'VERIFIED' : 'UNVERIFIED'}
                                  </span>
                                )}
                                {u.status !== 'active' && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-mono bg-rose-500/20 text-rose-300 uppercase">
                                    {u.status}
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-mono text-slate-400 truncate">
                                ID: {u.playerId}
                                {u.firebaseUid ? ` · FB: ${u.firebaseUid.slice(0, 10)}…` : ''} ·{' '}
                                {u.accountType === 'guest'
                                  ? 'Guest Session'
                                  : u.email || 'Unlinked Email'}{' '}
                                · LVL {u.level} · {u.inventoryCount} items
                              </div>
                            </div>
                            <div className="text-right text-xs font-mono shrink-0 tabular-nums">
                              <div className="text-[#facc15] font-bold">
                                {u.unlimitedCoins
                                  ? '∞ N'
                                  : `${Number(u.coins ?? 0).toLocaleString()} N`}
                              </div>
                              <div className="text-cyan-300 font-bold">
                                {u.unlimitedDiamonds
                                  ? '∞ ♦'
                                  : `${Number(u.diamonds ?? 0).toLocaleString()} ♦`}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10 text-[10px] font-mono">
                            <span className="text-slate-500">
                              Joined {new Date(u.createdAtMs).toLocaleDateString()} · Last active{' '}
                              {new Date(u.lastSeenAtMs).toLocaleTimeString()}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  jumpWithRecipient(u, 'roles');
                                }}
                                className="px-2 py-0.5 bg-purple-500/15 hover:bg-purple-500/30 border border-purple-400/35 text-purple-200 rounded-[2px] cursor-pointer"
                              >
                                TIER
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  jumpWithRecipient(u, 'gifts');
                                }}
                                className="px-2 py-0.5 bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/35 text-amber-200 rounded-[2px] cursor-pointer"
                              >
                                GIFT
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  jumpWithRecipient(u, 'wallets');
                                }}
                                className="px-2 py-0.5 bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/35 text-cyan-200 rounded-[2px] cursor-pointer"
                              >
                                WALLET
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* User Inspector & Moderation Panel (with Direct Recipient Resolver) */}
                <div className="lg:col-span-5 space-y-3">
                  <div className="p-3 bg-[#0b1122] border border-white/15 rounded-[2px]">
                    <RecipientResolver
                      sessionToken={sessionToken}
                      compact
                      label="DIRECT LOOKUP FOR MODERATION"
                      placeholder="Username, email, or op_... ID"
                      selectedRecipient={selectedUser}
                      onSelect={(rec) => {
                        setSelectedUser(rec);
                        if (rec) setModNewUsername(rec.username);
                      }}
                    />
                  </div>
                  {selectedUser ? (
                    <form
                      onSubmit={handleUserModeration}
                      className="p-4 bg-[#0b1122] border border-cyan-500/40 rounded-[2px] space-y-3.5"
                    >
                      <div>
                        <div className="text-[10px] font-mono text-cyan-400 uppercase">
                          SELECTED OPERATOR INSPECTOR
                        </div>
                        <h3 className="text-lg font-display font-bold text-white">
                          {selectedUser.username}
                        </h3>
                        <div className="text-xs font-mono text-slate-400 tabular-nums">
                          Level {selectedUser.level} · Kills: {selectedUser.careerKills} · Matches:{' '}
                          {selectedUser.careerMatches} · Tier: {selectedUser.tier} ·{' '}
                          {selectedUser.unlimitedCoins
                            ? '∞ N'
                            : `${Number(selectedUser.coins ?? 0).toLocaleString()} N`}{' '}
                          /{' '}
                          {selectedUser.unlimitedDiamonds
                            ? '∞ ♦'
                            : `${Number(selectedUser.diamonds ?? 0).toLocaleString()} ♦`}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-mono text-slate-300">
                          ADMINISTRATIVE ACTION
                        </label>
                        <select
                          data-testid="dev-user-action-select"
                          value={modAction}
                          onChange={(e) => setModAction(e.target.value as any)}
                          className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                        >
                          <option value="unlock_all_items">
                            Unlock All 92 Weapons &amp; Ultra Skins
                          </option>
                          <option value="verify_email">Mark Email Verified</option>
                          <option value="force_rename">Force Callsign Rename</option>
                          <option value="mute_24h">Mute Chat (24 Hours)</option>
                          <option value="unmute">Unmute Chat</option>
                          <option value="suspend_24h">Suspend Account (24 Hours)</option>
                          <option value="ban">Permanent Ban</option>
                          <option value="unban">Lift Ban / Restore Active</option>
                          <option value="reset_progression">Reset Progression &amp; Stats</option>
                          <option value="revoke_sessions">Revoke All Active Sessions</option>
                        </select>
                      </div>

                      {modAction === 'force_rename' && (
                        <div className="space-y-1">
                          <label className="block text-xs font-mono text-slate-300">
                            NEW CALLSIGN
                          </label>
                          <input
                            type="text"
                            value={modNewUsername}
                            onChange={(e) => setModNewUsername(e.target.value)}
                            className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                          />
                        </div>
                      )}

                      <div className="space-y-1">
                        <label className="block text-xs font-mono text-slate-300">
                          MANDATORY AUDIT REASON
                        </label>
                        <input
                          type="text"
                          required
                          value={modReason}
                          onChange={(e) => setModReason(e.target.value)}
                          className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                        />
                      </div>

                      <button
                        type="submit"
                        data-testid="dev-user-action-submit-btn"
                        className="w-full py-2.5 bg-cyan-500 hover:bg-cyan-400 text-[#050811] font-display font-black text-xs uppercase tracking-wider rounded-[2px] cursor-pointer"
                      >
                        EXECUTE ADMINISTRATIVE ACTION
                      </button>
                    </form>
                  ) : (
                    <div className="p-6 bg-[#0b1122] border border-white/10 text-xs font-mono text-slate-400">
                      Click any operative in the directory or resolve a player above to inspect or
                      moderate.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: ECONOMY & WALLETS */}
            {activeTab === 'wallets' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <form
                  onSubmit={handleWalletGrant}
                  className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-3.5"
                >
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    DIRECT WALLET CURRENCY GRANT / DEDUCTION
                  </h3>
                  <RecipientResolver
                    sessionToken={sessionToken}
                    label="TARGET PLAYER (USERNAME, EMAIL, OR PLAYER ID)"
                    placeholder="Resolve exact player wallet target..."
                    selectedRecipient={grantResolvedRecipient}
                    onSelect={(rec) => {
                      setGrantResolvedRecipient(rec);
                      setGrantPlayerId(rec?.playerId || '');
                    }}
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-[#facc15]">
                        DELTA N-COINS (+/-)
                      </label>
                      <input
                        data-testid="dev-grant-coins-input"
                        type="number"
                        value={grantCoins}
                        onChange={(e) => setGrantCoins(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-cyan-300">
                        DELTA DIAMONDS (+/-)
                      </label>
                      <input
                        data-testid="dev-grant-diamonds-input"
                        type="number"
                        value={grantDiamonds}
                        onChange={(e) => setGrantDiamonds(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-mono text-slate-300">AUDIT REASON</label>
                    <input
                      type="text"
                      required
                      value={grantReason}
                      onChange={(e) => setGrantReason(e.target.value)}
                      className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                    />
                  </div>
                  <button
                    type="submit"
                    data-testid="dev-grant-submit-btn"
                    className="w-full py-2.5 bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                  >
                    APPLY WALLET GRANT / ADJUSTMENT
                  </button>
                </form>

                <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-3">
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    WALLET TRANSACTION LEDGER
                  </h3>
                  <div className="space-y-2 max-h-[420px] overflow-y-auto">
                    {(dashboard.walletLedger || []).map((entry: any, idx: number) => (
                      <div
                        key={entry.ledgerId || entry.id || `ledger-${idx}`}
                        className="p-2.5 bg-[#070b16] border border-white/10 text-xs font-mono flex items-center justify-between"
                      >
                        <div>
                          <div className="text-white font-bold">
                            {entry.txType.toUpperCase()} · {entry.playerId}
                          </div>
                          <div className="text-[11px] text-slate-400">{entry.reason}</div>
                        </div>
                        <div className="text-right">
                          <div className="text-[#facc15]">
                            {entry.deltaCoins >= 0 ? `+${entry.deltaCoins}` : entry.deltaCoins} N
                          </div>
                          <div className="text-cyan-300">
                            {entry.deltaDiamonds >= 0
                              ? `+${entry.deltaDiamonds}`
                              : entry.deltaDiamonds}{' '}
                            ♦
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 6: MARKETPLACE PRICING & SPECIAL OFFERS STUDIO (SECTION 7 + PHASE E/F/K ECONOMY STUDIO) */}
            {activeTab === 'marketplace' && (
              <div className="space-y-6" data-testid="dev-marketplace-studio">
                {/* Phase E/F/K: Split-Workspace 3D Marketplace Pricing, Economy Overview & Audit Log, 3-Environment Reward Config & 3D Crate Creator */}
                <DeveloperEconomyStudio
                  sessionToken={sessionToken}
                  marketplaceCatalog={dashboard.marketplaceCatalog}
                  onCatalogMutated={fetchDashboard}
                />

                {/* Part 1: Legacy Individual Product Price Control & Special Offers */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 p-4 bg-[#0b1122] border border-cyan-500/40 rounded-[2px] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-mono text-cyan-400 uppercase">
                          SECTION 7.1 · AUTHORITATIVE ITEM PRICE OVERRIDE CATALOGUE
                        </div>
                        <h3 className="text-base font-display font-bold text-white uppercase">
                          ALL 92 WEAPON SKINS, 7 OPERATOR SUITS, BANNERS &amp; BUNDLES
                        </h3>
                      </div>
                      <span className="px-2 py-0.5 text-[10px] font-mono bg-[#FFD21F]/20 text-[#FFD21F] border border-[#FFD21F]/40">
                        {Object.keys(dashboard.marketplaceCatalog?.overrides || {}).length} ACTIVE OVERRIDES
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={mpSearch}
                        onChange={(e) => setMpSearch(e.target.value)}
                        placeholder="Search by item name, ID, or weapon..."
                        className="flex-1 min-w-[180px] px-3 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                      {(['ALL', 'weapon_skin', 'character_skin', 'banner', 'emblem', 'bundle'] as const).map(
                        (cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setMpCategoryFilter(cat)}
                            className={`px-2 py-1 text-[10px] font-mono font-bold uppercase rounded-[2px] cursor-pointer ${
                              mpCategoryFilter === cat
                                ? 'bg-cyan-500 text-[#050811]'
                                : 'bg-[#070b16] text-slate-300 border border-white/15'
                            }`}
                          >
                            {cat === 'ALL' ? 'ALL' : cat.replace('_', ' ')}
                          </button>
                        )
                      )}
                    </div>

                    <div className="space-y-1.5 max-h-[380px] overflow-y-auto pr-1">
                      {[
                        ...MARKETPLACE_SUPPLY_BUNDLES.map((b) => ({
                          id: b.id,
                          name: b.name,
                          category: 'bundle',
                          costCoins: b.costType === 'coins' ? b.costAmount : 0,
                          costDiamonds: b.costType === 'diamonds' ? b.costAmount : 0,
                        })),
                        ...COSMETIC_CATALOG.map((c) => ({
                          id: c.id,
                          name: c.name,
                          category: c.category,
                          costCoins: c.creditCost,
                          costDiamonds: c.diamondCost || 0,
                        })),
                      ]
                        .filter((item) => {
                          if (mpCategoryFilter !== 'ALL' && item.category !== mpCategoryFilter) {
                            return false;
                          }
                          const q = mpSearch.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            item.name.toLowerCase().includes(q) ||
                            item.id.toLowerCase().includes(q)
                          );
                        })
                        .slice(0, 120)
                        .map((item) => {
                          const ov = dashboard.marketplaceCatalog?.overrides?.[item.id];
                          const effCoins = ov ? ov.costCoins : item.costCoins;
                          const effDiamonds = ov ? ov.costDiamonds : item.costDiamonds;
                          return (
                            <div
                              key={item.id}
                              onClick={() => {
                                setSelectedMpItemId(item.id);
                                setMpEditCoins(effCoins);
                                setMpEditDiamonds(effDiamonds);
                                setMpEditMode(ov?.currencyMode || 'both');
                              }}
                              className={`p-2.5 rounded-[2px] border cursor-pointer flex items-center justify-between gap-2 text-xs font-mono ${
                                selectedMpItemId === item.id
                                  ? 'bg-[#132042] border-[#FFD21F]'
                                  : 'bg-[#070b16] border-white/10 hover:border-cyan-400/50'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-white font-bold truncate">
                                  {item.name}{' '}
                                  <span className="text-[10px] text-slate-400">({item.id})</span>
                                </div>
                                <div className="text-[10px] text-slate-400 uppercase">
                                  {item.category} {ov ? '· CUSTOM OWNER OVERRIDE' : '· DEFAULT BASE'}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-[#FFD21F]">{effCoins.toLocaleString()} N</div>
                                <div className="text-cyan-300">{effDiamonds.toLocaleString()} ♦</div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>

                  <form
                    onSubmit={handleSaveMarketplacePrice}
                    className="lg:col-span-5 p-4 bg-[#0b1122] border border-[#FFD21F]/50 rounded-[2px] space-y-3"
                  >
                    <div className="text-[10px] font-mono text-[#FFD21F] uppercase">
                      SELECTED PRODUCT PRICING INSPECTOR
                    </div>
                    <h3 className="text-base font-display font-bold text-white uppercase">
                      EDIT ITEM PRICE OVERRIDE: {selectedMpItemId}
                    </h3>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-mono text-[#FFD21F]">
                          BASE N-COINS PRICE
                        </label>
                        <input
                          data-testid="dev-mkt-coins-input"
                          type="number"
                          min={0}
                          value={mpEditCoins}
                          onChange={(e) => setMpEditCoins(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-mono text-cyan-300">
                          BASE DIAMONDS PRICE
                        </label>
                        <input
                          data-testid="dev-mkt-diamonds-input"
                          type="number"
                          min={0}
                          value={mpEditDiamonds}
                          onChange={(e) => setMpEditDiamonds(Number(e.target.value))}
                          className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-slate-300">
                        ALLOWED PURCHASE CURRENCY MODE
                      </label>
                      <select
                        value={mpEditMode}
                        onChange={(e) => setMpEditMode(e.target.value as any)}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      >
                        <option value="both">Both N-Coins &amp; Diamonds Allowed</option>
                        <option value="coins">N-Coins Only</option>
                        <option value="diamonds">Diamonds Only</option>
                        <option value="preview_only">3D Preview Only (Direct Purchase Locked)</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="submit"
                        data-testid="dev-mkt-save-price-btn"
                        className="flex-1 py-2.5 bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                      >
                        SAVE LIVE PRICE OVERRIDE
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetMarketplacePrice(selectedMpItemId)}
                        className="px-3 py-2.5 bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-mono text-white uppercase rounded-[2px] cursor-pointer"
                      >
                        RESET DEFAULT
                      </button>
                    </div>
                  </form>
                </div>

                {/* Part 2: Promotional Special Offer & Discount Campaign Builder */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <form
                    onSubmit={handleCreateOfferCampaign}
                    className="lg:col-span-5 p-4 bg-[#0b1122] border border-emerald-400/50 rounded-[2px] space-y-3"
                  >
                    <div className="text-[10px] font-mono text-emerald-300 uppercase">
                      SECTION 7.2 · SPECIAL OFFER / DISCOUNT CAMPAIGN STUDIO
                    </div>
                    <h3 className="text-base font-display font-bold text-white uppercase">
                      LAUNCH PROMOTIONAL MARKETPLACE OFFER
                    </h3>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-mono text-slate-300">OFFER TITLE</label>
                        <input
                          data-testid="dev-offer-title-input"
                          type="text"
                          required
                          value={offerTitle}
                          onChange={(e) => setOfferTitle(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-mono text-slate-300">BADGE TEXT</label>
                        <input
                          type="text"
                          required
                          value={offerBadge}
                          onChange={(e) => setOfferBadge(e.target.value)}
                          className="w-full px-2.5 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono text-slate-300">SUBTITLE &amp; DESCRIPTION</label>
                      <input
                        type="text"
                        value={offerSubtitle}
                        onChange={(e) => setOfferSubtitle(e.target.value)}
                        placeholder="Subtitle"
                        className="w-full px-2.5 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white mb-1.5"
                      />
                      <input
                        type="text"
                        value={offerDesc}
                        onChange={(e) => setOfferDesc(e.target.value)}
                        placeholder="Promotional description..."
                        className="w-full px-2.5 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-mono text-[#FFD21F]">DISCOUNT %</label>
                        <input
                          data-testid="dev-offer-discount-input"
                          type="number"
                          min={5}
                          max={95}
                          value={offerDiscountPct}
                          onChange={(e) => setOfferDiscountPct(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-mono text-slate-300">DURATION</label>
                        <select
                          value={offerDuration}
                          onChange={(e) => setOfferDuration(e.target.value as any)}
                          className="w-full px-2 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        >
                          <option value="24h">24 Hours</option>
                          <option value="7d">7 Days</option>
                          <option value="30d">30 Days</option>
                          <option value="permanent">Permanent</option>
                          <option value="custom">Custom Hrs</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="block text-[11px] font-mono text-slate-300">THEME</label>
                        <select
                          value={offerTheme}
                          onChange={(e) => setOfferTheme(e.target.value as any)}
                          className="w-full px-2 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        >
                          <option value="solar_gold">Solar Gold</option>
                          <option value="cyber_cyan">Cyber Cyan</option>
                          <option value="crimson_overlord">Crimson Overlord</option>
                          <option value="emerald_matrix">Emerald Matrix</option>
                          <option value="violet_mythic">Violet Mythic</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono text-slate-300">
                        INCLUDED PRODUCT IDS (COMMA SEPARATED OR CLICK ITEM ABOVE)
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={offerSelectedItems.join(', ')}
                          onChange={(e) =>
                            setOfferSelectedItems(
                              e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                            )
                          }
                          className="flex-1 px-2.5 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!offerSelectedItems.includes(selectedMpItemId)) {
                              setOfferSelectedItems([...offerSelectedItems, selectedMpItemId]);
                            }
                          }}
                          className="px-2.5 py-1.5 bg-cyan-500/20 border border-cyan-400/50 text-[10px] font-mono text-cyan-200 uppercase cursor-pointer"
                        >
                          + ADD {selectedMpItemId}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      data-testid="dev-offer-publish-btn"
                      className="w-full py-2.5 bg-emerald-400 hover:bg-emerald-300 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                    >
                      PUBLISH LIVE SPECIAL OFFER CAMPAIGN
                    </button>
                  </form>

                  <div className="lg:col-span-7 p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-3">
                    <h3 className="text-base font-display font-bold text-white uppercase">
                      LIVE &amp; SCHEDULED SPECIAL OFFER CAMPAIGNS (
                      {(dashboard.marketplaceCatalog?.offers || []).length})
                    </h3>
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
                      {(dashboard.marketplaceCatalog?.offers || []).map((off: any) => (
                        <div
                          key={off.offerId}
                          className="p-3 bg-[#070b16] border border-white/15 rounded-[2px] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold bg-[#FFD21F] text-[#050811] uppercase">
                                  -{off.discountPercent}% · {off.badgeText}
                                </span>
                                <span className="text-sm font-display font-bold text-white">
                                  {off.title}
                                </span>
                              </div>
                              <div className="text-xs font-mono text-slate-400 mt-0.5">
                                {off.subtitle} · Items: {(off.itemIds || []).join(', ')}
                              </div>
                              <div className="text-[10px] font-mono text-cyan-300 mt-0.5">
                                Duration: {off.durationPreset} ·{' '}
                                {off.expiresAtMs
                                  ? `Expires ${new Date(off.expiresAtMs).toLocaleString()}`
                                  : 'Permanent'}
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase ${
                                off.terminated
                                  ? 'bg-rose-500/20 text-rose-300'
                                  : off.active && !off.paused
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {off.terminated
                                ? 'TERMINATED'
                                : off.active && !off.paused
                                ? 'LIVE'
                                : 'PAUSED'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
                            {!off.terminated && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleControlOfferCampaign(
                                    off.offerId,
                                    off.paused ? 'resume' : 'pause'
                                  )
                                }
                                className="px-2.5 py-1 bg-white/10 hover:bg-white/15 text-[10px] font-mono text-white uppercase rounded-[2px] cursor-pointer"
                              >
                                {off.paused ? 'RESUME' : 'PAUSE'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleControlOfferCampaign(off.offerId, 'extend_24h')}
                              className="px-2.5 py-1 bg-cyan-500/20 hover:bg-cyan-500/30 text-[10px] font-mono text-cyan-200 uppercase rounded-[2px] cursor-pointer"
                            >
                              +24H
                            </button>
                            <button
                              type="button"
                              onClick={() => handleControlOfferCampaign(off.offerId, 'extend_7d')}
                              className="px-2.5 py-1 bg-cyan-500/20 hover:bg-cyan-500/30 text-[10px] font-mono text-cyan-200 uppercase rounded-[2px] cursor-pointer"
                            >
                              +7 DAYS
                            </button>
                            {!off.terminated && (
                              <button
                                type="button"
                                onClick={() => handleControlOfferCampaign(off.offerId, 'terminate')}
                                className="px-2.5 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-[10px] font-mono text-amber-200 uppercase rounded-[2px] cursor-pointer"
                              >
                                TERMINATE
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleControlOfferCampaign(off.offerId, 'delete')}
                              className="px-2.5 py-1 bg-rose-500/20 hover:bg-rose-500/30 text-[10px] font-mono text-rose-200 uppercase rounded-[2px] cursor-pointer ml-auto"
                            >
                              DELETE
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: 6-DIGIT PROMOTIONAL REDEEM CODES */}
            {activeTab === 'campaigns' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handleCreateCampaign}
                  className="lg:col-span-5 p-4 bg-[#0b1122] border border-[#facc15]/50 rounded-[2px] space-y-3.5"
                >
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    GENERATE 6-DIGIT PROMOTIONAL CODE (FIRST 50 USERS)
                  </h3>

                  {lastGeneratedPlainCode && (
                    <div
                      data-testid="dev-generated-code-display"
                      className="p-3 bg-emerald-950/80 border border-emerald-400 rounded-[2px] text-center space-y-1"
                    >
                      <div className="text-[10px] font-mono text-emerald-300">
                        ACTIVE 6-DIGIT PROMO CODE
                      </div>
                      <div className="text-2xl font-mono font-black tracking-widest text-white">
                        {lastGeneratedPlainCode}
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-xs font-mono text-slate-300">CAMPAIGN TITLE</label>
                    <input
                      type="text"
                      required
                      value={campName}
                      onChange={(e) => setCampName(e.target.value)}
                      className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-slate-300">
                        CUSTOM 6-DIGIT CODE (OPT)
                      </label>
                      <input
                        data-testid="dev-campaign-code-input"
                        type="text"
                        maxLength={6}
                        value={campCustomCode}
                        onChange={(e) => setCampCustomCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="Auto if blank"
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-slate-300">
                        MAX CLAIMS (DEFAULT 50)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={campMaxClaims}
                        onChange={(e) => setCampMaxClaims(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-[#facc15]">
                        REWARD N-COINS
                      </label>
                      <input
                        type="number"
                        value={campCoins}
                        onChange={(e) => setCampCoins(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-cyan-300">
                        REWARD DIAMONDS
                      </label>
                      <input
                        type="number"
                        value={campDiamonds}
                        onChange={(e) => setCampDiamonds(Number(e.target.value))}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    data-testid="dev-campaign-create-btn"
                    className="w-full py-2.5 bg-gradient-to-r from-[#f59e0b] to-[#facc15] text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                  >
                    CREATE 6-DIGIT PROMOTIONAL CAMPAIGN
                  </button>
                </form>

                <div className="lg:col-span-7 p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-3">
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    ACTIVE &amp; HISTORICAL CAMPAIGNS ({dashboard.campaigns?.length || 0})
                  </h3>
                  <div className="space-y-2.5 max-h-[480px] overflow-y-auto">
                    {(dashboard.campaigns || []).map((c: any, idx: number) => (
                      <div
                        key={c.campaignId || c.id || `camp-${idx}`}
                        className="p-3 bg-[#070b16] border border-white/15 rounded-[2px] flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-display font-bold text-white">
                            {c.name || c.title} · Hint: {c.codeHint || c.codePreview}
                          </div>
                          <div className="text-xs font-mono text-slate-400">
                            Claims: {c.claimedCount}/{c.maxClaims} · Rewards: +{c.rewardCoins} N / +
                            {c.rewardDiamonds} ♦
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleCampaign(c.campaignId || c.id, !c.active)}
                          className={`px-3 py-1 text-xs font-mono font-bold rounded-[2px] cursor-pointer ${
                            c.active
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/50'
                              : 'bg-rose-500/20 text-rose-300 border border-rose-400/50'
                          }`}
                        >
                          {c.active ? 'ACTIVE' : 'DISABLED'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: PERSONALIZED GIFTS (SECTION 9) */}
            {activeTab === 'gifts' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handleCreatePersonalizedGift}
                  className="lg:col-span-5 p-4 bg-[#0b1122] border border-[#FFD21F]/50 rounded-[2px] space-y-3"
                >
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    SEND PERSONALIZED GIFT (FROM SUFIYAN)
                  </h3>

                  <RecipientResolver
                    sessionToken={sessionToken}
                    label="TARGET RECIPIENT (USERNAME, EMAIL, OR PLAYER ID)"
                    placeholder="Resolve exact player for gift delivery..."
                    selectedRecipient={giftResolvedRecipient}
                    onSelect={(rec) => {
                      setGiftResolvedRecipient(rec);
                      setGiftRecipientId(rec?.playerId || '');
                    }}
                  />

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-slate-300">GIFT HEADLINE</label>
                      <input
                        type="text"
                        required
                        value={giftTitle}
                        onChange={(e) => setGiftTitle(e.target.value)}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-xs font-mono text-slate-300">OCCASION THEME</label>
                      <select
                        value={giftOccasion}
                        onChange={(e) => setGiftOccasion(e.target.value as any)}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      >
                        <option value="special_drop">Special Drop</option>
                        <option value="celebration">Celebration</option>
                        <option value="seasonal_reward">Seasonal Reward</option>
                        <option value="legendary_delivery">Legendary Delivery</option>
                        <option value="anniversary">Anniversary</option>
                        <option value="welcome_gift">Welcome Gift</option>
                        <option value="tournament_champion">Tournament Champion</option>
                        <option value="vip_honor">VIP Honor</option>
                        <option value="creator_tribute">Creator Tribute</option>
                        <option value="custom_occasion">Custom Occasion</option>
                      </select>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="block text-xs font-mono text-slate-300">
                      PERSONAL MESSAGE FROM {giftSenderName.toUpperCase()}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={giftMessage}
                      onChange={(e) => setGiftMessage(e.target.value)}
                      className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono text-[#facc15]">N-COINS</label>
                      <input
                        type="number"
                        min={0}
                        value={giftCoins}
                        onChange={(e) => setGiftCoins(Number(e.target.value))}
                        className="w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono text-cyan-300">DIAMONDS</label>
                      <input
                        type="number"
                        min={0}
                        value={giftDiamonds}
                        onChange={(e) => setGiftDiamonds(Number(e.target.value))}
                        className="w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[11px] font-mono text-purple-300">BONUS XP</label>
                      <input
                        type="number"
                        min={0}
                        value={giftXp}
                        onChange={(e) => setGiftXp(Number(e.target.value))}
                        className="w-full px-2.5 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white rounded-[2px]"
                      />
                    </div>
                  </div>

                  {/* Optional Cosmetic Skin / Suit Grant + Time-Limited Special Entitlements */}
                  <div className="p-2.5 bg-[#070b16] border border-white/15 rounded-[2px] space-y-2">
                    <div className="space-y-1">
                      <label className="block text-[10px] font-mono text-cyan-300 uppercase">
                        OPTIONAL COSMETIC / ULTRA SKIN / OPERATOR SUIT REWARD
                      </label>
                      <select
                        value={giftCosmeticId}
                        onChange={(e) => setGiftCosmeticId(e.target.value)}
                        className="w-full px-2.5 py-1.5 bg-[#050811] border border-white/20 text-xs font-mono text-white"
                      >
                        <option value="">— No Specific Cosmetic Item —</option>
                        {COSMETIC_CATALOG.map((c) => (
                          <option key={c.id} value={c.id}>
                            [{c.category.toUpperCase()}] {c.name} ({c.id})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="text-[10px] font-mono font-bold text-[#FFD21F] uppercase pt-1">
                      SPECIAL ENTITLEMENT GRANTS &amp; DURATION
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono">
                      <label className="flex items-center gap-1.5 text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={giftUnlimitedCoins}
                          onChange={(e) => setGiftUnlimitedCoins(e.target.checked)}
                        />
                        <span>Unlimited N-Coins (∞)</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-cyan-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={giftUnlimitedDiamonds}
                          onChange={(e) => setGiftUnlimitedDiamonds(e.target.checked)}
                        />
                        <span>Unlimited Diamonds (∞)</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-emerald-200 cursor-pointer sm:col-span-2">
                        <input
                          type="checkbox"
                          checked={giftFullInventory}
                          onChange={(e) => setGiftFullInventory(e.target.checked)}
                        />
                        <span>Full Inventory Unlock (All 92 Weapons &amp; Ultra Skins)</span>
                      </label>
                    </div>
                    {(giftUnlimitedCoins || giftUnlimitedDiamonds || giftFullInventory) && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <select
                          value={giftEntitlementDuration}
                          onChange={(e) => setGiftEntitlementDuration(e.target.value as any)}
                          className="w-full px-2 py-1 bg-[#050811] border border-white/20 text-xs font-mono text-white"
                        >
                          <option value="permanent">Permanent</option>
                          <option value="24h">24 Hours</option>
                          <option value="7d">7 Days</option>
                          <option value="30d">30 Days</option>
                          <option value="90d">90 Days</option>
                          <option value="custom">Custom Hours</option>
                        </select>
                        {giftEntitlementDuration === 'custom' && (
                          <input
                            type="number"
                            min={1}
                            max={8760}
                            value={giftEntitlementHours}
                            onChange={(e) => setGiftEntitlementHours(Number(e.target.value))}
                            className="w-full px-2 py-1 bg-[#050811] border border-white/20 text-xs font-mono text-white"
                          />
                        )}
                      </div>
                    )}

                    <div className="pt-1 flex items-center justify-between gap-2 text-[10px] font-mono text-slate-400">
                      <span>Gift Expiry (0 = Never Expires):</span>
                      <input
                        type="number"
                        min={0}
                        max={8760}
                        value={giftExpiresInHours}
                        onChange={(e) => setGiftExpiresInHours(Number(e.target.value))}
                        className="w-24 px-2 py-1 bg-[#050811] border border-white/15 text-xs text-white rounded-[2px]"
                      />
                    </div>
                  </div>

                  {/* Pre-Dispatch Confirmation Summary Preview */}
                  {giftResolvedRecipient && (
                    <div
                      data-testid="dev-gift-confirmation-preview"
                      className="p-2.5 bg-amber-950/25 border border-amber-400/40 rounded-[2px] text-[11px] font-mono space-y-1"
                    >
                      <div className="text-amber-300 font-bold uppercase tracking-wider">
                        DISPATCH PREVIEW · READY TO SEND
                      </div>
                      <div className="text-slate-200">
                        To: <strong className="text-white">{giftResolvedRecipient.username}</strong>{' '}
                        ({giftResolvedRecipient.playerId}) · Occasion:{' '}
                        <span className="text-cyan-300">{giftOccasion}</span>
                      </div>
                      <div className="text-slate-300">
                        Package: +{Number(giftCoins).toLocaleString()} N-Coins · +
                        {Number(giftDiamonds).toLocaleString()} Diamonds
                        {giftXp > 0 ? ` · +${giftXp.toLocaleString()} XP` : ''}
                        {giftCosmeticId ? ` · Cosmetic: ${giftCosmeticId}` : ''}
                        {giftUnlimitedCoins ? ' · ∞ N-Coins' : ''}
                        {giftUnlimitedDiamonds ? ' · ∞ Diamonds' : ''}
                        {giftFullInventory ? ' · Full Arsenal' : ''}
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!giftResolvedRecipient && !giftRecipientId}
                    data-testid="dev-gift-send-btn"
                    className="w-full py-2.5 bg-gradient-to-r from-[#f59e0b] to-[#facc15] disabled:opacity-45 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                  >
                    DISPATCH ANIMATED PERSONALIZED GIFT
                  </button>
                </form>

                <div className="lg:col-span-7 p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-3">
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    DISPATCHED PERSONALIZED GIFTS ({dashboard.personalizedGifts?.length || 0})
                  </h3>
                  <div className="space-y-2 max-h-[540px] overflow-y-auto">
                    {(dashboard.personalizedGifts || []).map((g: any, idx: number) => {
                      const statusLabel = String(
                        g.status || (g.claimed ? 'CLAIMED' : 'PENDING')
                      ).toUpperCase();
                      const statusStyle =
                        statusLabel === 'CLAIMED'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
                          : statusLabel === 'EXPIRED'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/30'
                          : statusLabel === 'OPENED'
                          ? 'bg-purple-500/20 text-purple-300 border-purple-400/30'
                          : statusLabel === 'DELIVERED'
                          ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/30'
                          : 'bg-amber-500/20 text-amber-300 border-amber-400/30';
                      return (
                        <div
                          key={g.giftId || g.id || `gift-${idx}`}
                          className="p-3 bg-[#070b16] border border-white/10 text-xs font-mono flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-white font-bold">
                              {g.headline || g.title} → {g.recipientUsername} ({g.recipientPlayerId})
                            </div>
                            <div className="text-slate-400">{g.message}</div>
                            <div className="text-[#FFD21F] mt-0.5 tabular-nums">
                              +{Number(g.rewardCoins ?? 0).toLocaleString()} N / +
                              {Number(g.rewardDiamonds ?? 0).toLocaleString()} ♦
                              {g.rewardXp > 0 ? ` / +${Number(g.rewardXp).toLocaleString()} XP` : ''}
                              {g.rewardCosmeticIds?.length
                                ? ` · Items: ${g.rewardCosmeticIds.join(', ')}`
                                : ''}
                              {g.grantUnlimitedCoins ? ' · ∞ N-Coins' : ''}
                              {g.grantUnlimitedDiamonds ? ' · ∞ Diamonds' : ''}
                              {g.grantFullInventory ? ' · Full 92/92 Arsenal' : ''}
                              {g.entitlementDurationPreset ? ` (${g.entitlementDurationPreset})` : ''}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 text-[10px] font-bold uppercase border rounded-[2px] shrink-0 ${statusStyle}`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB: GIFT REQUESTS INBOX */}
            {activeTab === 'gift_requests' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 space-y-2.5 max-h-[520px] overflow-y-auto">
                  {(dashboard.giftRequests || []).length === 0 ? (
                    <div className="p-6 bg-[#0b1122] border border-white/10 text-xs font-mono text-slate-400">
                      No player gift requests in inbox.
                    </div>
                  ) : (
                    (dashboard.giftRequests || []).map((req: any, idx: number) => (
                      <div
                        key={req.requestId || req.id || `greq-${idx}`}
                        onClick={() => setSelectedGiftReq(req)}
                        className={`p-3.5 rounded-[2px] border cursor-pointer space-y-1 ${
                          selectedGiftReq?.requestId === req.requestId
                            ? 'bg-[#121e3a] border-cyan-400'
                            : 'bg-[#0b1122] border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-display font-bold text-white">
                            {req.requesterUsername || req.username} · Requested:{' '}
                            {req.requestedItemOrCurrency || req.requestedItemName}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-mono bg-cyan-500/20 text-cyan-300 uppercase">
                            {req.status}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300">{req.reason}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="lg:col-span-5">
                  {selectedGiftReq ? (
                    <form
                      onSubmit={handleResolveGiftRequest}
                      className="p-4 bg-[#0b1122] border border-cyan-500/40 rounded-[2px] space-y-3"
                    >
                      <h3 className="text-base font-display font-bold text-white uppercase">
                        RESOLVE GIFT REQUEST #{selectedGiftReq.requestId}
                      </h3>
                      <select
                        value={giftReqStatus}
                        onChange={(e) => setGiftReqStatus(e.target.value as any)}
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                      >
                        <option value="approved">Approve &amp; Dispatch Animated Gift</option>
                        <option value="granted_alternative">Grant Alternative Reward</option>
                        <option value="clarification_requested">Request Clarification</option>
                        <option value="declined">Decline Request</option>
                      </select>
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="number"
                          value={giftReqCoins}
                          onChange={(e) => setGiftReqCoins(Number(e.target.value))}
                          placeholder="Coins"
                          className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        />
                        <input
                          type="number"
                          value={giftReqDiamonds}
                          onChange={(e) => setGiftReqDiamonds(Number(e.target.value))}
                          placeholder="Diamonds"
                          className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        />
                      </div>
                      <input
                        type="text"
                        value={giftReqNote}
                        onChange={(e) => setGiftReqNote(e.target.value)}
                        placeholder="Note to player..."
                        className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                      />
                      <button
                        type="submit"
                        data-testid="dev-gift-req-resolve-btn"
                        className="w-full py-2.5 bg-cyan-500 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                      >
                        SUBMIT DECISION
                      </button>
                    </form>
                  ) : (
                    <div className="p-6 bg-[#0b1122] border border-white/10 text-xs font-mono text-slate-400">
                      Select a player gift request to review.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 6: PLAYER REPORTS & SUPPORT */}
            {activeTab === 'reports' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 space-y-2.5 max-h-[540px] overflow-y-auto">
                  {(dashboard.reports || []).length === 0 ? (
                    <div className="p-6 bg-[#0b1122] border border-white/10 text-xs font-mono text-slate-400">
                      No player reports in queue.
                    </div>
                  ) : (
                    (dashboard.reports || []).map((r: any, idx: number) => (
                      <div
                        key={r.reportId || r.id || `rep-${idx}`}
                        onClick={() => {
                          setSelectedReport(r);
                          setReportStatusDraft(r.status);
                          setReportPriorityDraft(r.priority);
                          setReportPublicNote(r.publicResolutionNote || '');
                        }}
                        className={`p-3.5 rounded-[2px] border cursor-pointer space-y-1 ${
                          selectedReport?.reportId === r.reportId
                            ? 'bg-[#121e3a] border-cyan-400'
                            : 'bg-[#0b1122] border-white/15'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-display font-bold text-white">
                            {r.subject}
                          </span>
                          <span className="px-2 py-0.5 text-[10px] font-mono bg-cyan-500/20 text-cyan-300 uppercase">
                            {r.status} · {r.priority}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-400">
                          From: {r.reporterUsername} · Category: {r.category}{' '}
                          {r.reportedUsername ? `· Reported: ${r.reportedUsername}` : ''}
                        </div>
                        <p className="text-xs text-slate-300 line-clamp-2">{r.description}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="lg:col-span-5">
                  {selectedReport ? (
                    <form
                      onSubmit={handleUpdateReport}
                      className="p-4 bg-[#0b1122] border border-cyan-500/40 rounded-[2px] space-y-3"
                    >
                      <h3 className="text-base font-display font-bold text-white uppercase">
                        MANAGE REPORT #{selectedReport.reportId}
                      </h3>
                      <p className="text-xs text-slate-300 bg-[#070b16] p-3 border border-white/10">
                        {selectedReport.description}
                      </p>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-mono text-slate-400">
                            STATUS
                          </label>
                          <select
                            value={reportStatusDraft}
                            onChange={(e) => setReportStatusDraft(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                          >
                            <option value="New">New</option>
                            <option value="Reviewing">Reviewing</option>
                            <option value="Investigating">Investigating</option>
                            <option value="Waiting">Waiting</option>
                            <option value="Resolved">Resolved</option>
                            <option value="Rejected">Rejected</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-mono text-slate-400">
                            PRIORITY
                          </label>
                          <select
                            value={reportPriorityDraft}
                            onChange={(e) => setReportPriorityDraft(e.target.value)}
                            className="w-full px-2.5 py-1.5 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                          >
                            <option value="low">low</option>
                            <option value="normal">normal</option>
                            <option value="high">high</option>
                            <option value="critical">critical</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[11px] font-mono text-slate-400">
                          PRIVATE INTERNAL ADMIN NOTE (HIDDEN FROM PLAYER)
                        </label>
                        <input
                          type="text"
                          value={reportInternalNote}
                          onChange={(e) => setReportInternalNote(e.target.value)}
                          placeholder="Internal investigation note..."
                          className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-mono text-slate-400">
                          PUBLIC RESOLUTION NOTE (VISIBLE TO REPORTER)
                        </label>
                        <input
                          type="text"
                          value={reportPublicNote}
                          onChange={(e) => setReportPublicNote(e.target.value)}
                          placeholder="Resolution summary for reporter..."
                          className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                        />
                      </div>
                      <button
                        type="submit"
                        data-testid="dev-report-save-btn"
                        className="w-full py-2.5 bg-cyan-500 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                      >
                        SAVE REPORT UPDATE
                      </button>
                    </form>
                  ) : (
                    <div className="p-6 bg-[#0b1122] border border-white/10 text-xs font-mono text-slate-400">
                      Select a report to inspect and update.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 7: CHAT MODERATION */}
            {activeTab === 'chat' && (
              <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-3">
                <h3 className="text-base font-display font-bold text-white uppercase">
                  GLOBAL CHAT FEED &amp; MESSAGE MODERATION ({dashboard.globalChat?.length || 0})
                </h3>
                <div className="space-y-2 max-h-[500px] overflow-y-auto">
                  {(dashboard.globalChat || []).map((msg: any, idx: number) => (
                    <div
                      key={msg.id || msg.messageId || `chat-${idx}`}
                      className="p-3 bg-[#070b16] border border-white/10 flex items-center justify-between gap-3 text-xs font-mono"
                    >
                      <div>
                        <span className="text-cyan-400 font-bold">{msg.senderCallsign}</span>
                        <span className="text-slate-500"> ({msg.senderPlayerId}): </span>
                        <span className="text-white">{msg.text}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteChatMessage(msg.id)}
                        className="px-2.5 py-1 bg-rose-900/70 hover:bg-rose-800 text-rose-200 text-[10px] rounded-[2px] cursor-pointer"
                      >
                        DELETE MSG
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 8: ANNOUNCEMENTS & NEWS */}
            {activeTab === 'announcements' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handlePublishAnnouncement}
                  className="lg:col-span-5 p-4 bg-[#0b1122] border border-cyan-500/40 rounded-[2px] space-y-3"
                >
                  <h3 className="text-base font-display font-bold text-white uppercase">
                    PUBLISH OFFICIAL ANNOUNCEMENT / PATCH NOTES
                  </h3>
                  <input
                    data-testid="dev-ann-title-input"
                    type="text"
                    required
                    value={annTitle}
                    onChange={(e) => setAnnTitle(e.target.value)}
                    placeholder="Announcement Title"
                    className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                  />
                  <select
                    value={annCategory}
                    onChange={(e) => setAnnCategory(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                  >
                    <option value="update">Game Update</option>
                    <option value="patch_notes">Patch Notes</option>
                    <option value="maintenance">Server Maintenance</option>
                    <option value="security">Security Advisory</option>
                    <option value="event">Live Event</option>
                    <option value="promo">Promotional Drop</option>
                  </select>
                  <input
                    data-testid="dev-ann-summary-input"
                    type="text"
                    required
                    value={annSummary}
                    onChange={(e) => setAnnSummary(e.target.value)}
                    placeholder="Short Summary Headline"
                    className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                  />
                  <textarea
                    data-testid="dev-ann-body-input"
                    rows={4}
                    required
                    value={annBody}
                    onChange={(e) => setAnnBody(e.target.value)}
                    placeholder="Full Announcement Body..."
                    className="w-full px-3 py-2 bg-[#070b16] border border-white/20 text-xs font-mono text-white"
                  />
                  <label className="flex items-center gap-2 text-xs font-mono text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={annPinned}
                      onChange={(e) => setAnnPinned(e.target.checked)}
                    />
                    <span>Pin to top of Player News Center</span>
                  </label>
                  <button
                    type="submit"
                    data-testid="dev-ann-submit-btn"
                    className="w-full py-2.5 bg-cyan-500 text-[#050811] font-display font-black text-xs uppercase rounded-[2px] cursor-pointer"
                  >
                    PUBLISH ANNOUNCEMENT
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-2.5">
                  {(dashboard.announcements || []).map((a: any, idx: number) => (
                    <div
                      key={a.announcementId || a.id || `ann-${idx}`}
                      className="p-3.5 bg-[#0b1122] border border-white/15 rounded-[2px] flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-display font-bold text-white">{a.title}</div>
                        <div className="text-xs text-cyan-300">{a.summary}</div>
                        <p className="text-xs text-slate-400">{a.body}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAnnouncement(a.announcementId)}
                        className="px-2.5 py-1 bg-rose-900/70 text-rose-200 text-[10px] font-mono rounded-[2px] cursor-pointer shrink-0"
                      >
                        DELETE
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 9: GAME CONTENT & CATALOGUE */}
            {activeTab === 'catalogue' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px]">
                    <div className="text-xs font-mono text-cyan-400">WEAPONS ARSENAL</div>
                    <div className="text-2xl font-display font-black text-white">
                      {ALL_WEAPONS_LIST.length} WEAPONS
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-1">
                      Rifles, SMGs, Shotguns, LMGs, Marksman, Snipers, Pistols, Launchers, Melee
                    </div>
                  </div>
                  <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px]">
                    <div className="text-xs font-mono text-[#facc15]">DEPLOYABLE ARENAS</div>
                    <div className="text-2xl font-display font-black text-white">4 MAPS</div>
                    <div className="text-xs font-mono text-slate-400 mt-1">
                      Neon Foundry · Dustline Outpost · Skyport Terminal · Neo-Cyberia 1999
                    </div>
                  </div>
                  <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px]">
                    <div className="text-xs font-mono text-emerald-400">COMBAT MODES</div>
                    <div className="text-2xl font-display font-black text-white">
                      {Object.keys(GAME_MODE_CATALOG).length} MODES
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-1">
                      Training, FFA, TDM, Gun Game, Hardpoint, Custom, Practice Bots
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 10: ERROR DIAGNOSTICS */}
            {activeTab === 'errors' && (
              <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-3">
                <h3 className="text-base font-display font-bold text-white uppercase">
                  STRUCTURED ERROR &amp; DIAGNOSTICS MONITOR ({dashboard.errors?.length || 0})
                </h3>
                {(dashboard.errors || []).length === 0 ? (
                  <div className="p-6 text-center text-xs font-mono text-emerald-400">
                    Zero unresolved runtime errors recorded.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(dashboard.errors || []).map((err: any, idx: number) => (
                      <div
                        key={err.errorId || err.id || `err-${idx}`}
                        className="p-3 bg-[#070b16] border border-white/10 flex items-center justify-between gap-3 text-xs font-mono"
                      >
                        <div className="min-w-0">
                          <div className="text-rose-300 font-bold break-words">
                            [{String(err.source || 'server').toUpperCase()}] {err.message} (×
                            {err.occurrences ?? 1})
                          </div>
                          <div className="text-[10px] text-slate-400">
                            Last seen: {new Date(err.lastSeenAtMs || Date.now()).toLocaleString()}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-[2px] ${
                              err.resolved
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {err.resolved ? 'RESOLVED' : 'OPEN'}
                          </span>
                          {!err.resolved && err.errorId && (
                            <button
                              type="button"
                              onClick={() => handleResolveError(err.errorId)}
                              className="px-2.5 py-1 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 text-[10px] font-bold uppercase rounded-[2px] cursor-pointer"
                            >
                              RESOLVE
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 11: APPEND-ONLY AUDIT LOGS */}
            {activeTab === 'audit' && (
              <div className="p-4 bg-[#0b1122] border border-white/15 rounded-[2px] space-y-3">
                <h3 className="text-base font-display font-bold text-white uppercase">
                  APPEND-ONLY OWNER ADMINISTRATIVE AUDIT LOG ({dashboard.auditLogs?.length || 0})
                </h3>
                <div className="space-y-2 max-h-[520px] overflow-y-auto">
                  {(dashboard.auditLogs || []).map((log: any, idx: number) => (
                    <div
                      key={log.auditId || log.id || `audit-${idx}`}
                      className="p-3 bg-[#070b16] border border-white/10 text-xs font-mono flex items-center justify-between"
                    >
                      <div>
                        <span className="text-cyan-400 font-bold">{log.action}</span>
                        <span className="text-slate-400">
                          {' '}
                          → {log.targetType}:{log.targetId}
                        </span>
                        <div className="text-slate-300 mt-0.5">Reason: {log.reason}</div>
                      </div>
                      <div className="text-right text-[10px] text-slate-400">
                        <div>{log.actorEmail}</div>
                        <div>{new Date(log.createdAtMs).toLocaleString()}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {/* TAB 16: MATCHMAKING & PARTY DIAGNOSTICS (SANITIZED, OWNER-ONLY) */}
            {activeTab === 'matchmaking' && (
              <div
                data-testid="dev-matchmaking-diagnostics"
                className="p-4 bg-[#0b1122] border border-cyan-500/30 rounded-[2px] space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-display font-bold text-white uppercase">
                      LIVE MATCHMAKING &amp; PARTY DIAGNOSTICS
                    </h3>
                    <p className="font-mono text-[11px] text-slate-400">
                      Sanitized server-authoritative queue, party sync, proposal, and correlation telemetry. Zero tokens, passwords, or private DMs exposed.
                    </p>
                  </div>
                  <button
                    type="button"
                    data-testid="dev-mm-diag-refresh-btn"
                    onClick={() => void loadMatchmakingDiagnostics()}
                    disabled={mmDiagLoading}
                    className="px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-200 font-mono text-xs font-bold uppercase rounded-[2px] cursor-pointer disabled:opacity-50"
                  >
                    {mmDiagLoading ? 'REFRESHING...' : 'REFRESH TELEMETRY'}
                  </button>
                </div>

                {mmDiagError && (
                  <div className="p-3 bg-rose-950/75 border border-rose-500/50 text-rose-100 font-mono text-xs">
                    {mmDiagError}
                  </div>
                )}

                {mmDiagnostics && (
                  <div className="space-y-4">
                    {/* Counters Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono">
                      {[
                        ['ACTIVE TICKETS', mmDiagnostics.activeTickets.length, 'text-cyan-300'],
                        ['ACTIVE PARTIES', mmDiagnostics.activeParties.length, 'text-amber-300'],
                        ['OPEN PROPOSALS', mmDiagnostics.activeProposals.length, 'text-purple-300'],
                        ['FORMING MATCHES', mmDiagnostics.formingMatches.length, 'text-emerald-300'],
                        ['MERGED PROPOSALS', mmDiagnostics.counters.totalProposalsAccepted, 'text-emerald-300'],
                        ['RECONNECT RECOVERIES', mmDiagnostics.counters.reconnectsRecovered, 'text-sky-300'],
                      ].map(([label, val, cls]) => (
                        <div
                          key={String(label)}
                          className="p-2.5 bg-[#070b16] border border-white/10 rounded-[2px]"
                        >
                          <div className="text-[9px] text-slate-400 uppercase">{label}</div>
                          <div className={`text-xl font-bold tabular-nums mt-0.5 ${cls}`}>{val}</div>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 font-mono text-[11px] bg-[#070b16] border border-white/10 p-2.5 rounded-[2px]">
                      <div>Total Tickets: <strong className="text-white">{mmDiagnostics.counters.totalTicketsCreated}</strong></div>
                      <div>Matches Formed: <strong className="text-cyan-300">{mmDiagnostics.counters.totalMatchesFormed}</strong></div>
                      <div>Proposals Offered: <strong className="text-amber-300">{mmDiagnostics.counters.totalProposalsOffered}</strong></div>
                      <div>Declined/Expired: <strong className="text-slate-300">{mmDiagnostics.counters.totalProposalsDeclined} / {mmDiagnostics.counters.totalProposalsExpired}</strong></div>
                    </div>

                    {/* Active Tickets & Parties */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      <div className="p-3 bg-[#070b16] border border-white/10 rounded-[2px] space-y-2">
                        <div className="font-mono text-[11px] font-bold uppercase text-cyan-300">
                          ACTIVE QUEUE TICKETS ({mmDiagnostics.activeTickets.length})
                        </div>
                        {mmDiagnostics.activeTickets.length === 0 ? (
                          <div className="font-mono text-xs text-slate-500">No active tickets in queue.</div>
                        ) : (
                          <div className="space-y-1.5 max-h-[220px] overflow-y-auto">
                            {mmDiagnostics.activeTickets.map((t) => (
                              <div
                                key={t.queueId}
                                className="p-2 bg-[#0d1426] border border-white/10 font-mono text-[11px] flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-white font-bold truncate">
                                    {t.queueId} · {t.mode} · {t.mapPreference}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    Party: {t.partyId || 'Solo'} ({t.memberCount}p) · Wait {t.ageSec}s
                                    {t.longWaitWarningActive ? ' · 20s WARN' : ''}
                                  </div>
                                </div>
                                <span className="text-[10px] text-cyan-300 shrink-0">
                                  {t.activeProposalId ? 'PROPOSAL' : 'SEARCHING'}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-3 bg-[#070b16] border border-white/10 rounded-[2px] space-y-2">
                        <div className="font-mono text-[11px] font-bold uppercase text-amber-300">
                          ACTIVE PARTIES ({mmDiagnostics.activeParties.length})
                        </div>
                        {mmDiagnostics.activeParties.length === 0 ? (
                          <div className="font-mono text-xs text-slate-500">No active parties.</div>
                        ) : (
                          <div className="space-y-1.5 max-h-[220px] overflow-y-auto">
                            {mmDiagnostics.activeParties.map((p) => (
                              <div
                                key={p.partyId}
                                className="p-2 bg-[#0d1426] border border-white/10 font-mono text-[11px] flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="text-white font-bold truncate">
                                    {p.partyId} · v{p.version} · {p.mode} ({p.mapPreference})
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    Members: {p.memberCount}/{p.maxSize} · Ticket: {p.activeTicketId || 'None'}
                                  </div>
                                </div>
                                <span className="text-[10px] text-amber-300 uppercase shrink-0">
                                  {p.partyStatus}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Recent Correlation Events */}
                    <div className="p-3 bg-[#070b16] border border-white/10 rounded-[2px] space-y-2">
                      <div className="font-mono text-[11px] font-bold uppercase text-slate-300">
                        RECENT CORRELATION EVENTS ({mmDiagnostics.recentEvents.length})
                      </div>
                      <div className="space-y-1 max-h-[240px] overflow-y-auto font-mono text-[11px]">
                        {mmDiagnostics.recentEvents.length === 0 ? (
                          <div className="text-slate-500">No matchmaking events logged yet.</div>
                        ) : (
                          [...mmDiagnostics.recentEvents].reverse().map((ev, idx) => (
                            <div
                              key={`${ev.correlationId}-${idx}`}
                              className="px-2 py-1.5 bg-[#0d1426] border border-white/5 flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <span className="text-cyan-400 font-bold">{ev.kind}</span>
                                <span className="text-slate-400"> [{ev.correlationId}]</span>
                                <span className="text-slate-200"> — {ev.detail}</span>
                              </div>
                              <span className="text-[10px] text-slate-500 shrink-0">
                                {new Date(ev.ts).toLocaleTimeString()}
                              </span>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </main>
        </div>
      )}
    </div>
  );
};
