import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  type ControllerBindings,
  type ControllerConfig,
  type ControllerConnectionMode,
  type ControllerModelId,
  type ControllerStudioViewMode,
  DEFAULT_CONTROLLER_BINDINGS,
  DEFAULT_GYRO_CONFIG,
  DEFAULT_SETTINGS,
  type GameSettings,
  GYRO_PRESETS,
  type GyroAxisRemapMode,
  type GyroConfig,
  type GyroMode,
  type GyroOrientationMode,
  type GyroSensitivityPreset,
  type GyroSourcePriority,
  remapControllerBindingNoDuplicates,
  type SavedPerControllerProfile,
  type StickResponseCurve,
} from '../core/SettingsManager';
import { GyroManager, type GyroLiveTelemetry } from '../input/GyroEngine';
import {
  type CalibrationRecommendation,
  type CapabilityVerificationState,
  type ConnectedGamepadInfo,
  type ControllerFamily,
  COSMIC_BYTE_LUMORA_SPEC,
  GamepadConnectionWatcher,
  GamepadManager,
  getControllerButtonGlyph,
  HapticsManager,
  MANUAL_CONTROLLER_MODELS,
  recommendDeadzoneFromSamples,
  TriggerCapabilityDetector,
  type TriggerCapabilityReport,
} from '../input/InputManager';
import { ControllerDiagramSvg } from './ControllerDiagrams';
import { LumoraMotionGunSection } from './LumoraMotionGunSection';

interface ControllerSettingsPanelProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
}

const PREVIEW_FAMILIES: Array<{ family: ControllerFamily; label: string }> = [
  { family: 'cosmic_byte_lumora', label: 'Cosmic Byte Lumora' },
  { family: 'playstation_dualsense', label: 'PlayStation DualSense' },
  { family: 'playstation_dualshock', label: 'PlayStation DualShock 4' },
  { family: 'xbox', label: 'Xbox Controller' },
  { family: 'nintendo', label: 'Nintendo Switch Pro' },
  { family: 'generic_asymmetrical', label: 'Generic Gamepad' },
];

const BINDING_ACTIONS: Array<{ key: keyof ControllerBindings; label: string }> = [
  { key: 'fireButton', label: 'Fire Weapon' },
  { key: 'adsButton', label: 'Aim Down Sights (ADS)' },
  { key: 'jumpButton', label: 'Jump' },
  { key: 'slideCrouchButton', label: 'Crouch / Slide' },
  { key: 'reloadButton', label: 'Reload' },
  { key: 'swapWeaponButton', label: 'Swap Weapon' },
  { key: 'interactButton', label: 'Interact / Tactical' },
  { key: 'sprintButton', label: 'Sprint' },
  { key: 'scoreboardButton', label: 'Scoreboard' },
  { key: 'pauseButton', label: 'Pause Menu' },
];

const PRESET_LAYOUTS: Record<string, { name: string; bindings: ControllerBindings }> = {
  standard: {
    name: 'Standard FPS',
    bindings: { ...DEFAULT_CONTROLLER_BINDINGS },
  },
  tactical: {
    name: 'Tactical (R3 Slide)',
    bindings: {
      ...DEFAULT_CONTROLLER_BINDINGS,
      slideCrouchButton: 11,
      interactButton: 1,
    },
  },
  bumper_jumper: {
    name: 'Bumper Jumper (LB Jump)',
    bindings: {
      ...DEFAULT_CONTROLLER_BINDINGS,
      jumpButton: 4,
      interactButton: 0,
    },
  },
};

function badgeClassesForState(state: CapabilityVerificationState): string {
  switch (state) {
    case 'supported_tested':
      return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
    case 'exposed_untested':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40';
    case 'hardware_advertised_browser_inaccessible':
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    case 'browser_unsupported':
      return 'bg-rose-500/15 text-rose-300 border-rose-500/40';
    default:
      return 'bg-slate-800/80 text-slate-400 border-slate-700';
  }
}

/**
 * Isolated live controller & gyro telemetry visualizer (throttled ~75ms / ~13Hz).
 * Prevents full ControllerSettingsPanel re-renders while dragging sliders or changing presets.
 */
const LiveControllerTestingLab: React.FC<{
  settings: GameSettings;
  previewFamily: ControllerFamily;
  onSelectPreviewFamily: (f: ControllerFamily) => void;
  listeningAction: keyof ControllerBindings | null;
  onCapturedButton: (action: keyof ControllerBindings, btnIdx: number) => void;
  onApplyRecommendedDeadzones: (leftDz: number, rightDz: number) => void;
  onSnapshotActivePad: (pad: ConnectedGamepadInfo | null, cap: TriggerCapabilityReport) => void;
}> = React.memo(
  ({
    settings,
    previewFamily,
    onSelectPreviewFamily,
    listeningAction,
    onCapturedButton,
    onApplyRecommendedDeadzones,
    onSnapshotActivePad,
  }) => {
    const [activePad, setActivePad] = useState<ConnectedGamepadInfo | null>(null);
    const [gyroTelemetry, setGyroTelemetry] = useState<GyroLiveTelemetry>(() =>
      GyroManager.getTelemetrySnapshot()
    );
    const [calibratingStick, setCalibratingStick] = useState(false);
    const [calResult, setCalResult] = useState<{
      left: CalibrationRecommendation;
      right: CalibrationRecommendation;
    } | null>(null);
    const [hapticTestStatus, setHapticTestStatus] = useState<string>('');
    const leftSamplesRef = useRef<Array<{ x: number; y: number }>>([]);
    const rightSamplesRef = useRef<Array<{ x: number; y: number }>>([]);
    const lastIdentitySigRef = useRef<string>('');
    const settingsRef = useRef(settings);
    settingsRef.current = settings;
    const listeningRef = useRef(listeningAction);
    listeningRef.current = listeningAction;

    useEffect(() => {
      GyroManager.attach();
      const poll = () => {
        const cur = settingsRef.current;
        const pads = GamepadManager.getConnectedGamepads(cur.controller.userConfirmedModels);
        const pad =
          (cur.controller.activeGamepadIndex >= 0
            ? pads.find((p) => p.index === cur.controller.activeGamepadIndex)
            : pads[0]) ||
          pads[0] ||
          null;

        setActivePad(pad);
        setGyroTelemetry(GyroManager.getTelemetrySnapshot());

        const rawPad = GamepadManager.getActiveGamepad(cur.controller);
        const cap = TriggerCapabilityDetector.inspect(rawPad, cur.controller.userConfirmedModels);
        const sig = pad
          ? `${pad.hardwareKey}|${pad.displayName}|${pad.family}|${pad.modelProfileSource}|${cap.capabilities.dualRumble.state}|${cap.capabilities.triggerRumble.state}`
          : 'none';
        if (sig !== lastIdentitySigRef.current) {
          lastIdentitySigRef.current = sig;
          onSnapshotActivePad(pad, cap);
        }

        if (listeningRef.current && pad && pad.pressedButtons.length > 0) {
          onCapturedButton(listeningRef.current, pad.pressedButtons[0]);
        }

        if (calibratingStick && pad) {
          leftSamplesRef.current.push({ ...pad.leftStick });
          rightSamplesRef.current.push({ ...pad.rightStick });
          if (leftSamplesRef.current.length >= 24) {
            const leftRec = recommendDeadzoneFromSamples(leftSamplesRef.current);
            const rightRec = recommendDeadzoneFromSamples(rightSamplesRef.current);
            setCalResult({ left: leftRec, right: rightRec });
            setCalibratingStick(false);
            onApplyRecommendedDeadzones(
              leftRec.recommendedInnerDeadzone,
              rightRec.recommendedInnerDeadzone
            );
          }
        }
      };

      poll();
      const id = window.setInterval(poll, 75);
      return () => window.clearInterval(id);
    }, [calibratingStick, onApplyRecommendedDeadzones, onCapturedButton, onSnapshotActivePad]);

    const displayFamily: ControllerFamily = activePad ? activePad.family : previewFamily;

    const runMotorTest = async (mode: 'left' | 'right' | 'both' | 'trigger_rumble') => {
      const res = await HapticsManager.testMotor(mode, settingsRef.current);
      setHapticTestStatus(res.message);
      const rawPad = GamepadManager.getActiveGamepad(settingsRef.current.controller);
      const cap = TriggerCapabilityDetector.inspect(
        rawPad,
        settingsRef.current.controller.userConfirmedModels
      );
      onSnapshotActivePad(activePad, cap);
    };

    return (
      <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-700/80 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] font-bold text-cyan-300 uppercase tracking-widest">
              Interactive Controller Schematic & Live Testing Lab
            </div>
            <div className="text-[11px] text-slate-400">
              {activePad
                ? `Live telemetry active for ${activePad.displayName} (Pad ${activePad.index + 1})`
                : 'No live controller pressed yet — preview any supported controller schematic below'}
            </div>
          </div>

          {!activePad && (
            <div className="flex flex-wrap gap-1.5">
              {PREVIEW_FAMILIES.map((item) => (
                <button
                  key={item.family}
                  type="button"
                  data-testid={`preview-family-${item.family}`}
                  onClick={() => onSelectPreviewFamily(item.family)}
                  className={`px-2 py-1 rounded text-[10px] font-mono font-bold border transition-colors cursor-pointer ${
                    previewFamily === item.family
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Vector SVG Diagram */}
          <div className="lg:col-span-7 flex flex-col items-center justify-center p-3 rounded-lg bg-slate-950/90 border border-slate-800">
            <ControllerDiagramSvg
              family={displayFamily}
              pressedButtons={activePad?.pressedButtons || []}
              leftStick={activePad?.leftStick || { x: 0, y: 0 }}
              rightStick={activePad?.rightStick || { x: 0, y: 0 }}
              leftTrigger={activePad?.leftTrigger || 0}
              rightTrigger={activePad?.rightTrigger || 0}
              leftInnerDeadzone={settings.controller.leftInnerDeadzone}
              rightInnerDeadzone={settings.controller.rightInnerDeadzone}
            />
            <div className="mt-2 flex flex-wrap items-center justify-center gap-3 font-mono text-[10px] text-slate-400">
              <span>
                L-Stick:{' '}
                <strong className="text-cyan-300">
                  {(activePad?.leftStick.x ?? 0).toFixed(2)}, {(activePad?.leftStick.y ?? 0).toFixed(2)}
                </strong>
              </span>
              <span>
                R-Stick:{' '}
                <strong className="text-cyan-300">
                  {(activePad?.rightStick.x ?? 0).toFixed(2)}, {(activePad?.rightStick.y ?? 0).toFixed(2)}
                </strong>
              </span>
              <span>
                LT/RT:{' '}
                <strong className="text-amber-300">
                  {Math.round((activePad?.leftTrigger ?? 0) * 100)}% /{' '}
                  {Math.round((activePad?.rightTrigger ?? 0) * 100)}%
                </strong>
              </span>
            </div>
          </div>

          {/* Live Telemetry & Motor Tests */}
          <div className="lg:col-span-5 space-y-3">
            {/* Stick Calibration & Pressed Buttons */}
            <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase text-slate-300">
                  Live Input & Stick Calibration
                </span>
                <button
                  type="button"
                  disabled={!activePad || calibratingStick}
                  onClick={() => {
                    leftSamplesRef.current = [];
                    rightSamplesRef.current = [];
                    setCalResult(null);
                    setCalibratingStick(true);
                  }}
                  className="px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 font-mono text-[10px] font-bold hover:bg-cyan-500/30 disabled:opacity-40 cursor-pointer"
                >
                  {calibratingStick ? 'SAMPLING NEUTRAL...' : 'CALIBRATE DEADZONES'}
                </button>
              </div>
              <div className="font-mono text-[10px] text-slate-400">
                Active Buttons:{' '}
                <span className="text-cyan-300">
                  {activePad && activePad.pressedButtons.length > 0
                    ? activePad.pressedButtons
                        .map((idx) => getControllerButtonGlyph(activePad.family, idx))
                        .join(', ')
                    : 'None pressed'}
                </span>
              </div>
              {calResult && (
                <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/30 font-mono text-[10px] text-emerald-200">
                  L-Stick: {calResult.left.summary} | R-Stick: {calResult.right.summary}
                </div>
              )}
            </div>

            {/* Live Gyro Readout */}
            <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold uppercase text-slate-300">
                  Live Gyro Telemetry
                </span>
                <span className="font-mono text-[10px] text-cyan-300 uppercase">
                  SOURCE: {gyroTelemetry.activeSource}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] text-center">
                <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
                  <div className="text-[9px] text-slate-500">YAW °/s</div>
                  <div className="text-cyan-300 font-bold">{gyroTelemetry.rawYawDegPerSec}</div>
                </div>
                <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
                  <div className="text-[9px] text-slate-500">PITCH °/s</div>
                  <div className="text-cyan-300 font-bold">{gyroTelemetry.rawPitchDegPerSec}</div>
                </div>
                <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
                  <div className="text-[9px] text-slate-500">RATE</div>
                  <div className="text-emerald-300 font-bold">{gyroTelemetry.phone.samplingHz} Hz</div>
                </div>
              </div>
              {gyroTelemetry.phone.driftWarning && (
                <div className="text-[10px] font-mono text-amber-300">
                  Drift warning: {gyroTelemetry.phone.driftDegPerSec}°/s baseline offset. Recalibrate steady.
                </div>
              )}
            </div>

            {/* Motor-by-Motor Haptic Testing Lab */}
            <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2">
              <div className="font-mono text-[10px] font-bold uppercase text-slate-300">
                Verified Haptic Motor Test Lab
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => void runMotorTest('left')}
                  className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 font-mono text-[10px] text-slate-200 cursor-pointer"
                >
                  Test Left Motor
                </button>
                <button
                  type="button"
                  onClick={() => void runMotorTest('right')}
                  className="px-2 py-1.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 font-mono text-[10px] text-slate-200 cursor-pointer"
                >
                  Test Right Motor
                </button>
                <button
                  type="button"
                  onClick={() => void runMotorTest('both')}
                  className="px-2 py-1.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 font-mono text-[10px] font-bold text-cyan-200 cursor-pointer"
                >
                  Test Both Motors
                </button>
                <button
                  type="button"
                  onClick={() => void runMotorTest('trigger_rumble')}
                  className="px-2 py-1.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 font-mono text-[10px] font-bold text-amber-200 cursor-pointer"
                >
                  Test Trigger-Rumble
                </button>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono text-slate-400 truncate">
                  {hapticTestStatus || 'Run a motor test to verify real actuator output.'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    HapticsManager.stopAll(settings);
                    setHapticTestStatus('Stopped all active vibration.');
                  }}
                  className="px-2 py-0.5 rounded bg-rose-500/15 border border-rose-500/40 font-mono text-[9px] font-bold text-rose-300 shrink-0 cursor-pointer"
                >
                  STOP
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }
);

export const ControllerSettingsPanel: React.FC<ControllerSettingsPanelProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const ctrl = settings.controller;
  const gyro: GyroConfig = useMemo(
    () => ({ ...DEFAULT_GYRO_CONFIG, ...(ctrl.gyro || {}) }),
    [ctrl.gyro]
  );

  const viewMode: ControllerStudioViewMode = ctrl.studioViewMode || 'basic';
  const [activePad, setActivePad] = useState<ConnectedGamepadInfo | null>(null);
  const [triggerCap, setTriggerCap] = useState<TriggerCapabilityReport>(() =>
    TriggerCapabilityDetector.inspect(null)
  );
  const [previewFamily, setPreviewFamily] = useState<ControllerFamily>('cosmic_byte_lumora');
  const [listeningAction, setListeningAction] = useState<keyof ControllerBindings | null>(null);
  const [identifyOpen, setIdentifyOpen] = useState(false);
  const [webHidMessage, setWebHidMessage] = useState('');
  const [gyroPermissionMsg, setGyroPermissionMsg] = useState('');
  const [gyroStatusSnapshot, setGyroStatusSnapshot] = useState<GyroLiveTelemetry>(() =>
    GyroManager.getTelemetrySnapshot()
  );
  const [profileNotice, setProfileNotice] = useState('');

  // Keep watcher & GyroManager synced with user-confirmed models and gyro config
  useEffect(() => {
    GamepadConnectionWatcher.setUserConfirmedModels(ctrl.userConfirmedModels);
    GyroManager.updateConfig(gyro, settings.touch.gyroMode, settings.touch.gyroSensitivity);
  }, [ctrl.userConfirmedModels, gyro, settings.touch.gyroMode, settings.touch.gyroSensitivity]);

  // Refresh calibration progress indicator gently when calibrating
  useEffect(() => {
    const id = window.setInterval(() => {
      setGyroStatusSnapshot(GyroManager.getTelemetrySnapshot());
    }, 220);
    return () => window.clearInterval(id);
  }, []);

  const updateController = (patch: Partial<ControllerConfig>) => {
    onUpdateSettings({
      ...settings,
      controller: {
        ...settings.controller,
        ...patch,
      },
    });
  };

  const updateGyro = (patch: Partial<GyroConfig>) => {
    const nextGyro: GyroConfig = { ...gyro, ...patch };
    onUpdateSettings({
      ...settings,
      controller: {
        ...settings.controller,
        gyro: nextGyro,
      },
      // Keep legacy touch gyro fields in sync for backwards compatibility
      touch: {
        ...settings.touch,
        gyroMode: nextGyro.enabled ? nextGyro.mode : 'off',
        gyroSensitivity: nextGyro.sensitivity,
      },
    });
  };

  const handleConfirmControllerModel = (
    modelId: ControllerModelId,
    connectionMode: ControllerConnectionMode = 'unknown'
  ) => {
    const targetKey = activePad?.hardwareKey || 'preview_manual_slot';
    const nextMap = { ...(ctrl.userConfirmedModels || {}) };
    if (modelId === 'auto') {
      delete nextMap[targetKey];
    } else {
      nextMap[targetKey] = {
        modelId,
        confirmedAtIso: new Date().toISOString(),
        connectionMode,
      };
      const entry = MANUAL_CONTROLLER_MODELS.find((m) => m.id === modelId);
      if (entry) setPreviewFamily(entry.family);
    }
    updateController({ userConfirmedModels: nextMap });
  };

  const handleSavePerControllerProfile = () => {
    const key = activePad?.hardwareKey || `manual:${previewFamily}`;
    const label = activePad?.displayName || PREVIEW_FAMILIES.find((f) => f.family === previewFamily)?.label || 'Custom Controller';
    const record: SavedPerControllerProfile = {
      hardwareKey: key,
      label,
      updatedAtIso: new Date().toISOString(),
      leftInnerDeadzone: ctrl.leftInnerDeadzone,
      leftOuterDeadzone: ctrl.leftOuterDeadzone,
      rightInnerDeadzone: ctrl.rightInnerDeadzone,
      rightOuterDeadzone: ctrl.rightOuterDeadzone,
      stickSensitivity: ctrl.stickSensitivity,
      horizontalStickMultiplier: ctrl.horizontalStickMultiplier,
      verticalStickMultiplier: ctrl.verticalStickMultiplier,
      adsStickMultiplier: ctrl.adsStickMultiplier ?? 0.72,
      scopeStickMultiplier: ctrl.scopeStickMultiplier ?? 0.52,
      responseCurve: ctrl.responseCurve,
      invertControllerY: ctrl.invertControllerY,
      triggerThreshold: ctrl.triggerThreshold,
      vibrationEnabled: ctrl.vibrationEnabled,
      vibrationIntensity: ctrl.vibrationIntensity,
      bindings: { ...ctrl.bindings },
    };
    updateController({
      savedControllerProfiles: {
        ...(ctrl.savedControllerProfiles || {}),
        [key]: record,
      },
    });
    setProfileNotice(`Saved per-controller profile for ${label} (keyed by hardware signature).`);
  };

  const handleLoadPerControllerProfile = (profile: SavedPerControllerProfile) => {
    updateController({
      leftInnerDeadzone: profile.leftInnerDeadzone,
      leftOuterDeadzone: profile.leftOuterDeadzone,
      rightInnerDeadzone: profile.rightInnerDeadzone,
      rightOuterDeadzone: profile.rightOuterDeadzone,
      stickSensitivity: profile.stickSensitivity,
      horizontalStickMultiplier: profile.horizontalStickMultiplier,
      verticalStickMultiplier: profile.verticalStickMultiplier,
      adsStickMultiplier: profile.adsStickMultiplier,
      scopeStickMultiplier: profile.scopeStickMultiplier,
      responseCurve: profile.responseCurve,
      invertControllerY: profile.invertControllerY,
      triggerThreshold: profile.triggerThreshold,
      vibrationEnabled: profile.vibrationEnabled,
      vibrationIntensity: profile.vibrationIntensity,
      bindings: { ...profile.bindings },
    });
    setProfileNotice(`Loaded saved profile for ${profile.label} without altering Touch or KBM settings.`);
  };

  const currentConfirmedRecord =
    ctrl.userConfirmedModels?.[activePad?.hardwareKey || 'preview_manual_slot'];
  const effectiveFamily: ControllerFamily = activePad ? activePad.family : previewFamily;
  const isLumoraSelected =
    effectiveFamily === 'cosmic_byte_lumora' ||
    currentConfirmedRecord?.modelId === 'cosmic_byte_lumora';
  const lumoraConnMode: ControllerConnectionMode =
    currentConfirmedRecord?.connectionMode || 'unknown';

  const savedProfilesList = Object.values(ctrl.savedControllerProfiles || {});

  return (
    <div className="space-y-5" data-testid="controller-studio-panel">
      {/* TOP BAR: Title + BASIC / ADVANCED Mode Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-900/90 border border-slate-700/80">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-display font-extrabold text-sm sm:text-base tracking-wide text-white uppercase">
              Universal Controller & Gyro Studio
            </h3>
            <span className="px-2 py-0.5 rounded bg-cyan-500/15 border border-cyan-400/40 font-mono text-[9px] font-bold text-cyan-300">
              HONEST HARDWARE VERIFICATION
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Real Gamepad API telemetry, verified capability testing, precision gyroscope, and per-controller profiles.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-700">
          <button
            type="button"
            data-testid="controller-mode-basic"
            onClick={() => updateController({ studioViewMode: 'basic' })}
            className={`px-3 py-1.5 rounded-md font-mono text-[11px] font-bold uppercase transition-colors cursor-pointer ${
              viewMode === 'basic'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Basic Mode
          </button>
          <button
            type="button"
            data-testid="controller-mode-advanced"
            onClick={() => updateController({ studioViewMode: 'advanced' })}
            className={`px-3 py-1.5 rounded-md font-mono text-[11px] font-bold uppercase transition-colors cursor-pointer ${
              viewMode === 'advanced'
                ? 'bg-cyan-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Advanced Mode
          </button>
        </div>
      </div>

      {/* SECTION 1: HONEST IDENTIFICATION & IDENTIFY MY CONTROLLER */}
      <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-700/80 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-full ${
                  activePad ? 'bg-emerald-400' : 'bg-slate-500'
                }`}
              />
              <span
                data-testid="controller-active-name"
                className="font-display font-bold text-sm text-white"
              >
                {activePad
                  ? activePad.displayName
                  : currentConfirmedRecord?.modelId && currentConfirmedRecord.modelId !== 'auto'
                  ? MANUAL_CONTROLLER_MODELS.find((m) => m.id === currentConfirmedRecord.modelId)
                      ?.label || 'No Controller Connected'
                  : 'No Active Controller Detected'}
              </span>
              <span
                data-testid="controller-confidence-badge"
                className={`px-2 py-0.5 rounded border font-mono text-[9px] font-bold uppercase ${
                  activePad
                    ? activePad.modelProfileSource === 'user_confirmed'
                      ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                      : activePad.identificationConfidence === 'verified_exact'
                      ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                      : activePad.identificationConfidence === 'generic_driver'
                      ? 'bg-amber-500/15 border-amber-400/50 text-amber-200'
                      : 'bg-slate-800 border-slate-600 text-slate-300'
                    : currentConfirmedRecord?.modelId
                    ? 'bg-cyan-500/15 border-cyan-400/50 text-cyan-200'
                    : 'bg-slate-800 border-slate-600 text-slate-400'
                }`}
              >
                {activePad
                  ? activePad.confidenceBadgeLabel
                  : currentConfirmedRecord?.modelId
                  ? 'USER-CONFIRMED MODEL (PREVIEW)'
                  : 'PRESS ANY CONTROLLER BUTTON'}
              </span>
            </div>

            {activePad ? (
              <div className="font-mono text-[11px] text-slate-300 space-y-1">
                <div>
                  <span className="text-slate-500">Reported device:</span>{' '}
                  <span className="text-slate-200">{activePad.reportedDeviceName}</span>
                </div>
                <div
                  data-testid="controller-hardware-meta"
                  className="flex flex-wrap items-center gap-1.5 text-[10px]"
                >
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 font-bold">
                    CONNECTED
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300">
                    Index #{activePad.index}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300">
                    Mapping: {activePad.mapping}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300">
                    Buttons: {activePad.buttonsCount}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300">
                    Axes: {activePad.axesCount}
                  </span>
                </div>
                {activePad.modelProfileSource === 'user_confirmed' && (
                  <div>
                    <span className="text-slate-500">Selected hardware profile:</span>{' '}
                    <span className="text-cyan-300 font-bold">
                      {activePad.displayName} (USER-CONFIRMED MODEL)
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-slate-400">
                Connect via Wired USB-C, 2.4 GHz Dongle, or Bluetooth and press any button. Many controllers (including Cosmic Byte Lumora on Windows XInput) report as a generic Xbox 360 driver — use{' '}
                <strong className="text-cyan-300">IDENTIFY MY CONTROLLER</strong> to confirm your exact hardware.
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="identify-my-controller-btn"
              onClick={() => setIdentifyOpen((v) => !v)}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 font-mono text-[10px] font-bold uppercase text-cyan-200 cursor-pointer"
            >
              {identifyOpen ? 'Close Model Selector' : 'Identify My Controller'}
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await TriggerCapabilityDetector.requestAdvancedControllerWebHidProbe();
                setWebHidMessage(res.message);
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono text-[10px] font-bold uppercase text-slate-200 cursor-pointer"
            >
              Connect Advanced Sensor (WebHID)
            </button>
          </div>
        </div>

        {webHidMessage && (
          <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-700 font-mono text-[10px] text-cyan-200">
            {webHidMessage}
          </div>
        )}

        {/* GUIDED IDENTIFY MY CONTROLLER DRAWER */}
        {identifyOpen && (
          <div
            data-testid="identify-controller-drawer"
            className="p-3.5 rounded-lg bg-slate-950/90 border border-cyan-500/40 space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="font-mono text-[11px] font-bold text-cyan-300 uppercase">
                Confirm Your Controller Model (Saved Per Hardware Signature)
              </div>
              <button
                type="button"
                onClick={() => handleConfirmControllerModel('auto')}
                className="text-[10px] font-mono text-slate-400 hover:text-white underline cursor-pointer"
              >
                Reset to Auto-Detect
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MANUAL_CONTROLLER_MODELS.map((model) => {
                const selected = currentConfirmedRecord?.modelId === model.id;
                return (
                  <button
                    key={model.id}
                    type="button"
                    data-testid={`select-model-${model.id}`}
                    onClick={() => handleConfirmControllerModel(model.id, lumoraConnMode)}
                    className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-cyan-500/20 border-cyan-400 text-white'
                        : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="font-mono text-[11px] font-bold truncate">{model.label}</div>
                    <div className="font-mono text-[9px] text-slate-400 mt-0.5">
                      {model.hasGyroHardware ? '6-Axis Gyro HW' : 'Standard Input'}
                      {model.hasMechanicalTriggerLocks ? ' · Mech Locks' : ''}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Cosmic Byte Lumora Tri-Mode Spec Card */}
            {isLumoraSelected && (
              <div
                data-testid="cosmic-byte-lumora-spec-card"
                className="p-3 rounded-lg bg-cyan-950/30 border border-cyan-500/40 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-cyan-200 uppercase">
                    Cosmic Byte Lumora · Tri-Mode Profile & Verified Capabilities
                  </span>
                  <div className="flex gap-1">
                    {(
                      [
                        ['wired_usb', 'Wired USB'],
                        ['wireless_24ghz', '2.4 GHz Dongle'],
                        ['bluetooth', 'Bluetooth'],
                      ] as Array<[ControllerConnectionMode, string]>
                    ).map(([mode, label]) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => handleConfirmControllerModel('cosmic_byte_lumora', mode)}
                        className={`px-2 py-0.5 rounded font-mono text-[9px] font-bold border cursor-pointer ${
                          lumoraConnMode === mode
                            ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                            : 'bg-slate-900 text-slate-300 border-slate-700'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-slate-300">
                  {COSMIC_BYTE_LUMORA_SPEC.connectivityNotes[lumoraConnMode]}
                </p>
                <div className="flex flex-wrap gap-2 font-mono text-[9px] text-cyan-200">
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700">
                    Hall-Effect Sticks & Analog Triggers
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700">
                    Rear ML / MR Back Buttons
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-amber-500/40 text-amber-200">
                    Physical Mechanical Trigger Locks (Not Electronic Adaptive Triggers)
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700">
                    Dual-Rumble Motors · Front Turbo & Macro
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* SECTION 2: ISOLATED LIVE TESTING LAB & MODEL-SPECIFIC SVG */}
      <LiveControllerTestingLab
        settings={settings}
        previewFamily={previewFamily}
        onSelectPreviewFamily={setPreviewFamily}
        listeningAction={listeningAction}
        onCapturedButton={(action, btnIdx) => {
          updateController({
            bindings: remapControllerBindingNoDuplicates(ctrl.bindings, action, btnIdx),
          });
          setListeningAction(null);
        }}
        onApplyRecommendedDeadzones={(leftDz, rightDz) => {
          updateController({
            leftInnerDeadzone: leftDz,
            rightInnerDeadzone: rightDz,
          });
        }}
        onSnapshotActivePad={(pad, cap) => {
          setActivePad(pad);
          setTriggerCap(cap);
        }}
      />

      {/* SECTION 3: CORE AIMING, SENSITIVITY & TRIGGERS (BASIC + ADVANCED) */}
      <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-700/80 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
            Aiming, Deadzones & Trigger Tuning
          </h4>
          <label className="flex items-center gap-2 font-mono text-xs text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={ctrl.invertControllerY}
              onChange={(e) => updateController({ invertControllerY: e.target.checked })}
              className="accent-cyan-400"
            />
            Invert Look Y-Axis
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between font-mono text-[11px] mb-1">
              <span className="text-slate-300">Stick Look Sensitivity</span>
              <span className="text-cyan-300 font-bold">{ctrl.stickSensitivity.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={3.0}
              step={0.05}
              value={ctrl.stickSensitivity}
              onChange={(e) => updateController({ stickSensitivity: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between font-mono text-[11px] mb-1">
              <span className="text-slate-300">ADS Stick Multiplier</span>
              <span className="text-cyan-300 font-bold">
                {(ctrl.adsStickMultiplier ?? 0.72).toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.5}
              step={0.02}
              value={ctrl.adsStickMultiplier ?? 0.72}
              onChange={(e) => updateController({ adsStickMultiplier: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
        </div>

        {viewMode === 'advanced' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-3 border-t border-slate-800">
            <div>
              <div className="flex justify-between font-mono text-[11px] mb-1">
                <span className="text-slate-300">Horizontal X Multiplier</span>
                <span className="text-cyan-300">{ctrl.horizontalStickMultiplier.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.05}
                value={ctrl.horizontalStickMultiplier}
                onChange={(e) =>
                  updateController({ horizontalStickMultiplier: parseFloat(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono text-[11px] mb-1">
                <span className="text-slate-300">Vertical Y Multiplier</span>
                <span className="text-cyan-300">{ctrl.verticalStickMultiplier.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.4}
                max={2.0}
                step={0.05}
                value={ctrl.verticalStickMultiplier}
                onChange={(e) =>
                  updateController({ verticalStickMultiplier: parseFloat(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono text-[11px] mb-1">
                <span className="text-slate-300">Scope Zoom Stick Mult</span>
                <span className="text-cyan-300">{(ctrl.scopeStickMultiplier ?? 0.52).toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1.2}
                step={0.02}
                value={ctrl.scopeStickMultiplier ?? 0.52}
                onChange={(e) =>
                  updateController({ scopeStickMultiplier: parseFloat(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <div className="flex justify-between font-mono text-[11px] mb-1">
                <span className="text-slate-300">Left Inner / Outer Deadzone</span>
                <span className="text-cyan-300">
                  {Math.round(ctrl.leftInnerDeadzone * 100)}% / {Math.round(ctrl.leftOuterDeadzone * 100)}%
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="range"
                  min={0.02}
                  max={0.35}
                  step={0.01}
                  value={ctrl.leftInnerDeadzone}
                  onChange={(e) =>
                    updateController({ leftInnerDeadzone: parseFloat(e.target.value) })
                  }
                  className="w-1/2 accent-cyan-400"
                />
                <input
                  type="range"
                  min={0.7}
                  max={1.0}
                  step={0.01}
                  value={ctrl.leftOuterDeadzone}
                  onChange={(e) =>
                    updateController({ leftOuterDeadzone: parseFloat(e.target.value) })
                  }
                  className="w-1/2 accent-cyan-400"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between font-mono text-[11px] mb-1">
                <span className="text-slate-300">Right Inner / Outer Deadzone</span>
                <span className="text-cyan-300">
                  {Math.round(ctrl.rightInnerDeadzone * 100)}% / {Math.round(ctrl.rightOuterDeadzone * 100)}%
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="range"
                  min={0.02}
                  max={0.35}
                  step={0.01}
                  value={ctrl.rightInnerDeadzone}
                  onChange={(e) =>
                    updateController({ rightInnerDeadzone: parseFloat(e.target.value) })
                  }
                  className="w-1/2 accent-cyan-400"
                />
                <input
                  type="range"
                  min={0.7}
                  max={1.0}
                  step={0.01}
                  value={ctrl.rightOuterDeadzone}
                  onChange={(e) =>
                    updateController({ rightOuterDeadzone: parseFloat(e.target.value) })
                  }
                  className="w-1/2 accent-cyan-400"
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between font-mono text-[11px] mb-1">
                <span className="text-slate-300">Analog Trigger Activation</span>
                <span className="text-amber-300">{Math.round(ctrl.triggerThreshold * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.08}
                max={0.85}
                step={0.02}
                value={ctrl.triggerThreshold}
                onChange={(e) => updateController({ triggerThreshold: parseFloat(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </div>

            <div className="md:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] text-slate-400 uppercase mr-1">
                Stick Response Curve:
              </span>
              {(['linear', 'exponential', 's_curve'] as StickResponseCurve[]).map((curve) => (
                <button
                  key={curve}
                  type="button"
                  onClick={() => updateController({ responseCurve: curve })}
                  className={`px-3 py-1 rounded font-mono text-[10px] font-bold uppercase border cursor-pointer ${
                    ctrl.responseCurve === curve
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  {curve.replace('_', '-')}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 3B: COSMIC BYTE LUMORA TRI — MOTION GUN MODE & CALIBRATION STUDIO */}
      <LumoraMotionGunSection
        settings={settings}
        activePad={activePad}
        isLumoraIdentity={isLumoraSelected}
        advancedMode={viewMode === 'advanced'}
        onUpdateLumora={(nextLumora) => updateController({ lumoraMotionGun: nextLumora })}
      />

      {/* SECTION 4: PHONE MOTION AIM / PRECISION GYROSCOPE STUDIO (SEPARATE FROM CONTROLLER MOTION GUN) */}
      <div
        data-testid="gyro-studio-section"
        className="p-4 rounded-xl bg-slate-900/75 border border-slate-700/80 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
              Precision Gyroscope Studio (Controller & Phone Motion Aim)
            </h4>
            <p className="text-[11px] text-slate-400">
              Orientation-corrected angular aiming with stationary bias calibration, drift guard, and zero double-input priority.
            </p>
          </div>
          <label className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 font-mono text-xs font-bold text-white cursor-pointer">
            <input
              type="checkbox"
              data-testid="gyro-master-toggle"
              checked={gyro.enabled}
              onChange={(e) =>
                updateGyro({
                  enabled: e.target.checked,
                  mode: e.target.checked && gyro.mode === 'off' ? 'ads_only' : gyro.mode,
                })
              }
              className="accent-cyan-400"
            />
            {!gyro.enabled
              ? 'GYRO OFF'
              : gyroStatusSnapshot.phone.active || gyroStatusSnapshot.controller.active
              ? 'GYRO ACTIVE (LIVE)'
              : !gyroStatusSnapshot.phone.secureContext
              ? 'HTTPS REQUIRED · HTTP BLOCKED'
              : 'GYRO CONFIGURED · NO SIGNAL'}
          </label>
        </div>

        {/* Honest 4-State Controller Gyro vs Phone Gyro Status Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-slate-950/85 border border-slate-800 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] font-bold uppercase text-slate-300">
                Controller Gyroscope
              </span>
              <span
                className={`px-2 py-0.5 rounded font-mono text-[9px] font-bold border ${
                  gyroStatusSnapshot.controller.active
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : gyroStatusSnapshot.controller.hardwareIdentified
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {gyroStatusSnapshot.controller.active
                  ? 'ACTIVE'
                  : gyroStatusSnapshot.controller.dataAccessible
                  ? 'DATA ACCESSIBLE'
                  : gyroStatusSnapshot.controller.hardwareIdentified
                  ? 'HARDWARE IDENTIFIED · BROWSER INACCESSIBLE'
                  : 'NOT EXPOSED'}
              </span>
            </div>
            <div className="text-[10px] text-slate-400">
              {gyroStatusSnapshot.controller.limitationReason}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-950/85 border border-slate-800 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-bold uppercase text-slate-300">
                Mobile Phone / Tablet Gyroscope
              </span>
              <span
                data-testid="phone-gyro-status-badge"
                className={`px-2 py-0.5 rounded font-mono text-[9px] font-bold border ${
                  gyroStatusSnapshot.phone.active
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : !gyroStatusSnapshot.phone.secureContext
                    ? 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                    : gyroStatusSnapshot.phone.dataAccessible
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                    : gyroStatusSnapshot.phone.permissionState === 'prompt' ||
                      gyroStatusSnapshot.phone.permissionState === 'denied'
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {gyroStatusSnapshot.phone.active
                  ? `ACTIVE (${gyroStatusSnapshot.phone.resolvedOrientation})`
                  : !gyroStatusSnapshot.phone.secureContext
                  ? 'HTTPS REQUIRED (HTTP BLOCKED)'
                  : gyroStatusSnapshot.phone.dataAccessible
                  ? 'SENSOR READY'
                  : gyroStatusSnapshot.phone.permissionState === 'prompt'
                  ? 'PERMISSION REQUIRED'
                  : gyroStatusSnapshot.phone.permissionState === 'denied'
                  ? 'PERMISSION DENIED'
                  : 'AWAITING IMU DATA'}
              </span>
            </div>
            <div className="text-[10px] text-slate-400">
              {gyroStatusSnapshot.phone.limitationReason ||
                `API: ${gyroStatusSnapshot.phone.preferredApi} · Orientation: ${gyroStatusSnapshot.phone.orientationAngle}°`}
            </div>
            {!gyroStatusSnapshot.phone.secureContext && (
              <div className="mt-1.5 p-2 rounded bg-rose-950/50 border border-rose-500/35 text-[10px] text-rose-200 font-mono leading-snug">
                LAN HTTP detected: mobile browsers block DeviceMotion/Gyroscope unless served over HTTPS or localhost. Use a local HTTPS proxy/TLS cert for LAN mobile gyro testing.
              </div>
            )}
          </div>
        </div>

        {/* Basic Gyro Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="font-mono text-[10px] font-bold uppercase text-slate-400">
              Activation Mode
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['off', 'Off'],
                  ['always', 'Always On'],
                  ['ads_only', 'ADS Only'],
                  ['scope_only', 'Scope Only'],
                  ['custom', 'Custom'],
                ] as Array<[GyroMode, string]>
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  data-testid={`gyro-mode-${m}`}
                  onClick={() => updateGyro({ mode: m, enabled: m !== 'off' })}
                  className={`px-2.5 py-1 rounded font-mono text-[10px] font-bold border cursor-pointer ${
                    gyro.mode === m
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-mono text-[10px] font-bold uppercase text-slate-400">
              Gyro Sensitivity Preset
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                ['beginner', 'balanced', 'competitive', 'precision', 'custom'] as GyroSensitivityPreset[]
              ).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    if (preset === 'custom') {
                      updateGyro({ preset: 'custom' });
                    } else {
                      updateGyro({ preset, ...GYRO_PRESETS[preset] });
                    }
                  }}
                  className={`px-2.5 py-1 rounded font-mono text-[10px] font-bold uppercase border cursor-pointer ${
                    gyro.preset === preset
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-700 text-slate-400'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between font-mono text-[11px] mb-1">
              <span className="text-slate-300">Gyro Master Sensitivity</span>
              <span className="text-cyan-300 font-bold">{gyro.sensitivity.toFixed(2)}x</span>
            </div>
            <input
              type="range"
              min={0.15}
              max={3.5}
              step={0.05}
              value={gyro.sensitivity}
              onChange={(e) =>
                updateGyro({ preset: 'custom', sensitivity: parseFloat(e.target.value) })
              }
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="flex justify-between font-mono text-[10px] mb-1">
                <span className="text-slate-300">Horizontal</span>
                <span className="text-cyan-300">{gyro.horizontalSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.05}
                value={gyro.horizontalSensitivity}
                onChange={(e) =>
                  updateGyro({
                    preset: 'custom',
                    horizontalSensitivity: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>
            <div>
              <div className="flex justify-between font-mono text-[10px] mb-1">
                <span className="text-slate-300">Vertical</span>
                <span className="text-cyan-300">{gyro.verticalSensitivity.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={3.0}
                step={0.05}
                value={gyro.verticalSensitivity}
                onChange={(e) =>
                  updateGyro({
                    preset: 'custom',
                    verticalSensitivity: parseFloat(e.target.value),
                  })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          </div>
        </div>

        {/* Calibration, Recenter & Mobile Permission Bar */}
        <div className="p-3 rounded-lg bg-slate-950/85 border border-slate-800 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="gyro-calibrate-btn"
              onClick={() => GyroManager.startCalibration()}
              className="px-3 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 font-mono text-[10px] font-bold text-cyan-200 cursor-pointer"
            >
              CALIBRATE GYRO
            </button>
            <button
              type="button"
              onClick={() => GyroManager.recenter()}
              className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono text-[10px] font-bold text-slate-200 cursor-pointer"
            >
              RECENTER GYRO
            </button>
            <button
              type="button"
              onClick={() => {
                GyroManager.resetCalibration();
                updateGyro({ ...DEFAULT_GYRO_CONFIG, enabled: gyro.enabled, mode: gyro.mode });
              }}
              className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono text-[10px] font-bold text-slate-300 cursor-pointer"
            >
              RESET GYRO
            </button>
            <button
              type="button"
              onClick={async () => {
                const res = await GyroManager.requestPhoneMotionPermission();
                setGyroPermissionMsg(res.message);
              }}
              className="px-3 py-1.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 font-mono text-[10px] font-bold text-emerald-200 cursor-pointer"
            >
              ENABLE PHONE GYRO PERMISSION
            </button>
          </div>
          <div className="font-mono text-[10px] text-slate-300">
            {gyroStatusSnapshot.calibration.inProgress
              ? `${gyroStatusSnapshot.calibration.message} (${gyroStatusSnapshot.calibration.progressPct}%)`
              : gyroPermissionMsg || gyroStatusSnapshot.calibration.message}
          </div>
        </div>

        {/* Advanced Gyro Controls */}
        {viewMode === 'advanced' && (
          <div className="pt-3 border-t border-slate-800 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <div className="font-mono text-[10px] text-slate-400 uppercase mb-1">
                  Source Priority (Prevents Double-Input)
                </div>
                <select
                  value={gyro.sourcePriority}
                  onChange={(e) =>
                    updateGyro({ sourcePriority: e.target.value as GyroSourcePriority })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-xs text-white"
                >
                  <option value="controller">Controller Priority (Fallback Phone)</option>
                  <option value="phone">Phone Priority (Fallback Controller)</option>
                  <option value="combined_advanced">Combined Weighted (Advanced)</option>
                </select>
              </div>

              <div>
                <div className="font-mono text-[10px] text-slate-400 uppercase mb-1">
                  Orientation Mapping
                </div>
                <select
                  value={gyro.orientationMode}
                  onChange={(e) =>
                    updateGyro({ orientationMode: e.target.value as GyroOrientationMode })
                  }
                  className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-xs text-white"
                >
                  <option value="auto">Auto (Screen Orientation)</option>
                  <option value="landscape_primary">Landscape Left (90°)</option>
                  <option value="landscape_secondary">Landscape Right (270°)</option>
                  <option value="portrait">Portrait (0°)</option>
                </select>
              </div>

              <div>
                <div className="font-mono text-[10px] text-slate-400 uppercase mb-1">
                  Axis Remap
                </div>
                <select
                  value={gyro.axisRemap}
                  onChange={(e) => updateGyro({ axisRemap: e.target.value as GyroAxisRemapMode })}
                  className="w-full px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 font-mono text-xs text-white"
                >
                  <option value="standard">Standard (Yaw + Pitch)</option>
                  <option value="swap_yaw_roll">Swap Yaw / Roll (Steering Tilt)</option>
                  <option value="yaw_only">Yaw Only (Lock Pitch)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <div className="flex justify-between font-mono text-[10px] mb-1">
                  <span className="text-slate-300">ADS / Scope Multipliers</span>
                  <span className="text-cyan-300">
                    {gyro.adsMultiplier.toFixed(2)}x / {gyro.scopeMultiplier.toFixed(2)}x
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="range"
                    min={0.2}
                    max={2.0}
                    step={0.05}
                    value={gyro.adsMultiplier}
                    onChange={(e) =>
                      updateGyro({ preset: 'custom', adsMultiplier: parseFloat(e.target.value) })
                    }
                    className="w-1/2 accent-cyan-400"
                  />
                  <input
                    type="range"
                    min={0.15}
                    max={1.5}
                    step={0.05}
                    value={gyro.scopeMultiplier}
                    onChange={(e) =>
                      updateGyro({ preset: 'custom', scopeMultiplier: parseFloat(e.target.value) })
                    }
                    className="w-1/2 accent-cyan-400"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-mono text-[10px] mb-1">
                  <span className="text-slate-300">Sensor Deadzone / Noise Filter</span>
                  <span className="text-cyan-300">
                    {gyro.deadzoneDegPerSec.toFixed(1)}°/s · {Math.round(gyro.noiseFilter * 100)}%
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={0.2}
                    value={gyro.deadzoneDegPerSec}
                    onChange={(e) =>
                      updateGyro({
                        preset: 'custom',
                        deadzoneDegPerSec: parseFloat(e.target.value),
                      })
                    }
                    className="w-1/2 accent-cyan-400"
                  />
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={gyro.noiseFilter}
                    onChange={(e) =>
                      updateGyro({ preset: 'custom', noiseFilter: parseFloat(e.target.value) })
                    }
                    className="w-1/2 accent-cyan-400"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between font-mono text-[10px] mb-1">
                  <span className="text-slate-300">Smoothing / Max Clamp</span>
                  <span className="text-cyan-300">
                    {Math.round(gyro.smoothing * 100)}% · {gyro.maxAngularDegPerSec}°/s
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="range"
                    min={0}
                    max={0.8}
                    step={0.02}
                    value={gyro.smoothing}
                    onChange={(e) =>
                      updateGyro({ preset: 'custom', smoothing: parseFloat(e.target.value) })
                    }
                    className="w-1/2 accent-cyan-400"
                  />
                  <input
                    type="range"
                    min={120}
                    max={720}
                    step={20}
                    value={gyro.maxAngularDegPerSec}
                    onChange={(e) =>
                      updateGyro({
                        preset: 'custom',
                        maxAngularDegPerSec: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-1/2 accent-cyan-400"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 font-mono text-[11px] text-slate-300">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gyro.controllerGyroEnabled}
                  onChange={(e) => updateGyro({ controllerGyroEnabled: e.target.checked })}
                  className="accent-cyan-400"
                />
                Controller Gyro
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gyro.phoneGyroEnabled}
                  onChange={(e) => updateGyro({ phoneGyroEnabled: e.target.checked })}
                  className="accent-cyan-400"
                />
                Phone Gyro
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gyro.invertX}
                  onChange={(e) => updateGyro({ invertX: e.target.checked })}
                  className="accent-cyan-400"
                />
                Invert Gyro X
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gyro.invertY}
                  onChange={(e) => updateGyro({ invertY: e.target.checked })}
                  className="accent-cyan-400"
                />
                Invert Gyro Y
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={gyro.driftCorrection}
                  onChange={(e) => updateGyro({ driftCorrection: e.target.checked })}
                  className="accent-cyan-400"
                />
                Stationary Drift Correction
              </label>
            </div>
          </div>
        )}
      </div>

      {/* SECTION 5: HONEST HAPTICS & 5-CAPABILITY VERIFICATION MATRIX */}
      <div
        data-testid="haptics-capability-matrix"
        className="p-4 rounded-xl bg-slate-900/75 border border-slate-700/80 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
              Haptics, Vibration & Trigger Capability Verification
            </h4>
            <p className="text-[11px] text-slate-400">{triggerCap.statusMessage}</p>
          </div>
          <label className="flex items-center gap-2 font-mono text-xs font-bold text-white cursor-pointer">
            <input
              type="checkbox"
              checked={ctrl.vibrationEnabled}
              onChange={(e) => updateController({ vibrationEnabled: e.target.checked })}
              className="accent-cyan-400"
            />
            Master Vibration
          </label>
        </div>

        {/* Strict 5-Capability Honest Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {(
            [
              ['Dual-Rumble', triggerCap.capabilities.dualRumble],
              ['Trigger-Rumble', triggerCap.capabilities.triggerRumble],
              ['Adaptive Resistance', triggerCap.capabilities.adaptiveTriggerResistance],
              ['Analog Triggers', triggerCap.capabilities.analogTriggers],
              ['Mechanical Trigger Stops', triggerCap.capabilities.mechanicalTriggerTravel],
            ] as const
          ).map(([title, entry]) => (
            <div
              key={title}
              className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800 space-y-1"
            >
              <div className="font-mono text-[10px] font-bold text-slate-300">{title}</div>
              <div
                className={`inline-block px-1.5 py-0.5 rounded border font-mono text-[9px] font-bold ${badgeClassesForState(
                  entry.state
                )}`}
              >
                {entry.label}
              </div>
              <div className="text-[10px] text-slate-400 leading-snug">{entry.detail}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <div className="flex justify-between font-mono text-[11px] mb-1">
              <span className="text-slate-300">Master Vibration Intensity</span>
              <span className="text-cyan-300 font-bold">
                {Math.round(ctrl.vibrationIntensity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={ctrl.vibrationIntensity}
              onChange={(e) => updateController({ vibrationIntensity: parseFloat(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          {viewMode === 'advanced' && (
            <div>
              <div className="flex justify-between font-mono text-[11px] mb-1">
                <span className="text-slate-300">Pulse Duration Scale</span>
                <span className="text-cyan-300 font-bold">
                  {(ctrl.vibrationDurationScale ?? 1.0).toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.5}
                max={1.5}
                step={0.05}
                value={ctrl.vibrationDurationScale ?? 1.0}
                onChange={(e) =>
                  updateController({ vibrationDurationScale: parseFloat(e.target.value) })
                }
                className="w-full accent-cyan-400"
              />
            </div>
          )}
        </div>

        {viewMode === 'advanced' && (
          <div className="flex flex-wrap gap-4 pt-2 border-t border-slate-800 font-mono text-[11px] text-slate-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={ctrl.weaponVibration}
                onChange={(e) => updateController({ weaponVibration: e.target.checked })}
                className="accent-cyan-400"
              />
              Weapon Recoil
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={ctrl.damageVibration}
                onChange={(e) => updateController({ damageVibration: e.target.checked })}
                className="accent-cyan-400"
              />
              Damage & Kill
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={ctrl.explosionVibration !== false}
                onChange={(e) => updateController({ explosionVibration: e.target.checked })}
                className="accent-cyan-400"
              />
              Explosions
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={ctrl.lowHealthVibration !== false}
                onChange={(e) => updateController({ lowHealthVibration: e.target.checked })}
                className="accent-cyan-400"
              />
              Low Health Pulse
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={ctrl.reloadVibration !== false}
                onChange={(e) => updateController({ reloadVibration: e.target.checked })}
                className="accent-cyan-400"
              />
              Reload Complete
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={ctrl.eliminationVibration !== false}
                onChange={(e) => updateController({ eliminationVibration: e.target.checked })}
                className="accent-cyan-400"
              />
              Elimination Confirm
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={ctrl.movementVibration}
                onChange={(e) => updateController({ movementVibration: e.target.checked })}
                className="accent-cyan-400"
              />
              Slide &amp; Land
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={ctrl.menuVibration}
                onChange={(e) => updateController({ menuVibration: e.target.checked })}
                className="accent-cyan-400"
              />
              UI / Victory
            </label>
          </div>
        )}
      </div>

      {/* SECTION 6: PRESET LAYOUTS & FULL BUTTON REMAPPING */}
      <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-700/80 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
            Controller Layout Presets {viewMode === 'advanced' ? '& Duplicate-Safe Remapping' : ''}
          </h4>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(PRESET_LAYOUTS).map(([id, preset]) => (
              <button
                key={id}
                type="button"
                onClick={() => updateController({ bindings: { ...preset.bindings } })}
                className="px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 font-mono text-[10px] font-bold text-slate-200 cursor-pointer"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>

        {viewMode === 'advanced' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {BINDING_ACTIONS.map(({ key, label }) => {
              const btnIdx = ctrl.bindings[key] ?? DEFAULT_CONTROLLER_BINDINGS[key];
              const isListening = listeningAction === key;
              return (
                <div
                  key={key}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-950/85 border border-slate-800"
                >
                  <span className="font-mono text-[11px] text-slate-300">{label}</span>
                  <button
                    type="button"
                    onClick={() => setListeningAction(isListening ? null : key)}
                    className={`px-2.5 py-1 rounded font-mono text-[10px] font-bold border cursor-pointer ${
                      isListening
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200 animate-pulse'
                        : 'bg-slate-900 border-slate-700 text-cyan-300 hover:border-cyan-400'
                    }`}
                  >
                    {isListening
                      ? 'PRESS ANY BUTTON...'
                      : getControllerButtonGlyph(effectiveFamily, btnIdx)}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SECTION 7: PER-CONTROLLER SAVED PROFILES & RESET (ADVANCED MODE) */}
      {viewMode === 'advanced' && (
        <div className="p-4 rounded-xl bg-slate-900/75 border border-slate-700/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
                Per-Controller Hardware Profiles
              </h4>
              <p className="text-[11px] text-slate-400">
                Keyed by stable hardware signature (never unstable slot index). Touch and Keyboard/Mouse settings remain untouched.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleSavePerControllerProfile}
                className="px-3 py-1.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 font-mono text-[10px] font-bold text-cyan-200 cursor-pointer"
              >
                Save Active Controller Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  updateController({
                    ...DEFAULT_SETTINGS.controller,
                    studioViewMode: viewMode,
                    userConfirmedModels: ctrl.userConfirmedModels,
                    savedControllerProfiles: ctrl.savedControllerProfiles,
                  });
                  setProfileNotice('Reset active controller parameters to defaults.');
                }}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600 font-mono text-[10px] font-bold text-slate-300 cursor-pointer"
              >
                Reset Controller Defaults
              </button>
            </div>
          </div>

          {profileNotice && (
            <div className="p-2 rounded bg-emerald-500/10 border border-emerald-500/30 font-mono text-[10px] text-emerald-200">
              {profileNotice}
            </div>
          )}

          {savedProfilesList.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {savedProfilesList.map((prof) => (
                <div
                  key={prof.hardwareKey}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950 border border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-xs font-bold text-white truncate">{prof.label}</div>
                    <div className="font-mono text-[9px] text-slate-500 truncate">
                      {prof.hardwareKey}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLoadPerControllerProfile(prof)}
                    className="px-2.5 py-1 rounded bg-slate-800 hover:bg-cyan-500/20 border border-slate-700 hover:border-cyan-400 font-mono text-[10px] text-cyan-200 cursor-pointer shrink-0 ml-2"
                  >
                    Load
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="font-mono text-[10px] text-slate-500">
              No saved controller hardware profiles yet. Customize your layout and click Save Active Controller Profile.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
