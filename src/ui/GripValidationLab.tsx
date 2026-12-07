import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Grid,
  Search,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { WEAPONS, type WeaponId } from '../../shared/weapons';
import { AudioManager } from '../core/AudioManager';
import {
  ALL_WEAPON_GRIP_IDS,
  type TriggerFingerState,
} from '../world/weaponGripProfiles';
import {
  CANONICAL_SEVEN_OPERATORS,
  OPERATOR_ARM_ANATOMY_PROFILES,
  evaluateFull644CompatibilityMatrix,
  evaluateWeaponOperatorCombination,
  resolveOperatorWeaponGrip,
  type WeaponFinishTier,
} from '../world/operatorGripAdaptation';
import type { FirstPersonOperatorId } from '../world/operatorFirstPersonArmKits';
import { getUltraLegendarySkinForWeapon } from '../world/weaponSkinSystem';
import {
  WeaponPreview3D,
  type GripInspectAngle,
  type PreviewAnimMode,
} from './WeaponPreview3D';

export interface GripValidationLabProps {
  initialWeaponId: WeaponId;
  initialOperatorId: string;
}

const INSPECT_ANGLES: { id: GripInspectAngle; label: string }[] = [
  { id: 'first_person', label: 'First-Person' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'three_quarter', label: '3/4 View' },
  { id: 'primary_hand', label: 'Primary Hand' },
  { id: 'support_hand', label: 'Support Hand' },
  { id: 'trigger_closeup', label: 'Trigger Close-Up' },
];

const TRIGGER_STATES: { id: TriggerFingerState; label: string }[] = [
  { id: 'ready', label: 'READY' },
  { id: 'firing', label: 'FIRING' },
  { id: 'release', label: 'RELEASE' },
];

const POSE_MODES: { id: PreviewAnimMode; label: string }[] = [
  { id: 'idle', label: 'Idle' },
  { id: 'ads', label: 'ADS' },
  { id: 'fire', label: 'Fire' },
  { id: 'reload', label: 'Reload' },
  { id: 'sprint', label: 'Sprint' },
];

const OPERATOR_SHORT_LABELS: Record<FirstPersonOperatorId, { short: string; activeCls: string }> = {
  char_vanguard_default: {
    short: 'Vanguard',
    activeCls: 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]',
  },
  char_kuro_oni_omega: {
    short: 'Kuro-Oni',
    activeCls: 'bg-rose-500 text-white border-rose-400',
  },
  char_foundry_hazard: {
    short: 'Foundry',
    activeCls: 'bg-amber-500 text-[#090B14] border-amber-400',
  },
  char_cobalt_spectre: {
    short: 'Cobalt',
    activeCls: 'bg-cyan-500 text-[#090B14] border-cyan-300',
  },
  char_crimson_apex: {
    short: 'Apex',
    activeCls: 'bg-red-600 text-white border-red-400',
  },
  char_cyber_ronin_99: {
    short: 'Ronin-99',
    activeCls: 'bg-fuchsia-600 text-white border-fuchsia-400',
  },
  char_emerald_phantom: {
    short: 'Bio-Viper',
    activeCls: 'bg-emerald-500 text-[#090B14] border-emerald-300',
  },
};

function fmtTuple(t: readonly [number, number, number]): string {
  return `[${t[0].toFixed(3)}, ${t[1].toFixed(3)}, ${t[2].toFixed(3)}]`;
}

export const GripValidationLab: React.FC<GripValidationLabProps> = ({
  initialWeaponId,
  initialOperatorId,
}) => {
  const safeInitialOp: FirstPersonOperatorId = CANONICAL_SEVEN_OPERATORS.includes(
    initialOperatorId as FirstPersonOperatorId
  )
    ? (initialOperatorId as FirstPersonOperatorId)
    : 'char_vanguard_default';

  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>(
    WEAPONS[initialWeaponId] ? initialWeaponId : 'assault_rifle'
  );
  const [selectedOperator, setSelectedOperator] = useState<FirstPersonOperatorId>(safeInitialOp);
  const [finishTier, setFinishTier] = useState<WeaponFinishTier>('factory');
  const [inspectAngle, setInspectAngle] = useState<GripInspectAngle>('first_person');
  const [triggerState, setTriggerState] = useState<TriggerFingerState>('ready');
  const [poseMode, setPoseMode] = useState<PreviewAnimMode>('idle');
  const [pausePose, setPausePose] = useState<boolean>(false);

  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showMatrix, setShowMatrix] = useState<boolean>(false);
  const [matrixStatusFilter, setMatrixStatusFilter] = useState<'ALL' | 'PASS' | 'WARNING' | 'FAIL'>('ALL');
  const matrixPanelRef = useRef<HTMLDivElement | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const id of ALL_WEAPON_GRIP_IDS) {
      set.add(WEAPONS[id].category);
    }
    return ['ALL', ...Array.from(set).sort()];
  }, []);

  const filteredWeapons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ALL_WEAPON_GRIP_IDS.filter((id) => {
      const def = WEAPONS[id];
      if (categoryFilter !== 'ALL' && def.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        id.toLowerCase().includes(q) ||
        def.name.toLowerCase().includes(q) ||
        def.category.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, searchQuery]);

  const activeSkinId = useMemo(() => {
    if (finishTier === 'special') {
      return getUltraLegendarySkinForWeapon(selectedWeapon) || 'wrap_factory_slate';
    }
    return 'wrap_factory_slate';
  }, [selectedWeapon, finishTier]);

  const resolvedGrip = useMemo(
    () => resolveOperatorWeaponGrip(selectedWeapon, selectedOperator, finishTier),
    [selectedWeapon, selectedOperator, finishTier]
  );

  const comboReport = useMemo(
    () => evaluateWeaponOperatorCombination(selectedWeapon, selectedOperator),
    [selectedWeapon, selectedOperator]
  );

  const matrixSummary = useMemo(() => evaluateFull644CompatibilityMatrix(false), []);

  const matrixLookup = useMemo(() => {
    const map = new Map<string, (typeof matrixSummary.cells)[number]>();
    for (const cell of matrixSummary.cells) {
      map.set(`${cell.weaponId}::${cell.operatorId}`, cell);
    }
    return map;
  }, [matrixSummary]);

  const matrixRows = useMemo(() => {
    return filteredWeapons.filter((wId) => {
      if (matrixStatusFilter === 'ALL') return true;
      return CANONICAL_SEVEN_OPERATORS.some(
        (opId) => matrixLookup.get(`${wId}::${opId}`)?.status === matrixStatusFilter
      );
    });
  }, [filteredWeapons, matrixLookup, matrixStatusFilter]);

  const currentIdx = filteredWeapons.indexOf(selectedWeapon);
  const stepWeapon = (dir: -1 | 1) => {
    if (filteredWeapons.length === 0) return;
    const nextIdx =
      currentIdx < 0
        ? 0
        : (currentIdx + dir + filteredWeapons.length) % filteredWeapons.length;
    AudioManager.playWeaponSwitch(filteredWeapons[nextIdx]);
    setSelectedWeapon(filteredWeapons[nextIdx]);
  };

  const opAnatomy = OPERATOR_ARM_ANATOMY_PROFILES[selectedOperator];
  const weaponDef = WEAPONS[selectedWeapon];

  return (
    <div data-testid="grip-validation-lab" className="flex flex-col gap-3">
      {/* Top Status & Matrix Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#121a2d] border border-slate-700/80 px-3 py-2">
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
          <span className="text-cyan-300 font-bold uppercase tracking-wider">
            644-COMBO ENGINE (92 × 7)
          </span>
          <span
            data-testid="grip-lab-matrix-pass"
            className="inline-flex items-center gap-1 text-emerald-400 font-bold"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            PASS: {matrixSummary.passCount}/{matrixSummary.totalCombinations}
          </span>
          <span
            data-testid="grip-lab-matrix-warn"
            className="inline-flex items-center gap-1 text-amber-300"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            WARN: {matrixSummary.warningCount}
          </span>
          <span
            data-testid="grip-lab-matrix-fail"
            className="inline-flex items-center gap-1 text-rose-400"
          >
            <XCircle className="w-3.5 h-3.5" />
            FAIL: {matrixSummary.failCount}
          </span>
        </div>

        <button
          type="button"
          data-testid="grip-lab-toggle-matrix"
          aria-expanded={showMatrix}
          onClick={() => {
            AudioManager.playUiClick();
            setShowMatrix((v) => {
              const next = !v;
              if (next) {
                requestAnimationFrame(() => {
                  matrixPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                });
              }
              return next;
            });
          }}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-mono font-bold uppercase border cursor-pointer ${
            showMatrix
              ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
              : 'bg-slate-900 text-cyan-300 border-cyan-500/60 hover:border-[#FFD21F]'
          }`}
        >
          <Grid className="w-3.5 h-3.5" />
          {showMatrix ? 'HIDE 644 MATRIX' : 'OPEN 644 MATRIX'}
        </button>
      </div>

      {/* Main Split: 3D Stage (Left) + Selector & Telemetry (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        {/* Left 7 cols: Operator Bar + Camera Angle Bar + 3D Stage */}
        <div className="lg:col-span-7 flex flex-col gap-2">
          {/* Operator Selector + Finish Toggle */}
          <div className="flex flex-col gap-1.5 bg-[#121a2d] border border-slate-700/80 px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300">
                OPERATOR FIRST-PERSON RIG (7 CANONICAL):
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="grip-lab-finish-factory"
                  onClick={() => {
                    AudioManager.playUiClick();
                    setFinishTier('factory');
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-bold uppercase border cursor-pointer ${
                    finishTier === 'factory'
                      ? 'bg-slate-200 text-[#090B14] border-white'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-400'
                  }`}
                >
                  <Wrench className="w-3 h-3" />
                  FACTORY
                </button>
                <button
                  type="button"
                  data-testid="grip-lab-finish-special"
                  onClick={() => {
                    AudioManager.playUiClick();
                    setFinishTier('special');
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono font-bold uppercase border cursor-pointer ${
                    finishTier === 'special'
                      ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                      : 'bg-slate-900 text-amber-300 border-amber-500/50 hover:border-[#FFD21F]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  SPECIAL (ULTRA)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1">
              {CANONICAL_SEVEN_OPERATORS.map((opId) => {
                const meta = OPERATOR_SHORT_LABELS[opId];
                const isActive = selectedOperator === opId;
                return (
                  <button
                    key={opId}
                    type="button"
                    data-testid={`grip-lab-op-${opId}`}
                    onClick={() => {
                      AudioManager.playUiClick();
                      setSelectedOperator(opId);
                    }}
                    className={`px-2 py-1 text-[10px] font-display font-bold uppercase border cursor-pointer ${
                      isActive
                        ? meta.activeCls
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-[#FFD21F]'
                    }`}
                  >
                    {meta.short}
                  </button>
                );
              })}
            </div>

            {/* Inspection Angle Presets */}
            <div className="flex flex-wrap items-center gap-1 pt-1.5 border-t border-slate-700/60">
              <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 mr-1">
                ANGLE:
              </span>
              {INSPECT_ANGLES.map((ang) => (
                <button
                  key={ang.id}
                  type="button"
                  data-testid={`grip-lab-angle-${ang.id}`}
                  onClick={() => {
                    AudioManager.playUiClick();
                    setInspectAngle(ang.id);
                  }}
                  className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase border cursor-pointer ${
                    inspectAngle === ang.id
                      ? 'bg-cyan-400 text-[#090B14] border-cyan-300'
                      : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
                  }`}
                >
                  {ang.label}
                </button>
              ))}
            </div>

            {/* Trigger Finger 3-State + Pose + Freeze */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-700/60">
              <div className="flex flex-wrap items-center gap-1">
                <span className="text-[9px] font-mono uppercase tracking-wider text-slate-400 mr-0.5">
                  TRIGGER:
                </span>
                {TRIGGER_STATES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    data-testid={`grip-lab-trigger-${st.id}`}
                    onClick={() => {
                      AudioManager.playUiClick();
                      setTriggerState(st.id);
                    }}
                    className={`px-2 py-0.5 text-[10px] font-mono font-bold uppercase border cursor-pointer ${
                      triggerState === st.id
                        ? st.id === 'firing'
                          ? 'bg-rose-500 text-white border-rose-300'
                          : st.id === 'release'
                            ? 'bg-emerald-400 text-[#090B14] border-emerald-300'
                            : 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                        : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-[#FFD21F]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {POSE_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    data-testid={`grip-lab-pose-${m.id}`}
                    onClick={() => {
                      AudioManager.playUiClick();
                      setPoseMode(m.id);
                    }}
                    className={`px-1.5 py-0.5 text-[9px] font-mono uppercase border cursor-pointer ${
                      poseMode === m.id
                        ? 'bg-slate-200 text-[#090B14] border-white font-bold'
                        : 'bg-slate-900 text-slate-300 border-slate-700'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
                <button
                  type="button"
                  data-testid="grip-lab-pause-pose"
                  onClick={() => {
                    AudioManager.playUiClick();
                    setPausePose((p) => !p);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[9px] font-mono font-bold uppercase border cursor-pointer ${
                    pausePose
                      ? 'bg-amber-400 text-[#090B14] border-amber-300'
                      : 'bg-slate-900 text-slate-200 border-slate-600'
                  }`}
                >
                  {pausePose ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
                  {pausePose ? 'PAUSED' : 'LIVE'}
                </button>
              </div>
            </div>
          </div>

          {/* Live 3D First-Person Weapon + Skinned Operator Arms Viewport */}
          <div
            data-testid="grip-lab-viewport"
            className="relative h-[340px] sm:h-[400px] bg-[#080d18] border border-slate-700/80 overflow-hidden"
          >
            <WeaponPreview3D
              weaponId={selectedWeapon}
              skinId={activeSkinId}
              previewSubject="weapon"
              characterSkinId={selectedOperator}
              controlledShowHands={true}
              controlledGripInspectAngle={inspectAngle}
              controlledTriggerState={triggerState}
              controlledPausePose={pausePose}
              controlledAnimMode={poseMode}
              hideControls={true}
              className="w-full h-full"
            />
            <div className="absolute left-3 bottom-3 pointer-events-none bg-[#080d18]/90 border border-slate-700 px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider text-slate-200">
              <span className="text-[#FFD21F] font-bold">{weaponDef.name}</span> ·{' '}
              <span className="text-cyan-300 font-bold">{opAnatomy.displayName}</span> ·{' '}
              <span className="text-emerald-300">{finishTier}</span> ·{' '}
              <span className="text-rose-300">TRIG:{triggerState}</span>
            </div>
          </div>
        </div>

        {/* Right 5 cols: 92-Weapon Selector + Live Grip Telemetry */}
        <div className="lg:col-span-5 flex flex-col gap-2.5">
          {/* 92-Weapon Selector Panel */}
          <div className="bg-[#121a2d] border border-slate-700/80 p-2.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="grip-lab-weapon-select"
                className="text-[10px] font-mono uppercase tracking-wider text-cyan-300"
              >
                WEAPON CATALOGUE ({filteredWeapons.length} / {ALL_WEAPON_GRIP_IDS.length})
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  data-testid="grip-lab-prev-weapon"
                  aria-label="Previous weapon"
                  onClick={() => stepWeapon(-1)}
                  className="p-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  data-testid="grip-lab-next-weapon"
                  aria-label="Next weapon"
                  onClick={() => stepWeapon(1)}
                  className="p-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  aria-label="Search weapons"
                  data-testid="grip-lab-weapon-search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search 92 weapons..."
                  className="w-full pl-7 pr-2 py-1 bg-[#0a0f1c] border border-slate-700 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <select
                aria-label="Filter weapon category"
                data-testid="grip-lab-category-filter"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2 py-1 bg-[#0a0f1c] border border-slate-700 text-xs font-mono text-slate-100 focus:outline-none focus:border-cyan-400"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <select
              id="grip-lab-weapon-select"
              data-testid="grip-lab-weapon-select"
              value={selectedWeapon}
              onChange={(e) => {
                const nextId = e.target.value as WeaponId;
                AudioManager.playWeaponSwitch(nextId);
                setSelectedWeapon(nextId);
              }}
              className="w-full px-2.5 py-1.5 bg-[#0a0f1c] border border-[#FFD21F]/60 text-xs font-mono font-bold text-[#FFD21F] focus:outline-none focus:border-[#FFD21F]"
            >
              {filteredWeapons.map((wId) => (
                <option key={wId} value={wId}>
                  {WEAPONS[wId].name} [{WEAPONS[wId].category}] ({wId})
                </option>
              ))}
            </select>
          </div>

          {/* Live Compatibility & Kinematic Telemetry Card */}
          <div
            data-testid="grip-lab-telemetry"
            className="bg-[#121a2d] border border-slate-700/80 p-3 flex flex-col gap-2 text-[11px] font-mono"
          >
            <div className="flex items-center justify-between border-b border-slate-700/70 pb-1.5">
              <span className="text-slate-300 uppercase font-bold">
                COMBINATION DIAGNOSTIC
              </span>
              <span
                data-testid="grip-lab-combo-status"
                className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                  comboReport.status === 'PASS'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400'
                    : comboReport.status === 'WARNING'
                      ? 'bg-amber-500/20 text-amber-300 border-amber-400'
                      : 'bg-rose-500/20 text-rose-300 border-rose-400'
                }`}
              >
                {comboReport.status}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px]">
              <div className="text-slate-400">Handling Mode</div>
              <div className="text-slate-100 text-right">{comboReport.handlingMode}</div>

              <div className="text-slate-400">Support Grip Style</div>
              <div className="text-slate-100 text-right">{comboReport.supportStyle}</div>

              <div className="text-slate-400">Primary IK Reach / Bend</div>
              <div className="text-cyan-300 text-right">
                {comboReport.primaryReachRatio.toFixed(3)} · {comboReport.primaryElbowBendDeg}°
              </div>

              <div className="text-slate-400">Support IK Reach / Bend</div>
              <div className="text-cyan-300 text-right">
                {comboReport.supportReachRatio.toFixed(3)} · {comboReport.supportElbowBendDeg}°
              </div>

              <div className="text-slate-400">Trigger Reach / 3-State</div>
              <div className="text-emerald-300 text-right">
                {comboReport.triggerReachMm}mm · {comboReport.triggerStatesDistinct ? 'OK' : 'WARN'}
              </div>

              <div className="text-slate-400">Inter-Hand Separation</div>
              <div className="text-slate-100 text-right">{comboReport.interHandSeparationMm}mm</div>

              <div className="text-slate-400">Wrist Continuity Error</div>
              <div className="text-emerald-300 text-right">{comboReport.wristContinuityMm.toFixed(1)}mm</div>

              <div className="text-slate-400">Factory / Special Finish</div>
              <div className="text-right">
                <span className={comboReport.factoryOk ? 'text-emerald-300' : 'text-rose-400'}>
                  {comboReport.factoryOk ? 'FAC:OK' : 'FAC:ERR'}
                </span>{' '}
                /{' '}
                <span className={comboReport.specialOk ? 'text-emerald-300' : 'text-rose-400'}>
                  {comboReport.specialOk ? 'SPC:OK' : 'SPC:ERR'}
                </span>
              </div>
            </div>

            <div className="pt-1.5 border-t border-slate-700/70 text-[10px] space-y-1">
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Primary Palm (m):</span>
                <span className="text-slate-200">{fmtTuple(resolvedGrip.primaryPos)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Support Palm (m):</span>
                <span className="text-slate-200">{fmtTuple(resolvedGrip.supportPos)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Trigger Socket (m):</span>
                <span className="text-slate-200">{fmtTuple(resolvedGrip.triggerPos)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-400">Arm Scale (L / R):</span>
                <span className="text-amber-300">
                  {opAnatomy.armScaleLeft.toFixed(3)} / {opAnatomy.armScaleRight.toFixed(3)}
                </span>
              </div>
            </div>

            <div className="pt-1.5 border-t border-slate-700/70 text-[10px]">
              <div className="text-slate-400 uppercase mb-0.5">Operator Gauntlet &amp; Glove</div>
              <div className="text-slate-200 leading-snug">{opAnatomy.gauntletArchitecture}</div>
              <div className="text-slate-400 leading-snug">{opAnatomy.gloveMaterialIdentity}</div>
            </div>

            {comboReport.issues.length > 0 && (
              <div className="pt-1.5 border-t border-rose-500/40 text-[10px] text-amber-300">
                {comboReport.issues.map((iss, idx) => (
                  <div key={idx}>• {iss}</div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable 644-Combination Interactive Compatibility Matrix */}
      {showMatrix && (
        <div
          ref={matrixPanelRef}
          data-testid="grip-lab-matrix-panel"
          className="bg-[#0c1220] border border-slate-700/80 p-3 flex flex-col gap-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase text-cyan-300 font-bold">
              INTERACTIVE 92 × 7 COMPATIBILITY MATRIX ({matrixRows.length} WEAPONS SHOWN · CLICK ANY CELL TO INSPECT)
            </span>
            <div className="flex items-center gap-1">
              {(['ALL', 'PASS', 'WARNING', 'FAIL'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setMatrixStatusFilter(st)}
                  className={`px-2 py-0.5 text-[10px] font-mono uppercase border cursor-pointer ${
                    matrixStatusFilter === st
                      ? 'bg-[#FFD21F] text-[#090B14] border-[#FFD21F] font-bold'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="max-h-[260px] overflow-auto border border-slate-800">
            <table className="w-full text-[10px] font-mono border-collapse">
              <thead className="sticky top-0 bg-[#121a2d] text-slate-300 z-10">
                <tr>
                  <th className="text-left px-2 py-1.5 border-b border-slate-700">Weapon</th>
                  <th className="text-left px-2 py-1.5 border-b border-slate-700">Category</th>
                  {CANONICAL_SEVEN_OPERATORS.map((opId) => (
                    <th key={opId} className="text-center px-1.5 py-1.5 border-b border-slate-700">
                      {OPERATOR_SHORT_LABELS[opId].short}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {matrixRows.map((wId) => {
                  const def = WEAPONS[wId];
                  return (
                    <tr
                      key={wId}
                      className={`border-b border-slate-800/80 ${
                        wId === selectedWeapon ? 'bg-cyan-950/35' : 'hover:bg-slate-900/60'
                      }`}
                    >
                      <td className="px-2 py-1 text-slate-100 whitespace-nowrap">{def.name}</td>
                      <td className="px-2 py-1 text-slate-400 whitespace-nowrap">{def.category}</td>
                      {CANONICAL_SEVEN_OPERATORS.map((opId) => {
                        const cell = matrixLookup.get(`${wId}::${opId}`);
                        const st = cell?.status ?? 'FAIL';
                        const isSelected = wId === selectedWeapon && opId === selectedOperator;
                        return (
                          <td key={opId} className="px-1 py-1 text-center">
                            <button
                              type="button"
                              aria-label={`Inspect ${def.name} with ${OPERATOR_SHORT_LABELS[opId].short}`}
                              onClick={() => {
                                AudioManager.playUiClick();
                                setSelectedWeapon(wId);
                                setSelectedOperator(opId);
                              }}
                              className={`w-full px-1 py-0.5 text-[9px] font-bold uppercase border cursor-pointer ${
                                isSelected
                                  ? 'ring-1 ring-[#FFD21F] bg-[#FFD21F] text-[#090B14] border-[#FFD21F]'
                                  : st === 'PASS'
                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                                    : st === 'WARNING'
                                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                                      : 'bg-rose-500/20 text-rose-300 border-rose-500/50 hover:bg-rose-500/35'
                              }`}
                            >
                              {st}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
