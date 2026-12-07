-- OPERATION ZERO — Complete Relational Database Schema & Migration Blueprint
-- Compatible with PostgreSQL 15+ (DATABASE_URL)

CREATE TABLE IF NOT EXISTS users (
  player_id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(32) NOT NULL,
  normalized_username VARCHAR(32) NOT NULL UNIQUE,
  email VARCHAR(255) UNIQUE,
  normalized_email VARCHAR(255) UNIQUE,
  account_type VARCHAR(16) NOT NULL DEFAULT 'registered', -- 'registered' | 'guest' | 'owner'
  role VARCHAR(16) NOT NULL DEFAULT 'player', -- 'player' | 'owner'
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(24) NOT NULL DEFAULT 'active', -- 'active' | 'muted' | 'suspended' | 'banned' | 'deleted'
  status_reason TEXT,
  status_expires_at BIGINT,
  upgraded_from_guest_id VARCHAR(64) UNIQUE,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL,
  last_login_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_normalized_username ON users(normalized_username);
CREATE INDEX IF NOT EXISTS idx_users_normalized_email ON users(normalized_email);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

CREATE TABLE IF NOT EXISTS user_credentials (
  player_id VARCHAR(64) PRIMARY KEY REFERENCES users(player_id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL,
  password_salt VARCHAR(128) NOT NULL,
  algorithm VARCHAR(32) NOT NULL DEFAULT 'scrypt',
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until BIGINT NOT NULL DEFAULT 0,
  password_updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS email_verifications (
  verification_id VARCHAR(64) PRIMARY KEY,
  player_id VARCHAR(64) NOT NULL REFERENCES users(player_id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  code_hash VARCHAR(128) NOT NULL,
  token_hash VARCHAR(128) NOT NULL,
  expires_at BIGINT NOT NULL,
  consumed_at BIGINT,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  reset_id VARCHAR(64) PRIMARY KEY,
  player_id VARCHAR(64) NOT NULL REFERENCES users(player_id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  code_hash VARCHAR(128) NOT NULL,
  token_hash VARCHAR(128) NOT NULL,
  expires_at BIGINT NOT NULL,
  consumed_at BIGINT,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(64) PRIMARY KEY,
  token_hash VARCHAR(128) NOT NULL UNIQUE,
  refresh_token_hash VARCHAR(128) NOT NULL UNIQUE,
  player_id VARCHAR(64) NOT NULL REFERENCES users(player_id) ON DELETE CASCADE,
  account_type VARCHAR(16) NOT NULL,
  role VARCHAR(16) NOT NULL DEFAULT 'player',
  device_label VARCHAR(128) NOT NULL DEFAULT 'Web Browser',
  ip_hint VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
  user_agent TEXT,
  remember_me BOOLEAN NOT NULL DEFAULT TRUE,
  created_at BIGINT NOT NULL,
  last_active_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  revoked_at BIGINT
);

CREATE INDEX IF NOT EXISTS idx_sessions_player_id ON sessions(player_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);

CREATE TABLE IF NOT EXISTS guest_sessions (
  guest_id VARCHAR(64) PRIMARY KEY,
  player_id VARCHAR(64) NOT NULL REFERENCES users(player_id) ON DELETE CASCADE,
  callsign VARCHAR(32) NOT NULL,
  upgraded_to_player_id VARCHAR(64),
  upgraded_at BIGINT,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS player_profiles (
  player_id VARCHAR(64) PRIMARY KEY REFERENCES users(player_id) ON DELETE CASCADE,
  callsign VARCHAR(32) NOT NULL,
  level INTEGER NOT NULL DEFAULT 1,
  xp INTEGER NOT NULL DEFAULT 0,
  equipped_weapon_id VARCHAR(64) NOT NULL DEFAULT 'assault_rifle',
  equipped_character_skin VARCHAR(64) NOT NULL DEFAULT 'char_vanguard_default',
  equipped_weapon_skin VARCHAR(64) NOT NULL DEFAULT 'skin_factory_slate',
  equipped_emblem VARCHAR(64) NOT NULL DEFAULT 'emblem_zero_recruit',
  career_kills INTEGER NOT NULL DEFAULT 0,
  career_deaths INTEGER NOT NULL DEFAULT 0,
  career_matches INTEGER NOT NULL DEFAULT 0,
  career_wins INTEGER NOT NULL DEFAULT 0,
  career_headshots INTEGER NOT NULL DEFAULT 0,
  privacy_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  profile_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS player_inventory (
  player_id VARCHAR(64) NOT NULL REFERENCES users(player_id) ON DELETE CASCADE,
  item_id VARCHAR(64) NOT NULL,
  item_type VARCHAR(32) NOT NULL, -- 'weapon' | 'character_skin' | 'weapon_skin' | 'bundle' | 'emblem'
  acquired_via VARCHAR(32) NOT NULL DEFAULT 'default',
  acquired_at BIGINT NOT NULL,
  PRIMARY KEY (player_id, item_id)
);

CREATE TABLE IF NOT EXISTS player_loadouts (
  player_id VARCHAR(64) PRIMARY KEY REFERENCES users(player_id) ON DELETE CASCADE,
  active_preset_id VARCHAR(32) NOT NULL DEFAULT 'preset_1',
  presets_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_balances (
  player_id VARCHAR(64) PRIMARY KEY REFERENCES users(player_id) ON DELETE CASCADE,
  coins BIGINT NOT NULL DEFAULT 12500,
  diamonds BIGINT NOT NULL DEFAULT 38500,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS wallet_ledger (
  ledger_id VARCHAR(64) PRIMARY KEY,
  player_id VARCHAR(64) NOT NULL REFERENCES users(player_id) ON DELETE CASCADE,
  tx_type VARCHAR(32) NOT NULL, -- 'grant' | 'purchase' | 'redeem' | 'admin_adjust' | 'match_reward'
  delta_coins BIGINT NOT NULL DEFAULT 0,
  delta_diamonds BIGINT NOT NULL DEFAULT 0,
  balance_coins_after BIGINT NOT NULL,
  balance_diamonds_after BIGINT NOT NULL,
  reference_id VARCHAR(128),
  reason TEXT,
  actor_id VARCHAR(64),
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS purchases (
  transaction_id VARCHAR(64) PRIMARY KEY,
  player_id VARCHAR(64) NOT NULL REFERENCES users(player_id) ON DELETE CASCADE,
  item_id VARCHAR(64) NOT NULL,
  currency VARCHAR(16) NOT NULL,
  cost BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS redeem_campaigns (
  campaign_id VARCHAR(64) PRIMARY KEY,
  code_hash VARCHAR(128) NOT NULL UNIQUE,
  code_hint VARCHAR(16) NOT NULL,
  title VARCHAR(128) NOT NULL,
  max_claims INTEGER NOT NULL DEFAULT 50,
  claimed_count INTEGER NOT NULL DEFAULT 0,
  reward_coins BIGINT NOT NULL DEFAULT 0,
  reward_diamonds BIGINT NOT NULL DEFAULT 0,
  reward_cosmetics_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS redeem_claims (
  claim_id VARCHAR(64) PRIMARY KEY,
  campaign_id VARCHAR(64) NOT NULL REFERENCES redeem_campaigns(campaign_id) ON DELETE CASCADE,
  player_id VARCHAR(64) NOT NULL REFERENCES users(player_id) ON DELETE CASCADE,
  claimed_at BIGINT NOT NULL,
  UNIQUE(campaign_id, player_id)
);

CREATE TABLE IF NOT EXISTS friendships (
  player_a VARCHAR(64) NOT NULL,
  player_b VARCHAR(64) NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (player_a, player_b)
);

CREATE TABLE IF NOT EXISTS friend_requests (
  request_id VARCHAR(64) PRIMARY KEY,
  from_player_id VARCHAR(64) NOT NULL,
  to_player_id VARCHAR(64) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS blocked_users (
  player_id VARCHAR(64) NOT NULL,
  blocked_player_id VARCHAR(64) NOT NULL,
  created_at BIGINT NOT NULL,
  PRIMARY KEY (player_id, blocked_player_id)
);

CREATE TABLE IF NOT EXISTS chat_messages (
  message_id VARCHAR(64) PRIMARY KEY,
  channel VARCHAR(16) NOT NULL DEFAULT 'global', -- 'global' | 'dm' | 'room'
  sender_player_id VARCHAR(64) NOT NULL,
  sender_callsign VARCHAR(32) NOT NULL,
  recipient_player_id VARCHAR(64),
  text TEXT NOT NULL,
  deleted_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS invitations (
  invite_id VARCHAR(64) PRIMARY KEY,
  from_player_id VARCHAR(64) NOT NULL,
  to_player_id VARCHAR(64) NOT NULL,
  room_id VARCHAR(64) NOT NULL,
  room_name VARCHAR(128) NOT NULL,
  mode VARCHAR(32) NOT NULL,
  map_name VARCHAR(64) NOT NULL,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS player_reports (
  report_id VARCHAR(64) PRIMARY KEY,
  reporter_player_id VARCHAR(64) NOT NULL,
  reporter_username VARCHAR(32) NOT NULL,
  reported_player_id VARCHAR(64),
  reported_username VARCHAR(32),
  category VARCHAR(32) NOT NULL, -- 'cheating' | 'abusive_chat' | 'offensive_username' | 'exploit_bug' | 'harassment' | 'payment_issue' | 'account_problem' | 'technical_crash'
  priority VARCHAR(16) NOT NULL DEFAULT 'normal', -- 'low' | 'normal' | 'high' | 'critical'
  status VARCHAR(24) NOT NULL DEFAULT 'New', -- 'New' | 'Reviewing' | 'Investigating' | 'Waiting' | 'Resolved' | 'Rejected'
  subject VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  room_id VARCHAR(64),
  match_mode VARCHAR(32),
  public_resolution_note TEXT,
  internal_notes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS moderation_actions (
  action_id VARCHAR(64) PRIMARY KEY,
  target_player_id VARCHAR(64) NOT NULL,
  target_username VARCHAR(32) NOT NULL,
  actor_player_id VARCHAR(64) NOT NULL,
  actor_email VARCHAR(255) NOT NULL,
  action_type VARCHAR(32) NOT NULL, -- 'warn' | 'mute' | 'unmute' | 'suspend' | 'ban' | 'unban' | 'force_logout' | 'reset_username'
  reason TEXT NOT NULL,
  duration_sec INTEGER,
  expires_at BIGINT,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS server_instances (
  instance_id VARCHAR(64) PRIMARY KEY,
  region VARCHAR(32) NOT NULL DEFAULT 'GLOBAL-TOKYO-01',
  status VARCHAR(24) NOT NULL DEFAULT 'online', -- 'online' | 'maintenance' | 'draining'
  max_rooms INTEGER NOT NULL DEFAULT 64,
  started_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS match_sessions (
  match_id VARCHAR(64) PRIMARY KEY,
  room_id VARCHAR(64) NOT NULL,
  map_id VARCHAR(64) NOT NULL,
  mode VARCHAR(32) NOT NULL,
  status VARCHAR(24) NOT NULL,
  player_count INTEGER NOT NULL DEFAULT 0,
  started_at BIGINT NOT NULL,
  ended_at BIGINT
);

CREATE TABLE IF NOT EXISTS announcements (
  announcement_id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  category VARCHAR(32) NOT NULL DEFAULT 'update', -- 'update' | 'patch_notes' | 'maintenance' | 'security' | 'event' | 'promo'
  summary VARCHAR(280) NOT NULL,
  body TEXT NOT NULL,
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  author_name VARCHAR(64) NOT NULL DEFAULT 'OPERATION ZERO COMMAND',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS game_configuration (
  config_key VARCHAR(64) PRIMARY KEY,
  config_value_json JSONB NOT NULL,
  updated_by VARCHAR(64) NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  audit_id VARCHAR(64) PRIMARY KEY,
  actor_player_id VARCHAR(64) NOT NULL,
  actor_email VARCHAR(255) NOT NULL,
  action VARCHAR(64) NOT NULL,
  target_type VARCHAR(32) NOT NULL,
  target_id VARCHAR(128) NOT NULL,
  reason TEXT NOT NULL,
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_hint VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS error_reports (
  error_id VARCHAR(64) PRIMARY KEY,
  source VARCHAR(16) NOT NULL, -- 'frontend' | 'backend' | 'websocket' | 'webgl'
  severity VARCHAR(16) NOT NULL DEFAULT 'error', -- 'warning' | 'error' | 'fatal'
  message TEXT NOT NULL,
  stack TEXT,
  route VARCHAR(255),
  player_id VARCHAR(64),
  user_agent TEXT,
  occurrences INTEGER NOT NULL DEFAULT 1,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  first_seen_at BIGINT NOT NULL,
  last_seen_at BIGINT NOT NULL
);
