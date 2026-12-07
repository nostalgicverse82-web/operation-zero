import React, { useState } from 'react';
import {
  BotDifficulty,
  CustomMatchRules,
  DEFAULT_MATCH_RULES,
  GAME_MODE_CATALOG,
  GameMode,
  HealthRegenMode,
  SlideRuleMode,
} from '../../shared/constants';
import { AudioManager } from '../core/AudioManager';

interface CustomMatchSettingsPanelProps {
  mode: GameMode;
  fragLimit: number;
  durationSec: number;
  rules: CustomMatchRules;
  onSaveConfig: (next: {
    mode: GameMode;
    fragLimit: number;
    durationSec: number;
    rules: CustomMatchRules;
  }) => void;
  onCreateAndLaunchCustomMatch: (opts: {
    name: string;
    mode: GameMode;
    fragLimit: number;
    durationSec: number;
    rules: CustomMatchRules;
  }) => void;
}

export const CustomMatchSettingsPanel: React.FC<CustomMatchSettingsPanelProps> = ({
  mode: initialMode,
  fragLimit: initialFragLimit,
  durationSec: initialDurationSec,
  rules: initialRules,
  onSaveConfig,
  onCreateAndLaunchCustomMatch,
}) => {
  const [roomName, setRoomName] = useState('CUSTOM-FOUNDRY-01');
  const [mode, setMode] = useState<GameMode>(
    initialMode === GameMode.TRAINING ? GameMode.FFA : initialMode
  );
  const [fragLimit, setFragLimit] = useState<number>(initialFragLimit || 30);
  const [durationSec, setDurationSec] = useState<number>(initialDurationSec || 480);
  const [draft, setDraft] = useState<CustomMatchRules>({ ...initialRules });
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const applyPreset = (
    preset: 'standard' | 'instagib' | 'moon_turbo' | 'headhunter'
  ) => {
    AudioManager.playUiClick();
    if (preset === 'standard') {
      setDraft({ ...DEFAULT_MATCH_RULES });
      setSavedNotice('Loaded Competitive Standard preset.');
    } else if (preset === 'instagib') {
      setDraft({
        ...DEFAULT_MATCH_RULES,
        damageMultiplier: 10.0,
        fireRateMultiplier: 1.25,
        respawnDelaySec: 0.5,
        speedMultiplier: 1.2,
        infiniteAmmo: true,
      });
      setSavedNotice('Loaded One-Shot Instagib preset.');
    } else if (preset === 'moon_turbo') {
      setDraft({
        ...DEFAULT_MATCH_RULES,
        jumpMultiplier: 1.65,
        gravityMultiplier: 0.5,
        speedMultiplier: 1.4,
        slideMode: 'no_delay',
        infiniteAmmo: true,
        reloadMultiplier: 0.15,
      });
      setSavedNotice('Loaded Low-Gravity Turbo Slide preset.');
    } else if (preset === 'headhunter') {
      setDraft({
        ...DEFAULT_MATCH_RULES,
        headshotsOnly: true,
        healOnKill: 50,
        damageMultiplier: 1.5,
      });
      setSavedNotice('Loaded Cranial Headhunter (Headshots Only) preset.');
    }
  };

  const handleResetAll = () => {
    AudioManager.playUiClick();
    setMode(GameMode.FFA);
    setFragLimit(30);
    setDurationSec(480);
    setDraft({ ...DEFAULT_MATCH_RULES });
    setSavedNotice('Reset all custom match settings to defaults.');
  };

  const handleSaveOnly = () => {
    AudioManager.playUiConfirm();
    onSaveConfig({ mode, fragLimit, durationSec, rules: draft });
    setSavedNotice('Saved custom match configuration to active lobby & training rules.');
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Preset Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-slate-400 mr-1">PRESETS:</span>
          <button
            type="button"
            onClick={() => applyPreset('standard')}
            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded font-mono text-slate-200 cursor-pointer"
          >
            Competitive Default
          </button>
          <button
            type="button"
            onClick={() => applyPreset('instagib')}
            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-amber-500/40 rounded font-mono text-amber-300 cursor-pointer"
          >
            One-Shot Instagib
          </button>
          <button
            type="button"
            onClick={() => applyPreset('moon_turbo')}
            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 rounded font-mono text-cyan-300 cursor-pointer"
          >
            Low-Grav Turbo
          </button>
          <button
            type="button"
            onClick={() => applyPreset('headhunter')}
            className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 border border-rose-500/40 rounded font-mono text-rose-300 cursor-pointer"
          >
            Headshots Only
          </button>
        </div>

        <button
          type="button"
          onClick={handleResetAll}
          className="px-2.5 py-1 bg-slate-900 hover:bg-rose-950 border border-slate-700 rounded font-mono text-slate-300 cursor-pointer"
        >
          Reset All Defaults
        </button>
      </div>

      {/* Two-Column Match Rules Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Column 1: Mode, Combat & Lethality */}
        <div className="space-y-3 p-4 rounded border border-slate-800 bg-slate-900/60">
          <div className="font-mono text-cyan-400 font-semibold">
            1. MODE, SCORING &amp; COMBAT LETHALITY
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cm-room-name" className="block text-slate-300 mb-1">
                Room Name
              </label>
              <input
                id="cm-room-name"
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded font-mono text-white"
              />
            </div>

            <div>
              <label htmlFor="cm-mode" className="block text-slate-300 mb-1">
                Game Mode
              </label>
              <select
                id="cm-mode"
                value={mode}
                onChange={(e) => {
                  const m = e.target.value as GameMode;
                  setMode(m);
                  setFragLimit(GAME_MODE_CATALOG[m].defaultScoreLimit);
                }}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={GameMode.FFA}>Free For All (FFA)</option>
                <option value={GameMode.TDM}>Team Deathmatch (TDM)</option>
                <option value={GameMode.GUN_GAME}>Gun Game Progression</option>
                <option value={GameMode.HARDPOINT}>Hardpoint Zone Control</option>
                <option value={GameMode.SNIPER_ARENA}>Sniper Arena (SR-90 Only)</option>
                <option value={GameMode.SHOTGUN_ARENA}>Shotgun Arena (SG-12 Only)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cm-time" className="block text-slate-300 mb-1">
                Time Limit
              </label>
              <select
                id="cm-time"
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={300}>5 Minutes</option>
                <option value={480}>8 Minutes</option>
                <option value={600}>10 Minutes</option>
                <option value={1200}>20 Minutes</option>
              </select>
            </div>

            <div>
              <label htmlFor="cm-score" className="block text-slate-300 mb-1">
                Score / Frag Limit
              </label>
              <input
                id="cm-score"
                type="number"
                min={4}
                max={200}
                value={fragLimit}
                onChange={(e) => setFragLimit(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cm-dmg" className="block text-slate-300 mb-1">
                Damage Profile
              </label>
              <select
                id="cm-dmg"
                value={draft.damageMultiplier}
                onChange={(e) =>
                  setDraft({ ...draft, damageMultiplier: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={0.75}>Low (0.75x)</option>
                <option value={1.0}>Normal (1.00x)</option>
                <option value={1.5}>High (1.50x)</option>
                <option value={10.0}>One Shot (Lethal Hit)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cm-rof" className="block text-slate-300 mb-1">
                Weapon Fire Rate
              </label>
              <select
                id="cm-rof"
                value={draft.fireRateMultiplier}
                onChange={(e) =>
                  setDraft({ ...draft, fireRateMultiplier: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={1.0}>Normal (1.0x)</option>
                <option value={1.25}>Fast (1.25x)</option>
                <option value={1.5}>Very Fast (1.50x)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cm-hp" className="block text-slate-300 mb-1">
                Maximum Health
              </label>
              <select
                id="cm-hp"
                value={draft.maxHealth}
                onChange={(e) => setDraft({ ...draft, maxHealth: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={50}>Half (50 HP)</option>
                <option value={100}>Normal (100 HP)</option>
                <option value={200}>Double (200 HP)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cm-regen" className="block text-slate-300 mb-1">
                Health Regeneration
              </label>
              <select
                id="cm-regen"
                value={draft.healthRegen}
                onChange={(e) =>
                  setDraft({ ...draft, healthRegen: e.target.value as HealthRegenMode })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value="none">None (Disabled)</option>
                <option value="normal">Normal (4s Delay)</option>
                <option value="fast">Fast (2s Delay)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cm-vamp" className="block text-slate-300 mb-1">
                Heal on Elimination
              </label>
              <select
                id="cm-vamp"
                value={draft.healOnKill}
                onChange={(e) => setDraft({ ...draft, healOnKill: Number(e.target.value) })}
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={0}>Off (0 HP)</option>
                <option value={50}>Half (+50 HP)</option>
                <option value={100}>Full (+100 HP)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cm-respawn" className="block text-slate-300 mb-1">
                Respawn Delay
              </label>
              <select
                id="cm-respawn"
                value={draft.respawnDelaySec}
                onChange={(e) =>
                  setDraft({ ...draft, respawnDelaySec: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={0.5}>Instant (0.5s)</option>
                <option value={3.0}>Normal (3.0s)</option>
                <option value={6.0}>Long (6.0s)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Column 2: Physics, Movement, Ammo & Bots */}
        <div className="space-y-3 p-4 rounded border border-slate-800 bg-slate-900/60">
          <div className="font-mono text-cyan-400 font-semibold">
            2. KINEMATICS, AMMUNITION &amp; BOT AI
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cm-speed" className="block text-slate-300 mb-1">
                Movement Speed
              </label>
              <select
                id="cm-speed"
                value={draft.speedMultiplier}
                onChange={(e) =>
                  setDraft({ ...draft, speedMultiplier: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={0.8}>Slow (0.8x)</option>
                <option value={1.0}>Normal (1.0x)</option>
                <option value={1.2}>Fast (1.2x)</option>
                <option value={1.4}>Turbo (1.4x)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cm-slide" className="block text-slate-300 mb-1">
                Slide &amp; Slide-Hop Rule
              </label>
              <select
                id="cm-slide"
                value={draft.slideMode}
                onChange={(e) =>
                  setDraft({ ...draft, slideMode: e.target.value as SlideRuleMode })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value="no_delay">No Delay (Instant Chain)</option>
                <option value="normal">Normal Cooldown</option>
                <option value="long_delay">Long Cooldown</option>
                <option value="disabled">No Sliding (Disabled)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cm-jump" className="block text-slate-300 mb-1">
                Jump Height
              </label>
              <select
                id="cm-jump"
                value={draft.jumpMultiplier}
                onChange={(e) =>
                  setDraft({ ...draft, jumpMultiplier: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={1.0}>Normal (1.0x)</option>
                <option value={1.3}>High (1.3x)</option>
                <option value={1.65}>Moon Jump (1.65x)</option>
              </select>
            </div>

            <div>
              <label htmlFor="cm-grav" className="block text-slate-300 mb-1">
                Arena Gravity
              </label>
              <select
                id="cm-grav"
                value={draft.gravityMultiplier}
                onChange={(e) =>
                  setDraft({ ...draft, gravityMultiplier: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={0.5}>Very Low (0.5x)</option>
                <option value={0.75}>Low (0.75x)</option>
                <option value={1.0}>Normal (1.0x)</option>
                <option value={1.3}>High (1.3x)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="cm-reload" className="block text-slate-300 mb-1">
                Reload Speed
              </label>
              <select
                id="cm-reload"
                value={draft.reloadMultiplier}
                onChange={(e) =>
                  setDraft({ ...draft, reloadMultiplier: Number(e.target.value) })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value={1.0}>Normal</option>
                <option value={0.65}>Fast (1.5x Faster)</option>
                <option value={0.15}>Instant Reload</option>
              </select>
            </div>

            <div>
              <label htmlFor="cm-botdiff" className="block text-slate-300 mb-1">
                AI Combat Bot Difficulty
              </label>
              <select
                id="cm-botdiff"
                value={draft.botDifficulty}
                onChange={(e) =>
                  setDraft({ ...draft, botDifficulty: e.target.value as BotDifficulty })
                }
                className="w-full px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded text-white"
              >
                <option value="beginner">Beginner (Slow Cadence)</option>
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
                <option value="hard">Hard</option>
                <option value="expert">Expert (Fast Lock)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5 pt-2">
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.headshotsOnly}
                onChange={(e) => setDraft({ ...draft, headshotsOnly: e.target.checked })}
              />
              <span>Headshots Only (Non-Cranial Hits Deal 0 Damage)</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.infiniteAmmo}
                onChange={(e) => setDraft({ ...draft, infiniteAmmo: e.target.checked })}
              />
              <span>Infinite Reserve Ammunition</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.friendlyFire}
                onChange={(e) => setDraft({ ...draft, friendlyFire: e.target.checked })}
              />
              <span>Friendly Fire Enabled (Team Modes)</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.autoBalanceTeams}
                onChange={(e) =>
                  setDraft({ ...draft, autoBalanceTeams: e.target.checked })
                }
              />
              <span>Enforce Team Auto-Balance</span>
            </label>
          </div>
        </div>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="text-[11px] font-mono text-emerald-400">
          {savedNotice || 'Server-authoritative custom rules validate all combat & movement.'}
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleSaveOnly}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded font-mono text-white cursor-pointer"
          >
            Save Rules
          </button>
          <button
            type="button"
            onClick={() => {
              AudioManager.playUiConfirm();
              onCreateAndLaunchCustomMatch({
                name: roomName,
                mode,
                fragLimit,
                durationSec,
                rules: draft,
              });
            }}
            className="px-5 py-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-display font-bold rounded cursor-pointer"
          >
            Host &amp; Launch Custom Match
          </button>
        </div>
      </div>
    </div>
  );
};
