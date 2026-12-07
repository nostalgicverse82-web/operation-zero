import React, { useEffect, useState } from 'react';
import {
  CameraPresetId,
  CharacterInspectView,
  PreviewAnimMode,
  PreviewSubjectType,
  WeaponPreview3D,
} from '../WeaponPreview3D';
import { WeaponId } from '../../../shared/weapons';
import { AudioManager } from '../../core/AudioManager';
import {
  Eye,
  RotateCcw,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { computeMobileShowcaseHeightPx } from './mobileCameraFraming';

export interface MobileShowcase3DProps {
  subject: PreviewSubjectType;
  weaponId: WeaponId;
  skinId?: string;
  skinAccentHex?: string;
  characterSkinId?: string;
  holdWeaponByDefault?: boolean;
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeTone?: 'gold' | 'cyan' | 'emerald' | 'slate';
  viewportWidth: number;
  viewportHeight: number;
  isLandscape: boolean;
  paused?: boolean;
  initialPreset?: CameraPresetId;
  showCallouts?: boolean;
  /** Optional override for container height in px (e.g. when flex-1 in landscape) */
  fillHeight?: boolean;
  /** Optional extra top-left controls or mode toggle */
  topLeftSlot?: React.ReactNode;
  testId?: string;
}

const CHAR_VIEWS: Array<{ id: CharacterInspectView; label: string }> = [
  { id: 'orbit', label: 'Orbit' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'back', label: 'Back' },
  { id: 'face', label: 'Face' },
  { id: 'hand', label: 'Hands' },
];

const CHAR_ANIMS: Array<{ id: PreviewAnimMode; label: string }> = [
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'slide', label: 'Slide' },
];

const WEAPON_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'tactical', label: '3/4' },
  { id: 'side', label: 'Side' },
  { id: 'optic', label: 'Optic' },
  { id: 'muzzle', label: 'Muzzle' },
  { id: 'ads', label: 'ADS' },
];

const WEAPON_ANIMS: Array<{ id: PreviewAnimMode; label: string }> = [
  { id: 'turntable', label: 'Orbit' },
  { id: 'idle', label: 'Still' },
  { id: 'inspect', label: 'Inspect' },
  { id: 'reload', label: 'Reload' },
  { id: 'fire', label: 'Fire' },
];

export const MobileShowcase3D: React.FC<MobileShowcase3DProps> = ({
  subject,
  weaponId,
  skinId,
  skinAccentHex,
  characterSkinId = 'char_vanguard_default',
  holdWeaponByDefault = false,
  title,
  subtitle,
  badgeText,
  badgeTone = 'cyan',
  viewportWidth,
  viewportHeight,
  isLandscape,
  paused = false,
  initialPreset = 'tactical',
  showCallouts = false,
  fillHeight = false,
  topLeftSlot,
  testId = 'mobile-showcase-3d',
}) => {
  const [charView, setCharView] = useState<CharacterInspectView>('orbit');
  const [animMode, setAnimMode] = useState<PreviewAnimMode>(
    subject === 'character' ? 'idle' : 'turntable'
  );
  const [weaponPreset, setWeaponPreset] = useState<CameraPresetId>(initialPreset);
  const [helmetVisible, setHelmetVisible] = useState<boolean>(true);
  const [visorVisible, setVisorVisible] = useState<boolean>(true);
  const [showHands, setShowHands] = useState<boolean>(holdWeaponByDefault);
  const [toolsExpanded, setToolsExpanded] = useState<boolean>(false);
  const [toolbarTab, setToolbarTab] = useState<'camera' | 'motion' | 'gear'>('camera');
  const [zoomCmd, setZoomCmd] = useState<{ delta: number; nonce: number } | null>(null);
  const [resetNonce, setResetNonce] = useState<number>(0);

  // Sync defaults cleanly when subject switches between weapon/character/crate
  useEffect(() => {
    setCharView('orbit');
    setWeaponPreset(initialPreset);
    setAnimMode(subject === 'character' ? 'idle' : 'turntable');
    setShowHands(holdWeaponByDefault);
    setToolbarTab('camera');
  }, [subject, holdWeaponByDefault, initialPreset]);

  // Reset helmet/visor to visible when switching operator
  useEffect(() => {
    setHelmetVisible(true);
    setVisorVisible(true);
  }, [characterSkinId]);

  const isRemasteredChar = subject === 'character';

  const computedHeightPx = computeMobileShowcaseHeightPx({
    viewportWidth,
    viewportHeight,
    isLandscape,
    subjectType: subject === 'character' ? 'character' : subject === 'crate' ? 'crate' : 'weapon',
  });

  const badgeToneClass =
    badgeTone === 'gold'
      ? 'bg-[#FFD21F]/20 text-[#FFD21F] border-[#FFD21F]/60'
      : badgeTone === 'emerald'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/50'
      : badgeTone === 'slate'
      ? 'bg-slate-800/90 text-slate-200 border-white/20'
      : 'bg-[#16DDF0]/18 text-[#16DDF0] border-[#16DDF0]/55';

  const stopCanvasPropagation = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  return (
    <section
      data-testid={testId}
      aria-label={`${title} 3D Showcase`}
      style={fillHeight ? undefined : { height: `${computedHeightPx}px` }}
      className={`relative w-full ${
        fillHeight ? 'flex-1 min-h-[190px] h-full' : 'shrink-0'
      } overflow-hidden bg-gradient-to-b from-[#0b1020] via-[#0d1326] to-[#080b14] border-b border-white/12 select-none`}
    >
      {/* Underlying Real Shared-Renderer 3D Viewport */}
      <WeaponPreview3D
        weaponId={weaponId}
        previewSubject={subject}
        characterSkinId={characterSkinId}
        skinId={skinId}
        skinAccentHex={skinAccentHex}
        holdWeaponByDefault={holdWeaponByDefault}
        showroom={true}
        mobileShowcase={true}
        hideControls={true}
        paused={paused}
        showCallouts={showCallouts}
        initialPreset={initialPreset}
        controlledPreset={subject === 'weapon' ? weaponPreset : undefined}
        controlledCharView={subject === 'character' ? charView : undefined}
        controlledAnimMode={animMode}
        controlledHelmetVisible={subject === 'character' ? helmetVisible : undefined}
        controlledVisorVisible={subject === 'character' ? visorVisible : undefined}
        controlledShowHands={showHands}
        zoomCommand={zoomCmd}
        resetCommand={resetNonce}
        className="w-full h-full border-0 rounded-none"
      />

      {/* Top Subtle Scrim + Subject Label (Left) & Compact Camera Quick-Actions (Right) */}
      <div
        onPointerDown={stopCanvasPropagation}
        onTouchStart={stopCanvasPropagation}
        className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-1.5 px-2.5 pt-2 pb-5 bg-gradient-to-b from-[#070a14]/92 via-[#070a14]/50 to-transparent"
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          {topLeftSlot && <div className="pointer-events-auto mb-1">{topLeftSlot}</div>}
          <div className="flex items-center gap-1.5 min-w-0">
            <h2
              data-testid={`${testId}-title`}
              className="font-display font-bold text-[13px] leading-tight text-white uppercase tracking-wide truncate drop-shadow"
            >
              {title}
            </h2>
            {badgeText && (
              <span
                className={`shrink-0 px-1.5 py-0.5 rounded-[2px] border font-mono text-[9px] font-bold uppercase tracking-wider ${badgeToneClass}`}
              >
                {badgeText}
              </span>
            )}
          </div>
          {subtitle && (
            <div className="font-mono text-[10px] text-slate-300/90 truncate">{subtitle}</div>
          )}
        </div>

        {/* Compact Non-Occluding Quick Actions: Zoom In, Zoom Out, Reset, Inspect Tools */}
        <div className="pointer-events-auto flex items-center gap-0.5 shrink-0 rounded-[3px] bg-[#090d1a]/90 border border-white/15 p-0.5 shadow-lg">
          <button
            type="button"
            data-testid={`${testId}-zoom-in`}
            aria-label="Zoom in 3D showcase"
            onClick={() => {
              AudioManager.playUiClick();
              setZoomCmd((prev) => ({ delta: -0.16, nonce: (prev?.nonce ?? 0) + 1 }));
            }}
            className="w-7 h-7 rounded-[2px] flex items-center justify-center text-slate-200 hover:bg-white/10 active:bg-[#FFD21F]/25 active:text-[#FFD21F] cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid={`${testId}-zoom-out`}
            aria-label="Zoom out 3D showcase"
            onClick={() => {
              AudioManager.playUiClick();
              setZoomCmd((prev) => ({ delta: 0.16, nonce: (prev?.nonce ?? 0) + 1 }));
            }}
            className="w-7 h-7 rounded-[2px] flex items-center justify-center text-slate-200 hover:bg-white/10 active:bg-[#FFD21F]/25 active:text-[#FFD21F] cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid={`${testId}-reset`}
            aria-label="Reset 3D camera"
            onClick={() => {
              AudioManager.playUiClick();
              setCharView('orbit');
              setWeaponPreset(initialPreset);
              setAnimMode(subject === 'character' ? 'idle' : 'turntable');
              setResetNonce((n) => n + 1);
            }}
            className="w-7 h-7 rounded-[2px] flex items-center justify-center text-slate-200 hover:bg-white/10 active:bg-[#FFD21F]/25 active:text-[#FFD21F] cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid={`${testId}-tools-toggle`}
            aria-label="Toggle 3D inspection controls"
            aria-expanded={toolsExpanded}
            onClick={() => {
              AudioManager.playUiClick();
              setToolsExpanded((v) => !v);
            }}
            className={`h-7 px-1.5 rounded-[2px] flex items-center gap-1 font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
              toolsExpanded
                ? 'bg-[#FFD21F] text-[#090B14]'
                : 'text-[#16DDF0] hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            <span>Inspect</span>
          </button>
        </div>
      </div>

      {/* Bottom Inspection Dock: Compact single-row quick strip + optional expanded grouped drawer */}
      {subject !== 'crate' && (
        <div
          onPointerDown={stopCanvasPropagation}
          onTouchStart={stopCanvasPropagation}
          className="pointer-events-auto absolute inset-x-0 bottom-0 z-20 px-2 pb-2 pt-3 bg-gradient-to-t from-[#070a14]/92 via-[#070a14]/55 to-transparent space-y-1.5"
        >
          {toolsExpanded ? (
            <div
              data-testid={`${testId}-expanded-toolbar`}
              className="rounded-[3px] bg-[#0b1020]/94 border border-white/15 p-1.5 space-y-1.5 shadow-xl"
            >
              {/* Group Switcher Row */}
              <div className="flex items-center justify-between gap-1 border-b border-white/10 pb-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setToolbarTab('camera')}
                    className={`min-h-[28px] px-2 rounded-[2px] font-mono text-[10px] font-bold uppercase cursor-pointer ${
                      toolbarTab === 'camera'
                        ? 'bg-[#16DDF0] text-[#090B14]'
                        : 'text-slate-300 bg-white/5'
                    }`}
                  >
                    Camera
                  </button>
                  <button
                    type="button"
                    onClick={() => setToolbarTab('motion')}
                    className={`min-h-[28px] px-2 rounded-[2px] font-mono text-[10px] font-bold uppercase cursor-pointer ${
                      toolbarTab === 'motion'
                        ? 'bg-[#FFD21F] text-[#090B14]'
                        : 'text-slate-300 bg-white/5'
                    }`}
                  >
                    {subject === 'character' ? 'Pose / Anim' : 'Action'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setToolbarTab('gear')}
                    className={`min-h-[28px] px-2 rounded-[2px] font-mono text-[10px] font-bold uppercase cursor-pointer ${
                      toolbarTab === 'gear'
                        ? 'bg-emerald-400 text-[#090B14]'
                        : 'text-slate-300 bg-white/5'
                    }`}
                  >
                    {subject === 'character' ? 'Gear' : 'Hands'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setToolsExpanded(false)}
                  aria-label="Collapse inspection panel"
                  className="min-h-[28px] px-2 rounded-[2px] font-mono text-[10px] font-bold text-slate-300 hover:text-white bg-white/5 cursor-pointer"
                >
                  Done
                </button>
              </div>

              {/* Active Group Controls */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar oz-mobile-scroll-x py-0.5">
                {subject === 'character' && toolbarTab === 'camera' && (
                  <>
                    {CHAR_VIEWS.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        data-testid={`mobile-char-view-${v.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setCharView(v.id);
                        }}
                        className={`min-h-[32px] px-2.5 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                          charView === v.id
                            ? 'bg-[#16DDF0] text-[#090B14] border-[#16DDF0]'
                            : 'bg-[#141c2e] text-slate-200 border-white/15'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </>
                )}

                {subject === 'character' && toolbarTab === 'motion' && (
                  <>
                    {CHAR_ANIMS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        data-testid={`mobile-char-anim-${a.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setAnimMode(a.id);
                        }}
                        className={`min-h-[32px] px-2.5 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                          animMode === a.id
                            ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                            : 'bg-[#141c2e] text-slate-200 border-white/15'
                        }`}
                      >
                        {a.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        AudioManager.playUiClick();
                        setAnimMode((m) => (m === 'turntable' ? 'idle' : 'turntable'));
                      }}
                      className={`min-h-[32px] px-2.5 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                        animMode === 'turntable'
                          ? 'bg-[#16DDF0] text-[#090B14] border-[#16DDF0]'
                          : 'bg-[#141c2e] text-slate-200 border-white/15'
                      }`}
                    >
                      Auto-Spin
                    </button>
                  </>
                )}

                {subject === 'character' && toolbarTab === 'gear' && (
                  <>
                    {isRemasteredChar && (
                      <>
                        <button
                          type="button"
                          data-testid="mobile-char-toggle-helmet"
                          onClick={() => {
                            AudioManager.playUiClick();
                            setHelmetVisible((v) => !v);
                          }}
                          className={`min-h-[32px] px-2.5 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                            helmetVisible
                              ? 'bg-[#141c2e] text-[#FFD21F] border-[#FFD21F]/50'
                              : 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                          }`}
                        >
                          Helmet: {helmetVisible ? 'ON' : 'OFF'}
                        </button>
                        <button
                          type="button"
                          data-testid="mobile-char-toggle-visor"
                          disabled={!helmetVisible}
                          onClick={() => {
                            AudioManager.playUiClick();
                            setVisorVisible((v) => !v);
                          }}
                          className={`min-h-[32px] px-2.5 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 ${
                            visorVisible
                              ? 'bg-[#141c2e] text-[#16DDF0] border-[#16DDF0]/50'
                              : 'bg-emerald-400 text-[#090B14] border-emerald-400'
                          }`}
                        >
                          Visor: {visorVisible ? 'ON' : 'OFF'}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      data-testid="mobile-char-toggle-rifle"
                      onClick={() => {
                        AudioManager.playUiClick();
                        setShowHands((v) => !v);
                      }}
                      className={`min-h-[32px] px-2.5 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                        showHands
                          ? 'bg-emerald-400 text-[#090B14] border-emerald-400'
                          : 'bg-[#141c2e] text-slate-200 border-white/15'
                      }`}
                    >
                      Rifle Hold: {showHands ? 'ON' : 'OFF'}
                    </button>
                  </>
                )}

                {subject === 'weapon' && toolbarTab === 'camera' && (
                  <>
                    {WEAPON_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        data-testid={`mobile-weapon-preset-${p.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setWeaponPreset(p.id);
                        }}
                        className={`min-h-[32px] px-2.5 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                          weaponPreset === p.id
                            ? 'bg-[#16DDF0] text-[#090B14] border-[#16DDF0]'
                            : 'bg-[#141c2e] text-slate-200 border-white/15'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </>
                )}

                {subject === 'weapon' && toolbarTab === 'motion' && (
                  <>
                    {WEAPON_ANIMS.map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        data-testid={`mobile-weapon-anim-${a.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setAnimMode(a.id);
                        }}
                        className={`min-h-[32px] px-2.5 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                          animMode === a.id
                            ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                            : 'bg-[#141c2e] text-slate-200 border-white/15'
                        }`}
                      >
                        {a.label}
                      </button>
                    ))}
                  </>
                )}

                {subject === 'weapon' && toolbarTab === 'gear' && (
                  <button
                    type="button"
                    data-testid="mobile-weapon-toggle-hands"
                    onClick={() => {
                      AudioManager.playUiClick();
                      setShowHands((v) => !v);
                    }}
                    className={`min-h-[32px] px-3 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                      showHands
                        ? 'bg-emerald-400 text-[#090B14] border-emerald-400'
                        : 'bg-[#141c2e] text-slate-200 border-white/15'
                    }`}
                  >
                    Operator Hands: {showHands ? 'ON' : 'OFF'}
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* Compact Unexpanded Single-Row Strip: Fast one-tap access without blocking the 3D subject */
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar oz-mobile-scroll-x min-w-0 flex-1">
                {subject === 'character' ? (
                  <>
                    {CHAR_VIEWS.slice(0, 5).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        data-testid={`mobile-char-quick-${v.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setCharView(v.id);
                        }}
                        className={`min-h-[30px] px-2 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          charView === v.id
                            ? 'bg-[#16DDF0] text-[#090B14] border-[#16DDF0]'
                            : 'bg-[#0b1020]/82 text-slate-200 border-white/15'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                    {isRemasteredChar && (
                      <button
                        type="button"
                        data-testid="mobile-char-quick-helmet"
                        onClick={() => {
                          AudioManager.playUiClick();
                          setHelmetVisible((v) => !v);
                        }}
                        className={`min-h-[30px] px-2 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                          helmetVisible
                            ? 'bg-[#0b1020]/82 text-[#FFD21F] border-[#FFD21F]/40'
                            : 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                        }`}
                      >
                        {helmetVisible ? 'Helmet ON' : 'Helmet OFF'}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {WEAPON_PRESETS.slice(0, 4).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        data-testid={`mobile-weapon-quick-${p.id}`}
                        onClick={() => {
                          AudioManager.playUiClick();
                          setWeaponPreset(p.id);
                        }}
                        className={`min-h-[30px] px-2 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          weaponPreset === p.id
                            ? 'bg-[#16DDF0] text-[#090B14] border-[#16DDF0]'
                            : 'bg-[#0b1020]/82 text-slate-200 border-white/15'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      data-testid="mobile-weapon-quick-orbit"
                      onClick={() => {
                        AudioManager.playUiClick();
                        setAnimMode((m) => (m === 'turntable' ? 'idle' : 'turntable'));
                      }}
                      className={`min-h-[30px] px-2 rounded-[2px] border font-mono text-[10px] font-bold uppercase whitespace-nowrap shrink-0 cursor-pointer ${
                        animMode === 'turntable'
                          ? 'bg-[#FFD21F]/20 text-[#FFD21F] border-[#FFD21F]/60'
                          : 'bg-[#0b1020]/82 text-slate-300 border-white/15'
                      }`}
                    >
                      Orbit
                    </button>
                  </>
                )}
              </div>

              <span className="hidden min-[390px]:inline-flex items-center gap-1 shrink-0 px-1.5 py-1 rounded-[2px] bg-[#090d1a]/75 border border-white/10 font-mono text-[9px] text-slate-300">
                <Eye className="w-2.5 h-2.5 text-[#16DDF0]" />
                Drag 360°
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
