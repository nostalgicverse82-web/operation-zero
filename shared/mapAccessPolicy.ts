/**
 * Authoritative Map Access & Release Policy for OPERATION ZERO.
 *
 * Shared between the authoritative Node.js backend (HTTP routes, Socket.IO
 * matchmaking, room creation, bot matches, party config) and the React client.
 *
 * SECURITY RULE:
 * - Client UI uses this policy only to present locked/unlocked states.
 * - All actual enforcement MUST happen server-side using a server-verified
 *   authenticated developer session (e.g., `platformStore.verifyOwnerSession`).
 */

export type MapAccessLevel = 'public' | 'developer_only';
export type MapReleaseStatus = 'live' | 'under_construction';
export type MapAccessRole = 'guest' | 'player' | 'developer';

export interface MapAccessPolicyEntry {
  mapId: string;
  displayName: string;
  access: MapAccessLevel;
  guestAllowed: boolean;
  normalUserAllowed: boolean;
  developerAllowed: boolean;
  releaseStatus: MapReleaseStatus;
  statusBadgeLabel: string;
  underConstructionTitle?: string;
  underConstructionHeadline?: string;
  underConstructionDescription?: string;
  underConstructionTags?: readonly string[];
}

export const DEVELOPER_ONLY_MAP_ID = 'cyberia_1999' as const;

export const DEFAULT_PUBLIC_FALLBACK_MAP_ID = 'neon_foundry' as const;

export const MAP_ACCESS_POLICY: Record<string, MapAccessPolicyEntry> = {
  neon_foundry: {
    mapId: 'neon_foundry',
    displayName: 'NEON FOUNDRY',
    access: 'public',
    guestAllowed: true,
    normalUserAllowed: true,
    developerAllowed: true,
    releaseStatus: 'live',
    statusBadgeLabel: 'LIVE',
  },
  dustline_outpost: {
    mapId: 'dustline_outpost',
    displayName: 'DUSTLINE OUTPOST',
    access: 'public',
    guestAllowed: true,
    normalUserAllowed: true,
    developerAllowed: true,
    releaseStatus: 'live',
    statusBadgeLabel: 'LIVE',
  },
  skyport_terminal: {
    mapId: 'skyport_terminal',
    displayName: 'SKYPORT TERMINAL',
    access: 'public',
    guestAllowed: true,
    normalUserAllowed: true,
    developerAllowed: true,
    releaseStatus: 'live',
    statusBadgeLabel: 'LIVE',
  },
  cyberia_1999: {
    mapId: 'cyberia_1999',
    displayName: 'NEO-CYBERIA 1999',
    access: 'developer_only',
    guestAllowed: false,
    normalUserAllowed: false,
    developerAllowed: true,
    releaseStatus: 'under_construction',
    statusBadgeLabel: 'UNDER CONSTRUCTION',
    underConstructionTitle: 'NEO-CYBERIA 1999 — UNDER CONSTRUCTION',
    underConstructionHeadline: 'Flagship Megacity In Active Engineering & Optimization',
    underConstructionDescription:
      'Neo-Cyberia 1999 is our largest, most ambitious Tokyo-inspired megacity battlefield. It is currently locked for public play while multi-district geometry, streaming budgets, and mobile/desktop performance optimization are completed.',
    underConstructionTags: [
      'Flagship Megacity',
      'Massive Environment',
      'Advanced Construction',
      'Performance Optimization In Progress',
    ] as const,
  },
};

export interface MapAccessCheckResult {
  allowed: boolean;
  mapId: string;
  policy: MapAccessPolicyEntry | null;
  code?: 'MAP_UNDER_CONSTRUCTION' | 'UNKNOWN_MAP';
  message?: string;
}

export function getMapAccessPolicy(mapId: string): MapAccessPolicyEntry | null {
  if (!mapId) return null;
  return MAP_ACCESS_POLICY[mapId.trim()] ?? null;
}

export function isDeveloperOnlyMap(mapId: string): boolean {
  const policy = getMapAccessPolicy(mapId);
  return policy?.access === 'developer_only';
}

export function isMapUnderConstruction(mapId: string): boolean {
  const policy = getMapAccessPolicy(mapId);
  return policy?.releaseStatus === 'under_construction';
}

/**
 * Authoritative access check for a specific map ID and verified role.
 * Never leaks developer identity details in denial messages.
 */
export function canAccessMap(mapId: string, role: MapAccessRole): MapAccessCheckResult {
  const normalizedId = typeof mapId === 'string' ? mapId.trim() : '';
  const policy = getMapAccessPolicy(normalizedId);

  if (!policy) {
    return {
      allowed: false,
      mapId: normalizedId,
      policy: null,
      code: 'UNKNOWN_MAP',
      message: 'Requested map does not exist.',
    };
  }

  const allowed =
    role === 'developer'
      ? policy.developerAllowed
      : role === 'player'
      ? policy.normalUserAllowed
      : policy.guestAllowed;

  if (!allowed) {
    return {
      allowed: false,
      mapId: normalizedId,
      policy,
      code: 'MAP_UNDER_CONSTRUCTION',
      message: `${policy.displayName} is currently under construction and unavailable for public play.`,
    };
  }

  return {
    allowed: true,
    mapId: normalizedId,
    policy,
  };
}

/**
 * Convenience helper converting a server-verified boolean into a MapAccessRole.
 */
export function resolveMapAccessRole(opts: {
  isAuthenticated: boolean;
  isDeveloper: boolean;
}): MapAccessRole {
  if (opts.isAuthenticated && opts.isDeveloper) return 'developer';
  if (opts.isAuthenticated) return 'player';
  return 'guest';
}

/**
 * Filters a list of map IDs down to those the given role is permitted to launch/play.
 * Always excludes `cyberia_1999` for guests and normal players.
 */
export function filterAuthorizedMapIds(mapIds: string[], role: MapAccessRole): string[] {
  return mapIds.filter((id) => canAccessMap(id, role).allowed);
}

/**
 * Validates a requested map ID or `'any'` preference against both mode compatibility
 * and role authorization.
 */
export function validateMapSelectionForRole(opts: {
  requestedMapId: string;
  compatibleMapIds: string[];
  role: MapAccessRole;
  allowAny?: boolean;
}): {
  allowed: boolean;
  resolvedMapId: string;
  code?: 'MAP_UNDER_CONSTRUCTION' | 'MAP_INCOMPATIBLE' | 'UNKNOWN_MAP';
  message?: string;
} {
  const req = (opts.requestedMapId || '').trim();
  const authorizedCompatible = filterAuthorizedMapIds(opts.compatibleMapIds, opts.role);
  const safeFallback = authorizedCompatible[0] || DEFAULT_PUBLIC_FALLBACK_MAP_ID;

  if (req === 'any' && opts.allowAny) {
    return { allowed: true, resolvedMapId: 'any' };
  }

  const accessCheck = canAccessMap(req, opts.role);
  if (!accessCheck.allowed) {
    return {
      allowed: false,
      resolvedMapId: safeFallback,
      code: accessCheck.code || 'MAP_UNDER_CONSTRUCTION',
      message: accessCheck.message || 'This map is currently unavailable.',
    };
  }

  if (!opts.compatibleMapIds.includes(req)) {
    return {
      allowed: false,
      resolvedMapId: safeFallback,
      code: 'MAP_INCOMPATIBLE',
      message: `Map "${req}" is not compatible with the selected game mode.`,
    };
  }

  return { allowed: true, resolvedMapId: req };
}

/**
 * Builds the sanitized per-map access table sent by `/api/maps/access`.
 * Never reveals developer emails or internal credentials.
 */
export function buildMapAccessManifestForRole(role: MapAccessRole): Record<
  string,
  {
    mapId: string;
    displayName: string;
    allowed: boolean;
    access: MapAccessLevel;
    releaseStatus: MapReleaseStatus;
    statusBadgeLabel: string;
  }
> {
  const manifest: Record<
    string,
    {
      mapId: string;
      displayName: string;
      allowed: boolean;
      access: MapAccessLevel;
      releaseStatus: MapReleaseStatus;
      statusBadgeLabel: string;
    }
  > = {};

  for (const [id, policy] of Object.entries(MAP_ACCESS_POLICY)) {
    const check = canAccessMap(id, role);
    manifest[id] = {
      mapId: policy.mapId,
      displayName: policy.displayName,
      allowed: check.allowed,
      access: policy.access,
      releaseStatus: policy.releaseStatus,
      statusBadgeLabel: check.allowed && policy.access === 'developer_only'
        ? 'DEV ACCESS'
        : policy.statusBadgeLabel,
    };
  }

  return manifest;
}
