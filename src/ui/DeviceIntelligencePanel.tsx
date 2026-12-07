import React, { useEffect, useState } from 'react';
import { AudioManager } from '../core/AudioManager';
import {
  GameSettings,
  ManualProcessorProfileId,
  ResolutionTargetMode,
} from '../core/SettingsManager';
import {
  AdaptiveGraphicsManager,
  type AdaptiveDiagnosticsSnapshot,
} from '../performance/AdaptiveGraphicsManager';
import {
  GPU_LIMITED_LABEL,
  formatHonestMemoryLabel,
} from '../performance/DeviceProfiler';
import { GraphicsPresetMode } from '../performance/QualityProfiles';
import {
  assessGraphicsCapabilities,
  getSupportedFpsCapOptions,
} from '../performance/PcGpuCapabilityMatrix';
import { usePWAInstall } from '../mobile/usePWAInstall';
import { useResponsivePresentation } from './ResponsivePresentationEngine';

export interface DeviceIntelligencePanelProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
}

type ManualDeviceProfileId = NonNullable<GameSettings['manualDeviceProfile']>;

const MANUAL_PROCESSOR_OPTIONS: Array<{ id: ManualProcessorProfileId; label: string }> = [
  { id: 'auto', label: 'AUTO (Use Detected Hardware Signals)' },
  { id: 'snapdragon_entry', label: 'Entry-Level Snapdragon (720p Safe Mobile)' },
  { id: 'snapdragon_mid', label: 'Mid-Range Snapdragon (720p–900p Balanced)' },
  { id: 'snapdragon_flagship', label: 'Flagship Snapdragon (1080p High Mobile)' },
  { id: 'dimensity_entry', label: 'Entry-Level MediaTek Dimensity (720p Safe)' },
  { id: 'dimensity_mid', label: 'Mid-Range MediaTek Dimensity (Balanced)' },
  { id: 'dimensity_flagship', label: 'Flagship MediaTek Dimensity (1080p High)' },
  { id: 'exynos_mid', label: 'Mid-Range Samsung Exynos (Balanced)' },
  { id: 'exynos_flagship', label: 'Flagship Samsung Exynos (High Mobile)' },
  { id: 'tensor', label: 'Google Tensor (High Mobile)' },
  { id: 'apple_mobile', label: 'Apple Mobile Silicon (High Mobile)' },
  { id: 'desktop_integrated', label: 'Desktop Integrated Graphics' },
  { id: 'desktop_nvidia', label: 'Desktop Dedicated NVIDIA GPU' },
  { id: 'desktop_amd', label: 'Desktop Dedicated AMD GPU' },
  { id: 'other_unknown', label: 'Other / Unknown Hardware (Conservative)' },
];

const MANUAL_DEVICE_PROFILES: Array<{
  id: ManualDeviceProfileId;
  label: string;
  summary: string;
  apply: (s: GameSettings) => GameSettings;
}> = [
  {
    id: 'auto',
    label: 'AUTO (Recommended)',
    summary: 'Uses real detected hardware, GPU signals & adaptive resolution',
    apply: (s) => ({
      ...s,
      manualDeviceProfile: 'auto',
      manualProcessorProfile: 'auto',
      graphicsQuality: 'auto',
      resolutionTarget: 'auto',
      adaptiveDynamicResolution: true,
      renderScale: 1.0,
      textureQuality: 'high',
      effectsQuality: 'high',
      animationQuality: 'high',
      environmentLod: 'high',
      particleDensity: 1.0,
      fpsCap: 0,
    }),
  },
  {
    id: 'mobile_4gb',
    label: '4GB-Class Mobile (720p Safe)',
    summary: '720p-class scale, shadows off, 64px procedural textures, 60 FPS target',
    apply: (s) => ({
      ...s,
      manualDeviceProfile: 'mobile_4gb',
      graphicsQuality: 'safe',
      adaptiveDynamicResolution: true,
      renderScale: 0.82,
      shadowsEnabled: false,
      shadowResolution: 512,
      textureQuality: 'low',
      effectsQuality: 'low',
      animationQuality: 'low',
      environmentLod: 'low',
      particleDensity: 0.55,
      bloomEnabled: false,
      antialiasing: false,
      fpsCap: 60,
    }),
  },
  {
    id: 'mobile_6gb',
    label: '6GB-Class Mobile (720p–900p)',
    summary: 'Balanced 720p–900p scale, crisp materials, balanced effects, 60 FPS',
    apply: (s) => ({
      ...s,
      manualDeviceProfile: 'mobile_6gb',
      graphicsQuality: 'low',
      adaptiveDynamicResolution: true,
      renderScale: 0.9,
      shadowsEnabled: false,
      shadowResolution: 1024,
      textureQuality: 'medium',
      effectsQuality: 'medium',
      animationQuality: 'medium',
      environmentLod: 'medium',
      particleDensity: 0.8,
      bloomEnabled: false,
      fpsCap: 60,
    }),
  },
  {
    id: 'mobile_8gb',
    label: '8GB-Class Mobile (1080p High)',
    summary: 'Native 1080p-class scale, shadows on, 90 FPS capable',
    apply: (s) => ({
      ...s,
      manualDeviceProfile: 'mobile_8gb',
      graphicsQuality: 'medium',
      adaptiveDynamicResolution: true,
      renderScale: 1.0,
      shadowsEnabled: true,
      shadowResolution: 1024,
      textureQuality: 'high',
      effectsQuality: 'high',
      animationQuality: 'high',
      environmentLod: 'high',
      particleDensity: 1.0,
      fpsCap: 90,
    }),
  },
  {
    id: 'mobile_flagship',
    label: 'Flagship Mobile (1080p 120Hz)',
    summary: 'Full detail, crisp shadows, up to 120 FPS',
    apply: (s) => ({
      ...s,
      manualDeviceProfile: 'mobile_flagship',
      graphicsQuality: 'high',
      adaptiveDynamicResolution: true,
      renderScale: 1.0,
      shadowsEnabled: true,
      shadowResolution: 1024,
      textureQuality: 'high',
      effectsQuality: 'high',
      animationQuality: 'high',
      environmentLod: 'high',
      particleDensity: 1.0,
      fpsCap: 120,
    }),
  },
  {
    id: 'desktop_high',
    label: 'Desktop High (1080p–1440p)',
    summary: 'High textures, 2048px shadows, full effects, uncapped',
    apply: (s) => ({
      ...s,
      manualDeviceProfile: 'desktop_high',
      graphicsQuality: 'high',
      adaptiveDynamicResolution: false,
      renderScale: 1.0,
      shadowsEnabled: true,
      shadowResolution: 2048,
      textureQuality: 'high',
      effectsQuality: 'high',
      animationQuality: 'high',
      environmentLod: 'high',
      particleDensity: 1.0,
      antialiasing: true,
      fpsCap: 0,
    }),
  },
  {
    id: 'desktop_ultra',
    label: 'Desktop Ultra (Dedicated GPU)',
    summary: 'Maximum textures, 2048px+ shadows, ultra effects & animations',
    apply: (s) => ({
      ...s,
      manualDeviceProfile: 'desktop_ultra',
      graphicsQuality: 'ultra',
      adaptiveDynamicResolution: false,
      renderScale: 1.0,
      shadowsEnabled: true,
      shadowResolution: 2048,
      textureQuality: 'ultra',
      effectsQuality: 'ultra',
      animationQuality: 'high',
      environmentLod: 'ultra',
      particleDensity: 1.15,
      bloomEnabled: true,
      antialiasing: true,
      fpsCap: 0,
    }),
  },
];

/**
 * Estimates display refresh rate locally via short requestAnimationFrame delta sampling.
 * Honestly returns null until enough stable frames have been observed.
 */
function useEstimatedRefreshRateHz(): number | null {
  const [hz, setHz] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return;
    }
    let rafId = 0;
    const deltas: number[] = [];
    let lastTs = 0;
    const step = (ts: number) => {
      if (lastTs > 0) {
        const d = ts - lastTs;
        if (d > 2 && d < 50) deltas.push(d);
      }
      lastTs = ts;
      if (deltas.length < 24) {
        rafId = window.requestAnimationFrame(step);
      } else {
        deltas.sort((a, b) => a - b);
        const median = deltas[Math.floor(deltas.length / 2)] || 16.67;
        const rawHz = 1000 / median;
        const snapped =
          rawHz >= 210
            ? 240
            : rawHz >= 155
            ? 165
            : rawHz >= 132
            ? 144
            : rawHz >= 108
            ? 120
            : rawHz >= 82
            ? 90
            : rawHz >= 52
            ? 60
            : Math.round(rawHz);
        setHz(snapped);
      }
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return hz;
}

export const DeviceIntelligencePanel: React.FC<DeviceIntelligencePanelProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const presentation = useResponsivePresentation(settings.reducedMotion);
  const estimatedHz = useEstimatedRefreshRateHz();
  const pwaInstall = usePWAInstall();
  const [diagNotice, setDiagNotice] = useState<string | null>(null);
  const [diag, setDiag] = useState<AdaptiveDiagnosticsSnapshot>(() =>
    AdaptiveGraphicsManager.getDiagnosticsSnapshot()
  );

  useEffect(() => {
    const refresh = () => setDiag(AdaptiveGraphicsManager.getDiagnosticsSnapshot());
    const unsub = AdaptiveGraphicsManager.subscribe(refresh);
    const id = window.setInterval(refresh, 750);
    return () => {
      unsub();
      window.clearInterval(id);
    };
  }, []);

  const effectiveDisplayHz = estimatedHz || diag.measuredRefreshHz || 60;
  const fpsCapOptions = getSupportedFpsCapOptions(effectiveDisplayHz, diag.isMobile);
  const gpuCapabilityMatrix = assessGraphicsCapabilities({
    rawRenderer: diag.gpuRenderer,
    webglVersion: diag.webglVersion,
    webgpuSupported: diag.webgpuSupported,
    webgpuAdapterDescription: diag.webgpuAdapterDescription,
    maxTextureSize: diag.maxTextureSize,
    maxAnisotropy: diag.maxAnisotropy,
    compressedTextureFormats: diag.compressedTextureFormats,
    measuredRefreshHz: effectiveDisplayHz,
  });

  const presetOptions: Array<{ id: GraphicsPresetMode; label: string; sub?: string }> = [
    { id: 'auto', label: 'AUTO' },
    { id: 'ultra_smooth_120', label: 'ULTRA 120' },
    { id: 'high_perf_90', label: 'PERF 90' },
    { id: 'stable_60', label: 'STABLE 60' },
    { id: 'low_end_stability', label: 'LOW-END 60' },
    { id: 'ultra_performance', label: 'ULTRA PERF' },
    { id: 'safe', label: 'SAFE' },
    { id: 'low', label: 'LOW' },
    { id: 'medium', label: 'MEDIUM' },
    { id: 'high', label: 'HIGH' },
    { id: 'ultra', label: 'ULTRA' },
  ];

  const resolutionTargetOptions: Array<{ id: ResolutionTargetMode; label: string }> = [
    { id: 'auto', label: 'Auto' },
    { id: '720p', label: '720p' },
    { id: '900p', label: '900p' },
    { id: '1080p', label: '1080p' },
    { id: '1440p', label: '1440p' },
    { id: 'native', label: 'Native' },
  ];

  const handleResetToAuto = () => {
    AudioManager.playUiConfirm();
    const autoProfile = MANUAL_DEVICE_PROFILES[0];
    onUpdateSettings({
      ...autoProfile.apply(settings),
      customDeviceModelNote: '',
    });
  };

  const bottleneckColor =
    diag.metrics.bottleneckDiagnosis === 'PERFORMANCE STABLE'
      ? 'text-emerald-300 border-emerald-500/50 bg-emerald-950/50'
      : diag.metrics.bottleneckDiagnosis === 'INSUFFICIENT DIAGNOSTICS'
      ? 'text-slate-300 border-slate-600 bg-slate-900/70'
      : diag.metrics.bottleneckDiagnosis === 'NETWORK-LATENCY'
      ? 'text-sky-300 border-sky-500/50 bg-sky-950/50'
      : 'text-amber-300 border-amber-500/50 bg-amber-950/50';

  const deviceModelDisplay =
    diag.deviceManufacturer || diag.deviceModelExposed
      ? [diag.deviceManufacturer, diag.deviceModel].filter(Boolean).join(' ')
      : diag.deviceModelDisplayLabel;

  const gpuDisplayText = diag.gpuExposed ? diag.gpuDisplayLabel : GPU_LIMITED_LABEL;

  const handleToggleConsent = () => {
    AudioManager.playUiConfirm();
    const nextDecision = diag.consentStatus === 'granted' ? 'declined' : 'granted';
    AdaptiveGraphicsManager.applyConsentDecision(nextDecision);
    setDiag(AdaptiveGraphicsManager.getDiagnosticsSnapshot());
    setDiagNotice(
      nextDecision === 'granted'
        ? 'Extended on-device diagnostics enabled and refreshed locally.'
        : 'Switched to Basic Auto Optimization. Extended high-entropy browser diagnostics cleared.'
    );
  };

  const handleDeleteDiagnostics = () => {
    AudioManager.playUiClick();
    AdaptiveGraphicsManager.clearSavedDiagnostics();
    if (settings.customDeviceModelNote) {
      onUpdateSettings({ ...settings, customDeviceModelNote: '' });
    }
    setDiag(AdaptiveGraphicsManager.getDiagnosticsSnapshot());
    setDiagNotice('Saved local hardware diagnostics deleted.');
  };

  return (
    <div className="space-y-4 text-xs" data-testid="device-intelligence-panel">
      {/* Header & Active Hardware Classification */}
      <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/35 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-[10px] text-cyan-400 uppercase tracking-widest">
            DEVICE &amp; PERFORMANCE INTELLIGENCE ENGINE
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <span className="font-display font-black text-base text-white">
              {diag.deviceCategoryLabel}
            </span>
            <span
              data-testid="diag-hardware-category"
              className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40 font-mono text-[10px] font-bold text-cyan-200 uppercase"
            >
              {diag.hardwareCategoryLabel}
            </span>
            {diag.metrics.emergencyStabilityActive && (
              <span className="px-2 py-0.5 rounded bg-amber-950/80 border border-amber-500/60 font-mono text-[10px] font-bold text-amber-300 uppercase">
                EMERGENCY STABILITY FALLBACK
              </span>
            )}
          </div>
          <div className="font-mono text-[10px] text-slate-400 mt-0.5">
            Recommended:{' '}
            <span className="text-emerald-300 font-bold uppercase">
              {diag.detectedProfileId.replace(/_/g, ' ')}
            </span>{' '}
            · Active:{' '}
            <span className="text-amber-300 font-bold uppercase">
              {diag.activeProfileLabel}
            </span>{' '}
            · Target:{' '}
            <span className="text-cyan-200 font-bold">{diag.targetResolutionLabel}</span>
          </div>
        </div>
        <button
          type="button"
          data-testid="device-reset-auto-btn"
          onClick={handleResetToAuto}
          className="min-h-[40px] px-3.5 py-2 rounded-lg bg-cyan-600/20 hover:bg-cyan-500/30 border border-cyan-400/60 text-cyan-200 font-mono text-[11px] font-bold uppercase cursor-pointer"
        >
          Reset Graphics to AUTO
        </button>
      </div>

      {/* Privacy, Diagnostics Consent & Secure Context Controls */}
      <div
        data-testid="device-consent-settings-card"
        className="p-3 rounded-xl bg-slate-900/80 border border-slate-700/90 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[10px] text-emerald-400 font-bold uppercase tracking-wider">
              DIAGNOSTICS CONSENT &amp; ON-DEVICE PRIVACY
            </div>
            <div className="font-mono text-[11px] text-slate-200 mt-0.5">
              Status:{' '}
              <span
                data-testid="diag-consent-status"
                className={`font-bold uppercase ${
                  diag.consentStatus === 'granted'
                    ? 'text-emerald-300'
                    : diag.consentStatus === 'declined'
                      ? 'text-amber-300'
                      : 'text-slate-300'
                }`}
              >
                {diag.consentStatus === 'granted'
                  ? 'EXTENDED LOCAL DIAGNOSTICS ALLOWED'
                  : diag.consentStatus === 'declined'
                    ? 'BASIC AUTO OPTIMIZATION ONLY'
                    : 'PENDING SELECTION'}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="device-toggle-consent-btn"
              onClick={handleToggleConsent}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-cyan-400/60 bg-cyan-950/50 hover:bg-cyan-900/60 text-cyan-200 font-mono text-[10px] font-bold uppercase cursor-pointer"
            >
              {diag.consentStatus === 'granted'
                ? 'Switch to Basic Auto'
                : 'Enable Extended Diagnostics'}
            </button>
            <button
              type="button"
              data-testid="device-delete-diagnostics-btn"
              onClick={handleDeleteDiagnostics}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-500/50 bg-rose-950/40 hover:bg-rose-900/50 text-rose-200 font-mono text-[10px] font-bold uppercase cursor-pointer"
            >
              Delete Saved Diagnostics
            </button>
          </div>
        </div>

        <div
          data-testid="diag-secure-context-note"
          className={`p-2 rounded border font-mono text-[10px] leading-relaxed ${
            diag.isSecureContext
              ? 'border-emerald-500/30 bg-emerald-950/25 text-emerald-200'
              : 'border-amber-500/45 bg-amber-950/35 text-amber-200'
          }`}
        >
          <span className="font-bold uppercase">
            {diag.isSecureContext ? 'SECURE CONTEXT (HTTPS / LOCALHOST):' : 'NON-SECURE HTTP CONTEXT:'}
          </span>{' '}
          {diag.secureContextNote}
          {!diag.isSecureContext && diag.secureContextUnavailableApis.length > 0 && (
            <div className="mt-1 text-amber-300/90">
              Restricted by browser: {diag.secureContextUnavailableApis.join(' · ')}
            </div>
          )}
        </div>

        {diagNotice && (
          <div className="text-[10px] font-mono text-cyan-300 bg-cyan-950/40 border border-cyan-500/30 rounded px-2.5 py-1.5">
            {diagNotice}
          </div>
        )}
      </div>

      {/* PWA Home-Screen Install Card (Hidden when already installed in standalone/fullscreen mode) */}
      {!pwaInstall.isInstalled && (
        <div
          data-testid="pwa-install-card"
          className="p-3 rounded-xl bg-slate-900/80 border border-amber-400/40 flex flex-wrap items-center justify-between gap-2.5"
        >
          <div className="min-w-0 flex-1">
            <div className="font-mono text-[10px] text-[#FFD21F] font-bold uppercase tracking-wider">
              INSTALL OPERATION ZERO APP (FULLSCREEN LANDSCAPE PWA)
            </div>
            <p className="font-mono text-[10px] text-slate-300 mt-0.5 leading-relaxed">
              {pwaInstall.isInstallable
                ? 'Install OPERATION ZERO to your home screen for cleaner fullscreen landscape combat without browser address bars.'
                : pwaInstall.isIOS
                  ? 'On iPhone / iPad Safari: tap Share → Add to Home Screen for a dedicated app launch.'
                  : pwaInstall.isAndroid
                    ? 'On Android Chrome: open the browser menu (⋮) → Install App / Add to Home Screen (requires HTTPS for full PWA install).'
                    : 'Install from your browser address bar or menu for standalone fullscreen launch.'}
            </p>
          </div>
          {pwaInstall.isInstallable && (
            <button
              type="button"
              data-testid="pwa-install-btn"
              onClick={() => {
                AudioManager.playUiConfirm();
                void pwaInstall.install();
              }}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-[#FFD21F] hover:bg-amber-300 text-[#090B14] font-display font-black text-xs uppercase tracking-wider cursor-pointer shrink-0"
            >
              INSTALL APP
            </button>
          )}
        </div>
      )}

      {/* Windows Dedicated GPU Guidance when desktop browser runs on integrated/software graphics */}
      {diag.isLikelyIntegratedOnDesktop && (
        <div
          data-testid="desktop-gpu-guidance"
          className="p-3 rounded-xl bg-amber-950/40 border border-amber-500/50 font-mono text-[11px] text-amber-200 leading-relaxed"
        >
          <strong className="text-amber-300 uppercase">
            DESKTOP HIGH-PERFORMANCE GPU NOTICE:
          </strong>{' '}
          Your browser currently reports integrated or software graphics ({gpuDisplayText}).
          If your PC has a dedicated NVIDIA/AMD GPU (such as an RTX 3060), open{' '}
          <span className="text-white">Windows Settings → System → Display → Graphics</span>, select
          your browser, choose <span className="text-white">High Performance</span>, and restart the
          browser.
        </div>
      )}

      {/* Honest Browser-Exposed Hardware Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Card 1: Device, Processor & Memory */}
        <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2">
          <div className="font-mono text-[10px] text-amber-400 font-bold uppercase tracking-wider">
            DEVICE PROFILE, PROCESSOR &amp; MEMORY
          </div>
          <dl className="grid grid-cols-2 gap-x-2 gap-y-1.5 font-mono text-[11px]">
            <dt className="text-slate-400">OS / Runtime</dt>
            <dd className="text-white text-right truncate">
              {diag.osLabel}
              {diag.platformVersion ? ` ${diag.platformVersion}` : ''} ·{' '}
              {diag.browserFullVersion || diag.browserLabel}
            </dd>
            <dt className="text-slate-400">Device Model</dt>
            <dd
              data-testid="diag-device-model"
              className={`text-right truncate ${
                diag.deviceModelExposed ? 'text-emerald-300' : 'text-amber-300'
              }`}
              title={deviceModelDisplay}
            >
              {deviceModelDisplay}
            </dd>
            <dt className="text-slate-400">Processor Model</dt>
            <dd
              className={`text-right truncate ${
                diag.processorExposed ? 'text-emerald-300' : 'text-amber-300'
              }`}
              title={diag.processorDisplayLabel}
              data-testid="diag-processor-model"
            >
              {diag.processorDisplayLabel}
            </dd>
            <dt className="text-slate-400">CPU Architecture</dt>
            <dd className="text-white text-right truncate">
              {diag.cpuArchitecture || 'Unavailable in browser'}
            </dd>
            <dt className="text-slate-400">Logical Threads</dt>
            <dd className="text-white text-right tabular-nums" data-testid="diag-logical-threads">
              {diag.hardwareConcurrency} logical threads (Browser API)
            </dd>
            <dt className="text-slate-400">Approx. RAM</dt>
            <dd className="text-white text-right truncate" data-testid="diag-device-memory">
              {formatHonestMemoryLabel(diag.deviceMemoryGb)}
            </dd>
          </dl>
        </div>

        {/* Card 2: Graphics, Display & Internal Resolution */}
        <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2">
          <div className="font-mono text-[10px] text-cyan-400 font-bold uppercase tracking-wider">
            GRAPHICS, DISPLAY &amp; INTERNAL RENDER TARGET
          </div>
          <dl className="grid grid-cols-2 gap-x-2 gap-y-1.5 font-mono text-[11px]">
            <dt className="text-slate-400">WebGL Context</dt>
            <dd className="text-emerald-300 text-right">
              WebGL {diag.webglVersion || 'N/A'} · MaxTex {diag.maxTextureSize}px
            </dd>
            <dt className="text-slate-400">GPU Renderer</dt>
            <dd
              className={`text-right truncate ${
                diag.gpuExposed ? 'text-cyan-200' : 'text-amber-300'
              }`}
              title={gpuDisplayText}
              data-testid="diag-gpu-renderer"
            >
              {gpuDisplayText}
            </dd>
            <dt className="text-slate-400">WebGPU Adapter</dt>
            <dd
              className="text-slate-200 text-right truncate"
              title={diag.webgpuAdapterDescription || ''}
            >
              {diag.webgpuSupported
                ? diag.webgpuAdapterDescription || 'Supported (Adapter Masked)'
                : diag.consentStatus !== 'granted'
                  ? 'Requires Diagnostics Consent'
                  : 'Not Available'}
            </dd>
            <dt className="text-slate-400">Physical Screen</dt>
            <dd className="text-white text-right tabular-nums">
              {diag.screenWidth} × {diag.screenHeight} ({diag.devicePixelRatio.toFixed(2)}x) ·{' '}
              {estimatedHz ? `~${estimatedHz}Hz` : '...'}
            </dd>
            <dt className="text-slate-400">Internal Render</dt>
            <dd className="text-cyan-200 text-right tabular-nums">
              {diag.internalBufferWidth} × {diag.internalBufferHeight} (
              {diag.effectivePixelRatio.toFixed(2)}x)
            </dd>
            <dt className="text-slate-400">Viewport / Aniso</dt>
            <dd className="text-white text-right truncate">
              {presentation.width}×{presentation.height} ({presentation.orientation}) ·{' '}
              {diag.maxAnisotropy}x
            </dd>
          </dl>
        </div>
      </div>

      {/* Live Frame Pacing, Bottleneck Diagnosis & Three.js Renderer Diagnostics */}
      <div className="p-3.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-3 font-mono">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider">
            REAL-TIME BOTTLENECK PROFILING &amp; ASSET STREAMING CACHE
          </div>
          <span
            data-testid="diag-bottleneck-badge"
            className={`px-2.5 py-0.5 rounded border text-[10px] font-bold uppercase ${bottleneckColor}`}
          >
            {diag.metrics.bottleneckDiagnosis}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center">
          <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800/80">
            <div className="text-[9px] text-slate-400 uppercase">LIVE / TARGET FPS</div>
            <div className="text-sm font-bold text-emerald-300 tabular-nums">
              {diag.metrics.avgFps > 0 ? Math.round(diag.metrics.avgFps) : '--'}{' '}
              <span className="text-[10px] text-slate-400">/ {diag.effectiveFpsTarget}</span>
            </div>
          </div>
          <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800/80">
            <div className="text-[9px] text-slate-400 uppercase">AVG / MED / P95</div>
            <div className="text-[11px] font-bold text-white tabular-nums mt-0.5">
              {diag.metrics.avgFrameMs.toFixed(1)} / {diag.metrics.medianFrameMs.toFixed(1)} /{' '}
              {diag.metrics.p95FrameMs.toFixed(1)} ms
            </div>
          </div>
          <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800/80">
            <div className="text-[9px] text-slate-400 uppercase">CPU STEP</div>
            <div className="text-xs font-bold text-cyan-300 tabular-nums mt-0.5">
              {diag.metrics.avgCpuMs.toFixed(1)} ms
            </div>
          </div>
          <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800/80">
            <div className="text-[9px] text-slate-400 uppercase">DISPLAY / GPU</div>
            <div className="text-[11px] font-bold text-slate-200 tabular-nums mt-0.5">
              ~{estimatedHz || diag.measuredRefreshHz}Hz ·{' '}
              {diag.metrics.gpuTimingAvailable && diag.metrics.gpuFrameMs !== null
                ? `${diag.metrics.gpuFrameMs.toFixed(1)}ms`
                : 'Timer N/A'}
            </div>
          </div>
          <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800/80">
            <div className="text-[9px] text-slate-400 uppercase">INTERNAL RES</div>
            <div className="text-[11px] font-bold text-cyan-300 tabular-nums mt-0.5">
              {diag.internalBufferWidth}×{diag.internalBufferHeight} ({Math.round(diag.metrics.dynamicRenderScale * 100)}%)
            </div>
          </div>
          <div className="p-2 rounded-lg bg-slate-900/70 border border-slate-800/80">
            <div className="text-[9px] text-slate-400 uppercase">NET RTT</div>
            <div className="text-xs font-bold text-sky-300 tabular-nums mt-0.5">
              {diag.metrics.networkRttMs > 0 ? `${diag.metrics.networkRttMs} ms` : 'Local'}
            </div>
          </div>
        </div>

        <div className="text-[10px] text-slate-300 leading-snug space-y-1">
          <div>
            <span className="text-slate-500 uppercase">Diagnosis:</span> {diag.metrics.bottleneckDetail}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[10px]">
            <span>
              <span className="text-slate-500 uppercase">Frame Policy:</span>{' '}
              <span className={diag.refreshRateGated ? 'text-amber-300' : 'text-cyan-200'}>
                {diag.refreshRateNote}
              </span>
            </span>
            <span>
              <span className="text-slate-500 uppercase">Thermal State:</span>{' '}
              <span className={diag.metrics.thermalThrottleDetected ? 'text-amber-300' : 'text-emerald-300'}>
                {diag.thermalStateLabel}
              </span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-800/80 text-[10px]">
          <div>
            <span className="text-slate-500">DRAW CALLS:</span>{' '}
            <span className="text-white font-bold tabular-nums">{diag.drawCalls}</span>
          </div>
          <div>
            <span className="text-slate-500">TRIANGLES:</span>{' '}
            <span className="text-white font-bold tabular-nums">
              {diag.triangles.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="text-slate-500">GEO / TEX:</span>{' '}
            <span className="text-white font-bold tabular-nums">
              {diag.geometries} / {diag.textures}
            </span>
          </div>
          <div data-testid="diag-asset-budget">
            <span className="text-slate-500">STREAM CACHE:</span>{' '}
            <span className="text-cyan-300 font-bold tabular-nums">
              {(diag.assetBudget.estimatedUsedBytes / (1024 * 1024)).toFixed(1)}/
              {(diag.assetBudget.budgetBytes / (1024 * 1024)).toFixed(0)} MB (
              {diag.assetBudget.activeAssets})
            </span>
          </div>
        </div>
      </div>

      {/* Manual Processor / Hardware Profile Hint Selector (PART 14) */}
      <div className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-mono text-[11px] text-cyan-400 font-bold uppercase">
              MANUAL PROCESSOR / DEVICE PROFILE HINT (OPTIONAL)
            </div>
            <div className="text-[10px] text-slate-400">
              Select your SoC or GPU family if browser privacy hides your chip. Always validated
              against actual runtime frame pacing.
            </div>
          </div>
          <span className="font-mono text-[10px] text-slate-300">
            Active Hint: <strong className="text-cyan-200">{diag.manualProcessorLabel}</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase mb-1">
              Processor / GPU Family
            </label>
            <select
              data-testid="manual-processor-profile-select"
              value={settings.manualProcessorProfile || 'auto'}
              onChange={(e) => {
                AudioManager.playUiClick();
                onUpdateSettings({
                  ...settings,
                  manualProcessorProfile: e.target.value as ManualProcessorProfileId,
                  graphicsQuality: 'auto',
                });
              }}
              className="w-full min-h-[38px] px-2.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-xs"
            >
              {MANUAL_PROCESSOR_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase mb-1">
              Optional Custom Device / Chip Note (Local Only)
            </label>
            <input
              type="text"
              data-testid="custom-device-note-input"
              maxLength={48}
              placeholder="e.g. Galaxy A15 / Snapdragon 680 / RTX 3060"
              value={settings.customDeviceModelNote || ''}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  customDeviceModelNote: e.target.value,
                })
              }
              className="w-full min-h-[38px] px-2.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-xs placeholder:text-slate-600"
            />
          </div>
        </div>

        {diag.manualHintOverriddenByRuntime && (
          <div className="p-2 rounded bg-amber-950/50 border border-amber-500/40 font-mono text-[10px] text-amber-200">
            Runtime Calibration Active: Actual frame times required stepping below your selected
            processor hint to maintain smooth combat stability.
          </div>
        )}
      </div>

      {/* Quick Device Performance Profile Override Cards */}
      <div className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2.5">
        <div>
          <div className="font-mono text-[11px] text-cyan-400 font-bold uppercase">
            QUICK DEVICE PERFORMANCE PROFILES
          </div>
          <div className="text-[10px] text-slate-400">
            One-tap balanced presets tuned for 720p–1080p mobile targets and high-FPS desktop play.
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {MANUAL_DEVICE_PROFILES.map((prof) => {
            const active = (settings.manualDeviceProfile || 'auto') === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                data-testid={`manual-device-profile-${prof.id}`}
                onClick={() => {
                  AudioManager.playUiClick();
                  onUpdateSettings(prof.apply(settings));
                }}
                className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-950/60 border-cyan-400 text-white'
                    : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-600'
                }`}
              >
                <div className="font-mono font-bold text-[11px]">{prof.label}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{prof.summary}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Granular Independent Graphics Controls */}
      <div className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-3">
        <div className="font-mono text-[11px] text-cyan-400 font-bold uppercase">
          INDEPENDENT GRAPHICS &amp; FRAME PACING CONTROLS
        </div>

        {/* Quality & Frame-Rate Profile Row */}
        <div className="space-y-1">
          <div className="text-[10px] font-mono text-slate-400 uppercase">
            PERFORMANCE MODE &amp; GRAPHICS PRESET
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-1.5">
            {presetOptions.map((p) => {
              const active = settings.graphicsQuality === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  data-testid={`graphics-preset-${p.id}`}
                  onClick={() => {
                    AudioManager.playUiClick();
                    onUpdateSettings({ ...settings, graphicsQuality: p.id });
                  }}
                  className={`min-h-[38px] px-1.5 rounded border font-mono text-[10px] font-bold cursor-pointer ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Resolution Target Selector */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 uppercase">
            <span>INTERNAL 3D RESOLUTION TARGET</span>
            <span className="text-cyan-300 normal-case">
              Live Buffer: {diag.internalBufferWidth}×{diag.internalBufferHeight}
              {diag.isNative1080pOrHigher ? ' (True 1080p+)' : ''}
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {resolutionTargetOptions.map((r) => {
              const active = (settings.resolutionTarget || 'auto') === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  data-testid={`resolution-target-${r.id}`}
                  onClick={() => {
                    AudioManager.playUiClick();
                    onUpdateSettings({ ...settings, resolutionTarget: r.id });
                  }}
                  className={`min-h-[36px] px-2 rounded border font-mono text-[10px] font-bold cursor-pointer ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Texture / Effects / Animation / Environment LOD Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase mb-1">
              Texture Quality
            </label>
            <select
              value={settings.textureQuality || 'high'}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  textureQuality: e.target.value as GameSettings['textureQuality'],
                  anisotropy:
                    e.target.value === 'ultra'
                      ? 16
                      : e.target.value === 'high'
                      ? 8
                      : e.target.value === 'medium'
                      ? 4
                      : 1,
                })
              }
              className="w-full min-h-[38px] px-2.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-xs"
            >
              <option value="low">Low (64px Safe)</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="ultra">Ultra (16x Aniso)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase mb-1">
              Effects Quality
            </label>
            <select
              value={settings.effectsQuality || 'high'}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  effectsQuality: e.target.value as GameSettings['effectsQuality'],
                  particlesEnabled: e.target.value !== 'low',
                  bloomEnabled: e.target.value === 'ultra',
                })
              }
              className="w-full min-h-[38px] px-2.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-xs"
            >
              <option value="low">Low (Performance)</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="ultra">Ultra (Bloom + Sparks)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase mb-1">
              Animation Detail
            </label>
            <select
              value={settings.animationQuality || 'high'}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  animationQuality: e.target.value as GameSettings['animationQuality'],
                })
              }
              className="w-full min-h-[38px] px-2.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-xs"
            >
              <option value="low">Low (Aggressive LOD)</option>
              <option value="medium">Medium</option>
              <option value="high">High (Full Rig)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-mono text-slate-400 uppercase mb-1">
              Environment LOD
            </label>
            <select
              value={settings.environmentLod || 'high'}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  environmentLod: e.target.value as GameSettings['environmentLod'],
                })
              }
              className="w-full min-h-[38px] px-2.5 rounded bg-slate-950 border border-slate-700 text-white font-mono text-xs"
            >
              <option value="low">Low (Mobile Culling)</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="ultra">Ultra (Max Detail)</option>
            </select>
          </div>
        </div>

        {/* Render Scale, Particle Density & FPS Limit */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div>
            <label className="flex justify-between text-slate-300 font-mono text-[11px] mb-1">
              <span>Render Scale</span>
              <span className="text-cyan-300 tabular-nums">
                {Math.round(settings.renderScale * 100)}%
              </span>
            </label>
            <input
              type="range"
              min={0.55}
              max={1.25}
              step={0.05}
              value={settings.renderScale}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  renderScale: Number(e.target.value),
                })
              }
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <label className="flex justify-between text-slate-300 font-mono text-[11px] mb-1">
              <span>Particle Density</span>
              <span className="text-cyan-300 tabular-nums">
                {Math.round((settings.particleDensity ?? 1.0) * 100)}%
              </span>
            </label>
            <input
              type="range"
              min={0.25}
              max={1.5}
              step={0.05}
              value={settings.particleDensity ?? 1.0}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  particleDensity: Number(e.target.value),
                })
              }
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="text-[10px] font-mono text-slate-400 uppercase mb-1">
              FPS LIMIT (GATED TO ~{effectiveDisplayHz}Hz DISPLAY)
            </div>
            <div className="flex flex-wrap gap-1">
              {fpsCapOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!opt.supported}
                  title={opt.reason}
                  onClick={() => opt.supported && onUpdateSettings({ ...settings, fpsCap: opt.value })}
                  className={`px-2 py-1.5 rounded border font-mono text-[10px] ${
                    !opt.supported
                      ? 'bg-slate-950/60 border-slate-800/70 text-slate-600 cursor-not-allowed line-through'
                      : settings.fpsCap === opt.value
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold cursor-pointer'
                      : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white cursor-pointer'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-1 text-slate-300">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.adaptiveDynamicResolution}
              onChange={(e) =>
                onUpdateSettings({ ...settings, adaptiveDynamicResolution: e.target.checked })
              }
            />
            <span>Adaptive Dynamic Resolution Scaling</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.shadowsEnabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, shadowsEnabled: e.target.checked })
              }
            />
            <span>Real-Time Shadows</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.antialiasing}
              onChange={(e) =>
                onUpdateSettings({ ...settings, antialiasing: e.target.checked })
              }
            />
            <span>Antialiasing (Reload Context)</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              data-testid="toggle-hud-perf-monitor"
              checked={settings.showDiagnostics}
              onChange={(e) =>
                onUpdateSettings({ ...settings, showDiagnostics: e.target.checked })
              }
            />
            <span>Show Performance Monitor Overlay in Gameplay</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  reducedMotion: e.target.checked,
                  uiAnimationIntensity: e.target.checked ? 'reduced' : 'full',
                })
              }
            />
            <span>Reduced UI Motion</span>
          </label>
        </div>
      </div>

      {/* Honest PC & Mobile GPU Capability Matrix (WebGL2 Active vs Native PC DX12/Vulkan Only) */}
      <div
        data-testid="gpu-capability-matrix-card"
        className="p-4 rounded-xl bg-slate-950/85 border border-cyan-500/30 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-300">
              GRAPHICS ENGINE &amp; GPU CAPABILITY MATRIX
            </div>
            <div className="font-display font-bold text-sm text-white uppercase mt-0.5">
              {gpuCapabilityMatrix.generationLabel}
            </div>
          </div>
          <span className="font-mono text-[10px] text-emerald-300 font-bold">
            ACTIVE ENGINE: {gpuCapabilityMatrix.webGpuEvaluation.activeBackend}
          </span>
        </div>

        {/* WebGPU Honest Runtime Assessment */}
        <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 font-mono text-[10px] space-y-1">
          <div className="text-cyan-200 font-bold">
            WEBGPU PROBE: {gpuCapabilityMatrix.webGpuEvaluation.statusLabel}
          </div>
          <div className="text-slate-400 leading-relaxed">
            {gpuCapabilityMatrix.webGpuEvaluation.recommendation}
          </div>
        </div>

        {/* Two-Column Separation: Active Web Features vs Native-Only PC SDK Technologies */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 font-mono text-[10px]">
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-950/15 p-3 space-y-2">
            <div className="text-emerald-300 font-bold uppercase tracking-wider">
              AVAILABLE NOW IN WEB CLIENT
            </div>
            {gpuCapabilityMatrix.webEngineFeatures.map((feat) => (
              <div key={feat.id} className="border-t border-slate-800/80 pt-1.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-white font-bold">{feat.label}</span>
                  <span className="text-emerald-300 shrink-0">{feat.stateLabel}</span>
                </div>
                <div className="text-slate-400 leading-snug">{feat.detail}</div>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-amber-500/25 bg-amber-950/10 p-3 space-y-2">
            <div className="text-amber-300 font-bold uppercase tracking-wider">
              NATIVE PC BACKEND REQUIRED (NOT FAKED IN WEBGL)
            </div>
            {gpuCapabilityMatrix.nativePcOnlyFeatures.map((feat) => (
              <div key={feat.id} className="border-t border-slate-800/80 pt-1.5 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-200 font-bold">{feat.label}</span>
                  <span
                    className={
                      feat.state === 'hardware_unsupported'
                        ? 'text-rose-300 shrink-0'
                        : 'text-amber-300 shrink-0'
                    }
                  >
                    {feat.stateLabel}
                  </span>
                </div>
                <div className="text-slate-400 leading-snug">{feat.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Honest Privacy & Browser Limitation Note */}
      <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800/90 font-mono text-[10px] text-slate-400 leading-relaxed">
        <strong className="text-slate-200">HONEST HARDWARE REPORTING &amp; PRIVACY:</strong> Web
        browsers intentionally restrict physical CPU/SoC model names, exact free RAM, GPU VRAM, and
        thermal temperatures. OPERATION ZERO displays only verified browser-exposed signals locally,
        never transmits hardware identifiers to game servers, and never simulates native GPU SDKs
        (DLSS / Frame Generation / Reflex) in browser JavaScript.
      </div>
    </div>
  );
};
