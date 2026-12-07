import React from 'react';
import { type ControllerFamily } from '../input/InputManager';

export interface ControllerDiagramProps {
  family: ControllerFamily;
  pressedButtons?: number[];
  leftStick?: { x: number; y: number };
  rightStick?: { x: number; y: number };
  leftTrigger?: number;
  rightTrigger?: number;
  leftInnerDeadzone?: number;
  rightInnerDeadzone?: number;
  compact?: boolean;
  className?: string;
}

const ACTIVE_CYAN = '#22d3ee';
const ACTIVE_AMBER = '#f59e0b';
const ACTIVE_EMERALD = '#34d399';
const ACTIVE_VIOLET = '#a855f7';

function clampUnit(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-1, Math.min(1, v));
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

const StickVisual: React.FC<{
  cx: number;
  cy: number;
  x: number;
  y: number;
  deadzone: number;
  pressed: boolean;
  label: string;
  ringAccent?: string;
}> = ({ cx, cy, x, y, deadzone, pressed, label, ringAccent = '#334155' }) => {
  const sx = clampUnit(x);
  const sy = clampUnit(y);
  const dzR = Math.max(2, Math.min(15, deadzone * 20));
  const active = pressed || Math.hypot(sx, sy) > Math.max(0.08, deadzone);

  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r={21}
        fill="#0b1120"
        stroke={active ? ACTIVE_CYAN : ringAccent}
        strokeWidth={active ? 2 : 1.5}
      />
      <circle
        cx={cx}
        cy={cy}
        r={dzR}
        fill="none"
        stroke="#06b6d4"
        strokeOpacity="0.45"
        strokeDasharray="2 2"
        strokeWidth="1"
      />
      <circle
        cx={cx + sx * 10.5}
        cy={cy + sy * 10.5}
        r={11.5}
        fill={pressed ? ACTIVE_CYAN : active ? '#0e7490' : '#1e293b'}
        stroke={active ? '#67e8f9' : '#475569'}
        strokeWidth="1.5"
      />
      <text
        x={cx + sx * 10.5}
        y={cy + sy * 10.5 + 3}
        textAnchor="middle"
        fontSize="6.5"
        fontWeight="800"
        fill={pressed ? '#020617' : '#cbd5e1'}
      >
        {label}
      </text>
    </g>
  );
};

const DpadVisual: React.FC<{
  cx: number;
  cy: number;
  isPressed: (idx: number) => boolean;
  styleVariant?: 'cross' | 'segmented' | 'faceted';
}> = ({ cx, cy, isPressed, styleVariant = 'cross' }) => {
  const up = isPressed(12);
  const down = isPressed(13);
  const left = isPressed(14);
  const right = isPressed(15);

  if (styleVariant === 'faceted') {
    return (
      <g>
        <circle cx={cx} cy={cy} r={20} fill="#0b1120" stroke="#334155" strokeWidth="1.3" />
        <polygon
          points={`${cx},${cy - 17} ${cx + 6},${cy - 5} ${cx - 6},${cy - 5}`}
          fill={up ? ACTIVE_CYAN : '#1e293b'}
          stroke="#475569"
          strokeWidth="1"
        />
        <polygon
          points={`${cx},${cy + 17} ${cx + 6},${cy + 5} ${cx - 6},${cy + 5}`}
          fill={down ? ACTIVE_CYAN : '#1e293b'}
          stroke="#475569"
          strokeWidth="1"
        />
        <polygon
          points={`${cx - 17},${cy} ${cx - 5},${cy - 6} ${cx - 5},${cy + 6}`}
          fill={left ? ACTIVE_CYAN : '#1e293b'}
          stroke="#475569"
          strokeWidth="1"
        />
        <polygon
          points={`${cx + 17},${cy} ${cx + 5},${cy - 6} ${cx + 5},${cy + 6}`}
          fill={right ? ACTIVE_CYAN : '#1e293b'}
          stroke="#475569"
          strokeWidth="1"
        />
        <circle cx={cx} cy={cy} r={4.5} fill="#0f172a" stroke="#475569" strokeWidth="1" />
      </g>
    );
  }

  return (
    <g>
      {styleVariant === 'segmented' && (
        <circle cx={cx} cy={cy} r={21} fill="#090d18" stroke="#1e293b" strokeWidth="1" />
      )}
      <rect
        x={cx - 5.5}
        y={cy - 17}
        width={11}
        height={13}
        rx={2.5}
        fill={up ? ACTIVE_CYAN : '#1e293b'}
        stroke="#475569"
        strokeWidth="1.1"
      />
      <rect
        x={cx - 5.5}
        y={cy + 4}
        width={11}
        height={13}
        rx={2.5}
        fill={down ? ACTIVE_CYAN : '#1e293b'}
        stroke="#475569"
        strokeWidth="1.1"
      />
      <rect
        x={cx - 17}
        y={cy - 5.5}
        width={13}
        height={11}
        rx={2.5}
        fill={left ? ACTIVE_CYAN : '#1e293b'}
        stroke="#475569"
        strokeWidth="1.1"
      />
      <rect
        x={cx + 4}
        y={cy - 5.5}
        width={13}
        height={11}
        rx={2.5}
        fill={right ? ACTIVE_CYAN : '#1e293b'}
        stroke="#475569"
        strokeWidth="1.1"
      />
      <rect x={cx - 5} y={cy - 5} width={10} height={10} rx={1.5} fill="#0f172a" />
    </g>
  );
};

const TriggersAndBumpers: React.FC<{
  lt: number;
  rt: number;
  lbPressed: boolean;
  rbPressed: boolean;
  ltLabel: string;
  rtLabel: string;
  lbLabel: string;
  rbLabel: string;
}> = ({ lt, rt, lbPressed, rbPressed, ltLabel, rtLabel, lbLabel, rbLabel }) => {
  const ltVal = clamp01(lt);
  const rtVal = clamp01(rt);
  return (
    <g>
      {/* Left Trigger Analog Bar */}
      <rect x={60} y={8} width={68} height={15} rx={6} fill="#0b1120" stroke="#334155" strokeWidth="1.2" />
      <rect x={60} y={8} width={Math.max(0, ltVal * 68)} height={15} rx={6} fill={ACTIVE_CYAN} opacity="0.88" />
      <text x={94} y={18.5} textAnchor="middle" fontSize="8" fontWeight="800" fill={ltVal > 0.35 ? '#020617' : '#cbd5e1'}>
        {ltLabel} {Math.round(ltVal * 100)}%
      </text>

      {/* Right Trigger Analog Bar */}
      <rect x={232} y={8} width={68} height={15} rx={6} fill="#0b1120" stroke="#334155" strokeWidth="1.2" />
      <rect x={232} y={8} width={Math.max(0, rtVal * 68)} height={15} rx={6} fill={ACTIVE_AMBER} opacity="0.9" />
      <text x={266} y={18.5} textAnchor="middle" fontSize="8" fontWeight="800" fill={rtVal > 0.35 ? '#020617' : '#cbd5e1'}>
        {rtLabel} {Math.round(rtVal * 100)}%
      </text>

      {/* Bumpers */}
      <rect
        x={58}
        y={27}
        width={68}
        height={13}
        rx={5.5}
        fill={lbPressed ? ACTIVE_CYAN : '#1e293b'}
        stroke={lbPressed ? '#67e8f9' : '#475569'}
        strokeWidth="1.2"
      />
      <text x={92} y={36.5} textAnchor="middle" fontSize="7.5" fontWeight="800" fill={lbPressed ? '#020617' : '#e2e8f0'}>
        {lbLabel}
      </text>

      <rect
        x={234}
        y={27}
        width={68}
        height={13}
        rx={5.5}
        fill={rbPressed ? ACTIVE_CYAN : '#1e293b'}
        stroke={rbPressed ? '#67e8f9' : '#475569'}
        strokeWidth="1.2"
      />
      <text x={268} y={36.5} textAnchor="middle" fontSize="7.5" fontWeight="800" fill={rbPressed ? '#020617' : '#e2e8f0'}>
        {rbLabel}
      </text>
    </g>
  );
};

const FaceButtonCluster: React.FC<{
  cx: number;
  cy: number;
  labels: { top: string; right: string; bottom: string; left: string };
  colors?: { top: string; right: string; bottom: string; left: string };
  isPressed: (idx: number) => boolean;
}> = ({ cx, cy, labels, colors, isPressed }) => {
  const buttons = [
    { idx: 3, x: cx, y: cy - 17, label: labels.top, ring: colors?.top || '#475569' },
    { idx: 1, x: cx + 17, y: cy, label: labels.right, ring: colors?.right || '#475569' },
    { idx: 0, x: cx, y: cy + 17, label: labels.bottom, ring: colors?.bottom || '#475569' },
    { idx: 2, x: cx - 17, y: cy, label: labels.left, ring: colors?.left || '#475569' },
  ];
  return (
    <g>
      {buttons.map((btn) => {
        const down = isPressed(btn.idx);
        return (
          <g key={btn.idx}>
            <circle
              cx={btn.x}
              cy={btn.y}
              r={10.5}
              fill={down ? ACTIVE_CYAN : '#151f32'}
              stroke={down ? '#a5f3fc' : btn.ring}
              strokeWidth={down ? 2 : 1.5}
            />
            <text
              x={btn.x}
              y={btn.y + 3.5}
              textAnchor="middle"
              fontSize="9"
              fontWeight="900"
              fill={down ? '#020617' : '#f1f5f9'}
            >
              {btn.label}
            </text>
          </g>
        );
      })}
    </g>
  );
};

export const ControllerDiagramSvg: React.FC<ControllerDiagramProps> = ({
  family,
  pressedButtons = [],
  leftStick = { x: 0, y: 0 },
  rightStick = { x: 0, y: 0 },
  leftTrigger = 0,
  rightTrigger = 0,
  leftInnerDeadzone = 0.1,
  rightInnerDeadzone = 0.1,
  compact = false,
  className = '',
}) => {
  const pressedSet = new Set(pressedButtons);
  const isPressed = (idx: number) => pressedSet.has(idx);

  // 1. PLAYSTATION DUALSENSE (Tapered two-tone futuristic shell, wide angled touchpad + lightbar, symmetrical lower sticks)
  if (family === 'playstation_dualsense') {
    return (
      <svg
        viewBox="0 0 360 205"
        className={`w-full h-auto select-none ${compact ? 'max-w-[140px]' : 'max-w-[440px]'} ${className}`}
        aria-label="PlayStation DualSense Controller Layout"
      >
        <TriggersAndBumpers
          lt={leftTrigger}
          rt={rightTrigger}
          lbPressed={isPressed(4)}
          rbPressed={isPressed(5)}
          ltLabel="L2"
          rtLabel="R2"
          lbLabel="L1"
          rbLabel="R1"
        />
        {/* DualSense Outer Two-Tone Wing Silhouette */}
        <path
          d="M 80 44 C 55 44, 38 66, 31 112 L 22 162 C 19 180, 32 192, 48 188 L 76 177 C 90 171, 102 152, 118 148 L 242 148 C 258 152, 270 171, 284 177 L 312 188 C 328 192, 341 180, 338 162 L 329 112 C 322 66, 305 44, 280 44 Z"
          fill="#161f30"
          stroke="#475569"
          strokeWidth="2.2"
        />
        {/* Inner black lower trim (DualSense signature contrast) */}
        <path
          d="M 105 130 L 255 130 L 242 148 L 118 148 Z"
          fill="#090d16"
          stroke="#1e293b"
          strokeWidth="1"
        />
        {/* Tapered Wide Touchpad + Cyan Lightbar Glow */}
        <polygon
          points="132,48 228,48 220,90 140,90"
          fill={isPressed(17) ? '#155e75' : '#0b1120'}
          stroke={isPressed(17) ? ACTIVE_CYAN : '#38bdf8'}
          strokeWidth="1.6"
        />
        <line x1={134} y1={52} x2={141} y2={87} stroke={ACTIVE_CYAN} strokeWidth="2" strokeOpacity="0.7" />
        <line x1={226} y1={52} x2={219} y2={87} stroke={ACTIVE_CYAN} strokeWidth="2" strokeOpacity="0.7" />
        <text x={180} y={72} textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#7dd3fc">
          TOUCHPAD
        </text>
        {/* Create & Options */}
        <rect
          x={116}
          y={53}
          width={8}
          height={15}
          rx={3}
          fill={isPressed(8) ? ACTIVE_CYAN : '#1e293b'}
          stroke="#64748b"
          strokeWidth="1"
        />
        <rect
          x={236}
          y={53}
          width={8}
          height={15}
          rx={3}
          fill={isPressed(9) ? ACTIVE_CYAN : '#1e293b'}
          stroke="#64748b"
          strokeWidth="1"
        />
        {/* PS Button & Mute Mic */}
        <circle
          cx={180}
          cy={110}
          r={8}
          fill={isPressed(16) ? ACTIVE_CYAN : '#0f172a'}
          stroke="#64748b"
          strokeWidth="1.4"
        />
        <text x={180} y={112.5} textAnchor="middle" fontSize="6.5" fontWeight="900" fill={isPressed(16) ? '#020617' : '#cbd5e1'}>
          PS
        </text>
        <rect x={173} y={124} width={14} height={4} rx={2} fill="#334155" />
        {/* D-Pad Upper Left */}
        <DpadVisual cx={88} cy={88} isPressed={isPressed} styleVariant="segmented" />
        {/* Face Buttons Upper Right (△ ○ ✕ □) */}
        <FaceButtonCluster
          cx={272}
          cy={88}
          labels={{ top: '△', right: '○', bottom: '✕', left: '□' }}
          colors={{ top: '#34d399', right: '#fb7185', bottom: '#38bdf8', left: '#e879f9' }}
          isPressed={isPressed}
        />
        {/* Symmetrical Lower Sticks */}
        <StickVisual cx={136} cy={126} x={leftStick.x} y={leftStick.y} deadzone={leftInnerDeadzone} pressed={isPressed(10)} label="L3" />
        <StickVisual cx={224} cy={126} x={rightStick.x} y={rightStick.y} deadzone={rightInnerDeadzone} pressed={isPressed(11)} label="R3" />
      </svg>
    );
  }

  // 2. PLAYSTATION DUALSHOCK 4 (Classic rounded shell, rectangular top-edge lightbar touchpad, Share/Options pills, symmetrical sticks)
  if (family === 'playstation_dualshock') {
    return (
      <svg
        viewBox="0 0 360 205"
        className={`w-full h-auto select-none ${compact ? 'max-w-[140px]' : 'max-w-[440px]'} ${className}`}
        aria-label="PlayStation DualShock 4 Controller Layout"
      >
        <TriggersAndBumpers
          lt={leftTrigger}
          rt={rightTrigger}
          lbPressed={isPressed(4)}
          rbPressed={isPressed(5)}
          ltLabel="L2"
          rtLabel="R2"
          lbLabel="L1"
          rbLabel="R1"
        />
        {/* Classic Rounded DualShock 4 Body */}
        <path
          d="M 88 46 C 58 46, 40 70, 34 114 C 28 156, 36 186, 58 186 C 78 186, 94 156, 114 146 L 246 146 C 266 156, 282 186, 302 186 C 324 186, 332 156, 326 114 C 320 70, 302 46, 272 46 Z"
          fill="#111827"
          stroke="#475569"
          strokeWidth="2.2"
        />
        {/* Classic Rectangular DS4 Touchpad + Top Lightbar */}
        <rect
          x={136}
          y={49}
          width={88}
          height={42}
          rx={5}
          fill={isPressed(17) ? '#155e75' : '#090d16'}
          stroke="#475569"
          strokeWidth="1.5"
        />
        <rect x={144} y={52} width={72} height={3.5} rx={1.5} fill="#38bdf8" opacity="0.85" />
        {/* Share & Options Pill Buttons */}
        <rect
          x={116}
          y={55}
          width={10}
          height={16}
          rx={5}
          fill={isPressed(8) ? ACTIVE_CYAN : '#1e293b'}
          stroke="#64748b"
          strokeWidth="1"
        />
        <text x={121} y={80} textAnchor="middle" fontSize="5.5" fill="#94a3b8">
          SHARE
        </text>
        <rect
          x={234}
          y={55}
          width={10}
          height={16}
          rx={5}
          fill={isPressed(9) ? ACTIVE_CYAN : '#1e293b'}
          stroke="#64748b"
          strokeWidth="1"
        />
        <text x={239} y={80} textAnchor="middle" fontSize="5.5" fill="#94a3b8">
          OPT
        </text>
        {/* Speaker Holes + Round PS Button */}
        <circle cx={172} cy={99} r={1.2} fill="#475569" />
        <circle cx={180} cy={99} r={1.2} fill="#475569" />
        <circle cx={188} cy={99} r={1.2} fill="#475569" />
        <circle
          cx={180}
          cy={119}
          r={8.5}
          fill={isPressed(16) ? ACTIVE_CYAN : '#0f172a'}
          stroke="#64748b"
          strokeWidth="1.4"
        />
        <text x={180} y={121.5} textAnchor="middle" fontSize="6.5" fontWeight="900" fill={isPressed(16) ? '#020617' : '#cbd5e1'}>
          PS
        </text>
        {/* D-Pad Upper Left & Face Upper Right */}
        <DpadVisual cx={88} cy={88} isPressed={isPressed} styleVariant="segmented" />
        <FaceButtonCluster
          cx={272}
          cy={88}
          labels={{ top: '△', right: '○', bottom: '✕', left: '□' }}
          colors={{ top: '#34d399', right: '#fb7185', bottom: '#38bdf8', left: '#e879f9' }}
          isPressed={isPressed}
        />
        {/* Symmetrical Lower Sticks */}
        <StickVisual cx={136} cy={126} x={leftStick.x} y={leftStick.y} deadzone={leftInnerDeadzone} pressed={isPressed(10)} label="L3" />
        <StickVisual cx={224} cy={126} x={rightStick.x} y={rightStick.y} deadzone={rightInnerDeadzone} pressed={isPressed(11)} label="R3" />
      </svg>
    );
  }

  // 3. NINTENDO SWITCH PRO CONTROLLER (Asymmetrical sticks, authentic B-bottom/A-right/Y-left/X-top, Minus/Plus/Capture/Home, L/R/ZL/ZR)
  if (family === 'nintendo') {
    return (
      <svg
        viewBox="0 0 360 205"
        className={`w-full h-auto select-none ${compact ? 'max-w-[140px]' : 'max-w-[440px]'} ${className}`}
        aria-label="Nintendo Switch Pro Controller Layout"
      >
        <TriggersAndBumpers
          lt={leftTrigger}
          rt={rightTrigger}
          lbPressed={isPressed(4)}
          rbPressed={isPressed(5)}
          ltLabel="ZL"
          rtLabel="ZR"
          lbLabel="L"
          rbLabel="R"
        />
        {/* Switch Pro Rounded Sculpted Body */}
        <path
          d="M 86 44 C 55 44, 38 66, 34 114 C 30 156, 42 184, 66 184 C 86 184, 102 156, 122 146 L 238 146 C 258 156, 274 184, 294 184 C 318 184, 330 156, 326 114 C 322 66, 305 44, 274 44 Z"
          fill="#161b26"
          stroke="#475569"
          strokeWidth="2.2"
        />
        {/* Center Minus / Plus / Capture / Home */}
        <circle cx={154} cy={66} r={6.5} fill={isPressed(8) ? ACTIVE_CYAN : '#1e293b'} stroke="#64748b" strokeWidth="1.2" />
        <text x={154} y={69} textAnchor="middle" fontSize="9" fontWeight="900" fill="#e2e8f0">
          −
        </text>
        <circle cx={206} cy={66} r={6.5} fill={isPressed(9) ? ACTIVE_CYAN : '#1e293b'} stroke="#64748b" strokeWidth="1.2" />
        <text x={206} y={69} textAnchor="middle" fontSize="9" fontWeight="900" fill="#e2e8f0">
          +
        </text>
        <rect x={156} y={82} width={11} height={11} rx={2} fill="#0f172a" stroke="#64748b" strokeWidth="1.1" />
        <circle cx={198} cy={87.5} r={6.5} fill={isPressed(16) ? ACTIVE_CYAN : '#0f172a'} stroke="#64748b" strokeWidth="1.2" />
        <text x={198} y={90} textAnchor="middle" fontSize="6" fontWeight="800" fill="#cbd5e1">
          H
        </text>
        {/* Asymmetrical Left Stick (Top-Left) + Cross D-Pad (Lower-Left) */}
        <StickVisual cx={94} cy={82} x={leftStick.x} y={leftStick.y} deadzone={leftInnerDeadzone} pressed={isPressed(10)} label="LS" />
        <DpadVisual cx={136} cy={126} isPressed={isPressed} styleVariant="cross" />
        {/* Nintendo Face Buttons: X top, A right, B bottom, Y left */}
        <FaceButtonCluster
          cx={268}
          cy={82}
          labels={{ top: 'X', right: 'A', bottom: 'B', left: 'Y' }}
          colors={{ top: '#94a3b8', right: '#fb7185', bottom: '#fbbf24', left: '#38bdf8' }}
          isPressed={isPressed}
        />
        <StickVisual cx={224} cy={126} x={rightStick.x} y={rightStick.y} deadzone={rightInnerDeadzone} pressed={isPressed(11)} label="RS" />
      </svg>
    );
  }

  // 4. COSMIC BYTE LUMORA (Cloak RGB-reveal geometric accents, Hall-Effect sticks, Turbo/Macro buttons, Rear ML/MR paddles & Mechanical Trigger Lock indicators)
  if (family === 'cosmic_byte_lumora') {
    return (
      <svg
        viewBox="0 0 360 222"
        className={`w-full h-auto select-none ${compact ? 'max-w-[140px]' : 'max-w-[440px]'} ${className}`}
        aria-label="Cosmic Byte Lumora Controller Layout"
      >
        <TriggersAndBumpers
          lt={leftTrigger}
          rt={rightTrigger}
          lbPressed={isPressed(4)}
          rbPressed={isPressed(5)}
          ltLabel="LT"
          rtLabel="RT"
          lbLabel="LB"
          rbLabel="RB"
        />
        {/* Angular Tactical Lumora Body Shell */}
        <path
          d="M 82 44 C 52 44, 34 66, 28 114 L 22 158 C 20 177, 34 190, 54 186 L 80 176 C 95 168, 108 150, 124 146 L 236 146 C 252 150, 265 168, 280 176 L 306 186 C 326 190, 340 177, 338 158 L 332 114 C 326 66, 308 44, 278 44 Z"
          fill="#0d1322"
          stroke="#38bdf8"
          strokeOpacity="0.6"
          strokeWidth="2"
        />
        {/* Cloak RGB-Reveal Hidden Geometric Shell Lines */}
        <path d="M 48 135 L 70 112 L 76 145 L 54 170" fill="none" stroke={ACTIVE_CYAN} strokeOpacity="0.32" strokeWidth="1.4" />
        <path d="M 312 135 L 290 112 L 284 145 L 306 170" fill="none" stroke={ACTIVE_VIOLET} strokeOpacity="0.38" strokeWidth="1.4" />
        <path d="M 145 50 L 180 46 L 215 50" fill="none" stroke={ACTIVE_CYAN} strokeOpacity="0.55" strokeWidth="1.8" />

        {/* Center Home, Select/Start, and Front TURBO / MACRO Buttons */}
        <circle
          cx={180}
          cy={68}
          r={10}
          fill={isPressed(16) ? ACTIVE_CYAN : '#090f1d'}
          stroke={ACTIVE_CYAN}
          strokeWidth="1.6"
        />
        <text x={180} y={71} textAnchor="middle" fontSize="6" fontWeight="900" fill={isPressed(16) ? '#020617' : '#67e8f9'}>
          CB
        </text>
        <circle cx={154} cy={83} r={6} fill={isPressed(8) ? ACTIVE_CYAN : '#1e293b'} stroke="#64748b" strokeWidth="1.1" />
        <text x={154} y={96} textAnchor="middle" fontSize="5" fontWeight="700" fill="#94a3b8">
          SEL
        </text>
        <circle cx={206} cy={83} r={6} fill={isPressed(9) ? ACTIVE_CYAN : '#1e293b'} stroke="#64748b" strokeWidth="1.1" />
        <text x={206} y={96} textAnchor="middle" fontSize="5" fontWeight="700" fill="#94a3b8">
          STR
        </text>
        {/* Front Turbo & Macro Micro-Buttons */}
        <rect x={158} y={104} width={18} height={9} rx={3} fill="#111827" stroke={ACTIVE_VIOLET} strokeOpacity="0.7" strokeWidth="1" />
        <text x={167} y={110.5} textAnchor="middle" fontSize="4.6" fontWeight="800" fill="#d8b4fe">
          TURBO
        </text>
        <rect x={184} y={104} width={18} height={9} rx={3} fill="#111827" stroke={ACTIVE_CYAN} strokeOpacity="0.7" strokeWidth="1" />
        <text x={193} y={110.5} textAnchor="middle" fontSize="4.6" fontWeight="800" fill="#67e8f9">
          MACRO
        </text>

        {/* 3.5mm Audio Jack Indicator */}
        <circle cx={180} cy={141} r={3} fill="#020617" stroke="#64748b" strokeWidth="1" />

        {/* Asymmetrical Hall-Effect Sticks (with glowing cyan sensor ring) */}
        <StickVisual cx={94} cy={84} x={leftStick.x} y={leftStick.y} deadzone={leftInnerDeadzone} pressed={isPressed(10)} label="L3" ringAccent="#06b6d4" />
        <DpadVisual cx={136} cy={126} isPressed={isPressed} styleVariant="faceted" />
        <FaceButtonCluster
          cx={268}
          cy={84}
          labels={{ top: 'Y', right: 'B', bottom: 'A', left: 'X' }}
          colors={{ top: '#fbbf24', right: '#fb7185', bottom: ACTIVE_EMERALD, left: '#38bdf8' }}
          isPressed={isPressed}
        />
        <StickVisual cx={224} cy={126} x={rightStick.x} y={rightStick.y} deadzone={rightInnerDeadzone} pressed={isPressed(11)} label="R3" ringAccent="#a855f7" />

        {/* Rear Hardware Callout Strip (ML/MR Paddles + Physical Mechanical Trigger Locks) */}
        {!compact && (
          <g>
            <rect x={44} y={196} width={272} height={21} rx={6} fill="#090e1a" stroke="#1e293b" strokeWidth="1.1" />
            <text x={54} y={209.5} fontSize="6.5" fontWeight="800" fill="#67e8f9">
              REAR:
            </text>
            <rect x={82} y={200} width={24} height={13} rx={3} fill="#151f32" stroke="#38bdf8" strokeOpacity="0.6" />
            <text x={94} y={209} textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#e2e8f0">
              ML
            </text>
            <rect x={110} y={200} width={24} height={13} rx={3} fill="#151f32" stroke="#38bdf8" strokeOpacity="0.6" />
            <text x={122} y={209} textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#e2e8f0">
              MR
            </text>
            <text x={144} y={209.5} fontSize="6.2" fontWeight="700" fill="#fbbf24">
              • PHYSICAL TRIGGER LOCKS (MECH) • HALL STICKS
            </text>
          </g>
        )}
      </svg>
    );
  }

  // 5. XBOX CONTROLLER (Asymmetrical sticks, Xbox faceted D-pad, colored ABXY, View/Menu/Share/Xbox)
  if (family === 'xbox') {
    return (
      <svg
        viewBox="0 0 360 205"
        className={`w-full h-auto select-none ${compact ? 'max-w-[140px]' : 'max-w-[440px]'} ${className}`}
        aria-label="Xbox Controller Layout"
      >
        <TriggersAndBumpers
          lt={leftTrigger}
          rt={rightTrigger}
          lbPressed={isPressed(4)}
          rbPressed={isPressed(5)}
          ltLabel="LT"
          rtLabel="RT"
          lbLabel="LB"
          rbLabel="RB"
        />
        {/* Ergonomic Xbox Series/One Silhouette */}
        <path
          d="M 86 44 C 54 44, 34 68, 28 116 C 23 158, 36 188, 60 185 C 82 182, 98 156, 120 146 L 240 146 C 262 156, 278 182, 300 185 C 324 188, 337 158, 332 116 C 326 68, 306 44, 274 44 Z"
          fill="#121826"
          stroke="#475569"
          strokeWidth="2.2"
        />
        {/* Xbox Guide Button, View, Menu, Share */}
        <circle
          cx={180}
          cy={68}
          r={11}
          fill={isPressed(16) ? ACTIVE_EMERALD : '#0f172a'}
          stroke={ACTIVE_EMERALD}
          strokeOpacity="0.65"
          strokeWidth="1.6"
        />
        <text x={180} y={71.5} textAnchor="middle" fontSize="8" fontWeight="900" fill={isPressed(16) ? '#020617' : '#86efac'}>
          X
        </text>
        <circle cx={154} cy={88} r={6.5} fill={isPressed(8) ? ACTIVE_CYAN : '#1e293b'} stroke="#64748b" strokeWidth="1.2" />
        <circle cx={206} cy={88} r={6.5} fill={isPressed(9) ? ACTIVE_CYAN : '#1e293b'} stroke="#64748b" strokeWidth="1.2" />
        <rect x={175} y={96} width={10} height={6} rx={2.5} fill="#1e293b" stroke="#64748b" strokeWidth="1" />
        {/* Asymmetrical Sticks + Faceted Xbox D-pad + Colored ABXY */}
        <StickVisual cx={94} cy={84} x={leftStick.x} y={leftStick.y} deadzone={leftInnerDeadzone} pressed={isPressed(10)} label="LS" />
        <DpadVisual cx={136} cy={126} isPressed={isPressed} styleVariant="faceted" />
        <FaceButtonCluster
          cx={268}
          cy={84}
          labels={{ top: 'Y', right: 'B', bottom: 'A', left: 'X' }}
          colors={{ top: '#facc15', right: '#f43f5e', bottom: '#22c55e', left: '#38bdf8' }}
          isPressed={isPressed}
        />
        <StickVisual cx={224} cy={126} x={rightStick.x} y={rightStick.y} deadzone={rightInnerDeadzone} pressed={isPressed(11)} label="RS" />
      </svg>
    );
  }

  // 6. GENERIC SYMMETRICAL OR ASYMMETRICAL GAMEPAD FALLBACK
  const isSymmetrical = family === 'generic_symmetrical';
  return (
    <svg
      viewBox="0 0 360 205"
      className={`w-full h-auto select-none ${compact ? 'max-w-[140px]' : 'max-w-[440px]'} ${className}`}
      aria-label="Generic Standard Game Controller Layout"
    >
      <TriggersAndBumpers
        lt={leftTrigger}
        rt={rightTrigger}
        lbPressed={isPressed(4)}
        rbPressed={isPressed(5)}
        ltLabel="L2/LT"
        rtLabel="R2/RT"
        lbLabel="L1/LB"
        rbLabel="R1/RB"
      />
      <path
        d="M 84 46 C 54 46, 36 68, 30 115 C 25 156, 38 184, 62 182 C 84 180, 100 155, 120 146 L 240 146 C 260 155, 276 180, 298 182 C 322 184, 335 156, 330 115 C 324 68, 306 46, 276 46 Z"
        fill="#111827"
        stroke="#475569"
        strokeWidth="2"
      />
      <rect x={150} y={76} width={16} height={8} rx={3} fill={isPressed(8) ? ACTIVE_CYAN : '#1e293b'} stroke="#64748b" />
      <rect x={194} y={76} width={16} height={8} rx={3} fill={isPressed(9) ? ACTIVE_CYAN : '#1e293b'} stroke="#64748b" />
      <circle cx={180} cy={104} r={7.5} fill={isPressed(16) ? ACTIVE_CYAN : '#0f172a'} stroke="#64748b" />
      {isSymmetrical ? (
        <>
          <DpadVisual cx={92} cy={84} isPressed={isPressed} styleVariant="cross" />
          <StickVisual cx={136} cy={126} x={leftStick.x} y={leftStick.y} deadzone={leftInnerDeadzone} pressed={isPressed(10)} label="L3" />
        </>
      ) : (
        <>
          <StickVisual cx={94} cy={84} x={leftStick.x} y={leftStick.y} deadzone={leftInnerDeadzone} pressed={isPressed(10)} label="L3" />
          <DpadVisual cx={136} cy={126} isPressed={isPressed} styleVariant="cross" />
        </>
      )}
      <FaceButtonCluster
        cx={268}
        cy={84}
        labels={{ top: 'Y', right: 'B', bottom: 'A', left: 'X' }}
        isPressed={isPressed}
      />
      <StickVisual cx={224} cy={126} x={rightStick.x} y={rightStick.y} deadzone={rightInnerDeadzone} pressed={isPressed(11)} label="R3" />
    </svg>
  );
};
