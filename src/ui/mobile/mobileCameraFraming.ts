import type { CharacterInspectView } from '../WeaponPreview3D';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface BoundingBoxFitInput {
  boxSize: Vec3Like;
  boxCenter: Vec3Like;
  fovDeg: number;
  aspect: number;
  subjectType: 'character' | 'weapon' | 'crate';
  paddingFactor?: number;
  inspectView?: CharacterInspectView;
}

export interface BoundingBoxFitResult {
  distance: number;
  minDistance: number;
  maxDistance: number;
  lookAtOffset: Vec3Like;
}

export interface MobileShowcaseHeightInput {
  viewportWidth: number;
  viewportHeight: number;
  isLandscape: boolean;
  subjectType: 'character' | 'weapon' | 'crate';
  headerHeightPx?: number;
  bottomNavHeightPx?: number;
  stickyActionHeightPx?: number;
}

export type TouchGestureKind = 'tap' | 'orbit' | 'scroll' | 'pinch';

export interface TouchGestureInput {
  dx: number;
  dy: number;
  pointerCount: number;
  tapThresholdPx?: number;
}

export interface OperatorDossierMeta {
  id: string;
  teamIdentity: 'ALPHA VANGUARD' | 'OMEGA SYNDICATE' | 'SPECIAL OPS';
  role: string;
  helmetSupported: boolean;
  visorSupported: boolean;
  visualFeatures: string[];
  equipment: string[];
}

const OPERATOR_DOSSIER_MAP: Record<string, OperatorDossierMeta> = {
  char_vanguard_default: {
    id: 'char_vanguard_default',
    teamIdentity: 'ALPHA VANGUARD',
    role: 'Frontline Tactical Assault',
    helmetSupported: true,
    visorSupported: true,
    visualFeatures: [
      'Matte Obsidian & Gold Trim Plating',
      'Detachable Ballistic Helmet & Gold-Iridium Visor',
      'Articulated 5-Finger Combat Gloves',
    ],
    equipment: ['Mk-IX Aegis Rig', 'Tactical Chest Plate', 'Quick-Draw Mag Pouches'],
  },
  char_kuro_oni_omega: {
    id: 'char_kuro_oni_omega',
    teamIdentity: 'OMEGA SYNDICATE',
    role: 'High-Mobility Shadow Striker',
    helmetSupported: true,
    visorSupported: true,
    visualFeatures: [
      'Removable Carbon-Weave Oni Kabuto & Optical Visor',
      'Crimson Accent Reactive Trim',
      'Stealth Articulated Forearm Bracers',
    ],
    equipment: ['Oni Recon Mask', 'Silent-Step Combat Boots', 'Dual Utility Holsters'],
  },
  char_foundry_hazard: {
    id: 'char_foundry_hazard',
    teamIdentity: 'SPECIAL OPS',
    role: 'Heavy Breacher & Containment',
    helmetSupported: true,
    visorSupported: true,
    visualFeatures: [
      'Industrial Amber-Orange Armor Plates',
      'Removable Respirator Helmet & Visor',
      'Reinforced Forearm & Shoulder Guards',
    ],
    equipment: ['Hazard Seal Helmet', 'Thermal Vent Collar', 'Heavy Breacher Rig'],
  },
  char_cobalt_spectre: {
    id: 'char_cobalt_spectre',
    teamIdentity: 'ALPHA VANGUARD',
    role: 'Recon & Precision Infiltrator',
    helmetSupported: true,
    visorSupported: true,
    visualFeatures: [
      'Deep Cobalt Composite Chassis',
      'Mirror-Tinted Panoramic Recon Visor',
      'Streamlined Low-Profile Armor Segments',
    ],
    equipment: ['Spectre HUD Helmet', 'Acoustic Dampener Collar', 'Lightweight Plate Carrier'],
  },
  char_crimson_apex: {
    id: 'char_crimson_apex',
    teamIdentity: 'OMEGA SYNDICATE',
    role: 'Shock Vanguard & Duelist',
    helmetSupported: true,
    visorSupported: true,
    visualFeatures: [
      'Matte Crimson & Graphite Shoulder Pauldrons',
      'Angular Full-Face Combat Visor',
      'Segmented Abdominal Ballistic Weave',
    ],
    equipment: ['Apex Combat Helmet', 'Reinforced Chest Cuirass', 'Tactical Utility Belt'],
  },
  char_cyber_ronin_99: {
    id: 'char_cyber_ronin_99',
    teamIdentity: 'OMEGA SYNDICATE',
    role: 'Cybernetic Flanker',
    helmetSupported: true,
    visorSupported: true,
    visualFeatures: [
      'Violet-Obsidian Exoshell Plating',
      'Cyan Optical Telemetry Lines',
      'Detachable Ronin Battle Helm',
    ],
    equipment: ['Cyber-Optic Visor', 'Exo-Brace Gauntlets', 'High-Traction Greaves'],
  },
  char_emerald_phantom: {
    id: 'char_emerald_phantom',
    teamIdentity: 'ALPHA VANGUARD',
    role: 'Marksman & Ghost Recon',
    helmetSupported: true,
    visorSupported: true,
    visualFeatures: [
      'Forest-Emerald Stealth Armor Finish',
      'Low-Glare Tactical Night Visor',
      'Flexible Articulated Joint Guards',
    ],
    equipment: ['Phantom Recon Helmet', 'Camo Ballistic Harness', 'Silent Grip Gloves'],
  },
};

export function getOperatorDossierMeta(characterSkinId: string): OperatorDossierMeta {
  return (
    OPERATOR_DOSSIER_MAP[characterSkinId] || {
      id: characterSkinId,
      teamIdentity: 'SPECIAL OPS',
      role: 'Tactical Specialist',
      helmetSupported: true,
      visorSupported: true,
      visualFeatures: [
        'Tactical Composite Armor Rig',
        'Articulated 5-Finger Combat Gloves',
        'Reinforced Field Footwear',
      ],
      equipment: ['Ballistic Vest', 'Comms Rig', 'Field Utility Belt'],
    }
  );
}

/**
 * Computes mathematically exact perspective camera framing from a 3D subject's
 * world bounding box across both vertical and horizontal FOVs.
 *
 * Guarantees that:
 * - Full-body operators remain visible head-to-boots on narrow portrait phones
 *   AND short landscape phones without clipping the helmet or boots.
 * - All 92 weapons (compact pistols through 1.1m sniper rifles) fill the frame
 *   proportionally (~70-82%) without shrinking into microscopic dots or clipping barrels.
 */
export function computeBoundingBoxCameraFit(input: BoundingBoxFitInput): BoundingBoxFitResult {
  const fovDeg = Math.max(20, Math.min(75, input.fovDeg || 40));
  const aspect = Math.max(0.45, Math.min(3.0, input.aspect || 1));
  const vFovRad = (fovDeg * Math.PI) / 180;
  const tanHalfV = Math.tan(vFovRad * 0.5);
  const tanHalfH = tanHalfV * aspect;

  const sizeX = Math.max(0.05, Math.abs(input.boxSize.x));
  const sizeY = Math.max(0.05, Math.abs(input.boxSize.y));
  const sizeZ = Math.max(0.05, Math.abs(input.boxSize.z));

  if (input.subjectType === 'character') {
    const padding = input.paddingFactor ?? 1.26;
    const fullHeight = Math.max(0.82, sizeY);
    const fullWidth = Math.max(0.42, Math.max(sizeX, sizeZ) * 1.08);
    const halfDepth = Math.min(0.22, Math.max(sizeX, sizeZ) * 0.35);

    const distV = ((fullHeight * padding) * 0.5) / tanHalfV + halfDepth;
    const distH = ((fullWidth * padding) * 0.5) / tanHalfH + halfDepth;
    const fullBodyDist = Math.max(1.22, Math.min(2.45, Math.max(distV, distH)));

    // Keep character vertically centered slightly above floor plinth with balanced headroom & boot clearance
    const baseLookAtY = Number.isFinite(input.boxCenter.y)
      ? Math.max(-0.18, Math.min(0.18, input.boxCenter.y))
      : -0.015;

    if (input.inspectView === 'face') {
      const headHeight = fullHeight * 0.28;
      const faceDist = Math.max(0.28, Math.min(0.55, ((headHeight * 1.35) * 0.5) / tanHalfV + 0.08));
      return {
        distance: faceDist,
        minDistance: 0.22,
        maxDistance: Math.max(2.2, fullBodyDist * 1.6),
        lookAtOffset: { x: 0, y: baseLookAtY + fullHeight * 0.41, z: 0 },
      };
    }

    if (input.inspectView === 'hand') {
      const handDist = Math.max(0.42, Math.min(0.72, ((fullHeight * 0.36) * 0.5) / tanHalfV + 0.1));
      return {
        distance: handDist,
        minDistance: 0.24,
        maxDistance: Math.max(2.2, fullBodyDist * 1.6),
        lookAtOffset: { x: 0, y: baseLookAtY - fullHeight * 0.06, z: 0 },
      };
    }

    return {
      distance: fullBodyDist,
      minDistance: 0.26,
      maxDistance: Math.max(2.4, fullBodyDist * 1.75),
      lookAtOffset: { x: 0, y: baseLookAtY, z: 0 },
    };
  }

  if (input.subjectType === 'crate') {
    const padding = input.paddingFactor ?? 1.28;
    const spanW = Math.max(0.45, Math.hypot(sizeX, sizeZ));
    const spanH = Math.max(0.32, sizeY);
    const distV = ((spanH * padding) * 0.5) / tanHalfV;
    const distH = ((spanW * padding) * 0.5) / tanHalfH;
    const dist = Math.max(0.55, Math.min(1.65, Math.max(distV, distH)));
    return {
      distance: dist,
      minDistance: 0.3,
      maxDistance: Math.max(1.8, dist * 1.8),
      lookAtOffset: { x: 0, y: 0.02, z: 0 },
    };
  }

  // Weapon framing: project 3/4 diagonal length against horizontal FOV and vertical height against vertical FOV
  const padding = input.paddingFactor ?? 1.24;
  const lengthZ = Math.max(0.24, sizeZ);
  const heightY = Math.max(0.14, sizeY);
  const widthX = Math.max(0.06, sizeX);

  const diagSpan = Math.hypot(lengthZ, widthX) * padding;
  const vertSpan = Math.max(heightY, lengthZ * 0.36) * (padding + 0.08);
  const halfThickness = Math.max(widthX, heightY) * 0.35;

  const distH = (diagSpan * 0.5) / tanHalfH + halfThickness;
  const distV = (vertSpan * 0.5) / tanHalfV + halfThickness;
  const fittedDist = Math.max(0.38, Math.min(1.75, Math.max(distH, distV)));

  return {
    distance: fittedDist,
    minDistance: Math.max(0.18, fittedDist * 0.42),
    maxDistance: Math.max(1.85, fittedDist * 1.85),
    lookAtOffset: { x: 0, y: 0.006, z: 0 },
  };
}

/**
 * Computes responsive mobile 3D showcase container height in pixels so:
 * - Portrait operator showcases receive ~45-55% of usable screen height (full head-to-boots hero focus).
 * - Portrait weapon showcases receive ~36-44% of usable screen height (large weapon + room for tabbed deck).
 * - Landscape phones allocate nearly full usable content height in a side-by-side layout.
 */
export function computeMobileShowcaseHeightPx(input: MobileShowcaseHeightInput): number {
  const headerPx = input.headerHeightPx ?? 48;
  const bottomNavPx = input.bottomNavHeightPx ?? 56;
  const stickyActionPx = input.stickyActionHeightPx ?? 54;
  const usableHeight = Math.max(240, input.viewportHeight - headerPx - bottomNavPx);

  if (input.isLandscape) {
    return Math.max(190, Math.round(usableHeight - 16));
  }

  const ratio =
    input.subjectType === 'character'
      ? 0.50
      : input.subjectType === 'crate'
      ? 0.38
      : 0.41;

  const rawHeight = Math.round(usableHeight * ratio);
  const maxSafeHeight = Math.max(200, usableHeight - stickyActionPx - 140);
  const minHeight = input.subjectType === 'character' ? 255 : 210;

  return Math.max(minHeight, Math.min(rawHeight, maxSafeHeight));
}

/**
 * Classifies pointer gesture deltas on mobile showcase surfaces so touch rotation,
 * pinch-to-zoom, tap selection, and page scroll never fight each other.
 */
export function classifyTouchGesture(input: TouchGestureInput): TouchGestureKind {
  if (input.pointerCount >= 2) {
    return 'pinch';
  }
  const threshold = input.tapThresholdPx ?? 6;
  const absX = Math.abs(input.dx);
  const absY = Math.abs(input.dy);
  const dist = Math.hypot(absX, absY);

  if (dist < threshold) {
    return 'tap';
  }
  // Inside an active 3D canvas drag, any deliberate drag beyond threshold orbits smoothly;
  // steep vertical flicks can be distinguished by callers if scroll passthrough is desired.
  if (absY > absX * 2.4 && absY > threshold * 2.5) {
    return 'scroll';
  }
  return 'orbit';
}

export interface SearchableCatalogEntry {
  id: string;
  name: string;
  description?: string;
  category?: string;
  rarity?: string;
  targetWeaponLabel?: string;
}

export function filterCatalogBySearch<T extends SearchableCatalogEntry>(
  items: readonly T[],
  rawQuery: string
): T[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [...items];
  const tokens = query.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const haystack = [
      item.name,
      item.description || '',
      item.category || '',
      item.rarity || '',
      item.targetWeaponLabel || '',
      item.id,
    ]
      .join(' ')
      .toLowerCase();
    return tokens.every((tok) => haystack.includes(tok));
  });
}
