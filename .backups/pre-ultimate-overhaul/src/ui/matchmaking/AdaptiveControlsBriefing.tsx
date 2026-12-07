import React, { useEffect, useState } from 'react';
import type { GameMode } from '../../../shared/constants';
import { MATCHMAKING_MODE_CONFIGS } from '../../../shared/matchmaking';
import {
  DEFAULT_CONTROLLER_BINDINGS,
  type GameSettings,
  type TouchControlId,
} from '../../core/SettingsManager';
import type { ActiveInputScheme, ControllerFamily } from '../../input/InputManager';
import { formatControllerButtonLabel, formatKeyCodeLabel } from './mapArtwork';

export type ControlsGuideTab = 'kbm' | 'touch' | 'gamepad';

interface AdaptiveControlsBriefingProps {
  settings: GameSettings;
  activeInputScheme: ActiveInputScheme;
  activeControllerFamily?: ControllerFamily;
  activeControllerShortLabel?: string;
  mode?: GameMode;
  compact?: boolean;
}

const TOUCH_LABELS: Record<TouchControlId, { short: string; role: string; accent: string }> = {
  joystick: { short: 'MOVE', role: 'Movement Stick', accent: 'border-cyan-400/70 bg-cyan-950/70 text-cyan-200' },
  lookRegion: { short: 'LOOK', role: 'Camera Aim Zone', accent: 'border-slate-500/50 bg-slate-900/40 text-slate-300' },
  fire: { short: 'FIRE', role: 'Primary Fire', accent: 'border-amber-400/80 bg-amber-500/25 text-amber-200' },
  ads: { short: 'ADS', role: 'Aim Down Sight', accent: 'border-cyan-400/70 bg-cyan-900/50 text-cyan-100' },
  reload: { short: 'RLD', role: 'Reload', accent: 'border-slate-400/60 bg-slate-800/80 text-slate-100' },
  jump: { short: 'JMP', role: 'Jump', accent: 'border-slate-400/60 bg-slate-800/80 text-slate-100' },
  slide: { short: 'SLD', role: 'Combat Slide', accent: 'border-amber-400/60 bg-amber-950/60 text-amber-200' },
  crouch: { short: 'CRC', role: 'Crouch', accent: 'border-slate-400/60 bg-slate-800/80 text-slate-200' },
  swap: { short: 'SWP', role: 'Swap Weapon', accent: 'border-cyan-400/60 bg-slate-800/80 text-cyan-100' },
  weaponSlots: { short: 'LOADOUT', role: 'Weapon Slots', accent: 'border-slate-500/60 bg-slate-900/80 text-slate-200' },
  pause: { short: 'MENU', role: 'Pause', accent: 'border-slate-500/60 bg-slate-900/80 text-slate-300' },
  scoreboard: { short: 'TAB', role: 'Scoreboard', accent: 'border-slate-500/60 bg-slate-900/80 text-slate-300' },
  vitality: { short: 'HP', role: 'Health & Armor', accent: 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200' },
  ammo: { short: 'AMMO', role: 'Ammo Readout', accent: 'border-slate-500/40 bg-slate-900/50 text-slate-300' },
};

const TOUCH_DIAGRAM_CONTROLS: TouchControlId[] = [
  'lookRegion',
  'joystick',
  'fire',
  'ads',
  'reload',
  'jump',
  'slide',
  'crouch',
  'swap',
  'weaponSlots',
  'pause',
  'scoreboard',
];

function schemeToGuideTab(scheme: ActiveInputScheme): ControlsGuideTab {
  if (scheme === 'touch') return 'touch';
  if (scheme === 'gamepad') return 'gamepad';
  return 'kbm';
}

export const AdaptiveControlsBriefing: React.FC<AdaptiveControlsBriefingProps> = ({
  settings,
  activeInputScheme,
  activeControllerFamily = 'xbox',
  activeControllerShortLabel = 'Gamepad',
  mode,
  compact = false,
}) => {
  const [selectedTab, setSelectedTab] = useState<ControlsGuideTab>(() =>
    schemeToGuideTab(activeInputScheme)
  );
  const [userOverrode, setUserOverrode] = useState(false);

  useEffect(() => {
    if (!userOverrode) {
      setSelectedTab(schemeToGuideTab(activeInputScheme));
    }
  }, [activeInputScheme, userOverrode]);

  const kb = settings.keybinds;
  const ctrl = { ...DEFAULT_CONTROLLER_BINDINGS, ...(settings.controller?.bindings || {}) };
  const touchLayout = settings.touch?.customLayout;
  const modeCfg = mode ? MATCHMAKING_MODE_CONFIGS[mode] : null;

  const pcRows: Array<{ action: string; keys: string[]; note?: string }> = [
    {
      action: 'Move',
      keys: [
        formatKeyCodeLabel(kb.forward),
        formatKeyCodeLabel(kb.left),
        formatKeyCodeLabel(kb.backward),
        formatKeyCodeLabel(kb.right),
      ],
    },
    { action: 'Sprint', keys: [formatKeyCodeLabel(kb.sprint)] },
    { action: 'Jump', keys: [formatKeyCodeLabel(kb.jump)] },
    { action: 'Crouch', keys: [formatKeyCodeLabel(kb.crouch)] },
    { action: 'Combat Slide', keys: [formatKeyCodeLabel(kb.slide)], note: 'While sprinting' },
    { action: 'Fire Weapon', keys: ['Left Click'] },
    { action: 'Aim Down Sights', keys: ['Right Click'] },
    { action: 'Reload', keys: [formatKeyCodeLabel(kb.reload)] },
    {
      action: 'Switch Weapons',
      keys: [
        formatKeyCodeLabel(kb.weapon1 || 'Digit1'),
        formatKeyCodeLabel(kb.weapon2 || 'Digit2'),
        formatKeyCodeLabel(kb.weapon3 || 'Digit3'),
        formatKeyCodeLabel(kb.weapon4 || 'Digit4'),
      ],
    },
    { action: 'Inspect / Interact', keys: [formatKeyCodeLabel(kb.inspect || 'KeyF')] },
    { action: 'Scoreboard', keys: ['Tab'] },
    { action: 'Pause / Menu', keys: ['Esc'] },
    { action: 'Match Chat', keys: ['Enter'] },
  ];

  const controllerRows: Array<{ action: string; button: string; category: string }> = [
    { action: 'Move', button: 'Left Stick', category: 'Movement' },
    { action: 'Aim Camera', button: 'Right Stick', category: 'Movement' },
    { action: 'Sprint', button: formatControllerButtonLabel(ctrl.sprintButton, activeControllerFamily), category: 'Movement' },
    { action: 'Jump', button: formatControllerButtonLabel(ctrl.jumpButton, activeControllerFamily), category: 'Movement' },
    { action: 'Crouch / Slide', button: formatControllerButtonLabel(ctrl.slideCrouchButton, activeControllerFamily), category: 'Movement' },
    { action: 'Fire Weapon', button: formatControllerButtonLabel(ctrl.fireButton, activeControllerFamily), category: 'Combat' },
    { action: 'Aim Down Sights', button: formatControllerButtonLabel(ctrl.adsButton, activeControllerFamily), category: 'Combat' },
    { action: 'Reload', button: formatControllerButtonLabel(ctrl.reloadButton, activeControllerFamily), category: 'Combat' },
    { action: 'Swap Weapon', button: formatControllerButtonLabel(ctrl.swapWeaponButton, activeControllerFamily), category: 'Combat' },
    { action: 'Interact', button: formatControllerButtonLabel(ctrl.interactButton, activeControllerFamily), category: 'Utility' },
    { action: 'Scoreboard', button: formatControllerButtonLabel(ctrl.scoreboardButton, activeControllerFamily), category: 'Utility' },
    { action: 'Pause Menu', button: formatControllerButtonLabel(ctrl.pauseButton, activeControllerFamily), category: 'Utility' },
  ];

  const visiblePcRows = compact ? pcRows.slice(0, 8) : pcRows;
  const visibleCtrlRows = compact ? controllerRows.slice(0, 8) : controllerRows;

  return (
    <section
      aria-label="Adaptive Controls Briefing"
      data-testid="adaptive-controls-briefing"
      className="rounded-lg border border-slate-700/70 bg-[#0c111d]/95 p-4 text-slate-100"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div>
          <h3 className="text-sm font-semibold tracking-wide text-white">
            Controls Briefing
          </h3>
          <p className="text-xs text-slate-400">
            Detected input:{' '}
            <span className="text-cyan-300 font-medium">
              {activeInputScheme === 'touch'
                ? 'Mobile Touchscreen'
                : activeInputScheme === 'gamepad'
                ? activeControllerShortLabel || 'Game Controller'
                : 'Keyboard & Mouse'}
            </span>
            {modeCfg?.restrictedWeaponLabel ? ` · ${modeCfg.restrictedWeaponLabel}` : ''}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Control scheme guide"
          className="flex items-center gap-1 rounded-md bg-slate-900/90 p-1 border border-slate-800"
        >
          {(
            [
              { id: 'kbm', label: 'PC' },
              { id: 'touch', label: 'Mobile' },
              { id: 'gamepad', label: 'Controller' },
            ] as const
          ).map((tab) => {
            const active = selectedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`controls-tab-${tab.id}`}
                onClick={() => {
                  setUserOverrode(true);
                  setSelectedTab(tab.id);
                }}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* PC KEYBOARD & MOUSE GUIDE */}
      {selectedTab === 'kbm' && (
        <div
          data-testid="controls-panel-kbm"
          className={`mt-3 grid gap-2 ${
            compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {visiblePcRows.map((row) => (
            <div
              key={row.action}
              className="flex items-center justify-between gap-2 rounded border border-slate-800/90 bg-slate-900/60 px-3 py-2"
            >
              <div className="min-w-0">
                <span className="text-xs font-medium text-slate-200 block whitespace-nowrap">
                  {row.action}
                </span>
                {row.note && !compact && (
                  <span className="text-[11px] text-slate-400 block truncate">{row.note}</span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {row.keys.map((k, idx) => (
                  <kbd
                    key={`${row.action}-${k}-${idx}`}
                    className="inline-flex items-center justify-center min-w-[26px] h-6 px-1.5 rounded border border-slate-600/80 bg-[#151c2c] text-[11px] font-mono font-semibold text-cyan-200 shadow-[inset_0_-1px_0_rgba(0,0,0,0.6)]"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MOBILE TOUCHSCREEN VISUAL LAYOUT */}
      {selectedTab === 'touch' && (
        <div data-testid="controls-panel-touch" className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Active layout preset:{' '}
              <strong className="text-slate-200 capitalize">
                {settings.touch?.preset || 'classic'}
              </strong>{' '}
              · ADS:{' '}
              <strong className="text-slate-200 capitalize">
                {settings.touch?.adsMode || 'toggle'}
              </strong>
            </span>
            <span>Positions reflect your saved Touch HUD configuration</span>
          </div>

          <div
            aria-label="Touchscreen layout diagram"
            className="relative w-full aspect-[16/9] max-h-[240px] rounded-md border border-slate-700/80 bg-[#080c15] overflow-hidden"
          >
            {/* Subtle viewport reticle guide */}
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-25">
              <div className="w-8 h-px bg-cyan-400" />
              <div className="h-8 w-px bg-cyan-400 -ml-4" />
            </div>

            {touchLayout &&
              TOUCH_DIAGRAM_CONTROLS.map((cid) => {
                const pos = touchLayout[cid];
                if (!pos || pos.hidden) return null;
                const meta = TOUCH_LABELS[cid];
                if (cid === 'lookRegion') {
                  return (
                    <div
                      key={cid}
                      style={{
                        left: `${Math.max(0, Math.min(92, pos.xPct))}%`,
                        top: `${Math.max(0, Math.min(86, pos.yPct))}%`,
                        width: `${Math.min(55, pos.widthPct || 46)}%`,
                        height: `${Math.min(72, pos.heightPct || 62)}%`,
                      }}
                      className="absolute rounded border border-dashed border-slate-500/40 bg-slate-800/15 flex items-start justify-end p-1.5"
                    >
                      <span className="text-[10px] font-mono text-slate-400">
                        Camera Look Drag
                      </span>
                    </div>
                  );
                }
                const isCircle = cid === 'joystick' || cid === 'fire' || cid === 'ads' || cid === 'jump' || cid === 'slide' || cid === 'crouch' || cid === 'reload' || cid === 'swap';
                const sizePx = cid === 'joystick' ? 52 : cid === 'fire' ? 42 : 32;
                return (
                  <div
                    key={cid}
                    title={meta.role}
                    style={{
                      left: `${Math.max(4, Math.min(94, pos.xPct))}%`,
                      top: `${Math.max(8, Math.min(90, pos.yPct))}%`,
                      width: isCircle ? `${sizePx}px` : undefined,
                      height: isCircle ? `${sizePx}px` : undefined,
                      transform: 'translate(-50%, -50%)',
                    }}
                    className={`absolute flex items-center justify-center border font-mono text-[9px] font-bold tracking-tight ${
                      isCircle ? 'rounded-full' : 'rounded px-2 py-1'
                    } ${meta.accent}`}
                  >
                    {meta.short}
                  </div>
                );
              })}
          </div>

          {!compact && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="rounded border border-slate-800 bg-slate-900/60 px-2.5 py-1.5">
                <span className="text-cyan-300 font-medium block">Left Thumb</span>
                <span className="text-slate-400">Virtual Joystick Move</span>
              </div>
              <div className="rounded border border-slate-800 bg-slate-900/60 px-2.5 py-1.5">
                <span className="text-amber-300 font-medium block">Right Thumb</span>
                <span className="text-slate-400">Look Drag · Fire · ADS</span>
              </div>
              <div className="rounded border border-slate-800 bg-slate-900/60 px-2.5 py-1.5">
                <span className="text-slate-200 font-medium block">Mobility</span>
                <span className="text-slate-400">Jump · Slide · Crouch</span>
              </div>
              <div className="rounded border border-slate-800 bg-slate-900/60 px-2.5 py-1.5">
                <span className="text-slate-200 font-medium block">Weapons</span>
                <span className="text-slate-400">Reload · Swap · Slots</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CONTROLLER MAPPING GUIDE */}
      {selectedTab === 'gamepad' && (
        <div data-testid="controls-panel-gamepad" className="mt-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              Controller layout:{' '}
              <strong className="text-slate-200">{activeControllerShortLabel}</strong>
            </span>
            <span>
              Stick curve:{' '}
              <strong className="text-slate-200 capitalize">
                {(settings.controller?.responseCurve || 'linear').replace('_', ' ')}
              </strong>{' '}
              · Gyro:{' '}
              <strong className="text-slate-200">
                {settings.controller?.gyro?.enabled ? settings.controller.gyro.mode : 'Off'}
              </strong>
            </span>
          </div>

          <div
            className={`grid gap-2 ${
              compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {visibleCtrlRows.map((row) => (
              <div
                key={row.action}
                className="flex items-center justify-between gap-2 rounded border border-slate-800/90 bg-slate-900/60 px-3 py-2"
              >
                <span className="text-xs font-medium text-slate-200 truncate">
                  {row.action}
                </span>
                <span className="inline-flex items-center justify-center px-2 h-6 rounded border border-amber-400/50 bg-amber-950/40 text-[11px] font-mono font-semibold text-amber-200 whitespace-nowrap shrink-0">
                  {row.button}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
