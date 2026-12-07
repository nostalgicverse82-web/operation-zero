import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  canAccessMap,
  isDeveloperOnlyMap,
  resolveMapAccessRole,
  filterAuthorizedMapIds,
  validateMapSelectionForRole,
  buildMapAccessManifestForRole,
  MAP_ACCESS_POLICY,
} from '../../shared/mapAccessPolicy.ts';
import {
  getCompatibleMapsForMode,
  getPlayableCompatibleMapsForMode,
  resolveMatchMapFromPreferences,
} from '../../shared/matchmaking.ts';
import { GameMode } from '../../shared/constants.ts';
import {
  classifyGpuHardware,
  assessGraphicsCapabilities,
  getSupportedFpsCapOptions,
} from '../performance/PcGpuCapabilityMatrix.ts';
import {
  validateEndpointUrlForEnv,
  isLocalOrPrivateHost,
} from '../networking/runtimeEnv.ts';

describe('Part 2 — Neo-Cyberia 1999 Developer-Exclusive Access Control', () => {
  it('marks cyberia_1999 as developer_only and keeps public maps accessible to everyone', () => {
    assert.equal(isDeveloperOnlyMap('cyberia_1999'), true);
    assert.equal(isDeveloperOnlyMap('neon_foundry'), false);
    assert.equal(isDeveloperOnlyMap('dustline_outpost'), false);
    assert.equal(isDeveloperOnlyMap('skyport_terminal'), false);

    assert.equal(canAccessMap('cyberia_1999', 'guest').allowed, false);
    assert.equal(canAccessMap('cyberia_1999', 'player').allowed, false);
    assert.equal(canAccessMap('cyberia_1999', 'developer').allowed, true);

    for (const publicMap of ['neon_foundry', 'dustline_outpost', 'skyport_terminal'] as const) {
      assert.equal(canAccessMap(publicMap, 'guest').allowed, true);
      assert.equal(canAccessMap(publicMap, 'player').allowed, true);
      assert.equal(canAccessMap(publicMap, 'developer').allowed, true);
    }
  });

  it('resolves access roles strictly from server-verified developer authority', () => {
    assert.equal(resolveMapAccessRole({ isAuthenticated: false, isDeveloper: false }), 'guest');
    assert.equal(resolveMapAccessRole({ isAuthenticated: true, isDeveloper: false }), 'player');
    assert.equal(resolveMapAccessRole({ isAuthenticated: true, isDeveloper: true }), 'developer');
    // Unauthenticated caller must never elevate to developer
    assert.equal(resolveMapAccessRole({ isAuthenticated: false, isDeveloper: true }), 'guest');
  });

  it('rejects cyberia_1999 selection for guests and players with MAP_UNDER_CONSTRUCTION', () => {
    const compatible = ['neon_foundry', 'dustline_outpost', 'skyport_terminal', 'cyberia_1999'];

    const guestCheck = validateMapSelectionForRole({
      requestedMapId: 'cyberia_1999',
      compatibleMapIds: compatible,
      role: 'guest',
    });
    assert.equal(guestCheck.allowed, false);
    assert.equal(guestCheck.code, 'MAP_UNDER_CONSTRUCTION');

    const playerCheck = validateMapSelectionForRole({
      requestedMapId: 'cyberia_1999',
      compatibleMapIds: compatible,
      role: 'player',
    });
    assert.equal(playerCheck.allowed, false);
    assert.equal(playerCheck.code, 'MAP_UNDER_CONSTRUCTION');

    const devCheck = validateMapSelectionForRole({
      requestedMapId: 'cyberia_1999',
      compatibleMapIds: compatible,
      role: 'developer',
    });
    assert.equal(devCheck.allowed, true);
    assert.equal(devCheck.resolvedMapId, 'cyberia_1999');
  });

  it('filters authorized maps and never fabricates completion percentages in manifest or policy copy', () => {
    const filteredPlayer = filterAuthorizedMapIds(
      ['neon_foundry', 'cyberia_1999', 'dustline_outpost'],
      'player'
    );
    assert.deepEqual(filteredPlayer, ['neon_foundry', 'dustline_outpost']);

    const filteredDev = filterAuthorizedMapIds(
      ['neon_foundry', 'cyberia_1999', 'dustline_outpost'],
      'developer'
    );
    assert.deepEqual(filteredDev, ['neon_foundry', 'cyberia_1999', 'dustline_outpost']);

    const manifest = buildMapAccessManifestForRole('player');
    assert.equal(manifest.cyberia_1999.allowed, false);
    assert.equal(manifest.cyberia_1999.releaseStatus, 'under_construction');
    assert.equal(manifest.cyberia_1999.statusBadgeLabel, 'UNDER CONSTRUCTION');

    const policy = MAP_ACCESS_POLICY.cyberia_1999;
    assert.equal(/\d+%/.test(policy.statusBadgeLabel), false);
    assert.equal(/\d+%/.test(policy.underConstructionTitle || ''), false);
    assert.equal(/\d+%/.test(policy.underConstructionDescription || ''), false);
  });

  it('excludes cyberia_1999 from Any Compatible Map and random matchmaking resolution for non-developers', () => {
    const publicCompatible = getCompatibleMapsForMode(GameMode.TDM, {
      includeDeveloperOnly: false,
    }).map((m) => m.id);
    assert.equal(publicCompatible.includes('cyberia_1999'), false);

    const devCompatible = getCompatibleMapsForMode(GameMode.TDM, {
      includeDeveloperOnly: true,
    }).map((m) => m.id);
    assert.equal(devCompatible.includes('cyberia_1999'), true);

    const playablePublic = getPlayableCompatibleMapsForMode(GameMode.TDM, false).map((m) => m.id);
    assert.equal(playablePublic.includes('cyberia_1999'), false);
    assert.equal(
      getPlayableCompatibleMapsForMode(GameMode.TDM, true).map((m) => m.id).includes('cyberia_1999'),
      true
    );

    // Run 60 trials with ['any'] and explicit ['cyberia_1999'] for non-dev: must NEVER resolve to cyberia_1999
    for (let i = 0; i < 60; i++) {
      const anyResolved = resolveMatchMapFromPreferences(GameMode.TDM, ['any', 'any'], {
        allowDeveloperOnlyMaps: false,
      });
      assert.notEqual(anyResolved.id, 'cyberia_1999');

      const bypassAttempt = resolveMatchMapFromPreferences(
        GameMode.TDM,
        ['cyberia_1999', 'cyberia_1999'],
        { allowDeveloperOnlyMaps: false }
      );
      assert.notEqual(bypassAttempt.id, 'cyberia_1999');
    }

    // Verified developer explicitly selecting cyberia_1999 IS allowed
    const devResolved = resolveMatchMapFromPreferences(GameMode.TDM, ['cyberia_1999'], {
      allowDeveloperOnlyMaps: true,
    });
    assert.equal(devResolved.id, 'cyberia_1999');
  });
});

describe('Part 4 — Honest PC & Mobile GPU Capability Matrix', () => {
  const baseInput = {
    webglVersion: 2 as const,
    webgpuSupported: true,
    webgpuAdapterDescription: 'Test Adapter',
    maxTextureSize: 16384,
    maxAnisotropy: 16,
    compressedTextureFormats: ['EXT_texture_compression_s3tc'],
    measuredRefreshHz: 144,
  };

  it('accurately reports NO DLSS / NO Frame Gen on NVIDIA GTX 10 Series (e.g. GTX 1080 Ti)', () => {
    const cls = classifyGpuHardware(
      'ANGLE (NVIDIA, NVIDIA GeForce GTX 1080 Ti Direct3D11 vs_5_0 ps_5_0)'
    );
    assert.equal(cls.generation, 'nvidia_gtx_10');

    const matrix = assessGraphicsCapabilities({
      ...baseInput,
      rawRenderer: 'NVIDIA GeForce GTX 1080 Ti',
    });
    assert.equal(matrix.hardwareDlssSuperResolution, false);
    assert.equal(matrix.hardwareDlssFrameGen, false);
    assert.equal(matrix.hardwareDlssMultiFrameGen, false);
    assert.equal(matrix.hardwareReflexSupported, true);

    const dlssSr = matrix.nativePcOnlyFeatures.find((c) => c.id === 'nvidia_dlss_sr');
    const dlssFg = matrix.nativePcOnlyFeatures.find((c) => c.id === 'nvidia_dlss_fg');
    const dlssMfg = matrix.nativePcOnlyFeatures.find((c) => c.id === 'nvidia_dlss_mfg');
    assert.equal(dlssSr?.state, 'hardware_unsupported');
    assert.equal(dlssFg?.state, 'hardware_unsupported');
    assert.equal(dlssMfg?.state, 'hardware_unsupported');
    // Must NEVER claim web availability for any native-only feature
    assert.equal(
      matrix.nativePcOnlyFeatures.every((c) => c.state !== 'available_web'),
      true
    );
  });

  it('distinguishes RTX 20/30 (SR only), RTX 40 (+Frame Gen), and RTX 50 (+Multi Frame Gen) honestly as native-only', () => {
    const rtx20 = assessGraphicsCapabilities({
      ...baseInput,
      rawRenderer: 'NVIDIA GeForce RTX 2080 Ti',
    });
    assert.equal(rtx20.generation, 'nvidia_rtx_20');
    assert.equal(rtx20.hardwareDlssSuperResolution, true);
    assert.equal(rtx20.hardwareDlssFrameGen, false);
    assert.equal(rtx20.hardwareDlssMultiFrameGen, false);

    const rtx30 = assessGraphicsCapabilities({
      ...baseInput,
      rawRenderer: 'NVIDIA GeForce RTX 3080',
    });
    assert.equal(rtx30.generation, 'nvidia_rtx_30');
    assert.equal(rtx30.hardwareDlssSuperResolution, true);
    assert.equal(rtx30.hardwareDlssFrameGen, false);
    assert.equal(rtx30.hardwareDlssMultiFrameGen, false);

    const rtx40 = assessGraphicsCapabilities({
      ...baseInput,
      rawRenderer: 'NVIDIA GeForce RTX 4090',
    });
    assert.equal(rtx40.generation, 'nvidia_rtx_40');
    assert.equal(rtx40.hardwareDlssSuperResolution, true);
    assert.equal(rtx40.hardwareDlssFrameGen, true);
    assert.equal(rtx40.hardwareDlssMultiFrameGen, false);

    const rtx50 = assessGraphicsCapabilities({
      ...baseInput,
      rawRenderer: 'NVIDIA GeForce RTX 5090',
    });
    assert.equal(rtx50.generation, 'nvidia_rtx_50');
    assert.equal(rtx50.hardwareDlssSuperResolution, true);
    assert.equal(rtx50.hardwareDlssFrameGen, true);
    assert.equal(rtx50.hardwareDlssMultiFrameGen, true);

    // Even on an RTX 5090, DLSS/FrameGen/Reflex must report native_backend_required (never available_web)
    for (const capId of ['nvidia_dlss_sr', 'nvidia_dlss_fg', 'nvidia_dlss_mfg', 'nvidia_reflex']) {
      const cap = rtx50.nativePcOnlyFeatures.find((c) => c.id === capId);
      assert.equal(cap?.state, 'native_backend_required', `${capId} must require native backend`);
    }
  });

  it('gates 90/120/144 FPS options strictly on verified display refresh rate', () => {
    const caps60 = getSupportedFpsCapOptions(60, false);
    assert.equal(caps60.find((o) => o.value === 60)?.supported, true);
    assert.equal(caps60.find((o) => o.value === 90)?.supported, false);
    assert.equal(caps60.find((o) => o.value === 120)?.supported, false);
    assert.equal(caps60.find((o) => o.value === 144)?.supported, false);

    const caps120 = getSupportedFpsCapOptions(120, false);
    assert.equal(caps120.find((o) => o.value === 60)?.supported, true);
    assert.equal(caps120.find((o) => o.value === 90)?.supported, true);
    assert.equal(caps120.find((o) => o.value === 120)?.supported, true);
    assert.equal(caps120.find((o) => o.value === 144)?.supported, false);
  });
});

describe('Part 3 — Production Networking & Android Endpoint Security', () => {
  it('identifies localhost and private RFC1918 LAN hostnames accurately', () => {
    assert.equal(isLocalOrPrivateHost('localhost'), true);
    assert.equal(isLocalOrPrivateHost('127.0.0.1'), true);
    assert.equal(isLocalOrPrivateHost('192.168.1.42'), true);
    assert.equal(isLocalOrPrivateHost('10.0.0.5'), true);
    assert.equal(isLocalOrPrivateHost('172.16.0.10'), true);
    assert.equal(isLocalOrPrivateHost('play.operationzero.gg'), false);
  });

  it('rejects localhost, LAN IPs, and plaintext HTTP in production while permitting LAN in development', () => {
    assert.equal(validateEndpointUrlForEnv('http://192.168.1.42:3000', 'development').valid, true);
    assert.equal(validateEndpointUrlForEnv('http://localhost:3000', 'development').valid, true);

    assert.equal(validateEndpointUrlForEnv('http://192.168.1.42:3000', 'production').valid, false);
    assert.equal(validateEndpointUrlForEnv('http://localhost:3000', 'production').valid, false);
    assert.equal(validateEndpointUrlForEnv('http://play.operationzero.gg', 'production').valid, false);
    assert.equal(validateEndpointUrlForEnv('https://play.operationzero.gg', 'production').valid, true);
    assert.equal(validateEndpointUrlForEnv('wss://play.operationzero.gg', 'production').valid, true);
  });
});
