import React, { useEffect, useState } from 'react';
import {
  AdaptiveGraphicsManager,
  type AdaptiveDiagnosticsSnapshot,
} from '../performance/AdaptiveGraphicsManager';

export interface DevPerformanceOverlayProps {
  visible: boolean;
  isDeveloperAccess: boolean;
  activeMapId: string;
  mapLoadDurationMs: number;
  fps: number;
  rttMs: number;
  packetLossPct: number;
}

const HISTORY_SAMPLES = 36;

/**
 * Developer-Only Live Performance Diagnostics Overlay.
 * Strictly gated behind server-verified `isDeveloperAccess` — never shown to guests
 * or standard players. Separates real rendering FPS/frame-time telemetry from
 * network latency/packet loss.
 */
export const DevPerformanceOverlay: React.FC<DevPerformanceOverlayProps> = ({
  visible,
  isDeveloperAccess,
  activeMapId,
  mapLoadDurationMs,
  fps,
  rttMs,
  packetLossPct,
}) => {
  const [diag, setDiag] = useState<AdaptiveDiagnosticsSnapshot>(() =>
    AdaptiveGraphicsManager.getDiagnosticsSnapshot()
  );
  const [frameHistory, setFrameHistory] = useState<number[]>(() =>
    Array.from({ length: HISTORY_SAMPLES }, () => 16.6)
  );

  useEffect(() => {
    if (!visible || !isDeveloperAccess) return;
    const refresh = () => {
      const snap = AdaptiveGraphicsManager.getDiagnosticsSnapshot();
      setDiag(snap);
      const ms =
        snap.metrics.avgFrameMs > 0
          ? snap.metrics.avgFrameMs
          : fps > 0
          ? 1000 / Math.max(1, fps)
          : 16.6;
      setFrameHistory((prev) => [...prev.slice(1), Math.min(50, Math.max(4, ms))]);
    };
    refresh();
    const timer = window.setInterval(refresh, 500);
    return () => window.clearInterval(timer);
  }, [visible, isDeveloperAccess, fps]);

  if (!visible || !isDeveloperAccess) return null;

  const avgMs = diag.metrics.avgFrameMs > 0 ? diag.metrics.avgFrameMs : fps > 0 ? 1000 / fps : 0;
  const p95Ms = diag.metrics.p95FrameMs > 0 ? diag.metrics.p95FrameMs : avgMs;
  const sparkWidth = 144;
  const sparkHeight = 28;
  const points = frameHistory
    .map((ms, idx) => {
      const x = (idx / Math.max(1, HISTORY_SAMPLES - 1)) * sparkWidth;
      const y = sparkHeight - Math.min(1, ms / 40) * sparkHeight;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <aside
      data-testid="dev-performance-overlay"
      className="fixed top-2 right-2 z-[65] pointer-events-none select-none w-[238px] rounded-lg border border-cyan-500/40 bg-[#050914]/88 backdrop-blur-md px-2.5 py-2 font-mono text-[10px] text-slate-200 shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-1 mb-1.5">
        <span className="text-cyan-300 font-bold tracking-wider uppercase">DEV PERF TELEMETRY</span>
        <span className="text-amber-300 font-bold">{diag.activeProfileId.toUpperCase()}</span>
      </div>

      {/* Render Performance vs Frame-Time Graph */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div>
          <div className="text-[9px] text-slate-400">RENDER FPS</div>
          <div
            className={`text-sm font-bold tabular-nums leading-tight ${
              fps >= 55 ? 'text-emerald-400' : fps >= 35 ? 'text-amber-300' : 'text-rose-400'
            }`}
          >
            {Math.round(fps)} <span className="text-[9px] text-slate-400">({avgMs.toFixed(1)}ms)</span>
          </div>
          <div className="text-[9px] text-slate-400 tabular-nums">P95: {p95Ms.toFixed(1)}ms</div>
        </div>
        <svg
          width={sparkWidth}
          height={sparkHeight}
          viewBox={`0 0 ${sparkWidth} ${sparkHeight}`}
          className="rounded bg-slate-950/90 border border-slate-800 shrink-0"
        >
          <line
            x1="0"
            y1={sparkHeight - (16.6 / 40) * sparkHeight}
            x2={sparkWidth}
            y2={sparkHeight - (16.6 / 40) * sparkHeight}
            stroke="rgba(16,185,129,0.35)"
            strokeDasharray="2 2"
            strokeWidth="1"
          />
          <polyline
            fill="none"
            stroke="#22d3ee"
            strokeWidth="1.4"
            points={points}
          />
        </svg>
      </div>

      {/* WebGL Scene Counters */}
      <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[9.5px] border-t border-slate-800 pt-1">
        <span className="text-slate-400">RES</span>
        <span className="text-right text-white tabular-nums">
          {diag.internalWidth}×{diag.internalHeight} ({diag.effectivePixelRatio.toFixed(2)}x)
        </span>
        <span className="text-slate-400">DRAWS / TRIS</span>
        <span className="text-right text-cyan-200 tabular-nums">
          {diag.drawCalls} / {(diag.triangles / 1000).toFixed(1)}k
        </span>
        <span className="text-slate-400">TEX / GEOM</span>
        <span className="text-right text-slate-200 tabular-nums">
          {diag.textures} / {diag.geometries}
        </span>
        <span className="text-slate-400">MAP / LOAD</span>
        <span className="text-right text-amber-200 truncate tabular-nums">
          {activeMapId} · {Math.round(mapLoadDurationMs)}ms
        </span>
        <span className="text-slate-400">THERMAL</span>
        <span className="text-right text-slate-200 truncate">{diag.thermalStateLabel}</span>
      </div>

      {/* Network Telemetry — Strictly Separated From Rendering FPS */}
      <div className="flex items-center justify-between border-t border-slate-800 mt-1 pt-1 text-[9.5px]">
        <span className="text-slate-400">NET RTT / LOSS</span>
        <span className="text-emerald-300 tabular-nums">
          {Math.round(rttMs)}ms · {packetLossPct.toFixed(1)}%
        </span>
      </div>
    </aside>
  );
};
