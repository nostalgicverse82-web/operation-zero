import React, { useState } from 'react';
import type { GameSettings } from '../../core/SettingsManager';
import type { ControllerFamily } from '../../input/InputManager';

export type ControlCategoryFilter = 'all' | 'movement' | 'combat' | 'tactical';

function formatKeyCodeShort(code: string | undefined, fallback: string): string {
  if (!code) return fallback;
  if (code.startsWith('Key')) return code.slice(3).toUpperCase();
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'Space') return 'SPACE';
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  if (code === 'Tab') return 'TAB';
  if (code === 'Escape') return 'ESC';
  return code.toUpperCase().slice(0, 6);
}

interface KeyHighlightInfo {
  id: string;
  label: string;
  action: string;
  category: Exclude<ControlCategoryFilter, 'all'>;
}

export const KeyboardMouseDiagram: React.FC<{
  settings: GameSettings;
  compact?: boolean;
}> = ({ settings, compact = false }) => {
  const [filter, setFilter] = useState<ControlCategoryFilter>('all');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const kb = settings.keybinds;
  const moveFwd = formatKeyCodeShort(kb?.forward, 'W');
  const moveBack = formatKeyCodeShort(kb?.backward, 'S');
  const moveLeft = formatKeyCodeShort(kb?.left, 'A');
  const moveRight = formatKeyCodeShort(kb?.right, 'D');
  const sprintKey = formatKeyCodeShort(kb?.sprint, 'SHIFT');
  const crouchKey = formatKeyCodeShort(kb?.crouch, 'CTRL');
  const slideKey = formatKeyCodeShort(kb?.slide, 'C');
  const jumpKey = formatKeyCodeShort(kb?.jump, 'SPACE');
  const reloadKey = formatKeyCodeShort(kb?.reload, 'R');
  const inspectKey = formatKeyCodeShort(kb?.inspect, 'F');
  const scoreKey = 'TAB';

  const keyBindings: Record<string, KeyHighlightInfo> = {
    ESC: { id: 'ESC', label: 'ESC', action: 'Pause / Menu', category: 'tactical' },
    '1': { id: '1', label: '1', action: 'Weapon Slot 1', category: 'combat' },
    '2': { id: '2', label: '2', action: 'Weapon Slot 2', category: 'combat' },
    '3': { id: '3', label: '3', action: 'Weapon Slot 3', category: 'combat' },
    '4': { id: '4', label: '4', action: 'Weapon Slot 4', category: 'combat' },
    TAB: { id: 'TAB', label: scoreKey, action: 'Scoreboard', category: 'tactical' },
    W: { id: 'W', label: moveFwd, action: 'Move Forward (2x Sprint)', category: 'movement' },
    A: { id: 'A', label: moveLeft, action: 'Strafe Left', category: 'movement' },
    S: { id: 'S', label: moveBack, action: 'Move Backward', category: 'movement' },
    D: { id: 'D', label: moveRight, action: 'Strafe Right', category: 'movement' },
    R: { id: 'R', label: reloadKey, action: 'Reload Weapon', category: 'combat' },
    F: { id: 'F', label: inspectKey, action: 'Inspect Weapon', category: 'tactical' },
    SHIFT: { id: 'SHIFT', label: sprintKey, action: 'Sprint / Tactical Run', category: 'movement' },
    C: { id: 'C', label: slideKey, action: 'Tactical Slide', category: 'movement' },
    CTRL: { id: 'CTRL', label: crouchKey, action: 'Crouch / Duct Clearance', category: 'movement' },
    SPACE: { id: 'SPACE', label: jumpKey, action: 'Jump / Vault', category: 'movement' },
    LMB: { id: 'LMB', label: 'LMB', action: 'Primary Fire', category: 'combat' },
    RMB: { id: 'RMB', label: 'RMB', action: 'Aim Down Sights (ADS)', category: 'combat' },
    WHEEL: { id: 'WHEEL', label: 'WHEEL', action: 'Cycle Weapon / Scope Zoom', category: 'combat' },
  };

  const isHighlighted = (keyId: string): boolean => {
    const info = keyBindings[keyId];
    if (!info) return false;
    if (hoveredId) return hoveredId === keyId;
    if (filter === 'all') return true;
    return info.category === filter;
  };

  const getKeyFill = (keyId: string): { fill: string; stroke: string; text: string } => {
    const info = keyBindings[keyId];
    if (!info) return { fill: '#111827', stroke: '#1f2937', text: '#475569' };
    const active = isHighlighted(keyId);
    if (!active) return { fill: '#0f172a', stroke: '#1e293b', text: '#64748b' };
    if (info.category === 'movement') {
      return { fill: '#083344', stroke: '#22d3ee', text: '#ecfeff' };
    }
    if (info.category === 'combat') {
      return { fill: '#3b2406', stroke: '#facc15', text: '#fef9c3' };
    }
    return { fill: '#2e1065', stroke: '#a855f7', text: '#f3e8ff' };
  };

  const activeDetails = hoveredId ? keyBindings[hoveredId] : null;

  const keyRow1 = [
    { id: 'ESC', label: 'ESC', x: 16, w: 38 },
    { id: '1', label: '1', x: 64, w: 34 },
    { id: '2', label: '2', x: 102, w: 34 },
    { id: '3', label: '3', x: 140, w: 34 },
    { id: '4', label: '4', x: 178, w: 34 },
    { id: '5', label: '5', x: 216, w: 34 },
    { id: '6', label: '6', x: 254, w: 34 },
    { id: '7', label: '7', x: 292, w: 34 },
    { id: '8', label: '8', x: 330, w: 34 },
    { id: '9', label: '9', x: 368, w: 34 },
    { id: '0', label: '0', x: 406, w: 34 },
  ];

  const keyRow2 = [
    { id: 'TAB', label: scoreKey, x: 16, w: 50 },
    { id: 'Q', label: 'Q', x: 70, w: 34 },
    { id: 'W', label: moveFwd, x: 108, w: 34 },
    { id: 'E', label: 'E', x: 146, w: 34 },
    { id: 'R', label: reloadKey, x: 184, w: 34 },
    { id: 'T', label: 'T', x: 222, w: 34 },
    { id: 'Y', label: 'Y', x: 260, w: 34 },
    { id: 'U', label: 'U', x: 298, w: 34 },
    { id: 'I', label: 'I', x: 336, w: 34 },
    { id: 'O', label: 'O', x: 374, w: 34 },
    { id: 'P', label: 'P', x: 412, w: 28 },
  ];

  const keyRow3 = [
    { id: 'CAPS', label: 'CAPS', x: 16, w: 58 },
    { id: 'A', label: moveLeft, x: 78, w: 34 },
    { id: 'S', label: moveBack, x: 116, w: 34 },
    { id: 'D', label: moveRight, x: 154, w: 34 },
    { id: 'F', label: inspectKey, x: 192, w: 34 },
    { id: 'G', label: 'G', x: 230, w: 34 },
    { id: 'H', label: 'H', x: 268, w: 34 },
    { id: 'J', label: 'J', x: 306, w: 34 },
    { id: 'K', label: 'K', x: 344, w: 34 },
    { id: 'L', label: 'L', x: 382, w: 58 },
  ];

  const keyRow4 = [
    { id: 'SHIFT', label: sprintKey, x: 16, w: 72 },
    { id: 'Z', label: 'Z', x: 92, w: 34 },
    { id: 'X', label: 'X', x: 130, w: 34 },
    { id: 'C', label: slideKey, x: 168, w: 34 },
    { id: 'V', label: 'V', x: 206, w: 34 },
    { id: 'B', label: 'B', x: 244, w: 34 },
    { id: 'N', label: 'N', x: 282, w: 34 },
    { id: 'M', label: 'M', x: 320, w: 34 },
    { id: 'RSHFT', label: 'SHIFT', x: 358, w: 82 },
  ];

  const keyRow5 = [
    { id: 'CTRL', label: crouchKey, x: 16, w: 52 },
    { id: 'ALT', label: 'ALT', x: 72, w: 42 },
    { id: 'SPACE', label: jumpKey, x: 118, w: 204 },
    { id: 'RALT', label: 'ALT', x: 326, w: 46 },
    { id: 'RCTRL', label: 'CTRL', x: 376, w: 64 },
  ];

  const renderKeyRow = (row: Array<{ id: string; label: string; x: number; w: number }>, y: number) =>
    row.map((k) => {
      const style = getKeyFill(k.id);
      const bound = Boolean(keyBindings[k.id]);
      return (
        <g
          key={k.id}
          transform={`translate(${k.x}, ${y})`}
          onMouseEnter={() => bound && setHoveredId(k.id)}
          onMouseLeave={() => setHoveredId(null)}
          onClick={() => bound && setHoveredId((prev) => (prev === k.id ? null : k.id))}
          style={{ cursor: bound ? 'pointer' : 'default' }}
        >
          <rect
            width={k.w}
            height={30}
            rx={4}
            fill={style.fill}
            stroke={style.stroke}
            strokeWidth={hoveredId === k.id ? 2 : 1.2}
          />
          <text
            x={k.w / 2}
            y={18.5}
            textAnchor="middle"
            fill={style.text}
            fontSize={k.label.length > 4 ? 8 : 10}
            fontWeight="700"
            fontFamily="monospace"
          >
            {k.label}
          </text>
        </g>
      );
    });

  const lmbStyle = getKeyFill('LMB');
  const rmbStyle = getKeyFill('RMB');
  const wheelStyle = getKeyFill('WHEEL');

  return (
    <div className="space-y-3" data-testid="pc-hardware-diagram">
      {/* Interactive Category Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 'movement', 'combat', 'tactical'] as ControlCategoryFilter[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setFilter(cat);
                setHoveredId(null);
              }}
              className={`min-h-[34px] px-2.5 py-1 rounded border font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                filter === cat
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:text-white'
              }`}
            >
              {cat === 'all' ? 'ALL CONTROLS' : cat}
            </button>
          ))}
        </div>
        <div className="font-mono text-[10px] text-slate-300">
          {activeDetails ? (
            <span className="text-amber-300 font-bold">
              [{activeDetails.label}] → {activeDetails.action}
            </span>
          ) : (
            <span>Hover or tap any highlighted key or mouse button</span>
          )}
        </div>
      </div>

      {/* Recognizable Physical Keyboard + Sculpted Gaming Mouse SVG */}
      <div className="w-full overflow-x-auto rounded-lg border border-slate-800 bg-[#070b14] p-2 sm:p-3">
        <svg
          viewBox="0 0 680 265"
          className={`w-full h-auto ${compact ? 'max-h-[210px]' : 'max-h-[290px]'}`}
          role="img"
          aria-label="PC Keyboard and Mouse Tactical Controls Diagram"
        >
          {/* Keyboard Chassis */}
          <rect x={6} y={42} width={446} height={192} rx={10} fill="#0b1220" stroke="#334155" strokeWidth={1.6} />
          <rect x={12} y={48} width={434} height={180} rx={7} fill="#050912" stroke="#1e293b" strokeWidth={1} />

          {/* Keyboard Rows */}
          {renderKeyRow(keyRow1, 56)}
          {renderKeyRow(keyRow2, 90)}
          {renderKeyRow(keyRow3, 124)}
          {renderKeyRow(keyRow4, 158)}
          {renderKeyRow(keyRow5, 192)}

          {/* Directional Callout Arrows (Keyboard) */}
          <line x1={125} y1={90} x2={125} y2={20} stroke="#22d3ee" strokeWidth={1.3} strokeDasharray="3 2" />
          <circle cx={125} cy={90} r={3} fill="#22d3ee" />
          <text x={125} y={14} textAnchor="middle" fill="#67e8f9" fontSize={10} fontFamily="monospace" fontWeight="700">
            MOVEMENT ({moveFwd}/{moveLeft}/{moveBack}/{moveRight})
          </text>

          <line x1={201} y1={90} x2={278} y2={20} stroke="#facc15" strokeWidth={1.3} strokeDasharray="3 2" />
          <circle cx={201} cy={90} r={3} fill="#facc15" />
          <text x={320} y={14} textAnchor="middle" fill="#fde047" fontSize={10} fontFamily="monospace" fontWeight="700">
            RELOAD [{reloadKey}] · INSPECT [{inspectKey}]
          </text>

          <line x1={220} y1={222} x2={220} y2={252} stroke="#22d3ee" strokeWidth={1.3} strokeDasharray="3 2" />
          <text x={220} y={261} textAnchor="middle" fill="#67e8f9" fontSize={10} fontFamily="monospace" fontWeight="700">
            JUMP [{jumpKey}] · SLIDE [{slideKey}] · SPRINT [{sprintKey}] · CROUCH [{crouchKey}]
          </text>

          {/* Sculpted Gaming Mouse Chassis */}
          <g transform="translate(492, 54)">
            {/* Outer Body */}
            <path
              d="M 22 22 C 22 4, 118 4, 118 22 L 122 126 C 122 162, 100 180, 70 180 C 40 180, 18 162, 18 126 Z"
              fill="#0b1220"
              stroke="#334155"
              strokeWidth={1.8}
            />
            {/* Left Mouse Button (LMB - Primary Fire) */}
            <path
              d="M 24 22 C 24 8, 67 6, 67 16 L 67 74 L 22 74 Z"
              fill={lmbStyle.fill}
              stroke={lmbStyle.stroke}
              strokeWidth={hoveredId === 'LMB' ? 2.2 : 1.4}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredId('LMB')}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => setHoveredId((prev) => (prev === 'LMB' ? null : 'LMB'))}
            />
            <text x={45} y={48} textAnchor="middle" fill={lmbStyle.text} fontSize={10} fontFamily="monospace" fontWeight="700">
              LMB
            </text>

            {/* Right Mouse Button (RMB - ADS) */}
            <path
              d="M 73 16 C 73 6, 116 8, 116 22 L 118 74 L 73 74 Z"
              fill={rmbStyle.fill}
              stroke={rmbStyle.stroke}
              strokeWidth={hoveredId === 'RMB' ? 2.2 : 1.4}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredId('RMB')}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => setHoveredId((prev) => (prev === 'RMB' ? null : 'RMB'))}
            />
            <text x={95} y={48} textAnchor="middle" fill={rmbStyle.text} fontSize={10} fontFamily="monospace" fontWeight="700">
              RMB
            </text>

            {/* Scroll Wheel */}
            <rect
              x={64}
              y={22}
              width={12}
              height={32}
              rx={5}
              fill={wheelStyle.fill}
              stroke={wheelStyle.stroke}
              strokeWidth={1.5}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoveredId('WHEEL')}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => setHoveredId((prev) => (prev === 'WHEEL' ? null : 'WHEEL'))}
            />

            {/* Palm Rest Emblem */}
            <circle cx={70} cy={126} r={14} fill="none" stroke="#1e293b" strokeWidth={1.4} />
            <text x={70} y={130} textAnchor="middle" fill="#64748b" fontSize={9} fontFamily="monospace" fontWeight="700">
              AIM
            </text>
          </g>

          {/* Mouse Callout Arrows */}
          <line x1={536} y1={72} x2={500} y2={20} stroke="#facc15" strokeWidth={1.3} strokeDasharray="3 2" />
          <text x={492} y={14} textAnchor="middle" fill="#fde047" fontSize={10} fontFamily="monospace" fontWeight="700">
            FIRE [LMB]
          </text>
          <line x1={588} y1={72} x2={624} y2={20} stroke="#facc15" strokeWidth={1.3} strokeDasharray="3 2" />
          <text x={626} y={14} textAnchor="middle" fill="#fde047" fontSize={10} fontFamily="monospace" fontWeight="700">
            ADS [RMB]
          </text>
          <text x={562} y={258} textAnchor="middle" fill="#94a3b8" fontSize={9.5} fontFamily="monospace">
            MOUSE LOOK · WHEEL SWITCH
          </text>
        </svg>
      </div>
    </div>
  );
};

export const ControllerHardwareDiagram: React.FC<{
  family: ControllerFamily;
  shortLabel: string;
  isControllerActive: boolean;
  compact?: boolean;
}> = ({ family, shortLabel, isControllerActive, compact = false }) => {
  const [hoveredPart, setHoveredPart] = useState<string | null>(null);

  const isPlayStation = family === 'playstation_dualsense' || family === 'playstation_dualshock';
  const isNintendo = family === 'nintendo';
  const isLumora = family === 'cosmic_byte_lumora';

  const face = isPlayStation
    ? { south: '✕', east: '○', west: '□', north: '△', lb: 'L1', rb: 'R1', lt: 'L2', rt: 'R2', l3: 'L3', r3: 'R3' }
    : isNintendo
    ? { south: 'B', east: 'A', west: 'Y', north: 'X', lb: 'L', rb: 'R', lt: 'ZL', rt: 'ZR', l3: 'L3', r3: 'R3' }
    : { south: 'A', east: 'B', west: 'X', north: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', l3: 'LS', r3: 'RS' };

  const partLabels: Record<string, string> = {
    LT: `${face.lt} — Aim Down Sights (ADS)`,
    RT: `${face.rt} — Primary Fire`,
    LB: `${face.lb} — Previous Weapon`,
    RB: `${face.rb} — Next Weapon`,
    LS: `${face.l3} / Left Stick — Move & Click to Sprint`,
    RS: `${face.r3} / Right Stick — Aim Look & Click Crouch`,
    DPAD: 'D-Pad — Quick Weapon Slots 1–4',
    SOUTH: `${face.south} — Jump / Vault`,
    EAST: `${face.east} — Crouch / Tactical Slide`,
    WEST: `${face.west} — Reload Weapon`,
    NORTH: `${face.north} — Switch / Inspect`,
    MENU: 'Start / Menu — Pause & Loadout',
  };

  const partStroke = (id: string, defaultColor: string) =>
    hoveredPart === id ? '#ffffff' : defaultColor;

  return (
    <div className="space-y-3" data-testid="controller-hardware-diagram">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono">
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded border font-bold uppercase ${
              isControllerActive
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                : 'bg-slate-800/90 border-slate-600 text-slate-300'
            }`}
          >
            {isControllerActive ? `CONNECTED: ${shortLabel}` : 'PREVIEW MODE · NO GAMEPAD CONNECTED'}
          </span>
          <span className="text-slate-400">
            Layout: {isPlayStation ? 'PlayStation' : isLumora ? 'Cosmic Byte Lumora' : isNintendo ? 'Nintendo' : 'Xbox / Standard XInput'}
          </span>
        </div>
        <div className="text-amber-300 font-bold">
          {hoveredPart ? partLabels[hoveredPart] : 'Hover or tap any stick, trigger, or face button'}
        </div>
      </div>

      <div className="w-full overflow-x-auto rounded-lg border border-slate-800 bg-[#070b14] p-2 sm:p-3">
        <svg
          viewBox="0 0 660 285"
          className={`w-full h-auto ${compact ? 'max-h-[215px]' : 'max-h-[295px]'}`}
          role="img"
          aria-label="Game Controller Tactical Layout Diagram"
        >
          {/* Triggers LT / RT */}
          <g
            onMouseEnter={() => setHoveredPart('LT')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => setHoveredPart('LT')}
            style={{ cursor: 'pointer' }}
          >
            <rect x={166} y={24} width={78} height={22} rx={6} fill="#3b2406" stroke={partStroke('LT', '#facc15')} strokeWidth={1.6} />
            <text x={205} y={39} textAnchor="middle" fill="#fef08a" fontSize={10} fontFamily="monospace" fontWeight="700">
              {face.lt} · ADS
            </text>
          </g>
          <g
            onMouseEnter={() => setHoveredPart('RT')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => setHoveredPart('RT')}
            style={{ cursor: 'pointer' }}
          >
            <rect x={416} y={24} width={78} height={22} rx={6} fill="#3b2406" stroke={partStroke('RT', '#facc15')} strokeWidth={1.6} />
            <text x={455} y={39} textAnchor="middle" fill="#fef08a" fontSize={10} fontFamily="monospace" fontWeight="700">
              {face.rt} · FIRE
            </text>
          </g>

          {/* Bumpers LB / RB */}
          <g
            onMouseEnter={() => setHoveredPart('LB')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => setHoveredPart('LB')}
            style={{ cursor: 'pointer' }}
          >
            <rect x={158} y={50} width={96} height={18} rx={7} fill="#083344" stroke={partStroke('LB', '#22d3ee')} strokeWidth={1.5} />
            <text x={206} y={63} textAnchor="middle" fill="#cffafe" fontSize={9.5} fontFamily="monospace" fontWeight="700">
              {face.lb} PREV
            </text>
          </g>
          <g
            onMouseEnter={() => setHoveredPart('RB')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => setHoveredPart('RB')}
            style={{ cursor: 'pointer' }}
          >
            <rect x={406} y={50} width={96} height={18} rx={7} fill="#083344" stroke={partStroke('RB', '#22d3ee')} strokeWidth={1.5} />
            <text x={454} y={63} textAnchor="middle" fill="#cffafe" fontSize={9.5} fontFamily="monospace" fontWeight="700">
              {face.rb} NEXT
            </text>
          </g>

          {/* Recognizable Sculpted Controller Body */}
          <path
            d="M 188 72 L 472 72 C 520 72, 548 112, 558 176 C 566 226, 540 258, 506 254 C 474 250, 452 212, 428 196 L 232 196 C 208 212, 186 250, 154 254 C 120 258, 94 226, 102 176 C 112 112, 140 72, 188 72 Z"
            fill="#0f172a"
            stroke="#475569"
            strokeWidth={2}
          />
          {/* Inner Grip Contour */}
          <path
            d="M 210 86 L 450 86 C 488 86, 514 114, 522 164 L 444 180 L 216 180 L 138 164 C 146 114, 172 86, 210 86 Z"
            fill="#090f1d"
            stroke="#1e293b"
            strokeWidth={1.2}
          />

          {/* Center Menu / Touchpad Area */}
          <g
            onMouseEnter={() => setHoveredPart('MENU')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => setHoveredPart('MENU')}
            style={{ cursor: 'pointer' }}
          >
            <rect x={286} y={92} width={88} height={34} rx={6} fill="#1e1b4b" stroke={partStroke('MENU', '#a855f7')} strokeWidth={1.4} />
            <text x={330} y={113} textAnchor="middle" fill="#e9d5ff" fontSize={9} fontFamily="monospace" fontWeight="700">
              PAUSE / MAP
            </text>
          </g>

          {/* Left Thumbstick (Move / Sprint) */}
          <g
            onMouseEnter={() => setHoveredPart('LS')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => setHoveredPart('LS')}
            style={{ cursor: 'pointer' }}
          >
            <circle cx={210} cy={128} r={25} fill="#082f49" stroke={partStroke('LS', '#22d3ee')} strokeWidth={2} />
            <circle cx={210} cy={128} r={14} fill="#0e7490" />
            <text x={210} y={132} textAnchor="middle" fill="#ffffff" fontSize={10} fontFamily="monospace" fontWeight="700">
              {face.l3}
            </text>
          </g>

          {/* D-Pad */}
          <g
            transform="translate(248, 154)"
            onMouseEnter={() => setHoveredPart('DPAD')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => setHoveredPart('DPAD')}
            style={{ cursor: 'pointer' }}
          >
            <rect x={14} y={0} width={14} height={42} rx={3} fill="#1e293b" stroke={partStroke('DPAD', '#64748b')} strokeWidth={1.3} />
            <rect x={0} y={14} width={42} height={14} rx={3} fill="#1e293b" stroke={partStroke('DPAD', '#64748b')} strokeWidth={1.3} />
          </g>

          {/* Right Thumbstick (Aim Look) */}
          <g
            onMouseEnter={() => setHoveredPart('RS')}
            onMouseLeave={() => setHoveredPart(null)}
            onClick={() => setHoveredPart('RS')}
            style={{ cursor: 'pointer' }}
          >
            <circle cx={392} cy={172} r={25} fill="#082f49" stroke={partStroke('RS', '#22d3ee')} strokeWidth={2} />
            <circle cx={392} cy={172} r={14} fill="#0e7490" />
            <text x={392} y={176} textAnchor="middle" fill="#ffffff" fontSize={10} fontFamily="monospace" fontWeight="700">
              {face.r3}
            </text>
          </g>

          {/* 4 Face Buttons */}
          {[
            { id: 'NORTH', cx: 454, cy: 102, label: face.north, color: '#a855f7' },
            { id: 'WEST', cx: 428, cy: 126, label: face.west, color: '#38bdf8' },
            { id: 'EAST', cx: 480, cy: 126, label: face.east, color: '#f43f5e' },
            { id: 'SOUTH', cx: 454, cy: 150, label: face.south, color: '#22c55e' },
          ].map((b) => (
            <g
              key={b.id}
              onMouseEnter={() => setHoveredPart(b.id)}
              onMouseLeave={() => setHoveredPart(null)}
              onClick={() => setHoveredPart(b.id)}
              style={{ cursor: 'pointer' }}
            >
              <circle cx={b.cx} cy={b.cy} r={13} fill="#111827" stroke={partStroke(b.id, b.color)} strokeWidth={1.8} />
              <text x={b.cx} y={b.cy + 4} textAnchor="middle" fill="#ffffff" fontSize={10} fontFamily="monospace" fontWeight="700">
                {b.label}
              </text>
            </g>
          ))}

          {/* Callout Leader Arrows */}
          <line x1={185} y1={128} x2={98} y2={128} stroke="#22d3ee" strokeWidth={1.3} strokeDasharray="3 2" />
          <text x={12} y={124} fill="#67e8f9" fontSize={10} fontFamily="monospace" fontWeight="700">MOVE / SPRINT</text>
          <text x={12} y={137} fill="#94a3b8" fontSize={8.5} fontFamily="monospace">Left Stick + Click</text>

          <line x1={494} y1={126} x2={562} y2={126} stroke="#f43f5e" strokeWidth={1.3} strokeDasharray="3 2" />
          <text x={566} y={118} fill="#fda4af" fontSize={9.5} fontFamily="monospace" fontWeight="700">{face.east} SLIDE / CROUCH</text>
          <text x={566} y={132} fill="#86efac" fontSize={9.5} fontFamily="monospace" fontWeight="700">{face.south} JUMP</text>
          <text x={566} y={146} fill="#7dd3fc" fontSize={9.5} fontFamily="monospace" fontWeight="700">{face.west} RELOAD</text>
          <text x={566} y={160} fill="#d8b4fe" fontSize={9.5} fontFamily="monospace" fontWeight="700">{face.north} INSPECT</text>

          <line x1={392} y1={197} x2={392} y2={252} stroke="#22d3ee" strokeWidth={1.3} strokeDasharray="3 2" />
          <text x={392} y={268} textAnchor="middle" fill="#67e8f9" fontSize={10} fontFamily="monospace" fontWeight="700">
            AIM LOOK ({face.r3})
          </text>
        </svg>
      </div>

      <p className="text-[10px] font-mono text-slate-400">
        Note: Browser Gamepad API supports standard sticks, triggers, bumpers, face buttons, and rumble where exposed by your OS driver. Native hardware gyro/adaptive triggers are only active if your browser exposes those sensors.
      </p>
    </div>
  );
};

export const MobileChassisDiagram: React.FC<{
  settings: GameSettings;
  compact?: boolean;
}> = ({ settings, compact = false }) => {
  const custom = settings.touch?.customLayout;
  const getPos = (
    key: keyof NonNullable<GameSettings['touch']['customLayout']>,
    fallbackX: number,
    fallbackY: number
  ) => {
    const slot = custom?.[key];
    if (slot && typeof slot.xPct === 'number' && typeof slot.yPct === 'number') {
      const normX = slot.xPct > 1 ? slot.xPct / 100 : slot.xPct;
      const normY = slot.yPct > 1 ? slot.yPct / 100 : slot.yPct;
      return {
        cx: 26 + Math.max(0.06, Math.min(0.94, normX)) * 508,
        cy: 22 + Math.max(0.1, Math.min(0.9, normY)) * 216,
      };
    }
    return { cx: 26 + fallbackX * 508, cy: 22 + fallbackY * 216 };
  };

  const joy = getPos('joystick', 0.14, 0.72);
  const fire = getPos('fire', 0.86, 0.68);
  const ads = getPos('ads', 0.75, 0.44);
  const jump = getPos('jump', 0.88, 0.36);
  const slide = getPos('slide', 0.74, 0.78);
  const reload = getPos('reload', 0.64, 0.68);

  return (
    <div className="space-y-2.5" data-testid="mobile-hardware-diagram">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-300">
        <span>Synced with your saved Mobile Touch HUD layout</span>
        <span className="text-cyan-300">Touch Look: Right Screen Drag · Auto-Sprint Ready</span>
      </div>
      <div className="w-full overflow-x-auto rounded-lg border border-slate-800 bg-[#070b14] p-2 sm:p-3">
        <svg
          viewBox="0 0 560 260"
          className={`w-full h-auto ${compact ? 'max-h-[205px]' : 'max-h-[275px]'}`}
          role="img"
          aria-label="Mobile Landscape Touch Controls Diagram"
        >
          {/* Landscape Phone Chassis */}
          <rect x={10} y={10} width={540} height={240} rx={26} fill="#0b1220" stroke="#475569" strokeWidth={2.2} />
          <rect x={24} y={20} width={512} height={220} rx={18} fill="#050912" stroke="#1e293b" strokeWidth={1.2} />
          {/* Camera Notch Indicator */}
          <rect x={16} y={96} width={4} height={68} rx={2} fill="#334155" />

          {/* Crosshair Center */}
          <line x1={270} y1={130} x2={290} y2={130} stroke="#22d3ee" strokeWidth={1.2} opacity={0.55} />
          <line x1={280} y1={120} x2={280} y2={140} stroke="#22d3ee" strokeWidth={1.2} opacity={0.55} />
          <text x={280} y={42} textAnchor="middle" fill="#64748b" fontSize={9.5} fontFamily="monospace">
            RIGHT HALF: DRAG TO AIM LOOK · TOP BAR: SCORE &amp; PAUSE
          </text>

          {/* Left Virtual Joystick */}
          <circle cx={joy.cx} cy={joy.cy} r={34} fill="#083344" fillOpacity={0.55} stroke="#22d3ee" strokeWidth={1.8} />
          <circle cx={joy.cx} cy={joy.cy} r={14} fill="#22d3ee" fillOpacity={0.85} />
          <text x={joy.cx} y={joy.cy + 48} textAnchor="middle" fill="#67e8f9" fontSize={9.5} fontFamily="monospace" fontWeight="700">
            MOVE / SPRINT
          </text>

          {/* Fire Button */}
          <circle cx={fire.cx} cy={fire.cy} r={26} fill="#7f1d1d" fillOpacity={0.8} stroke="#facc15" strokeWidth={2} />
          <text x={fire.cx} y={fire.cy + 4} textAnchor="middle" fill="#fef08a" fontSize={10} fontFamily="monospace" fontWeight="700">
            FIRE
          </text>

          {/* ADS */}
          <circle cx={ads.cx} cy={ads.cy} r={19} fill="#1e293b" stroke="#38bdf8" strokeWidth={1.6} />
          <text x={ads.cx} y={ads.cy + 3.5} textAnchor="middle" fill="#e0f2fe" fontSize={9} fontFamily="monospace" fontWeight="700">
            ADS
          </text>

          {/* Jump */}
          <circle cx={jump.cx} cy={jump.cy} r={18} fill="#064e3b" stroke="#34d399" strokeWidth={1.6} />
          <text x={jump.cx} y={jump.cy + 3.5} textAnchor="middle" fill="#d1fae5" fontSize={8.5} fontFamily="monospace" fontWeight="700">
            JUMP
          </text>

          {/* Slide / Crouch */}
          <circle cx={slide.cx} cy={slide.cy} r={18} fill="#3b0764" stroke="#c084fc" strokeWidth={1.6} />
          <text x={slide.cx} y={slide.cy + 3.5} textAnchor="middle" fill="#f3e8ff" fontSize={8.5} fontFamily="monospace" fontWeight="700">
            SLIDE
          </text>

          {/* Reload */}
          <circle cx={reload.cx} cy={reload.cy} r={17} fill="#1e293b" stroke="#f59e0b" strokeWidth={1.5} />
          <text x={reload.cx} y={reload.cy + 3.5} textAnchor="middle" fill="#fde68a" fontSize={8.5} fontFamily="monospace" fontWeight="700">
            RLD
          </text>
        </svg>
      </div>
    </div>
  );
};
