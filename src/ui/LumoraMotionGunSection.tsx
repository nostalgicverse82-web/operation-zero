import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  cloneLumoraMotionGunConfig,
  DEFAULT_LUMORA_CALIBRATION,
  DEFAULT_LUMORA_PROFILES,
  type GameSettings,
  type LumoraMotionGunConfig,
  type LumoraProfileId,
  type LumoraTuningProfile,
  type MotionAimSourceMode,
  type MotionCoordinationMode,
  type MotionOutputStick,
  type MotionResponseCurve,
} from '../core/SettingsManager';
import {
  analyzeLumoraCalibrationSamples,
  detectMappedMotionResponse,
  evaluateLumoraCurveMagnitude,
  getActiveLumoraProfile,
  getLumoraHonestStatusSteps,
  resolveMotionAimAuthority,
} from '../input/LumoraMotionGun';
import { type ConnectedGamepadInfo, GamepadManager } from '../input/InputManager';

interface LumoraMotionGunSectionProps {
  settings: GameSettings;
  activePad: ConnectedGamepadInfo | null;
  isLumoraIdentity: boolean;
  advancedMode: boolean;
  onUpdateLumora: (next: LumoraMotionGunConfig) => void;
}

const COORDINATION_MODES: Array<{
  id: MotionCoordinationMode;
  label: string;
  desc: string;
}> = [
  {
    id: 'standard_right_stick',
    label: 'Standard Right Stick',
    desc: 'Motion Gun off — normal right-stick aiming.',
  },
  {
    id: 'motion_right_stick',
    label: 'Motion Right Stick (Recommended)',
    desc: 'Unified calibrated motion+stick channel with zero double sensitivity.',
  },
  {
    id: 'motion_plus_physical_stick',
    label: 'Motion + Physical Stick',
    desc: 'Inner fine-motion zone blended smoothly into outer stick turn.',
  },
  {
    id: 'motion_only',
    label: 'Motion Only',
    desc: 'Dedicated precision motion curve with tight micro-drift lock.',
  },
];

const RESPONSE_CURVES: Array<{ id: MotionResponseCurve; label: string }> = [
  { id: 'linear', label: 'Linear' },
  { id: 'smooth', label: 'Smooth' },
  { id: 'precision', label: 'Precision' },
  { id: 'aggressive', label: 'Aggressive' },
  { id: 'custom', label: 'Custom' },
];

const SOURCE_MODES: Array<{ id: MotionAimSourceMode; label: string }> = [
  { id: 'controller_motion', label: 'Controller Motion Aim' },
  { id: 'phone_motion', label: 'Phone Motion Aim' },
  { id: 'both', label: 'Both (Deliberate)' },
  { id: 'neither', label: 'Off' },
];

const PROFILE_ORDER: LumoraProfileId[] = ['precision', 'balanced', 'fast_aim', 'custom'];

type CalibrationPhase = 'idle' | 'sampling_neutral' | 'verifying_tilt';

export const LumoraMotionGunSection: React.FC<LumoraMotionGunSectionProps> = ({
  settings,
  activePad,
  isLumoraIdentity,
  advancedMode,
  onUpdateLumora,
}) => {
  const lumora = useMemo(
    () => cloneLumoraMotionGunConfig(settings.controller.lumoraMotionGun),
    [settings.controller.lumoraMotionGun]
  );
  const activeProfile = getActiveLumoraProfile(lumora);

  const [calPhase, setCalPhase] = useState<CalibrationPhase>('idle');
  const [calProgressPct, setCalProgressPct] = useState(0);
  const [calFeedback, setCalFeedback] = useState(
    'Hold controller steady and run Neutral Calibration before enabling Motion Gun Mode.'
  );
  const [liveAxis, setLiveAxis] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const samplesRef = useRef<Array<{ x: number; y: number }>>([]);
  const lumoraRef = useRef(lumora);
  lumoraRef.current = lumora;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const onUpdateRef = useRef(onUpdateLumora);
  onUpdateRef.current = onUpdateLumora;

  useEffect(() => {
    const poll = () => {
      const curCfg = settingsRef.current;
      const rawPad = GamepadManager.getActiveGamepad(curCfg.controller);
      if (!rawPad) {
        setLiveAxis({ x: 0, y: 0 });
        if (calPhase !== 'idle') {
          setCalPhase('idle');
          setCalProgressPct(0);
          setCalFeedback('Controller disconnected — calibration cancelled safely.');
        }
        return;
      }

      const curLumora = lumoraRef.current;
      const useLeft = curLumora.outputStick === 'left_stick';
      const x = useLeft ? rawPad.axes[0] || 0 : rawPad.axes[2] || 0;
      const y = useLeft ? rawPad.axes[1] || 0 : rawPad.axes[3] || 0;
      setLiveAxis({ x, y });

      const fireBtn = rawPad.buttons[curCfg.controller.bindings.fireButton];
      const fireHeld = Boolean(fireBtn && (fireBtn.pressed || fireBtn.value >= curCfg.controller.triggerThreshold));

      if (calPhase === 'sampling_neutral') {
        if (fireHeld) {
          samplesRef.current = [];
          setCalPhase('idle');
          setCalProgressPct(0);
          setCalFeedback('Calibration paused: release fire trigger and hold controller completely steady.');
          return;
        }
        samplesRef.current.push({ x, y });
        const pct = Math.min(100, Math.round((samplesRef.current.length / 30) * 100));
        setCalProgressPct(pct);
        if (samplesRef.current.length >= 30) {
          const analysis = analyzeLumoraCalibrationSamples(samplesRef.current, {
            activeInputDetected: fireHeld,
          });
          samplesRef.current = [];
          setCalPhase('idle');
          setCalProgressPct(100);
          setCalFeedback(analysis.reason);
          if (analysis.ok) {
            const prof = getActiveLumoraProfile(curLumora);
            onUpdateRef.current({
              ...curLumora,
              profiles: {
                ...curLumora.profiles,
                [prof.id]: {
                  ...prof,
                  innerDeadzone: Math.max(prof.innerDeadzone, analysis.recommendedInnerDeadzone),
                },
              },
              calibration: {
                ...curLumora.calibration,
                calibrated: true,
                neutralX: analysis.neutralX,
                neutralY: analysis.neutralY,
                measuredDrift: analysis.measuredDrift,
                recommendedInnerDeadzone: analysis.recommendedInnerDeadzone,
                calibratedAtIso: new Date().toISOString(),
              },
            });
          }
        }
      } else if (calPhase === 'verifying_tilt') {
        samplesRef.current.push({ x, y });
        const pct = Math.min(100, Math.round((samplesRef.current.length / 42) * 100));
        setCalProgressPct(pct);
        const liveCheck = detectMappedMotionResponse(
          curLumora.calibration.neutralX,
          curLumora.calibration.neutralY,
          samplesRef.current,
          curLumora.calibration.measuredDrift
        );
        if (liveCheck.verified || samplesRef.current.length >= 42) {
          samplesRef.current = [];
          setCalPhase('idle');
          setCalProgressPct(100);
          setCalFeedback(liveCheck.message);
          onUpdateRef.current({
            ...curLumora,
            calibration: {
              ...curLumora.calibration,
              axisMotionVerified: liveCheck.verified,
              verifiedAxisPeak: liveCheck.peakDeflection,
            },
          });
        }
      }
    };

    poll();
    const intervalMs = calPhase === 'idle' ? 50 : 33;
    const id = window.setInterval(poll, intervalMs);
    return () => window.clearInterval(id);
  }, [calPhase]);

  const centeredLiveX =
    liveAxis.x - (lumora.calibration.calibrated ? lumora.calibration.neutralX : 0);
  const centeredLiveY =
    liveAxis.y - (lumora.calibration.calibrated ? lumora.calibration.neutralY : 0);
  const liveRawMag = Math.min(1, Math.hypot(centeredLiveX, centeredLiveY));
  const liveCurveEval = evaluateLumoraCurveMagnitude(
    liveRawMag,
    activeProfile,
    lumora.coordinationMode
  );
  const liveDeflected =
    liveRawMag > Math.max(0.12, lumora.calibration.measuredDrift + 0.06);

  const curveSvgPoints = useMemo(() => {
    const pts: string[] = [];
    const steps = 32;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const ev = evaluateLumoraCurveMagnitude(t, activeProfile, lumora.coordinationMode);
      const px = 22 + t * 186;
      const py = 104 - Math.min(1, ev.curvedMag) * 88;
      pts.push(`${px.toFixed(1)},${py.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [activeProfile, lumora.coordinationMode]);

  const statusSteps = getLumoraHonestStatusSteps({
    controllerConnected: Boolean(activePad),
    identityLabel: activePad?.displayName,
    isLumoraIdentity,
    liveAxisDeflected: liveDeflected,
    config: lumora,
  });

  const authority = resolveMotionAimAuthority(
    lumora.motionAimSourceMode,
    lumora.enabled && lumora.coordinationMode !== 'standard_right_stick',
    Boolean(activePad),
    Boolean(settings.controller.gyro?.enabled)
  );

  const patchActiveProfile = (patch: Partial<LumoraTuningProfile>) => {
    onUpdateLumora({
      ...lumora,
      profiles: {
        ...lumora.profiles,
        [activeProfile.id]: {
          ...activeProfile,
          ...patch,
        },
      },
    });
  };

  return (
    <div
      data-testid="lumora-motion-gun-section"
      className="p-4 rounded-xl bg-slate-900/85 border border-cyan-500/40 space-y-4"
    >
      {/* Header + Master Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
              Cosmic Byte Lumora Tri — Motion Gun Mode
            </h4>
            <span
              data-testid="lumora-status-summary"
              className={`px-2 py-0.5 rounded border font-mono text-[9px] font-bold uppercase ${
                statusSteps.motionGunActive && statusSteps.mappedStickResponding
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : lumora.enabled
                  ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                  : 'bg-slate-800 border-slate-700 text-slate-300'
              }`}
            >
              {statusSteps.summaryLabel}
            </span>
          </div>
          <p className="text-[11px] text-slate-300 mt-1">
            Turns Lumora&apos;s software-mapped stick motion into calibrated, drift-free Motion Gun aiming — without requesting phone sensors or faking raw gyro telemetry.
          </p>
        </div>

        <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-cyan-500/40 font-mono text-xs font-bold text-white cursor-pointer shrink-0">
          <input
            type="checkbox"
            data-testid="lumora-motion-toggle"
            checked={lumora.enabled}
            onChange={(e) =>
              onUpdateLumora({
                ...lumora,
                enabled: e.target.checked,
                coordinationMode:
                  e.target.checked && lumora.coordinationMode === 'standard_right_stick'
                    ? 'motion_right_stick'
                    : lumora.coordinationMode,
              })
            }
            className="accent-cyan-400"
          />
          {lumora.enabled ? 'MOTION GUN ON' : 'MOTION GUN OFF'}
        </label>
      </div>

      {/* Honest 5-Stage Readiness Strip (Never fakes "Gyro Connected") */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
        {(
          [
            ['1. Controller Detected', statusSteps.controllerDetected],
            ['2. Lumora Confirmed', statusSteps.identityConfirmed],
            ['3. Mapped Stick Live', statusSteps.mappedStickResponding],
            ['4. Neutral Calibrated', statusSteps.calibrationCompleted],
            ['5. Motion Gun Active', statusSteps.motionGunActive],
          ] as const
        ).map(([label, ok]) => (
          <div
            key={label}
            className={`px-2 py-1.5 rounded-lg border font-mono text-[10px] flex items-center gap-1.5 ${
              ok
                ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-200'
                : 'bg-slate-950/80 border-slate-800 text-slate-400'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                ok ? 'bg-emerald-400' : 'bg-slate-600'
              }`}
            />
            <span className="truncate">{label}</span>
          </div>
        ))}
      </div>

      {/* Plain-English Lumora Software Setup Hint */}
      <div className="p-2.5 rounded-lg bg-cyan-950/30 border border-cyan-500/30 text-[11px] text-slate-200 leading-relaxed">
        <strong className="text-cyan-300 font-mono text-[10px] uppercase mr-1.5">
          Recommended Lumora Software Setup:
        </strong>
        Set <strong>Motion: ON</strong> → Output <strong>Right Stick (Recommended)</strong> → Activation{' '}
        <strong>Hold MR</strong> (or Toggle / Always On) → Deadzone <strong>Calibrated</strong> → Curve{' '}
        <strong>Smooth</strong>. OPERATION ZERO applies a single adaptive One-Euro velocity filter with instant
        MR-release braking so slow tracking stays silky smooth and flicks stop crisply with zero overshoot.
      </div>

      {/* Motion Source Isolation + Output Stick */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
          <div className="font-mono text-[10px] font-bold uppercase text-slate-300">
            Motion Output Stick (Matches Lumora Software)
          </div>
          <div className="flex gap-2">
            {(
              [
                ['right_stick', 'Right Stick (Recommended)'],
                ['left_stick', 'Left Stick'],
              ] as Array<[MotionOutputStick, string]>
            ).map(([stickId, label]) => (
              <button
                key={stickId}
                type="button"
                data-testid={`lumora-stick-${stickId}`}
                onClick={() => onUpdateLumora({ ...lumora, outputStick: stickId })}
                className={`flex-1 px-2.5 py-1.5 rounded font-mono text-[10px] font-bold border cursor-pointer ${
                  lumora.outputStick === stickId
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] font-bold uppercase text-slate-300">
              Motion Aim Source (No Conflict)
            </span>
            <span className="font-mono text-[9px] text-cyan-300 truncate">{authority.activeLabel}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {SOURCE_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                data-testid={`motion-source-${m.id}`}
                onClick={() => onUpdateLumora({ ...lumora, motionAimSourceMode: m.id })}
                className={`px-2 py-1 rounded font-mono text-[9px] font-bold border cursor-pointer ${
                  lumora.motionAimSourceMode === m.id
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Coordination Modes */}
      <div className="space-y-2">
        <div className="font-mono text-[10px] font-bold uppercase text-slate-400">
          Stick &amp; Motion Coordination Mode (Prevents Double-Sensitivity Stacking)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {COORDINATION_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              data-testid={`lumora-coord-${mode.id}`}
              onClick={() =>
                onUpdateLumora({
                  ...lumora,
                  coordinationMode: mode.id,
                  enabled: mode.id === 'standard_right_stick' ? false : lumora.enabled,
                })
              }
              className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                lumora.coordinationMode === mode.id
                  ? 'bg-cyan-500/20 border-cyan-400 text-white'
                  : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
              }`}
            >
              <div className="font-mono text-[10px] font-bold">{mode.label}</div>
              <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{mode.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 4 In-Game Lumora Profiles */}
      <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase text-cyan-300">
              In-Game Lumora Profiles (4 Saved Slots)
            </div>
            <div className="text-[10px] text-slate-400">
              Matches Lumora&apos;s 4-profile workflow. Switch onboard hardware profiles inside Lumora software.
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              patchActiveProfile({
                ...DEFAULT_LUMORA_PROFILES[activeProfile.id],
              })
            }
            className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 font-mono text-[10px] text-slate-300 cursor-pointer"
          >
            Reset Profile Defaults
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {PROFILE_ORDER.map((pid) => {
            const prof = lumora.profiles[pid];
            const selected = lumora.activeProfileId === pid;
            return (
              <button
                key={pid}
                type="button"
                data-testid={`lumora-profile-${pid}`}
                onClick={() => onUpdateLumora({ ...lumora, activeProfileId: pid })}
                className={`px-2.5 py-2 rounded-lg border text-left font-mono transition-colors cursor-pointer ${
                  selected
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] font-bold truncate">{prof.name}</div>
                <div className="text-[9px] text-slate-400 mt-0.5">
                  Sens {prof.overallSensitivity.toFixed(2)}x · {prof.responseCurve}
                </div>
              </button>
            );
          })}
        </div>

        {activeProfile.id === 'custom' && (
          <div className="flex items-center gap-2 pt-1">
            <span className="font-mono text-[10px] text-slate-400 shrink-0">Custom Profile Name:</span>
            <input
              type="text"
              maxLength={32}
              value={activeProfile.name}
              onChange={(e) => patchActiveProfile({ name: e.target.value })}
              className="flex-1 max-w-xs px-2.5 py-1 rounded bg-slate-900 border border-slate-700 font-mono text-xs text-white"
            />
          </div>
        )}
      </div>

      {/* Live Guided Calibration Panel */}
      <div
        data-testid="lumora-calibration-panel"
        className="p-3 rounded-lg bg-slate-950/90 border border-slate-800 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase text-cyan-300">
              Live Motion Calibration &amp; Mapped-Axis Verification
            </div>
            <div className="text-[10px] text-slate-400">{calFeedback}</div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              data-testid="lumora-cal-neutral-btn"
              disabled={!activePad || calPhase !== 'idle'}
              onClick={() => {
                samplesRef.current = [];
                setCalProgressPct(0);
                setCalPhase('sampling_neutral');
                setCalFeedback('Hold your Lumora controller completely steady in neutral aiming posture...');
              }}
              className="px-2.5 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 font-mono text-[10px] font-bold text-cyan-200 disabled:opacity-40 cursor-pointer"
            >
              {calPhase === 'sampling_neutral'
                ? `SAMPLING ${calProgressPct}%`
                : lumora.calibration.calibrated
                ? '1. Recalibrate Neutral'
                : '1. Calibrate Neutral'}
            </button>
            <button
              type="button"
              data-testid="lumora-cal-tilt-btn"
              disabled={!activePad || calPhase !== 'idle'}
              onClick={() => {
                samplesRef.current = [];
                setCalProgressPct(0);
                setCalPhase('verifying_tilt');
                setCalFeedback('Hold MR (if mapped) and gently tilt/rotate your Lumora controller now...');
              }}
              className="px-2.5 py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 font-mono text-[10px] font-bold text-emerald-200 disabled:opacity-40 cursor-pointer"
            >
              {calPhase === 'verifying_tilt' ? `LISTENING ${calProgressPct}%` : '2. Test Tilt Response'}
            </button>
            <button
              type="button"
              data-testid="lumora-cal-reset-btn"
              onClick={() => {
                samplesRef.current = [];
                setCalPhase('idle');
                setCalProgressPct(0);
                setCalFeedback('Calibration reset to factory zero center.');
                onUpdateLumora({
                  ...lumora,
                  calibration: { ...DEFAULT_LUMORA_CALIBRATION },
                });
              }}
              className="px-2.5 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono text-[10px] font-bold text-slate-300 cursor-pointer"
            >
              Reset Calibration
            </button>
          </div>
        </div>

        {/* Live Telemetry Readout Grid + Interactive Response Curve Graph */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px] text-center">
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[9px] text-slate-500">CURRENT X / Y</div>
              <div className="text-cyan-300 font-bold tabular-nums">
                {liveAxis.x.toFixed(3)}, {liveAxis.y.toFixed(3)}
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[9px] text-slate-500">NEUTRAL X / Y</div>
              <div className="text-slate-200 font-bold tabular-nums">
                {lumora.calibration.neutralX.toFixed(3)}, {lumora.calibration.neutralY.toFixed(3)}
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[9px] text-slate-500">DEADZONE STATE</div>
              <div
                data-testid="lumora-deadzone-state"
                className={`font-bold ${
                  !activePad
                    ? 'text-slate-400'
                    : liveCurveEval.inDeadzone
                    ? 'text-emerald-300'
                    : 'text-cyan-300'
                }`}
              >
                {!activePad
                  ? 'NO PAD'
                  : liveCurveEval.inDeadzone
                  ? `INSIDE (${(liveCurveEval.effectiveInnerDz * 100).toFixed(1)}%)`
                  : 'ACTIVE'}
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[9px] text-slate-500">DRIFT LEVEL</div>
              <div className="text-amber-300 font-bold tabular-nums">
                {(lumora.calibration.measuredDrift * 100).toFixed(1)}%
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[9px] text-slate-500">INPUT RESPONSE</div>
              <div className="text-cyan-300 font-bold tabular-nums">
                {Math.round(Math.min(1, liveCurveEval.curvedMag) * 100)}%
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[9px] text-slate-500">MOTION ACTIVATION</div>
              <div
                className={`font-bold ${
                  !statusSteps.motionGunActive
                    ? 'text-slate-400'
                    : !liveCurveEval.inDeadzone
                    ? 'text-emerald-300'
                    : 'text-cyan-200'
                }`}
              >
                {!statusSteps.motionGunActive
                  ? 'OFF'
                  : !liveCurveEval.inDeadzone
                  ? 'TRACKING'
                  : 'STANDBY (MR)'}
              </div>
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[9px] text-slate-500">ACTIVE CURVE</div>
              <div className="text-emerald-300 font-bold uppercase">{activeProfile.responseCurve}</div>
            </div>
            <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
              <div className="text-[9px] text-slate-500">CALIBRATION</div>
              <div className="text-white font-bold">
                {lumora.calibration.axisMotionVerified
                  ? 'VERIFIED'
                  : lumora.calibration.calibrated
                  ? 'CALIBRATED'
                  : 'UNCALIBRATED'}
              </div>
            </div>
          </div>

          {/* Live SVG Response Curve Visualizer */}
          <div
            data-testid="lumora-response-curve-graph"
            className="lg:col-span-5 p-2 rounded-lg bg-slate-900/90 border border-slate-800 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between font-mono text-[9px] text-slate-400 mb-1">
              <span className="uppercase text-cyan-300 font-bold">Live Response Curve</span>
              <span>One-Euro Adaptive + MR Brake</span>
            </div>
            <svg
              viewBox="0 0 220 116"
              className="w-full h-24 overflow-visible"
              role="img"
              aria-label={`Motion response curve ${activeProfile.responseCurve}`}
            >
              {/* Plot frame */}
              <rect x="22" y="16" width="186" height="88" fill="#090d16" stroke="#1e293b" strokeWidth="1" rx="2" />
              {/* Effective deadzone shaded band */}
              <rect
                x="22"
                y="16"
                width={Math.max(2, liveCurveEval.effectiveInnerDz * 186)}
                height="88"
                fill="rgba(245,158,11,0.14)"
              />
              {/* Mid gridlines */}
              <line x1="115" y1="16" x2="115" y2="104" stroke="#1e293b" strokeDasharray="2 2" strokeWidth="1" />
              <line x1="22" y1="60" x2="208" y2="60" stroke="#1e293b" strokeDasharray="2 2" strokeWidth="1" />
              {/* Linear 1:1 reference */}
              <line x1="22" y1="104" x2="208" y2="16" stroke="#475569" strokeDasharray="3 3" strokeWidth="1" />
              {/* Actual runtime curve */}
              <polyline
                fill="none"
                stroke="#22d3ee"
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
                points={curveSvgPoints}
              />
              {/* Live input marker dot */}
              <circle
                cx={22 + liveRawMag * 186}
                cy={104 - Math.min(1, liveCurveEval.curvedMag) * 88}
                r={liveCurveEval.inDeadzone ? 3.2 : 4.4}
                fill={liveCurveEval.inDeadzone ? '#94a3b8' : '#34d399'}
                stroke="#090d16"
                strokeWidth="1.5"
              />
              {/* Axis labels */}
              <text x="22" y="114" fill="#64748b" fontSize="8" fontFamily="monospace">0%</text>
              <text x="104" y="114" fill="#64748b" fontSize="8" fontFamily="monospace">INPUT</text>
              <text x="188" y="114" fill="#64748b" fontSize="8" fontFamily="monospace">100%</text>
              <text x="4" y="22" fill="#64748b" fontSize="8" fontFamily="monospace">1.0</text>
              <text x="4" y="104" fill="#64748b" fontSize="8" fontFamily="monospace">0.0</text>
            </svg>
          </div>
        </div>
      </div>

      {/* Motion Sensitivity & Core Sliders */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <div className="flex justify-between font-mono text-[10px] mb-1">
            <span className="text-slate-300">Overall Motion Sensitivity</span>
            <span className="text-cyan-300 font-bold">{activeProfile.overallSensitivity.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min={0.25}
            max={3.0}
            step={0.05}
            value={activeProfile.overallSensitivity}
            onChange={(e) => patchActiveProfile({ overallSensitivity: parseFloat(e.target.value) })}
            className="w-full accent-cyan-400"
          />
        </div>

        <div>
          <div className="flex justify-between font-mono text-[10px] mb-1">
            <span className="text-slate-300">Horizontal / Vertical</span>
            <span className="text-cyan-300">
              {activeProfile.horizontalSensitivity.toFixed(2)}x / {activeProfile.verticalSensitivity.toFixed(2)}x
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="range"
              min={0.25}
              max={2.5}
              step={0.05}
              value={activeProfile.horizontalSensitivity}
              onChange={(e) => patchActiveProfile({ horizontalSensitivity: parseFloat(e.target.value) })}
              className="w-1/2 accent-cyan-400"
            />
            <input
              type="range"
              min={0.25}
              max={2.5}
              step={0.05}
              value={activeProfile.verticalSensitivity}
              onChange={(e) => patchActiveProfile({ verticalSensitivity: parseFloat(e.target.value) })}
              className="w-1/2 accent-cyan-400"
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between font-mono text-[10px] mb-1">
            <span className="text-slate-300">Fine Aim / ADS Motion</span>
            <span className="text-cyan-300">
              {activeProfile.fineAimSensitivity.toFixed(2)}x / {activeProfile.adsSensitivity.toFixed(2)}x
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="range"
              min={0.25}
              max={1.6}
              step={0.05}
              value={activeProfile.fineAimSensitivity}
              onChange={(e) => patchActiveProfile({ fineAimSensitivity: parseFloat(e.target.value) })}
              className="w-1/2 accent-cyan-400"
            />
            <input
              type="range"
              min={0.2}
              max={1.6}
              step={0.05}
              value={activeProfile.adsSensitivity}
              onChange={(e) => patchActiveProfile({ adsSensitivity: parseFloat(e.target.value) })}
              className="w-1/2 accent-cyan-400"
            />
          </div>
        </div>
      </div>

      {/* Response Curve & Axis Inversion */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[10px] text-slate-400 uppercase mr-1">Motion Curve:</span>
          {RESPONSE_CURVES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => patchActiveProfile({ responseCurve: c.id })}
              className={`px-2.5 py-1 rounded font-mono text-[10px] font-bold border cursor-pointer ${
                activeProfile.responseCurve === c.id
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-slate-950 border-slate-700 text-slate-400'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-4 font-mono text-[11px] text-slate-300">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={activeProfile.invertHorizontal}
              onChange={(e) => patchActiveProfile({ invertHorizontal: e.target.checked })}
              className="accent-cyan-400"
            />
            Invert Motion X
          </label>
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={activeProfile.invertVertical}
              onChange={(e) => patchActiveProfile({ invertVertical: e.target.checked })}
              className="accent-cyan-400"
            />
            Invert Motion Y
          </label>
        </div>
      </div>

      {/* Advanced Stability, Anti-Drift, Smoothing & Speed Cap */}
      {advancedMode && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-800">
          <div>
            <div className="flex justify-between font-mono text-[10px] mb-1">
              <span className="text-slate-300">Inner / Outer Deadzone</span>
              <span className="text-cyan-300">
                {Math.round(activeProfile.innerDeadzone * 100)}% / {Math.round(activeProfile.outerDeadzone * 100)}%
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="range"
                min={0.005}
                max={0.28}
                step={0.005}
                value={activeProfile.innerDeadzone}
                onChange={(e) => patchActiveProfile({ innerDeadzone: parseFloat(e.target.value) })}
                className="w-1/2 accent-cyan-400"
              />
              <input
                type="range"
                min={0.72}
                max={1.0}
                step={0.01}
                value={activeProfile.outerDeadzone}
                onChange={(e) => patchActiveProfile({ outerDeadzone: parseFloat(e.target.value) })}
                className="w-1/2 accent-cyan-400"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between font-mono text-[10px] mb-1">
              <span className="text-slate-300">Anti-Drift / Smoothing</span>
              <span className="text-cyan-300">
                {(activeProfile.antiDrift * 100).toFixed(1)}% · {Math.round(activeProfile.smoothing * 100)}%
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="range"
                min={0}
                max={0.12}
                step={0.005}
                value={activeProfile.antiDrift}
                onChange={(e) => patchActiveProfile({ antiDrift: parseFloat(e.target.value) })}
                className="w-1/2 accent-cyan-400"
              />
              <input
                type="range"
                min={0}
                max={0.85}
                step={0.02}
                value={activeProfile.smoothing}
                onChange={(e) => patchActiveProfile({ smoothing: parseFloat(e.target.value) })}
                className="w-1/2 accent-cyan-400"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between font-mono text-[10px] mb-1">
              <span className="text-slate-300">Input Filter / Max Speed</span>
              <span className="text-cyan-300">
                {Math.round(activeProfile.inputFiltering * 100)}% · {activeProfile.maxInputSpeed.toFixed(1)} rad/s
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={activeProfile.inputFiltering}
                onChange={(e) => patchActiveProfile({ inputFiltering: parseFloat(e.target.value) })}
                className="w-1/2 accent-cyan-400"
              />
              <input
                type="range"
                min={1.5}
                max={9.0}
                step={0.2}
                value={activeProfile.maxInputSpeed}
                onChange={(e) => patchActiveProfile({ maxInputSpeed: parseFloat(e.target.value) })}
                className="w-1/2 accent-cyan-400"
              />
            </div>
          </div>

          {activeProfile.responseCurve === 'custom' && (
            <div>
              <div className="flex justify-between font-mono text-[10px] mb-1">
                <span className="text-slate-300">Custom Curve Exponent</span>
                <span className="text-cyan-300">{activeProfile.customCurveExponent.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.7}
                max={3.0}
                step={0.05}
                value={activeProfile.customCurveExponent}
                onChange={(e) => patchActiveProfile({ customCurveExponent: parseFloat(e.target.value) })}
                className="w-full accent-cyan-400"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
