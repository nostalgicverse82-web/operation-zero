import React, { useState } from 'react';
import {
  Award,
  Crosshair,
  Film,
  Footprints,
  Hand,
  Play,
  Shield,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { WeaponId } from '../../shared/weapons';
import { AudioManager } from '../core/AudioManager';
import {
  CharacterInspectView,
  PreviewAnimMode,
  WeaponPreview3D,
} from './WeaponPreview3D';
import { GripValidationLab } from './GripValidationLab';

export interface AnimationLabDrawerProps {
  activeCharacterSkinId: string;
  activeWeaponId: WeaponId;
  activeWeaponSkinId: string;
  onClose: () => void;
  onPreviewStartupIntro: () => void;
  onPreviewWelcome: () => void;
  onPreviewLevelUp: () => void;
  onPreviewMissionComplete: () => void;
  onPreviewOperatorUnlock: () => void;
  onPreviewSkinUnlock: () => void;
  onPreviewTransitionDemo: () => void;
}

type LabTab = 'locomotion' | 'weapons' | 'grip_lab' | 'presentations';

const LOCOMOTION_CLIPS: { id: PreviewAnimMode; label: string; group: string }[] = [
  { id: 'idle', label: 'Idle Breathing', group: 'Core' },
  { id: 'walk', label: 'Walk Forward', group: 'Locomotion' },
  { id: 'walk_back', label: 'Walk Back', group: 'Locomotion' },
  { id: 'strafe_left', label: 'Strafe Left', group: 'Locomotion' },
  { id: 'strafe_right', label: 'Strafe Right', group: 'Locomotion' },
  { id: 'run', label: 'Tactical Run', group: 'Locomotion' },
  { id: 'sprint', label: 'Full Sprint', group: 'Locomotion' },
  { id: 'sprint_turn', label: 'Sprint Turn', group: 'Locomotion' },
  { id: 'sprint_stop', label: 'Sprint Stop', group: 'Locomotion' },
  { id: 'jump', label: 'Jump & Land', group: 'Airborne' },
  { id: 'crouch', label: 'Crouch Move', group: 'Stance' },
  { id: 'slide', label: 'Combat Slide', group: 'Stance' },
  { id: 'ads', label: 'ADS Aim', group: 'Combat' },
  { id: 'fire', label: 'Fire Recoil', group: 'Combat' },
  { id: 'reload', label: 'Reload Cycle', group: 'Combat' },
  { id: 'switch', label: 'Weapon Switch', group: 'Combat' },
  { id: 'inspect', label: 'Inspect', group: 'Showcase' },
  { id: 'celebrate', label: 'Victory Stance', group: 'Showcase' },
  { id: 'test_seq', label: 'Full 16-Stage Cycle', group: 'Auto' },
];

const LAB_OPERATORS: { id: string; testId: string; label: string; activeCls: string }[] = [
  {
    id: 'char_vanguard_default',
    testId: 'lab-op-vanguard',
    label: 'Vanguard',
    activeCls: 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]',
  },
  {
    id: 'char_kuro_oni_omega',
    testId: 'lab-op-kuro',
    label: 'Kuro-Oni',
    activeCls: 'bg-rose-500 text-white border-rose-400',
  },
  {
    id: 'char_foundry_hazard',
    testId: 'lab-op-foundry',
    label: 'Foundry Hazard',
    activeCls: 'bg-amber-500 text-[#090B14] border-amber-400',
  },
  {
    id: 'char_cobalt_spectre',
    testId: 'lab-op-cobalt',
    label: 'Cobalt Spectre',
    activeCls: 'bg-cyan-500 text-[#090B14] border-cyan-300',
  },
  {
    id: 'char_crimson_apex',
    testId: 'lab-op-apex',
    label: 'Apex Striker',
    activeCls: 'bg-red-600 text-white border-red-400',
  },
  {
    id: 'char_cyber_ronin_99',
    testId: 'lab-op-ronin',
    label: 'Cyber-Ronin',
    activeCls: 'bg-fuchsia-600 text-white border-fuchsia-400',
  },
  {
    id: 'char_emerald_phantom',
    testId: 'lab-op-viper',
    label: 'Bio-Viper',
    activeCls: 'bg-emerald-500 text-[#090B14] border-emerald-300',
  },
];

const WEAPON_POSE_SAMPLES: { id: WeaponId; label: string; category: string; unarmed?: boolean }[] = [
  { id: 'assault_rifle', label: 'M416 Vanguard', category: 'Assault Rifle' },
  { id: 'vector', label: 'KRISS Vector', category: 'SMG' },
  { id: 'shotgun', label: 'M870 Breacher', category: 'Shotgun' },
  { id: 'sniper_rifle', label: 'DSR-50 Marksman', category: 'Sniper Rifle' },
  { id: 'g18', label: 'G18 Tactical', category: 'Sidearm Pistol' },
  { id: 'assault_rifle', label: 'Unarmed Relaxed', category: 'Empty Hands', unarmed: true },
];

export const AnimationLabDrawer: React.FC<AnimationLabDrawerProps> = ({
  activeCharacterSkinId,
  activeWeaponId,
  activeWeaponSkinId,
  onClose,
  onPreviewStartupIntro,
  onPreviewWelcome,
  onPreviewLevelUp,
  onPreviewMissionComplete,
  onPreviewOperatorUnlock,
  onPreviewSkinUnlock,
  onPreviewTransitionDemo,
}) => {
  const [labTab, setLabTab] = useState<LabTab>('locomotion');
  const [previewOperator, setPreviewOperator] = useState<string>(
    LAB_OPERATORS.some((op) => op.id === activeCharacterSkinId)
      ? activeCharacterSkinId
      : 'char_vanguard_default'
  );
  const [previewAnim, setPreviewAnim] = useState<PreviewAnimMode>('idle');
  const [previewWeapon, setPreviewWeapon] = useState<WeaponId>(activeWeaponId);
  const [previewUnarmed, setPreviewUnarmed] = useState<boolean>(false);
  const [helmetVisible, setHelmetVisible] = useState<boolean>(true);
  const [visorVisible, setVisorVisible] = useState<boolean>(true);
  const [charView, setCharView] = useState<CharacterInspectView>('orbit');

  const isRemasteredSelected =
    previewOperator === 'char_foundry_hazard' ||
    previewOperator === 'char_cobalt_spectre' ||
    previewOperator === 'char_crimson_apex' ||
    previewOperator === 'char_cyber_ronin_99' ||
    previewOperator === 'char_emerald_phantom';

  return (
    <div
      data-testid="animation-lab-drawer"
      className="fixed inset-0 z-[85] flex items-center justify-center bg-[#040710]/90 p-3 sm:p-6"
    >
      <div className="oz-modal-celebration-enter w-full max-w-5xl max-h-[92vh] bg-[#0d1322] border border-[#FFD21F]/55 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#121a2d] border-b border-slate-700/80">
          <div className="flex items-center gap-2.5">
            <Film className="w-4 h-4 text-[#FFD21F]" />
            <div>
              <h2 className="font-display text-sm sm:text-base font-black uppercase tracking-wider text-white">
                OPERATION ZERO // ANIMATION &amp; EXPERIENCE LAB
              </h2>
              <p className="text-[10px] font-mono uppercase tracking-[0.14em] text-emerald-400">
                SAFE PREVIEW MODE · ZERO PROGRESSION, CURRENCY OR INVENTORY MUTATION
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="close-animation-lab-btn"
            onClick={() => {
              AudioManager.playModalClose();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-mono uppercase text-slate-200 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            CLOSE
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 bg-[#0a0f1c] border-b border-slate-800">
          <button
            type="button"
            onClick={() => {
              AudioManager.playTabSwitch();
              setLabTab('locomotion');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold uppercase tracking-wider border cursor-pointer ${
              labTab === 'locomotion'
                ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
            }`}
          >
            <Footprints className="w-3.5 h-3.5" />
            CHARACTER LOCOMOTION &amp; COMBAT
          </button>

          <button
            type="button"
            onClick={() => {
              AudioManager.playTabSwitch();
              setLabTab('weapons');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold uppercase tracking-wider border cursor-pointer ${
              labTab === 'weapons'
                ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            WEAPON HANDLING POSES
          </button>

          <button
            type="button"
            data-testid="lab-tab-grip"
            onClick={() => {
              AudioManager.playTabSwitch();
              setLabTab('grip_lab');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold uppercase tracking-wider border cursor-pointer ${
              labTab === 'grip_lab'
                ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
            }`}
          >
            <Hand className="w-3.5 h-3.5" />
            FP GRIP LAB (92 × 7)
          </button>

          <button
            type="button"
            onClick={() => {
              AudioManager.playTabSwitch();
              setLabTab('presentations');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-display font-bold uppercase tracking-wider border cursor-pointer ${
              labTab === 'presentations'
                ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            CINEMATICS &amp; CELEBRATIONS
          </button>
        </div>

        {/* Main Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4">
          {labTab === 'grip_lab' ? (
            <GripValidationLab
              initialWeaponId={activeWeaponId}
              initialOperatorId={previewOperator}
            />
          ) : labTab !== 'presentations' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Live 3D Operator Stage */}
              <div className="lg:col-span-7 flex flex-col gap-2">
                <div className="flex flex-col gap-1.5 bg-[#121a2d] border border-slate-700/80 px-3 py-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">
                    OPERATOR RIG (ALL 7 CANONICAL OPERATORS):
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {LAB_OPERATORS.map((op) => (
                      <button
                        key={op.id}
                        type="button"
                        data-testid={op.testId}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setPreviewOperator(op.id);
                        }}
                        className={`px-2 py-1 text-[10px] font-display font-bold uppercase border cursor-pointer ${
                          previewOperator === op.id
                            ? op.activeCls
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-[#FFD21F]'
                        }`}
                      >
                        {op.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-700/60">
                    <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 mr-0.5">
                      VIEW:
                    </span>
                    {(
                      [
                        { id: 'orbit', label: 'Full' },
                        { id: 'front', label: 'Front' },
                        { id: 'side', label: 'Side' },
                        { id: 'back', label: 'Back' },
                        { id: 'face', label: 'Face' },
                        { id: 'hand', label: 'Hands' },
                      ] as Array<{ id: CharacterInspectView; label: string }>
                    ).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        data-testid={`lab-view-${v.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setCharView(v.id);
                          if (v.id === 'hand') {
                            setPreviewUnarmed(true);
                            setPreviewAnim('idle');
                          }
                        }}
                        className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase border cursor-pointer ${
                          charView === v.id
                            ? 'bg-cyan-400 text-[#090B14] border-cyan-300'
                            : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                    {isRemasteredSelected && (
                      <>
                        <span className="text-slate-600 mx-0.5">|</span>
                        <button
                          type="button"
                          data-testid="lab-toggle-helmet"
                          onClick={() => {
                            AudioManager.playUiClick();
                            setHelmetVisible((v) => !v);
                          }}
                          className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase border cursor-pointer ${
                            helmetVisible
                              ? 'bg-slate-800 text-amber-300 border-amber-500/60'
                              : 'bg-amber-400 text-[#090B14] border-amber-300'
                          }`}
                        >
                          HELMET: {helmetVisible ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          data-testid="lab-toggle-visor"
                          disabled={!helmetVisible}
                          onClick={() => {
                            AudioManager.playUiClick();
                            setVisorVisible((v) => !v);
                          }}
                          className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase border cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                            visorVisible
                              ? 'bg-slate-800 text-cyan-300 border-cyan-500/60'
                              : 'bg-emerald-400 text-[#090B14] border-emerald-300'
                          }`}
                        >
                          VISOR: {visorVisible ? 'ON' : 'OFF'}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="relative h-[300px] sm:h-[380px] bg-[#080d18] border border-slate-700/80 overflow-hidden">
                  <WeaponPreview3D
                    weaponId={previewWeapon}
                    skinId={previewWeapon === activeWeaponId ? activeWeaponSkinId : 'wrap_factory_slate'}
                    previewSubject="character"
                    characterSkinId={previewOperator}
                    holdWeaponByDefault={!previewUnarmed}
                    lobbyShowcase={true}
                    hideControls={true}
                    controlledAnimMode={previewAnim}
                    controlledHelmetVisible={helmetVisible}
                    controlledVisorVisible={visorVisible}
                    controlledCharView={charView}
                    className="w-full h-full"
                  />
                  <div className="absolute left-3 bottom-3 pointer-events-none bg-[#080d18]/90 border border-slate-700 px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-200">
                    CLIP: <span className="text-[#FFD21F] font-bold">{previewAnim}</span> · WEAPON:{' '}
                    <span className="text-cyan-300 font-bold">
                      {previewUnarmed ? 'UNARMED' : previewWeapon}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right Controls Column */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                {labTab === 'locomotion' ? (
                  <>
                    <div className="text-xs font-mono uppercase tracking-wider text-slate-300">
                      SHARED HUMANOID RIG CLIPS (LIVE 3D PLAYBACK)
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {LOCOMOTION_CLIPS.map((clip) => (
                        <button
                          key={clip.id}
                          type="button"
                          data-testid={`lab-clip-${clip.id}`}
                          onClick={() => {
                            AudioManager.playUiClick();
                            if (clip.id === 'reload') {
                              AudioManager.playReload('mag_out', previewWeapon);
                            } else if (clip.id === 'switch') {
                              AudioManager.playWeaponSwitch(previewWeapon);
                            } else if (clip.id === 'jump') {
                              AudioManager.playJump();
                            }
                            setPreviewUnarmed(false);
                            setPreviewAnim(clip.id);
                          }}
                          className={`px-2.5 py-2 text-left border transition-colors cursor-pointer ${
                            previewAnim === clip.id
                              ? 'bg-[#FFD21F]/20 border-[#FFD21F] text-[#FFD21F]'
                              : 'bg-[#121a2d] border-slate-700/80 text-slate-200 hover:border-cyan-400'
                          }`}
                        >
                          <div className="text-[11px] font-display font-bold uppercase tracking-wide">
                            {clip.label}
                          </div>
                          <div className="text-[9px] font-mono uppercase text-slate-400">
                            {clip.group}
                          </div>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-mono uppercase tracking-wider text-slate-300">
                      WEAPON-SPECIFIC GRIP &amp; STANCE SAMPLES
                    </div>
                    <div className="flex flex-col gap-2">
                      {WEAPON_POSE_SAMPLES.map((sample) => {
                        const isSelected = sample.unarmed
                          ? previewUnarmed
                          : !previewUnarmed && previewWeapon === sample.id;
                        return (
                          <button
                            key={`${sample.id}_${sample.unarmed ? 'u' : 'w'}`}
                            type="button"
                            onClick={() => {
                              AudioManager.playWeaponSwitch(sample.id);
                              setPreviewWeapon(sample.id);
                              setPreviewUnarmed(Boolean(sample.unarmed));
                              if (sample.unarmed) {
                                setPreviewAnim('idle');
                              }
                            }}
                            className={`flex items-center justify-between px-3 py-2.5 border text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-cyan-500/15 border-cyan-400 text-white'
                                : 'bg-[#121a2d] border-slate-700/80 text-slate-200 hover:border-[#FFD21F]'
                            }`}
                          >
                            <div>
                              <div className="font-display text-xs font-bold uppercase">
                                {sample.label}
                              </div>
                              <div className="text-[10px] font-mono uppercase text-slate-400">
                                {sample.category}
                              </div>
                            </div>
                            <span className="text-[10px] font-mono uppercase text-[#FFD21F]">
                              {isSelected ? 'ACTIVE' : 'PREVIEW'}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2 p-3 bg-[#121a2d] border border-slate-700/80">
                      <div className="text-[10px] font-mono uppercase text-cyan-300 mb-2">
                        ACTION POSE OVERLAY
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(['idle', 'ads', 'fire', 'reload', 'switch', 'sprint'] as PreviewAnimMode[]).map(
                          (mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => {
                                AudioManager.playUiClick();
                                setPreviewAnim(mode);
                              }}
                              className={`px-2.5 py-1 text-[10px] font-mono uppercase border cursor-pointer ${
                                previewAnim === mode
                                  ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F] font-bold'
                                  : 'bg-slate-900 text-slate-300 border-slate-700'
                              }`}
                            >
                              {mode}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <button
                type="button"
                data-testid="lab-preview-intro"
                onClick={() => {
                  onClose();
                  onPreviewStartupIntro();
                }}
                className="p-4 bg-[#121a2d] hover:bg-[#19243d] border border-slate-700 hover:border-[#FFD21F] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-[#FFD21F] mb-1.5">
                  <Play className="w-4 h-4" />
                  <span className="font-display text-sm font-black uppercase">
                    Startup 3D Intro
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Plays the 5-scene hangar lighting, OPERATION ZERO emblem, and live operator reveal.
                </p>
              </button>

              <button
                type="button"
                data-testid="lab-preview-welcome"
                onClick={() => {
                  onClose();
                  onPreviewWelcome();
                }}
                className="p-4 bg-[#121a2d] hover:bg-[#19243d] border border-slate-700 hover:border-cyan-400 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-cyan-300 mb-1.5">
                  <UserCheck className="w-4 h-4" />
                  <span className="font-display text-sm font-black uppercase">
                    Welcome 3D Sequence
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Plays the post-authentication operator greeting stage with orbital camera sweep.
                </p>
              </button>

              <button
                type="button"
                data-testid="lab-preview-levelup"
                onClick={() => {
                  onClose();
                  onPreviewLevelUp();
                }}
                className="p-4 bg-[#121a2d] hover:bg-[#19243d] border border-slate-700 hover:border-[#FFD21F] text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-[#FFD21F] mb-1.5">
                  <Award className="w-4 h-4" />
                  <span className="font-display text-sm font-black uppercase">
                    Level-Up Celebration
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Safe preview of rank promotion, XP bar surge, and operator victory stance.
                </p>
              </button>

              <button
                type="button"
                data-testid="lab-preview-mission"
                onClick={() => {
                  onClose();
                  onPreviewMissionComplete();
                }}
                className="p-4 bg-[#121a2d] hover:bg-[#19243d] border border-slate-700 hover:border-emerald-400 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-emerald-400 mb-1.5">
                  <Shield className="w-4 h-4" />
                  <span className="font-display text-sm font-black uppercase">
                    Mission Complete
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Safe preview of queued contract completion celebration with reward callout.
                </p>
              </button>

              <button
                type="button"
                data-testid="lab-preview-operator-unlock"
                onClick={() => {
                  onClose();
                  onPreviewOperatorUnlock();
                }}
                className="p-4 bg-[#121a2d] hover:bg-[#19243d] border border-slate-700 hover:border-rose-400 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-rose-400 mb-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span className="font-display text-sm font-black uppercase">
                    Operator Unlock Reveal
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Safe preview of Kuro-Oni Mk-X Shogun unlock celebration modal (zero unlock grant).
                </p>
              </button>

              <button
                type="button"
                data-testid="lab-preview-skin-unlock"
                onClick={() => {
                  onClose();
                  onPreviewSkinUnlock();
                }}
                className="p-4 bg-[#121a2d] hover:bg-[#19243d] border border-slate-700 hover:border-cyan-400 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-cyan-300 mb-1.5">
                  <Sparkles className="w-4 h-4" />
                  <span className="font-display text-sm font-black uppercase">
                    Weapon Skin &amp; Crate Reveal
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Safe preview of Ultra Legendary firearm skin reveal with synchronized fanfare.
                </p>
              </button>

              <button
                type="button"
                data-testid="lab-preview-transitions"
                onClick={() => {
                  onClose();
                  onPreviewTransitionDemo();
                }}
                className="p-4 bg-[#121a2d] hover:bg-[#19243d] border border-slate-700 hover:border-[#FFD21F] text-left transition-colors cursor-pointer sm:col-span-2 lg:col-span-3"
              >
                <div className="flex items-center gap-2 text-[#FFD21F] mb-1">
                  <Film className="w-4 h-4" />
                  <span className="font-display text-sm font-black uppercase">
                    Run Page Transition Choreography Demo
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  Cycles smoothly through Armory, Marketplace, Missions, and back to the persistent Living Lobby.
                </p>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
