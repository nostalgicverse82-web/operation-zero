import React, { useMemo } from 'react';
import { Compass, ZoomIn } from 'lucide-react';
import { GameMode, type TeamId } from '../../shared/constants';
import { getMapById } from '../../shared/mapData';
import { type HardpointStatusPayload } from '../../shared/protocol';
import { type Vec3Like } from '../../shared/weapons';
import {
  computeRadarColliderFootprints,
  computeVisibleRadarBlips,
  projectWorldToRadar,
  RADAR_DEFAULT_RANGES_METERS,
  type RadarOrientationMode,
  type TacticalRadarActorInput,
} from '../world/TacticalRadarMath';

export interface TacticalMinimapProps {
  mapId?: string;
  mode: GameMode;
  localPlayerId: string;
  localTeam: TeamId;
  localPos: Vec3Like;
  localYaw: number;
  actors: TacticalRadarActorInput[];
  hardpoint: HardpointStatusPayload | null;
  nowMs: number;
  orientationMode: RadarOrientationMode;
  onToggleOrientation?: () => void;
  zoomIndex: number;
  onCycleZoom?: () => void;
  compactMobile?: boolean;
}

/**
 * Live Tactical Minimap (SVG):
 * - Renders real map geometry / building footprints from the active ArenaMapDefinition.
 * - Shows local player position, heading arrow, and subtle FOV cone.
 * - Shows teammates (Blue/Red team colors) and Hardpoint objective zones.
 * - Shows enemies ONLY when verified by direct Line-of-Sight or recent unsuppressed gunfire (anti-wallhack).
 * - Supports Player-Facing vs North-Up rotation and live zoom levels.
 */
export const TacticalMinimap: React.FC<TacticalMinimapProps> = ({
  mapId,
  mode,
  localPlayerId,
  localTeam,
  localPos,
  localYaw,
  actors,
  hardpoint,
  nowMs,
  orientationMode,
  onToggleOrientation,
  zoomIndex,
  onCycleZoom,
  compactMobile = false,
}) => {
  const safeZoomIdx =
    ((zoomIndex % RADAR_DEFAULT_RANGES_METERS.length) + RADAR_DEFAULT_RANGES_METERS.length) %
    RADAR_DEFAULT_RANGES_METERS.length;
  const rangeMeters = RADAR_DEFAULT_RANGES_METERS[safeZoomIdx];
  const mapDef = useMemo(() => getMapById(mapId), [mapId]);

  const footprints = useMemo(
    () =>
      computeRadarColliderFootprints(
        mapDef,
        localPos,
        localYaw,
        rangeMeters,
        orientationMode
      ),
    [mapDef, localPos.x, localPos.z, localYaw, rangeMeters, orientationMode]
  );

  const blips = useMemo(
    () =>
      computeVisibleRadarBlips({
        mode,
        map: mapDef,
        localPlayerId,
        localTeam,
        localPos,
        localYaw,
        rangeMeters,
        orientationMode,
        nowMs,
        actors,
      }),
    [mode, mapDef, localPlayerId, localTeam, localPos.x, localPos.y, localPos.z, localYaw, rangeMeters, orientationMode, nowMs, actors]
  );

  const objectiveProj = useMemo(() => {
    if (!hardpoint) return null;
    const p = projectWorldToRadar(
      hardpoint.x,
      hardpoint.z,
      localPos,
      localYaw,
      rangeMeters,
      orientationMode
    );
    const labelUpper = String(hardpoint.ownerLabel || '').toUpperCase();
    const ownerTeam: TeamId | 'neutral' =
      labelUpper.includes('BLUE') || labelUpper.includes('ALPHA')
        ? 'alpha'
        : labelUpper.includes('RED') || labelUpper.includes('OMEGA')
        ? 'omega'
        : 'neutral';
    return {
      ...p,
      radiusSvg: Math.max(4, Math.min(24, (hardpoint.radius / rangeMeters) * 48)),
      ownerTeam,
      contested: hardpoint.contested,
    };
  }, [hardpoint, localPos.x, localPos.z, localYaw, rangeMeters, orientationMode]);

  // North indicator position on the circular rim
  const northAngleRad = orientationMode === 'north_up' ? 0 : localYaw;
  const northX = 50 + Math.sin(northAngleRad) * 43;
  const northY = 50 - Math.cos(northAngleRad) * 43;

  // Local player arrow rotation: always points up in player_facing, rotates with yaw in north_up
  const playerArrowDeg =
    orientationMode === 'north_up' ? (-localYaw * 180) / Math.PI : 0;

  const sizeClass = compactMobile ? 'w-[76px] h-[76px]' : 'w-[122px] h-[122px]';
  const localColor = localTeam === 'omega' ? '#f87171' : '#38bdf8';

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <div
        data-testid="hud-radar-minimap"
        data-radar-mode={orientationMode}
        data-radar-range={rangeMeters}
        data-radar-blips={blips.length}
        className={`relative ${sizeClass} rounded-full bg-[#070b14]/92 border-2 border-[#16DDF0]/60 shadow-[0_0_22px_rgba(22,221,240,0.22)] overflow-hidden`}
      >
        <svg viewBox="0 0 100 100" className="w-full h-full block">
          <defs>
            <clipPath id="oz-minimap-clip">
              <circle cx="50" cy="50" r="48" />
            </clipPath>
          </defs>

          <g clipPath="url(#oz-minimap-clip)">
            {/* Subtle Range Rings & Axes */}
            <circle cx="50" cy="50" r="32" fill="none" stroke="rgba(22,221,240,0.16)" strokeWidth="0.7" />
            <circle cx="50" cy="50" r="16" fill="none" stroke="rgba(22,221,240,0.12)" strokeWidth="0.6" />
            <line x1="2" y1="50" x2="98" y2="50" stroke="rgba(22,221,240,0.12)" strokeWidth="0.5" />
            <line x1="50" y1="2" x2="50" y2="98" stroke="rgba(22,221,240,0.12)" strokeWidth="0.5" />

            {/* Live Arena Building / Wall Footprints */}
            {footprints.map((rect) => (
              <polygon
                key={rect.id}
                points={rect.points
                  .map((pt) => `${(50 + pt.x * 48).toFixed(1)},${(50 + pt.y * 48).toFixed(1)}`)
                  .join(' ')}
                fill={
                  rect.material === 'ramp'
                    ? 'rgba(56,189,248,0.18)'
                    : 'rgba(148,163,184,0.24)'
                }
                stroke="rgba(226,232,240,0.28)"
                strokeWidth="0.6"
              />
            ))}

            {/* Hardpoint Objective Zone */}
            {objectiveProj && (
              <g>
                <circle
                  cx={50 + objectiveProj.nx * 48}
                  cy={50 + objectiveProj.ny * 48}
                  r={objectiveProj.radiusSvg}
                  fill={
                    objectiveProj.contested
                      ? 'rgba(250,204,21,0.22)'
                      : objectiveProj.ownerTeam === 'alpha'
                      ? 'rgba(56,189,248,0.2)'
                      : objectiveProj.ownerTeam === 'omega'
                      ? 'rgba(248,113,113,0.2)'
                      : 'rgba(255,255,255,0.14)'
                  }
                  stroke={
                    objectiveProj.contested
                      ? '#facc15'
                      : objectiveProj.ownerTeam === 'alpha'
                      ? '#38bdf8'
                      : objectiveProj.ownerTeam === 'omega'
                      ? '#f87171'
                      : '#e2e8f0'
                  }
                  strokeWidth="1.2"
                />
              </g>
            )}

            {/* Local Player FOV Cone */}
            <g transform={`translate(50 50) rotate(${playerArrowDeg.toFixed(1)})`}>
              <path
                d="M 0 0 L -15 -28 A 32 32 0 0 1 15 -28 Z"
                fill="rgba(255,210,31,0.14)"
              />
            </g>

            {/* Live Teammate & Anti-Wallhack Enemy Blips */}
            {blips.map((b) => {
              const cx = 50 + b.nx * 48;
              const cy = 50 + b.ny * 48;
              if (b.kind === 'teammate') {
                const allyFill = b.team === 'alpha' ? '#38bdf8' : '#fb7185';
                return (
                  <g
                    key={b.id}
                    transform={`translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${b.headingDeg.toFixed(1)})`}
                  >
                    <polygon
                      points="0,-3.4 2.7,2.8 0,1.4 -2.7,2.8"
                      fill={allyFill}
                      stroke="#050811"
                      strokeWidth="0.6"
                    />
                  </g>
                );
              }
              return (
                <g key={b.id}>
                  {b.kind === 'enemy_gunfire' && b.pulseAlpha > 0.05 && (
                    <circle
                      cx={cx}
                      cy={cy}
                      r={3.2 + (1 - b.pulseAlpha) * 5.2}
                      fill="none"
                      stroke={`rgba(248,113,113,${(b.pulseAlpha * 0.75).toFixed(2)})`}
                      strokeWidth="1.1"
                    />
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={b.clampedToEdge ? 2.4 : 2.9}
                    fill="#ef4444"
                    stroke="#050811"
                    strokeWidth="0.7"
                  />
                </g>
              );
            })}

            {/* Local Player Heading Arrow */}
            <g transform={`translate(50 50) rotate(${playerArrowDeg.toFixed(1)})`}>
              <polygon
                points="0,-5.4 4.1,4.2 0,2.1 -4.1,4.2"
                fill="#FFD21F"
                stroke={localColor}
                strokeWidth="0.9"
              />
            </g>
          </g>

          {/* Compass North Marker */}
          <text
            x={northX.toFixed(1)}
            y={(northY + 2.5).toFixed(1)}
            textAnchor="middle"
            fill="#FFD21F"
            fontSize="7.5"
            fontWeight="800"
            fontFamily="monospace"
          >
            N
          </text>
        </svg>
      </div>

      {/* Compact Interactive Controls: North-Up/Facing Toggle + Zoom (pointer-events-auto) */}
      {!compactMobile && (onToggleOrientation || onCycleZoom) && (
        <div
          className="flex items-center gap-1 pointer-events-auto"
          data-touch-ui="true"
          onMouseDown={(e) => e.stopPropagation()}
        >
          {onToggleOrientation && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleOrientation();
              }}
              data-testid="minimap-orientation-toggle"
              title={
                orientationMode === 'player_facing'
                  ? 'Switch to North-Up minimap'
                  : 'Switch to Player-Facing minimap'
              }
              className="px-1.5 py-0.5 rounded-[2px] bg-[#090B14]/85 border border-white/15 hover:border-[#16DDF0]/60 text-[9px] font-mono text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <Compass className="w-2.5 h-2.5 text-[#16DDF0]" />
              {orientationMode === 'player_facing' ? 'ROT' : 'N-UP'}
            </button>
          )}
          {onCycleZoom && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCycleZoom();
              }}
              data-testid="minimap-zoom-toggle"
              title="Cycle minimap zoom range"
              className="px-1.5 py-0.5 rounded-[2px] bg-[#090B14]/85 border border-white/15 hover:border-[#FFD21F]/60 text-[9px] font-mono text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <ZoomIn className="w-2.5 h-2.5 text-[#FFD21F]" />
              {rangeMeters}m
            </button>
          )}
        </div>
      )}
    </div>
  );
};
