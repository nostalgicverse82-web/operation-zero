import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Eye,
  FastForward,
  Flame,
  Hand,
  RotateCcw,
  Shield,
  Sparkles,
  Target,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { type CrateOpenResultPayload, type CrateVisualVariant } from '../../shared/economy';
import { WEAPONS, type WeaponId } from '../../shared/weapons';
import { COSMETIC_CATALOG } from '../progression/ProgressionManager';
import { CrateOpeningStage3D } from './CrateOpeningStage3D';
import { playVaultAudioCue } from './crateOpeningAudio';
import {
  CONGRATS_STAGE_DURATION_MS,
  CONGRATULATIONS_CHARS,
  CRATE_OPENING_STAGE_DURATION_MS,
  getCongratsVisibleLetterCount,
  getCrateMechanicalPhase,
  type CrateMechanicalPhase,
  type VaultRewardStage,
} from './crateOpeningTimeline';
import { FullscreenCinematicOverlay } from './FullscreenCinematicOverlay';
import {
  type CameraPresetId,
  type CharacterInspectView,
  type PreviewAnimMode,
  WeaponPreview3D,
} from './WeaponPreview3D';

export interface CrateOpeningModalProps {
  open: boolean;
  result: CrateOpenResultPayload | null;
  crateVariant?: CrateVisualVariant;
  crateAccentHex?: string;
  onClose: () => void;
  onEquipWonItem?: (itemId: string, weaponId?: WeaponId) => void;
}

const WEAPON_CAMERA_PRESETS: Array<{ id: CameraPresetId; label: string }> = [
  { id: 'tactical', label: '3/4 Tactical' },
  { id: 'side', label: 'Right Profile' },
  { id: 'left_side', label: 'Left Profile' },
  { id: 'muzzle', label: 'Front Muzzle' },
  { id: 'rear', label: 'Rear Stock' },
  { id: 'top', label: 'Top Spine' },
  { id: 'underside', label: 'Bottom View' },
  { id: 'optic', label: 'Core Closeup' },
  { id: 'ads', label: 'ADS Sight Line' },
];

const WEAPON_SIMULATIONS: Array<{
  id: PreviewAnimMode;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'turntable', label: 'Turntable', icon: Sparkles },
  { id: 'idle', label: 'Idle', icon: Eye },
  { id: 'fire', label: 'Fire', icon: Flame },
  { id: 'reload', label: 'Reload', icon: RotateCcw },
  { id: 'ads', label: 'ADS', icon: Target },
  { id: 'switch', label: 'Equip', icon: ArrowLeftRight },
  { id: 'inspect', label: 'Inspect', icon: Crosshair },
];

const OPERATOR_VIEWS: Array<{ id: CharacterInspectView; label: string }> = [
  { id: 'orbit', label: '360° Orbit' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'back', label: 'Back' },
  { id: 'face', label: 'Face' },
  { id: 'hand', label: 'Hands' },
];

const OPERATOR_SIMULATIONS: Array<{ id: PreviewAnimMode; label: string }> = [
  { id: 'celebrate', label: 'Celebrate' },
  { id: 'idle', label: 'Idle' },
  { id: 'walk', label: 'Walk' },
  { id: 'sprint', label: 'Sprint' },
  { id: 'slide', label: 'Slide' },
  { id: 'turntable', label: 'Turntable' },
];

/**
 * Restored Complete 4-Stage Five-Weapon Vault & Supply Crate Opening Experience:
 * - STAGE 1 ('crate_opening', ~4.4s): Fullscreen 3D Armored Crate arrival, energy charging,
 *   sequential mechanical lock release, hinged 3D lid opening, interior illumination & rising energy core.
 * - STAGE 2 ('congratulations', ~2.2s): Individual letter-by-letter "CONGRATULATIONS!" animation
 *   (C -> O -> N -> G -> R -> A -> T -> U -> L -> A -> T -> I -> O -> N -> S -> !) over the opened 3D vault.
 * - STAGE 3 ('reveal' emergence) & STAGE 4 ('reveal' inspection): True 100%-viewport 3D studio showcase
 *   with bounding-box camera framing, zero blank viewport, full CAM (9 presets) + SIM (7 animations) +
 *   Zoom / Reset / 360° Drag / Touch Rotation / Hands / Audio controls, Equip Now, visual-only Replay, and Continue.
 */
export const CrateOpeningModal: React.FC<CrateOpeningModalProps> = ({
  open,
  result,
  crateVariant,
  crateAccentHex = '#f59e0b',
  onClose,
  onEquipWonItem,
}) => {
  const [stage, setStage] = useState<VaultRewardStage>('crate_opening');
  const [cratePhase, setCratePhase] = useState<CrateMechanicalPhase>('arrival');
  const [cratePhaseProgress, setCratePhaseProgress] = useState<number>(0);
  const [cratePhaseLabel, setCratePhaseLabel] = useState<string>('VAULT DEPLOYING');
  const [crateOverallProgress, setCrateOverallProgress] = useState<number>(0);

  // Stage 2: individual letter count (0..16 for "CONGRATULATIONS!")
  const [visibleLetters, setVisibleLetters] = useState<number>(0);

  // Stage 3 & 4: full interactive 3D inspection state (never remounts WebGL when changed!)
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('tactical');
  const [weaponAnimMode, setWeaponAnimMode] = useState<PreviewAnimMode>('turntable');
  const [charView, setCharView] = useState<CharacterInspectView>('orbit');
  const [charAnimMode, setCharAnimMode] = useState<PreviewAnimMode>('celebrate');
  const [showHands, setShowHands] = useState<boolean>(false);
  const [zoomCommand, setZoomCommand] = useState<{ delta: number; nonce: number } | null>(null);
  const [resetCommand, setResetCommand] = useState<number>(0);
  const [controlsCollapsed, setControlsCollapsed] = useState<boolean>(false);
  const [cleanInspectMode, setCleanInspectMode] = useState<boolean>(false);
  const [revealSettled, setRevealSettled] = useState<boolean>(false);

  // Reward & Audio state
  const [equippedDone, setEquippedDone] = useState<boolean>(false);
  const [replayNonce, setReplayNonce] = useState<number>(0);
  const [audioMuted, setAudioMuted] = useState<boolean>(false);
  const [audioVolume, setAudioVolume] = useState<number>(0.65);
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => setIsCompactViewport(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const audioPrefsRef = useRef({ muted: audioMuted, volume: audioVolume });
  audioPrefsRef.current.muted = audioMuted;
  audioPrefsRef.current.volume = audioVolume;

  const won = result?.wonItem;
  const catalogItem = useMemo(
    () => (won ? COSMETIC_CATALOG.find((c) => c.id === won.itemId) : undefined),
    [won]
  );

  const resolvedVariant: CrateVisualVariant =
    crateVariant || result?.visualVariant || 'five_weapon_vault';
  const isWeaponSkin = won?.itemType === 'weapon_skin';
  const isOperator = won?.itemType === 'character_skin';
  const resolvedWeaponId: WeaponId =
    won?.weaponId || catalogItem?.targetWeaponId || 'assault_rifle';
  const weaponDef = WEAPONS[resolvedWeaponId];

  // Reset all visual presentation state whenever a new reward opens or visual-only Replay is pressed
  useEffect(() => {
    if (!open || !result) {
      setStage('crate_opening');
      setCratePhase('arrival');
      setCratePhaseProgress(0);
      setCrateOverallProgress(0);
      setVisibleLetters(0);
      setEquippedDone(false);
      setCleanInspectMode(false);
      setControlsCollapsed(false);
      setRevealSettled(false);
      setCameraPreset('tactical');
      setWeaponAnimMode('turntable');
      setCharView('orbit');
      setCharAnimMode('celebrate');
      setShowHands(false);
      return;
    }

    setStage('crate_opening');
    setCratePhase('arrival');
    setCratePhaseProgress(0);
    setCratePhaseLabel('VAULT DEPLOYING');
    setCrateOverallProgress(0);
    setVisibleLetters(0);
    setCleanInspectMode(false);
    setRevealSettled(false);
    setCameraPreset('tactical');
    setWeaponAnimMode('turntable');
    setCharView('orbit');
    setCharAnimMode('celebrate');
  }, [open, result?.transactionId, replayNonce]);

  // STAGE 1 Driver: 5-phase 3D Crate Opening timeline (~4.4s) -> auto-advances to Stage 2
  useEffect(() => {
    if (!open || !result || stage !== 'crate_opening') return;

    const startedAt = performance.now();
    let lastCuedPhase: CrateMechanicalPhase | null = null;
    let cancelled = false;
    let rafId = 0;

    const triggerPhaseAudio = (p: CrateMechanicalPhase) => {
      if (lastCuedPhase === p) return;
      lastCuedPhase = p;
      playVaultAudioCue(p, audioPrefsRef.current);
    };

    triggerPhaseAudio('arrival');

    const step = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startedAt;
      const telemetry = getCrateMechanicalPhase(elapsed);
      setCratePhase(telemetry.phase);
      setCratePhaseProgress(telemetry.phaseProgress);
      setCratePhaseLabel(telemetry.label);
      setCrateOverallProgress(telemetry.overallProgress);
      triggerPhaseAudio(telemetry.phase);

      if (elapsed >= CRATE_OPENING_STAGE_DURATION_MS) {
        setStage('congratulations');
        return;
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [open, result?.transactionId, stage, replayNonce]);

  // STAGE 2 Driver: Individual Letter-by-Letter "CONGRATULATIONS!" animation (~2.2s) -> auto-advances to Stage 3
  useEffect(() => {
    if (!open || !result || stage !== 'congratulations') return;

    const startedAt = performance.now();
    let lastCount = 0;
    let completedAudioPlayed = false;
    let cancelled = false;
    let rafId = 0;

    setVisibleLetters(1);
    lastCount = 1;
    playVaultAudioCue('letter', { ...audioPrefsRef.current, letterIndex: 0 });

    const step = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startedAt;
      const count = getCongratsVisibleLetterCount(elapsed);

      if (count > lastCount) {
        lastCount = count;
        setVisibleLetters(count);
        if (count === CONGRATULATIONS_CHARS.length) {
          if (!completedAudioPlayed) {
            completedAudioPlayed = true;
            playVaultAudioCue('congrats_complete', audioPrefsRef.current);
          }
        } else {
          playVaultAudioCue('letter', {
            ...audioPrefsRef.current,
            letterIndex: count - 1,
          });
        }
      }

      if (elapsed >= CONGRATS_STAGE_DURATION_MS) {
        setStage('reveal');
        playVaultAudioCue('reveal', audioPrefsRef.current);
        return;
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [open, result?.transactionId, stage, replayNonce]);

  // Stage 3 emergence -> Stage 4 inspection badge transition (~1.1s smooth sweep settle)
  useEffect(() => {
    if (!open || !result || stage !== 'reveal') {
      setRevealSettled(false);
      return;
    }
    const t = window.setTimeout(() => setRevealSettled(true), 1150);
    return () => window.clearTimeout(t);
  }, [open, result?.transactionId, stage, replayNonce]);

  const handleSkipAnimation = useCallback(() => {
    playVaultAudioCue('ui_click', audioPrefsRef.current);
    if (stage === 'crate_opening') {
      // Allow skipping crate opening straight into Stage 2 Congratulations or Stage 3 Reveal
      setStage('congratulations');
    } else if (stage === 'congratulations') {
      setVisibleLetters(CONGRATULATIONS_CHARS.length);
      setStage('reveal');
      playVaultAudioCue('reveal', audioPrefsRef.current);
    }
  }, [stage]);

  const handleSkipDirectlyToReveal = useCallback(() => {
    playVaultAudioCue('reveal', audioPrefsRef.current);
    setVisibleLetters(CONGRATULATIONS_CHARS.length);
    setStage('reveal');
  }, []);

  const handleVisualReplay = useCallback(() => {
    // Strictly visual-only replay — restarts Stage 1 -> 2 -> 3 -> 4 for the EXACT same awarded reward.
    // NEVER invokes server crate purchase or reward generation.
    playVaultAudioCue('ui_click', audioPrefsRef.current);
    setReplayNonce((n) => n + 1);
  }, []);

  const triggerZoom = useCallback((delta: number) => {
    playVaultAudioCue('ui_click', audioPrefsRef.current);
    setZoomCommand((prev) => ({ delta, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  const triggerResetCamera = useCallback(() => {
    playVaultAudioCue('ui_click', audioPrefsRef.current);
    setCameraPreset('tactical');
    setCharView('orbit');
    setResetCommand((n) => n + 1);
  }, []);

  if (!open || !result || !won) return null;

  const rarityLabel = (won.rarity || 'legendary').replace(/_/g, ' ').toUpperCase();
  const accent =
    won.rarity === 'ultra_legendary' || won.rarity === 'mythic'
      ? '#f59e0b'
      : crateAccentHex || '#06b6d4';

  // Split display title cleanly into weapon name + finish subtitle when formatted with an em-dash
  const labelParts = won.label.split('—').map((s) => s.trim());
  const primaryDisplayTitle = isWeaponSkin && weaponDef ? weaponDef.name : labelParts[0] || won.label;
  const finishSubtitle =
    labelParts.length > 1
      ? labelParts.slice(1).join(' — ')
      : isWeaponSkin
      ? won.label
      : catalogItem?.description || '';

  const stageStepLabel =
    stage === 'crate_opening'
      ? `STAGE 1/4 · ${cratePhaseLabel}`
      : stage === 'congratulations'
      ? 'STAGE 2/4 · CONGRATULATIONS!'
      : revealSettled
      ? 'STAGE 4/4 · 3D INSPECTION'
      : 'STAGE 3/4 · FULLSCREEN 3D REVEAL';

  const topBar = (
    <div className="flex items-center justify-between gap-2 sm:gap-3">
      <div className="flex items-center gap-2 min-w-0">
        <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
        <span className="text-xs sm:text-sm font-display font-black uppercase tracking-wider text-white truncate">
          {result.crateName || 'FIVE-WEAPON VAULT'}
        </span>
        <span
          data-testid="crate-stage-badge"
          className="hidden sm:inline-flex px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-400/15 text-amber-300 border border-amber-400/40 rounded-[2px] shrink-0"
        >
          {stageStepLabel}
        </span>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Audio Volume & Mute Control */}
        <div className="flex items-center gap-1.5 px-2 py-1 bg-white/5 border border-white/10 rounded-[3px]">
          <button
            type="button"
            onClick={() => setAudioMuted((m) => !m)}
            data-testid="crate-audio-mute-btn"
            title={audioMuted ? 'Unmute Vault Audio' : 'Mute Vault Audio'}
            aria-label={audioMuted ? 'Unmute audio' : 'Mute audio'}
            className="text-slate-300 hover:text-amber-300 cursor-pointer"
          >
            {audioMuted || audioVolume <= 0.01 ? (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-amber-300" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={audioMuted ? 0 : Math.round(audioVolume * 100)}
            onChange={(e) => {
              const next = Number(e.target.value) / 100;
              setAudioVolume(next);
              if (next > 0 && audioMuted) setAudioMuted(false);
            }}
            aria-label="Vault animation audio volume"
            className="hidden md:block w-16 h-1 accent-amber-400 cursor-pointer"
          />
        </div>

        {stage !== 'reveal' && (
          <button
            type="button"
            onClick={handleSkipDirectlyToReveal}
            data-testid="crate-skip-anim-btn"
            className="px-2.5 sm:px-3 py-1.5 text-[10px] sm:text-[11px] font-mono font-bold uppercase bg-white/10 hover:bg-white/20 text-slate-100 rounded-[3px] flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">Skip</span>
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          data-testid="crate-close-modal-btn"
          className="p-1.5 sm:p-2 text-slate-300 hover:text-white bg-white/5 hover:bg-white/15 border border-white/10 rounded-[3px] cursor-pointer"
          aria-label="Close crate opening"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  const bottomBar =
    stage === 'crate_opening' ? (
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] sm:text-xs font-mono uppercase">
            <span className="text-amber-300 font-bold tracking-wider truncate">
              {cratePhaseLabel}
            </span>
            <span className="text-slate-400 shrink-0 ml-2">
              {Math.round(crateOverallProgress * 100)}%
            </span>
          </div>
          <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-cyan-400 transition-all duration-100"
              style={{ width: `${Math.max(4, Math.round(crateOverallProgress * 100))}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          onClick={handleSkipAnimation}
          className="px-3.5 py-2 text-[11px] font-display font-black uppercase bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-amber-200 rounded-[3px] cursor-pointer shrink-0"
        >
          Next Stage →
        </button>
      </div>
    ) : stage === 'congratulations' ? (
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-3 text-xs font-mono">
        <div className="text-slate-300 truncate">
          Vault Unsealed ·{' '}
          <span className="text-amber-300 font-bold">{rarityLabel}</span> Asset Emerging
        </div>
        <button
          type="button"
          onClick={handleSkipDirectlyToReveal}
          className="px-4 py-2 text-xs font-display font-black uppercase bg-amber-400 hover:bg-amber-300 text-[#050811] rounded-[3px] cursor-pointer shrink-0"
        >
          Reveal 3D Weapon
        </button>
      </div>
    ) : (
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-2.5">
        {/* Left: Dynamic Confirmed Reward Metadata */}
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="px-2 py-0.5 text-[10px] font-mono font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/45 rounded-[2px]">
              OWNED · ADDED TO INVENTORY
            </span>
            <span className="px-2 py-0.5 text-[10px] font-mono font-bold uppercase bg-amber-400/20 text-amber-300 border border-amber-400/45 rounded-[2px]">
              {rarityLabel}
            </span>
            {isWeaponSkin && weaponDef && (
              <span className="px-2 py-0.5 text-[10px] font-mono uppercase bg-white/10 text-cyan-200 rounded-[2px]">
                {weaponDef.category.replace(/_/g, ' ')}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
            <h2
              className="text-base sm:text-xl font-display font-black uppercase tracking-tight text-white truncate"
              data-testid="crate-won-item-name"
            >
              {won.label}
            </h2>
            <div className="text-[11px] font-mono text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span>
                Drop Odds:{' '}
                <strong className="text-amber-300">{won.effectiveProbabilityPct}%</strong>
              </span>
              {typeof result.newBalanceDiamonds === 'number' && (
                <span>
                  Diamonds:{' '}
                  <strong className="text-cyan-300">
                    {result.newBalanceDiamonds.toLocaleString()}
                  </strong>
                </span>
              )}
              {typeof result.newBalanceCoins === 'number' && (
                <span>
                  N-Coins:{' '}
                  <strong className="text-amber-300">
                    {result.newBalanceCoins.toLocaleString()}
                  </strong>
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Stage 4 Actions (Equip Now, Inspect, Replay visual-only, Continue) */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
          {onEquipWonItem && (
            <button
              type="button"
              disabled={equippedDone}
              onClick={() => {
                playVaultAudioCue('ui_click', audioPrefsRef.current);
                onEquipWonItem(won.itemId, isWeaponSkin ? resolvedWeaponId : undefined);
                setEquippedDone(true);
              }}
              data-testid="crate-equip-now-btn"
              className={`min-h-[38px] sm:min-h-[42px] px-3.5 sm:px-4 py-1.5 text-xs font-display font-black uppercase rounded-[3px] flex items-center gap-1.5 cursor-pointer ${
                equippedDone
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/45'
                  : 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#050811] hover:brightness-110 shadow-[0_0_24px_rgba(251,191,36,0.3)]'
              }`}
            >
              <Check className="w-4 h-4" />
              {equippedDone ? 'Equipped' : 'Equip Now'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              playVaultAudioCue('ui_click', audioPrefsRef.current);
              setCleanInspectMode((v) => !v);
            }}
            data-testid="crate-inspect-toggle-btn"
            className={`min-h-[38px] sm:min-h-[42px] px-3 py-1.5 text-xs font-mono font-bold uppercase rounded-[3px] border flex items-center gap-1.5 cursor-pointer ${
              cleanInspectMode
                ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                : 'bg-white/10 hover:bg-white/15 border-white/15 text-slate-200'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            {cleanInspectMode ? 'Show UI' : 'Clean View'}
          </button>
          <button
            type="button"
            onClick={handleVisualReplay}
            data-testid="crate-replay-anim-btn"
            title="Replay full 4-stage animation visually (never grants a duplicate reward)"
            className="min-h-[38px] sm:min-h-[42px] px-3 py-1.5 text-xs font-mono font-bold uppercase bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 rounded-[3px] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Replay
          </button>
          <button
            type="button"
            onClick={() => {
              playVaultAudioCue('ui_click', audioPrefsRef.current);
              onClose();
            }}
            data-testid="crate-continue-btn"
            className="min-h-[38px] sm:min-h-[42px] px-4 sm:px-5 py-1.5 text-xs font-display font-black uppercase bg-cyan-500 hover:bg-cyan-400 text-[#050811] rounded-[3px] cursor-pointer"
          >
            Continue
          </button>
        </div>
      </div>
    );

  return (
    <FullscreenCinematicOverlay
      open={open}
      testId="crate-opening-modal"
      ariaLabel={`Crate reward reveal: ${won.label}`}
      accentHex={accent}
      topBar={topBar}
      bottomBar={bottomBar}
      onPrimaryConfirm={stage === 'reveal' ? onClose : handleSkipAnimation}
      onDismiss={onClose}
    >
      {stage === 'crate_opening' || stage === 'congratulations' ? (
        /* STAGE 1 (3D CRATE OPENING) & STAGE 2 (LETTER-BY-LETTER CONGRATULATIONS OVER OPENED 3D VAULT) */
        <div
          data-testid={stage === 'crate_opening' ? 'crate-stage-opening' : 'crate-stage-congrats'}
          className="relative flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden"
        >
          {/* Full-Viewport Real 3D Crate Opening Scene (persists seamlessly from Stage 1 into Stage 2 backdrop) */}
          <div className="absolute inset-0 z-0 w-full h-full">
            <CrateOpeningStage3D
              key={`crate-3d-${resolvedVariant}-${replayNonce}`}
              variant={resolvedVariant}
              accentHex={accent}
              phase={cratePhase}
              phaseProgress={cratePhaseProgress}
              backdropMode={stage === 'congratulations'}
              className="w-full h-full"
            />
          </div>

          {/* Stage 1: Minimal Floating Mechanical Phase Telemetry */}
          {stage === 'crate_opening' && (
            <div className="pointer-events-none relative z-10 flex-1 flex flex-col items-center justify-between py-6 sm:py-10 px-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[3px] bg-[#060b18]/88 border border-amber-400/50 text-amber-300 font-mono text-[11px] sm:text-xs font-bold tracking-[0.22em] uppercase">
                <Sparkles className="w-3.5 h-3.5" />
                {result.crateName || 'FIVE-WEAPON VAULT'}
              </div>

              <div className="text-center space-y-1.5">
                <div
                  data-testid="crate-mechanical-phase-label"
                  className="text-xs sm:text-sm font-mono font-black uppercase tracking-[0.26em] text-amber-200 drop-shadow-[0_2px_12px_rgba(0,0,0,0.9)]"
                >
                  {cratePhaseLabel}
                </div>
                <div className="text-[10px] sm:text-xs font-mono text-slate-300/90 uppercase tracking-widest">
                  {cratePhase === 'arrival'
                    ? 'Tactical Containment Deployed'
                    : cratePhase === 'charging'
                    ? 'Initializing Vault Core Plasma'
                    : cratePhase === 'unlocking'
                    ? 'Disengaging Dual Mag-Lock Clasps'
                    : cratePhase === 'opening'
                    ? 'Hinged Armored Lid Unsealing'
                    : 'Ultra-Legendary Asset Rising'}
                </div>
              </div>
            </div>
          )}

          {/* Stage 2: Genuine Individual Letter-by-Letter "CONGRATULATIONS!" Animation */}
          {stage === 'congratulations' && (
            <div className="pointer-events-none relative z-20 flex-1 w-full h-full flex flex-col items-center justify-center text-center px-4 sm:px-8 bg-gradient-to-b from-[#040712]/42 via-[#040712]/22 to-[#040712]/52">
              <div className="max-w-5xl w-full space-y-4 sm:space-y-6">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-[3px] bg-[#080d1d]/90 border border-amber-400/60 text-amber-300 font-mono text-[11px] sm:text-xs font-black tracking-[0.25em] uppercase shadow-[0_0_28px_rgba(251,191,36,0.28)]">
                  <Sparkles className="w-3.5 h-3.5" />
                  {result.crateName || 'FIVE-WEAPON VAULT'} UNSEALED
                </div>

                {/* Individual Letter Reveal: C O N G R A T U L A T I O N S ! */}
                <h1
                  data-testid="crate-congrats-headline"
                  data-visible-letters={visibleLetters}
                  aria-label="CONGRATULATIONS!"
                  className="flex flex-wrap items-center justify-center gap-x-[0.04em] sm:gap-x-[0.06em] font-display font-black uppercase leading-none select-none"
                  style={{
                    fontSize: 'clamp(2rem, 7.2vw, 5.75rem)',
                  }}
                >
                  {CONGRATULATIONS_CHARS.map((char, index) => {
                    const isVisible = index < visibleLetters;
                    const isLatest = index === visibleLetters - 1;
                    const isExclamation = index === CONGRATULATIONS_CHARS.length - 1;
                    return (
                      <span
                        key={`${index}-${char}`}
                        data-testid={`congrats-letter-${index}`}
                        data-letter-visible={isVisible ? 'true' : 'false'}
                        className="inline-block will-change-transform"
                        style={{
                          opacity: isVisible ? 1 : 0,
                          transform: isVisible
                            ? isLatest
                              ? 'translateY(-3px) scale(1.12)'
                              : 'translateY(0px) scale(1)'
                            : 'translateY(16px) scale(0.55)',
                          transition: `opacity 180ms ease-out, transform 240ms cubic-bezier(0.22, 1, 0.36, 1), text-shadow 240ms ease-out`,
                          color: isExclamation && isVisible ? '#fde047' : '#fef3c7',
                          textShadow: isVisible
                            ? isExclamation
                              ? '0 0 28px rgba(250,204,21,0.95), 0 0 56px rgba(245,158,11,0.65), 0 4px 18px rgba(0,0,0,0.95)'
                              : isLatest
                              ? '0 0 22px rgba(251,191,36,0.9), 0 4px 16px rgba(0,0,0,0.95)'
                              : '0 0 14px rgba(245,158,11,0.5), 0 4px 14px rgba(0,0,0,0.95)'
                            : 'none',
                          transitionDelay: `${Math.min(20, index)}ms`,
                        }}
                      >
                        {char}
                      </span>
                    );
                  })}
                </h1>

                <div
                  className="space-y-1.5 transition-opacity duration-300"
                  style={{
                    opacity: visibleLetters >= 6 ? 1 : 0,
                  }}
                >
                  <div className="text-xs sm:text-base font-mono font-bold uppercase tracking-[0.24em] text-cyan-300 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                    {rarityLabel} REWARD SECURED
                  </div>
                  <div className="text-sm sm:text-xl font-display font-black uppercase tracking-wide text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
                    {won.label}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* STAGE 3 & STAGE 4: TRUE FULLSCREEN 100%-VIEWPORT 3D WEAPON / OPERATOR REVEAL & INSPECTION */
        <div
          data-testid="crate-stage-reveal"
          className="relative flex-1 w-full h-full min-h-0 flex flex-col overflow-hidden bg-[#060914]"
        >
          {/* FULL-VIEWPORT 3D STUDIO CANVAS (Occupies 100% of available stage — ZERO blank area!) */}
          <div
            data-testid="crate-3d-canvas-host"
            className="relative flex-1 w-full h-full min-h-0"
          >
            {isWeaponSkin ? (
              <div
                className="absolute inset-0 w-full h-full"
                data-testid="crate-reward-3d-weapon"
              >
                <WeaponPreview3D
                  key={`vault-weapon-${resolvedWeaponId}-${won.itemId}-${replayNonce}`}
                  weaponId={resolvedWeaponId}
                  skinId={won.itemId}
                  previewSubject="weapon"
                  showroom={true}
                  hideControls={true}
                  priority={100}
                  mobileShowcase={isCompactViewport}
                  cinematicCameraSweep={true}
                  initialPreset="tactical"
                  initialAnimMode="turntable"
                  controlledPreset={cameraPreset}
                  controlledAnimMode={weaponAnimMode}
                  controlledShowHands={showHands}
                  zoomCommand={zoomCommand}
                  resetCommand={resetCommand}
                  className="w-full h-full min-h-0"
                />
              </div>
            ) : isOperator ? (
              <div
                className="absolute inset-0 w-full h-full"
                data-testid="crate-reward-3d-operator"
              >
                <WeaponPreview3D
                  key={`vault-operator-${won.itemId}-${replayNonce}`}
                  weaponId="assault_rifle"
                  previewSubject="character"
                  characterSkinId={won.itemId}
                  showroom={true}
                  hideControls={true}
                  priority={100}
                  mobileShowcase={isCompactViewport}
                  cinematicCameraSweep={true}
                  initialAnimMode="celebrate"
                  controlledCharView={charView}
                  controlledAnimMode={charAnimMode}
                  controlledShowHands={showHands}
                  zoomCommand={zoomCommand}
                  resetCommand={resetCommand}
                  className="w-full h-full min-h-0"
                />
              </div>
            ) : (
              <div className="absolute inset-0 w-full h-full flex flex-col items-center justify-center gap-4 px-6 text-center bg-[radial-gradient(ellipse_at_center,rgba(245,158,11,0.18)_0%,#060914_70%)]">
                <div
                  className="w-44 h-44 sm:w-56 sm:h-56 rounded-xl border-2 flex items-center justify-center shadow-[0_0_70px_rgba(251,191,36,0.35)]"
                  style={{
                    borderColor: catalogItem?.accentHex || accent,
                    background: `linear-gradient(135deg, ${catalogItem?.primaryHex || '#1e293b'}, ${catalogItem?.accentHex || accent})`,
                  }}
                >
                  <Shield className="w-24 h-24 text-white" />
                </div>
                <div className="text-sm font-mono font-bold uppercase tracking-[0.22em] text-amber-300">
                  {won.itemType.replace('_', ' ').toUpperCase()} UNLOCKED
                </div>
              </div>
            )}
          </div>

          {/* Floating Top-Left Hero Reward Identity Overlay (unobtrusive, hidden in Clean View) */}
          {!cleanInspectMode && (
            <div className="pointer-events-none absolute top-3 left-3 sm:top-5 sm:left-5 z-20 max-w-[min(86vw,440px)] space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-amber-400 text-[#050811] font-mono text-[10px] font-black uppercase tracking-[0.18em] rounded-[2px] shadow-lg">
                <Sparkles className="w-3 h-3" />
                CONGRATULATIONS!
              </div>
              <div className="text-xl sm:text-3xl lg:text-4xl font-display font-black uppercase tracking-tight text-white leading-tight drop-shadow-[0_3px_14px_rgba(0,0,0,0.95)]">
                {primaryDisplayTitle}
              </div>
              {finishSubtitle && finishSubtitle !== primaryDisplayTitle && (
                <div className="text-xs sm:text-sm font-display font-bold uppercase tracking-wider text-amber-300 drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]">
                  {finishSubtitle}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10px] sm:text-[11px] font-mono uppercase text-cyan-200">
                <span className="px-1.5 py-0.5 bg-[#070d1c]/85 border border-amber-400/40 text-amber-300 rounded-[2px] font-bold">
                  {rarityLabel}
                </span>
                {isWeaponSkin && weaponDef && (
                  <span className="px-1.5 py-0.5 bg-[#070d1c]/85 border border-white/15 text-slate-200 rounded-[2px]">
                    {weaponDef.category.replace(/_/g, ' ')}
                  </span>
                )}
                <span className="px-1.5 py-0.5 bg-[#070d1c]/85 border border-cyan-400/35 text-cyan-200 rounded-[2px]">
                  Drag 360° · Pinch/Scroll Zoom
                </span>
              </div>
            </div>
          )}

          {/* Top-Right Compact Zoom & Reset Controls */}
          {(isWeaponSkin || isOperator) && (
            <div
              data-testid="crate-quick-cam-tools"
              className="pointer-events-auto absolute top-3 right-3 sm:top-5 sm:right-5 z-20 flex items-center gap-1 bg-[#070b18]/92 border border-white/15 rounded-[4px] p-1 shadow-xl"
            >
              <button
                type="button"
                onClick={() => triggerZoom(-0.18)}
                data-testid="crate-zoom-in-btn"
                title="Zoom In"
                aria-label="Zoom in 3D reward"
                className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-white/5 hover:bg-white/15 text-slate-200 hover:text-cyan-300 cursor-pointer"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => triggerZoom(0.18)}
                data-testid="crate-zoom-out-btn"
                title="Zoom Out"
                aria-label="Zoom out 3D reward"
                className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-white/5 hover:bg-white/15 text-slate-200 hover:text-cyan-300 cursor-pointer"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={triggerResetCamera}
                data-testid="crate-reset-cam-btn"
                title="Reset Camera"
                aria-label="Reset 3D reward camera"
                className="w-8 h-8 flex items-center justify-center rounded-[3px] bg-white/5 hover:bg-white/15 text-slate-200 hover:text-amber-300 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  playVaultAudioCue('ui_click', audioPrefsRef.current);
                  setShowHands((v) => !v);
                }}
                data-testid="crate-hands-toggle-btn"
                title={isOperator ? 'Toggle Weapon in Hands' : 'Toggle Operator Grip Hands'}
                className={`h-8 px-2 flex items-center gap-1 rounded-[3px] text-[10px] font-mono font-bold uppercase cursor-pointer border ${
                  showHands
                    ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isOperator ? 'Rifle' : 'Hands'}</span>
              </button>
            </div>
          )}

          {/* Unified Collapsible Bottom 3D Inspection Dock (Zero Center Occlusion!) */}
          {(isWeaponSkin || isOperator) && !cleanInspectMode && (
            <div className="pointer-events-none absolute inset-x-0 bottom-2 sm:bottom-3 z-20 flex flex-col items-center px-2 sm:px-4">
              {/* Collapse / Expand Pill */}
              <button
                type="button"
                onClick={() => {
                  playVaultAudioCue('ui_click', audioPrefsRef.current);
                  setControlsCollapsed((c) => !c);
                }}
                data-testid="crate-dock-collapse-btn"
                className="pointer-events-auto mb-1 px-3 py-0.5 rounded-t-[4px] bg-[#070b18]/94 border border-b-0 border-white/15 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-300 hover:text-amber-300 flex items-center gap-1 cursor-pointer"
              >
                {controlsCollapsed ? (
                  <>
                    <ChevronUp className="w-3 h-3" />
                    Show 3D Inspection Controls
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3 h-3" />
                    Hide Controls
                  </>
                )}
              </button>

              {!controlsCollapsed && (
                <div
                  data-testid="crate-inspection-dock"
                  className="pointer-events-auto w-full max-w-[min(1080px,96vw)] rounded-[6px] bg-[#070b18]/94 border border-white/15 px-2.5 py-2 shadow-2xl space-y-1.5"
                >
                  {/* CAMERA ROW */}
                  <div
                    className="flex items-center gap-1 overflow-x-auto no-scrollbar"
                    style={{ touchAction: 'pan-x' }}
                  >
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                      CAMERA:
                    </span>
                    {isWeaponSkin
                      ? WEAPON_CAMERA_PRESETS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            data-testid={`crate-cam-${p.id}`}
                            onClick={() => {
                              playVaultAudioCue('ui_click', audioPrefsRef.current);
                              setCameraPreset(p.id);
                            }}
                            className={`min-h-[28px] shrink-0 whitespace-nowrap px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold uppercase border transition-colors cursor-pointer ${
                              cameraPreset === p.id
                                ? 'bg-cyan-400/20 border-cyan-400 text-cyan-200'
                                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                            }`}
                          >
                            {p.label}
                          </button>
                        ))
                      : OPERATOR_VIEWS.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            data-testid={`crate-char-view-${v.id}`}
                            onClick={() => {
                              playVaultAudioCue('ui_click', audioPrefsRef.current);
                              setCharView(v.id);
                            }}
                            className={`min-h-[28px] shrink-0 whitespace-nowrap px-2.5 py-0.5 rounded-[3px] text-[10px] font-mono font-bold uppercase border transition-colors cursor-pointer ${
                              charView === v.id
                                ? 'bg-cyan-400/20 border-cyan-400 text-cyan-200'
                                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                            }`}
                          >
                            {v.label}
                          </button>
                        ))}
                  </div>

                  {/* SIMULATION ROW */}
                  <div
                    className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-1 border-t border-white/10"
                    style={{ touchAction: 'pan-x' }}
                  >
                    <span className="text-[9px] font-mono font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                      SIMULATION:
                    </span>
                    {isWeaponSkin
                      ? WEAPON_SIMULATIONS.map((m) => {
                          const IconComp = m.icon;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              data-testid={`crate-sim-${m.id}`}
                              onClick={() => {
                                playVaultAudioCue('ui_click', audioPrefsRef.current);
                                setWeaponAnimMode(m.id);
                              }}
                              className={`min-h-[28px] shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] text-[10px] font-mono font-bold uppercase border transition-colors cursor-pointer ${
                                weaponAnimMode === m.id
                                  ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                                  : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                              }`}
                            >
                              <IconComp className="w-3 h-3 shrink-0" />
                              {m.label}
                            </button>
                          );
                        })
                      : OPERATOR_SIMULATIONS.map((m) => (
                          <button
                            key={m.id}
                            type="button"
                            data-testid={`crate-char-sim-${m.id}`}
                            onClick={() => {
                              playVaultAudioCue('ui_click', audioPrefsRef.current);
                              setCharAnimMode(m.id);
                            }}
                            className={`min-h-[28px] shrink-0 whitespace-nowrap px-2.5 py-0.5 rounded-[3px] text-[10px] font-mono font-bold uppercase border transition-colors cursor-pointer ${
                              charAnimMode === m.id
                                ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                                : 'bg-white/5 border-white/10 text-slate-300 hover:text-white hover:border-white/25'
                            }`}
                          >
                            {m.label}
                          </button>
                        ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </FullscreenCinematicOverlay>
  );
};
