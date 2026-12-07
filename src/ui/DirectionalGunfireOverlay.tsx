import React from 'react';
import { type DirectionalGunfireArc } from '../world/TacticalRadarMath';

export interface DirectionalGunfireOverlayProps {
  arcs: DirectionalGunfireArc[];
}

function describeArcPath(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number
): string {
  // 0 deg = top (12 o'clock), +90 deg = right (3 o'clock)
  const toRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + radius * Math.cos(toRad(startDeg));
  const y1 = cy + radius * Math.sin(toRad(startDeg));
  const x2 = cx + radius * Math.cos(toRad(endDeg));
  const y2 = cy + radius * Math.sin(toRad(endDeg));
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

/**
 * Subtle, semi-transparent soft-red curved semicircle directional gunfire indicator.
 * - Differentiates nearby_gunfire, incoming_fire, near_miss, and damage_hit via soft opacity & thickness.
 * - Strictly pointer-events-none so it never blocks mouse look or mobile touch controls.
 */
export const DirectionalGunfireOverlay: React.FC<DirectionalGunfireOverlayProps> = ({
  arcs,
}) => {
  if (!arcs || arcs.length === 0) return null;

  return (
    <div
      data-testid="hud-directional-gunfire-overlay"
      className="fixed inset-0 pointer-events-none z-20 flex items-center justify-center overflow-hidden"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 200 200"
        className="w-[min(84vw,84vh,520px)] h-[min(84vw,84vh,520px)] overflow-visible"
      >
        <defs>
          <filter id="oz-soft-red-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="2.4" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {arcs.map((arc) => {
          const halfSpan = arc.arcSpanDeg * 0.5;
          const startDeg = arc.relativeAngleDeg - halfSpan;
          const endDeg = arc.relativeAngleDeg + halfSpan;
          const isDamage = arc.tier === 'damage_hit';
          const isNearMiss = arc.tier === 'near_miss';
          const strokeWidth = isDamage ? 5.2 : isNearMiss ? 4.0 : arc.tier === 'incoming_fire' ? 3.2 : 2.4;
          const radius = isDamage ? 78 : 84;
          const color = isDamage
            ? `rgba(239, 68, 68, ${arc.alpha.toFixed(3)})`
            : isNearMiss
            ? `rgba(248, 113, 113, ${arc.alpha.toFixed(3)})`
            : `rgba(248, 113, 113, ${(arc.alpha * 0.92).toFixed(3)})`;

          return (
            <g
              key={arc.sectorKey}
              data-testid={`gunfire-arc-${arc.tier}`}
              filter="url(#oz-soft-red-glow)"
            >
              {/* Soft outer translucent semicircle halo */}
              <path
                d={describeArcPath(100, 100, radius + 2.5, startDeg - 4, endDeg + 4)}
                fill="none"
                stroke={`rgba(220, 38, 38, ${(arc.alpha * 0.34).toFixed(3)})`}
                strokeWidth={strokeWidth + 4.5}
                strokeLinecap="round"
              />
              {/* Main soft-red curved arc */}
              <path
                d={describeArcPath(100, 100, radius, startDeg, endDeg)}
                fill="none"
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
};
