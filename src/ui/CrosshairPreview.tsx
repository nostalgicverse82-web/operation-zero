import React, { useState } from 'react';
import { ReticleAimState } from '../../shared/physics';
import {
  CROSSHAIR_PRESETS,
  CrosshairConfig,
  CrosshairPresetId,
  GameSettings,
} from '../core/SettingsManager';

interface CrosshairSvgProps {
  config: CrosshairConfig;
  dynamicOffsetPx?: number;
  dynamicOffset?: number;
  aimState?: ReticleAimState;
  aimHeadshot?: boolean;
  hitmarkerType?: 'none' | 'body' | 'headshot' | 'kill';
  sizePx?: number;
}

export const CrosshairSvg: React.FC<CrosshairSvgProps> = ({
  config,
  dynamicOffsetPx,
  dynamicOffset,
  aimState = 'normal',
  aimHeadshot = false,
  hitmarkerType = 'none',
  sizePx = 64,
}) => {
  const spreadPx = dynamicOffsetPx ?? dynamicOffset ?? 0;
  const center = sizePx / 2;

  const isTargetLock =
    aimState === 'target_acquired' && (config.targetAcquisitionFeedback ?? true);
  const isOutOfRange =
    aimState === 'out_of_range' && (config.rangeIndicatorFeedback ?? true);
  const isOccluded =
    aimState === 'occluded' && (config.occludedTargetIndicator ?? true);

  // Subtle tightening on target lock
  const lockTighten = isTargetLock ? -1.5 : isOutOfRange ? 1.5 : 0;
  const gap = Math.max(
    1,
    config.innerSpacing + (config.dynamicSpread ? spreadPx : 0) + lockTighten
  );
  const len = Math.max(0, config.lineLength);
  const thick = Math.max(0, config.lineThickness);
  const outThick = config.outline ? Math.max(0.5, config.outlineThickness) : 0;

  const activeColor = isTargetLock
    ? aimHeadshot && (config.headshotIndicatorEnabled ?? true)
      ? config.headshotColor || '#f59e0b'
      : config.targetAcquiredColor || '#ef4444'
    : isOutOfRange
    ? config.outOfRangeColor || '#94a3b8'
    : config.color;

  const activeOpacity = isOutOfRange ? Math.max(0.45, config.opacity * 0.72) : config.opacity;
  const showHitmarker =
    hitmarkerType !== 'none' && (config.hitmarkerEnabled ?? true);
  const isHeadshotHit =
    (hitmarkerType === 'headshot' || hitmarkerType === 'kill') &&
    (config.headshotIndicatorEnabled ?? true);

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox={`0 0 ${sizePx} ${sizePx}`}
      aria-hidden="true"
      data-aim-state={aimState}
      style={{ opacity: activeOpacity }}
    >
      {/* Outlines if enabled */}
      {config.outline && thick > 0 && len > 0 && (
        <g
          stroke="#020617"
          strokeOpacity={config.outlineOpacity}
          strokeWidth={thick + outThick * 2}
          strokeLinecap="square"
        >
          <line x1={center} y1={center - gap - len} x2={center} y2={center - gap} />
          <line x1={center} y1={center + gap} x2={center} y2={center + gap + len} />
          <line x1={center - gap - len} y1={center} x2={center - gap} y2={center} />
          <line x1={center + gap} y1={center} x2={center + gap + len} y2={center} />
        </g>
      )}

      {/* Primary Crosshair Arms */}
      {thick > 0 && len > 0 && (
        <g stroke={activeColor} strokeWidth={thick} strokeLinecap="square">
          <line x1={center} y1={center - gap - len} x2={center} y2={center - gap} />
          <line x1={center} y1={center + gap} x2={center} y2={center + gap + len} />
          <line x1={center - gap - len} y1={center} x2={center - gap} y2={center} />
          <line x1={center + gap} y1={center} x2={center + gap + len} y2={center} />
        </g>
      )}

      {/* STATE B: Target Acquired Corner Lock Brackets */}
      {isTargetLock && (
        <g
          stroke={activeColor}
          strokeWidth="1.5"
          fill="none"
          opacity="0.92"
        >
          <path
            d={`M ${center - gap - 4} ${center - gap - 1} L ${center - gap - 4} ${center - gap - 4} L ${center - gap - 1} ${center - gap - 4}`}
          />
          <path
            d={`M ${center + gap + 4} ${center - gap - 1} L ${center + gap + 4} ${center - gap - 4} L ${center + gap + 1} ${center - gap - 4}`}
          />
          <path
            d={`M ${center - gap - 4} ${center + gap + 1} L ${center - gap - 4} ${center + gap + 4} L ${center - gap - 1} ${center + gap + 4}`}
          />
          <path
            d={`M ${center + gap + 4} ${center + gap + 1} L ${center + gap + 4} ${center + gap + 4} L ${center + gap + 1} ${center + gap + 4}`}
          />
        </g>
      )}

      {/* STATE C: Out of Effective Range Warning Arc / Ticks */}
      {isOutOfRange && (
        <circle
          cx={center}
          cy={center}
          r={gap + Math.max(4, len * 0.6)}
          fill="none"
          stroke={activeColor}
          strokeWidth="1.2"
          strokeDasharray="3 3"
          opacity="0.75"
        />
      )}

      {/* STATE F: Occluded Target Subtle Cover Indicator (Never red lock!) */}
      {isOccluded && (
        <g stroke="#64748b" strokeWidth="1.5" opacity="0.75">
          <line x1={center - 5} y1={center + gap + len + 4} x2={center + 5} y2={center + gap + len + 4} />
        </g>
      )}

      {/* Center Dot */}
      {config.centerDot && config.centerDotSize > 0 && (
        <>
          {config.outline && (
            <circle
              cx={center}
              cy={center}
              r={config.centerDotSize + outThick}
              fill="#020617"
              fillOpacity={config.outlineOpacity}
            />
          )}
          <circle
            cx={center}
            cy={center}
            r={isTargetLock ? config.centerDotSize * 1.15 : config.centerDotSize}
            fill={activeColor}
          />
        </>
      )}

      {/* STATE D & E: Confirmed Hit & Headshot Indicator */}
      {showHitmarker && (
        <g
          stroke={
            hitmarkerType === 'kill'
              ? '#ef4444'
              : hitmarkerType === 'headshot'
              ? config.headshotColor || '#f59e0b'
              : '#f8fafc'
          }
          strokeWidth={isHeadshotHit ? '2.6' : '2.1'}
        >
          <line x1={center - 10} y1={center - 10} x2={center - 4} y2={center - 4} />
          <line x1={center + 10} y1={center - 10} x2={center + 4} y2={center - 4} />
          <line x1={center - 10} y1={center + 10} x2={center - 4} y2={center + 4} />
          <line x1={center + 10} y1={center + 10} x2={center + 4} y2={center + 4} />
          {isHeadshotHit && (
            <>
              <line x1={center - 13} y1={center - 13} x2={center - 8} y2={center - 8} />
              <line x1={center + 13} y1={center - 13} x2={center + 8} y2={center - 8} />
              <line x1={center - 13} y1={center + 13} x2={center - 8} y2={center + 8} />
              <line x1={center + 13} y1={center + 13} x2={center + 8} y2={center + 8} />
            </>
          )}
        </g>
      )}
    </svg>
  );
};

interface CrosshairEditorPanelProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
}

const COLOR_SWATCHES = [
  { name: 'Cyan', hex: '#06b6d4' },
  { name: 'White', hex: '#f8fafc' },
  { name: 'Green', hex: '#22c55e' },
  { name: 'Yellow', hex: '#facc15' },
  { name: 'Magenta', hex: '#ec4899' },
  { name: 'Red', hex: '#ef4444' },
];

export const CrosshairEditorPanel: React.FC<CrosshairEditorPanelProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const [simSpread, setSimSpread] = useState(0);
  const [previewAimState, setPreviewAimState] = useState<ReticleAimState>('normal');
  const [previewHeadshot, setPreviewHeadshot] = useState(false);
  const [previewHit, setPreviewHit] = useState<'none' | 'body' | 'headshot' | 'kill'>('none');
  const [importText, setImportText] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const ch = settings.crosshair;

  const updateCrosshair = (partial: Partial<CrosshairConfig>) => {
    const nextCh: CrosshairConfig = {
      ...ch,
      ...partial,
      preset: partial.preset ?? 'custom',
    };
    onUpdateSettings({
      ...settings,
      crosshairColor: nextCh.color,
      crosshairSize: nextCh.lineLength,
      crosshair: nextCh,
    });
  };

  const applyPreset = (presetId: Exclude<CrosshairPresetId, 'custom'>) => {
    const p = CROSSHAIR_PRESETS[presetId];
    onUpdateSettings({
      ...settings,
      crosshairColor: p.color,
      crosshairSize: p.lineLength,
      crosshair: {
        preset: presetId,
        ...p,
      },
    });
    setStatusMsg(`Applied ${presetId.toUpperCase()} crosshair preset.`);
  };

  const handleExport = () => {
    const encoded = JSON.stringify(ch);
    setImportText(encoded);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(encoded).catch(() => {});
    }
    setStatusMsg('Crosshair configuration exported to text box & clipboard.');
  };

  const handleImport = () => {
    try {
      const parsed = JSON.parse(importText) as Partial<CrosshairConfig>;
      if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
      updateCrosshair({
        preset: 'custom',
        color:
          typeof parsed.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(parsed.color)
            ? parsed.color
            : ch.color,
        targetAcquiredColor:
          typeof parsed.targetAcquiredColor === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(parsed.targetAcquiredColor)
            ? parsed.targetAcquiredColor
            : ch.targetAcquiredColor,
        headshotColor:
          typeof parsed.headshotColor === 'string' &&
          /^#[0-9a-fA-F]{6}$/.test(parsed.headshotColor)
            ? parsed.headshotColor
            : ch.headshotColor,
        opacity: Math.max(0.1, Math.min(1, Number(parsed.opacity) || ch.opacity)),
        centerDot: Boolean(parsed.centerDot),
        centerDotSize: Math.max(0.5, Math.min(8, Number(parsed.centerDotSize) || 1.5)),
        dynamicSpread: Boolean(parsed.dynamicSpread),
        targetAcquisitionFeedback:
          parsed.targetAcquisitionFeedback ?? ch.targetAcquisitionFeedback,
        rangeIndicatorFeedback:
          parsed.rangeIndicatorFeedback ?? ch.rangeIndicatorFeedback,
        occludedTargetIndicator:
          parsed.occludedTargetIndicator ?? ch.occludedTargetIndicator,
        targetHighlight: parsed.targetHighlight ?? ch.targetHighlight,
        hitmarkerEnabled: parsed.hitmarkerEnabled ?? ch.hitmarkerEnabled,
        headshotIndicatorEnabled:
          parsed.headshotIndicatorEnabled ?? ch.headshotIndicatorEnabled,
        outline: Boolean(parsed.outline),
        outlineThickness: Math.max(0.5, Math.min(4, Number(parsed.outlineThickness) || 1)),
        outlineOpacity: Math.max(0.1, Math.min(1, Number(parsed.outlineOpacity) || 0.8)),
        lineThickness: Math.max(0, Math.min(8, Number(parsed.lineThickness) ?? 2)),
        lineLength: Math.max(0, Math.min(24, Number(parsed.lineLength) ?? 8)),
        innerSpacing: Math.max(0, Math.min(20, Number(parsed.innerSpacing) ?? 4)),
      });
      setStatusMsg('Imported custom crosshair configuration.');
    } catch {
      setStatusMsg('Invalid crosshair configuration string.');
    }
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Top Row: Live Reticle Preview Grid + Presets */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-5 flex flex-col items-center justify-center p-4 rounded border border-slate-800 bg-[#070b12] relative overflow-hidden">
          <div
            className="absolute inset-0 opacity-25 pointer-events-none"
            style={{
              backgroundImage:
                'linear-gradient(to right, #1e293b 1px, transparent 1px), linear-gradient(to bottom, #1e293b 1px, transparent 1px)',
              backgroundSize: '16px 16px',
            }}
          />
          <span className="text-[10px] font-mono text-slate-400 mb-1 z-10">
            LIVE RETICLE PREVIEW ({ch.preset.toUpperCase()} · {previewAimState.toUpperCase()})
          </span>
          <div className="my-2 z-10 flex items-center justify-center">
            <CrosshairSvg
              config={ch}
              dynamicOffsetPx={simSpread}
              aimState={previewAimState}
              aimHeadshot={previewHeadshot}
              hitmarkerType={previewHit}
              sizePx={96}
            />
          </div>
          <div className="flex flex-wrap items-center justify-center gap-1.5 z-10 mt-1">
            <button
              type="button"
              onClick={() => {
                setPreviewAimState('normal');
                setPreviewHeadshot(false);
                setPreviewHit('none');
              }}
              className={`px-2 py-1 border rounded font-mono text-[10px] cursor-pointer ${
                previewAimState === 'normal' && previewHit === 'none'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              Normal
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewAimState('target_acquired');
                setPreviewHeadshot(false);
                setPreviewHit('none');
              }}
              className={`px-2 py-1 border rounded font-mono text-[10px] cursor-pointer ${
                previewAimState === 'target_acquired' && !previewHeadshot
                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              Target Lock
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewAimState('target_acquired');
                setPreviewHeadshot(true);
                setPreviewHit('headshot');
              }}
              className={`px-2 py-1 border rounded font-mono text-[10px] cursor-pointer ${
                previewHeadshot
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              Headshot
            </button>
            <button
              type="button"
              onClick={() => {
                setPreviewAimState('out_of_range');
                setPreviewHeadshot(false);
                setPreviewHit('none');
              }}
              className={`px-2 py-1 border rounded font-mono text-[10px] cursor-pointer ${
                previewAimState === 'out_of_range'
                  ? 'bg-slate-700 border-slate-400 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300'
              }`}
            >
              Out of Range
            </button>
            <button
              type="button"
              onMouseDown={() => setSimSpread(8)}
              onMouseUp={() => setSimSpread(0)}
              onMouseLeave={() => setSimSpread(0)}
              className="px-2 py-1 bg-slate-900 hover:bg-slate-800 border border-slate-700 rounded font-mono text-[10px] text-cyan-300 cursor-pointer"
            >
              Bloom
            </button>
          </div>
        </div>

        {/* Presets & Color Swatches */}
        <div className="md:col-span-7 space-y-3">
          <div>
            <span className="font-mono text-cyan-400 block mb-1.5">TACTICAL RETICLE PRESETS</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['precision', 'Precision'],
                  ['minimal', 'Minimal'],
                  ['classic', 'Classic'],
                  ['compact', 'Compact'],
                  ['high_visibility', 'High Vis'],
                  ['dot_only', 'Dot Only'],
                ] as Array<[Exclude<CrosshairPresetId, 'custom'>, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyPreset(id)}
                  className={`px-2.5 py-1.5 rounded border font-mono text-left transition-colors cursor-pointer ${
                    ch.preset === id
                      ? 'bg-cyan-500/20 border-cyan-400 text-white font-semibold'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="font-mono text-cyan-400 block mb-1.5">DEFAULT RETICLE COLOR &amp; HEX</span>
            <div className="flex flex-wrap items-center gap-2">
              {COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  onClick={() => updateCrosshair({ color: sw.hex })}
                  className={`px-2.5 py-1 rounded border font-mono flex items-center gap-1.5 cursor-pointer ${
                    ch.color.toLowerCase() === sw.hex.toLowerCase()
                      ? 'border-white bg-slate-800 text-white'
                      : 'border-slate-800 bg-slate-900 text-slate-300'
                  }`}
                >
                  <span
                    className="w-3 h-3 rounded-sm inline-block"
                    style={{ backgroundColor: sw.hex }}
                  />
                  <span>{sw.name}</span>
                </button>
              ))}
              <label htmlFor="crosshair-hex-input" className="sr-only">
                Crosshair HEX Color
              </label>
              <input
                id="crosshair-hex-input"
                type="text"
                maxLength={7}
                value={ch.color}
                onChange={(e) => updateCrosshair({ color: e.target.value })}
                className="w-24 px-2 py-1 bg-slate-950 border border-slate-700 rounded font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div>
              <label htmlFor="target-lock-color" className="font-mono text-rose-400 block mb-1">
                TARGET-ACQUIRED COLOR
              </label>
              <input
                id="target-lock-color"
                type="text"
                maxLength={7}
                value={ch.targetAcquiredColor || '#ef4444'}
                onChange={(e) => updateCrosshair({ targetAcquiredColor: e.target.value })}
                className="w-full px-2 py-1 bg-slate-950 border border-slate-700 rounded font-mono text-white"
              />
            </div>
            <div>
              <label htmlFor="headshot-lock-color" className="font-mono text-amber-400 block mb-1">
                HEADSHOT INDICATOR COLOR
              </label>
              <input
                id="headshot-lock-color"
                type="text"
                maxLength={7}
                value={ch.headshotColor || '#f59e0b'}
                onChange={(e) => updateCrosshair({ headshotColor: e.target.value })}
                className="w-full px-2 py-1 bg-slate-950 border border-slate-700 rounded font-mono text-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Sliders & Toggles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
        <div className="space-y-2.5">
          <div>
            <label htmlFor="ch-length" className="flex justify-between text-slate-300">
              <span>Line Length</span>
              <span className="font-mono tabular-nums">{ch.lineLength}px</span>
            </label>
            <input
              id="ch-length"
              type="range"
              min={0}
              max={22}
              step={1}
              value={ch.lineLength}
              onChange={(e) => updateCrosshair({ lineLength: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="ch-thickness" className="flex justify-between text-slate-300">
              <span>Line Thickness</span>
              <span className="font-mono tabular-nums">{ch.lineThickness}px</span>
            </label>
            <input
              id="ch-thickness"
              type="range"
              min={0}
              max={6}
              step={0.5}
              value={ch.lineThickness}
              onChange={(e) => updateCrosshair({ lineThickness: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="ch-gap" className="flex justify-between text-slate-300">
              <span>Inner Gap / Spacing</span>
              <span className="font-mono tabular-nums">{ch.innerSpacing}px</span>
            </label>
            <input
              id="ch-gap"
              type="range"
              min={0}
              max={16}
              step={1}
              value={ch.innerSpacing}
              onChange={(e) => updateCrosshair({ innerSpacing: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="ch-opacity" className="flex justify-between text-slate-300">
              <span>Reticle Opacity</span>
              <span className="font-mono tabular-nums">{Math.round(ch.opacity * 100)}%</span>
            </label>
            <input
              id="ch-opacity"
              type="range"
              min={0.2}
              max={1.0}
              step={0.05}
              value={ch.opacity}
              onChange={(e) => updateCrosshair({ opacity: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>
        </div>

        <div className="space-y-2.5">
          <div>
            <label htmlFor="ch-dot-size" className="flex justify-between text-slate-300">
              <span>Center Dot Size</span>
              <span className="font-mono tabular-nums">{ch.centerDotSize}px</span>
            </label>
            <input
              id="ch-dot-size"
              type="range"
              min={0.5}
              max={6}
              step={0.5}
              value={ch.centerDotSize}
              onChange={(e) => updateCrosshair({ centerDotSize: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <label htmlFor="ch-outline-thick" className="flex justify-between text-slate-300">
              <span>Outline Thickness</span>
              <span className="font-mono tabular-nums">{ch.outlineThickness}px</span>
            </label>
            <input
              id="ch-outline-thick"
              type="range"
              min={0.5}
              max={3}
              step={0.5}
              value={ch.outlineThickness}
              onChange={(e) => updateCrosshair({ outlineThickness: Number(e.target.value) })}
              className="w-full accent-cyan-400"
            />
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ch.centerDot}
                onChange={(e) => updateCrosshair({ centerDot: e.target.checked })}
              />
              <span>Show Center Dot</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ch.outline}
                onChange={(e) => updateCrosshair({ outline: e.target.checked })}
              />
              <span>High-Contrast Dark Outline</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ch.dynamicSpread}
                onChange={(e) => updateCrosshair({ dynamicSpread: e.target.checked })}
              />
              <span>Dynamic Spread (Movement, Jump &amp; Recoil Bloom)</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ch.targetAcquisitionFeedback ?? true}
                onChange={(e) =>
                  updateCrosshair({ targetAcquisitionFeedback: e.target.checked })
                }
              />
              <span>Target-Acquisition Reticle Lock (In-Range Enemy Detection)</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ch.rangeIndicatorFeedback ?? true}
                onChange={(e) =>
                  updateCrosshair({ rangeIndicatorFeedback: e.target.checked })
                }
              />
              <span>Range-Indicator Feedback (Out-of-Effective-Range Warning)</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ch.targetHighlight ?? true}
                onChange={(e) => updateCrosshair({ targetHighlight: e.target.checked })}
              />
              <span>Subtle Enemy Rim Highlight When Target Acquired</span>
            </label>

            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ch.hitmarkerEnabled ?? true}
                onChange={(e) => updateCrosshair({ hitmarkerEnabled: e.target.checked })}
              />
              <span>Show Hitmarkers &amp; Headshot Chevrons</span>
            </label>
          </div>
        </div>
      </div>

      {/* Export / Import Config */}
      <div className="pt-3 border-t border-slate-800 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            aria-label="Crosshair Import/Export JSON"
            placeholder="Paste exported crosshair JSON string here..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            className="flex-1 min-w-[200px] px-2.5 py-1.5 bg-slate-950 border border-slate-700 rounded font-mono text-white"
          />
          <button
            type="button"
            onClick={handleExport}
            className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded font-mono text-cyan-300 cursor-pointer"
          >
            Export Config
          </button>
          <button
            type="button"
            onClick={handleImport}
            className="px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-semibold rounded cursor-pointer"
          >
            Import Config
          </button>
        </div>
        {statusMsg && <div className="text-[11px] font-mono text-emerald-400">{statusMsg}</div>}
      </div>
    </div>
  );
};
