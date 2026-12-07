import React from 'react';
import { Cpu, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { AudioManager } from '../core/AudioManager';
import { evaluateSecureContextCapabilities } from '../performance/DeviceConsentManager';
import { useResponsivePresentation } from './ResponsivePresentationEngine';

export interface DeviceConsentModalProps {
  onAllow: () => void;
  onDeclineBasic: () => void;
}

const DIAGNOSTIC_SIGNALS = [
  'Device model (when genuinely exposed by your browser)',
  'Platform & operating-system version',
  'Processor architecture & logical core count',
  'Processor model (only where genuinely exposed)',
  'Approximate memory class',
  'Graphics adapter & WebGL / WebGPU capabilities',
  'Screen resolution, pixel ratio & runtime frame performance',
];

/**
 * One-time post-intro Device Optimization Consent presentation.
 * Adapts cleanly to both Portrait (9:16 mobile) and Landscape (widescreen mobile/desktop)
 * with sticky reachable action buttons and safe-area padding.
 */
export const DeviceConsentModal: React.FC<DeviceConsentModalProps> = ({
  onAllow,
  onDeclineBasic,
}) => {
  const presentation = useResponsivePresentation();
  const isCompactLandscape =
    presentation.isCompactLandscape ||
    (presentation.orientation === 'landscape' && presentation.height <= 520);
  const secureReport = evaluateSecureContextCapabilities();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="oz-device-consent-title"
      data-testid="device-consent-modal"
      className="fixed inset-0 z-[92] flex items-center justify-center bg-[#04070f]/92 backdrop-blur-md text-slate-100 select-none"
      style={{
        paddingTop: 'max(10px, env(safe-area-inset-top, 0px))',
        paddingBottom: 'max(10px, env(safe-area-inset-bottom, 0px))',
        paddingLeft: 'max(12px, env(safe-area-inset-left, 0px))',
        paddingRight: 'max(12px, env(safe-area-inset-right, 0px))',
      }}
    >
      <div
        className={`w-full ${
          isCompactLandscape ? 'max-w-3xl max-h-[94dvh]' : 'max-w-lg max-h-[90dvh]'
        } flex flex-col overflow-hidden rounded-lg border border-cyan-400/45 bg-gradient-to-b from-[#0f1628] via-[#0b101e] to-[#080b15] shadow-[0_0_48px_rgba(0,0,0,0.85)]`}
      >
        {/* Top Accent Header */}
        <div
          className={`shrink-0 border-b border-cyan-500/25 bg-[#10192e]/90 ${
            isCompactLandscape ? 'px-4 py-2' : 'px-4 py-3'
          }`}
        >
          <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.22em] text-cyan-300">
            <Cpu className="w-3.5 h-3.5 text-[#FFD21F] shrink-0" />
            <span>ONE-TIME HARDWARE CALIBRATION</span>
          </div>
          <h2
            id="oz-device-consent-title"
            className={`mt-1 font-display font-black uppercase tracking-wider text-white leading-tight ${
              isCompactLandscape ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'
            }`}
          >
            PERSONALIZED DEVICE OPTIMIZATION
          </h2>
          <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-[#FFD21F]">
            LET US CONFIGURE YOUR GAME FOR YOUR HARDWARE
          </p>
        </div>

        {/* Scrollable Body (Adapts to Horizontal 2-Col in Compact Landscape, Vertical Stack in Portrait) */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto ${
            isCompactLandscape
              ? 'px-4 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-3'
              : 'px-4 py-3 space-y-2.5'
          }`}
          style={{ touchAction: 'pan-y' }}
        >
          <div className="space-y-2.5">
            <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
              OPERATION ZERO can use device information made available by your browser or
              supported application environment to select suitable graphics, rendering
              resolution, asset quality and performance settings.
            </p>
            <p className="text-xs text-slate-300 leading-relaxed">
              This helps us deliver the highest sustainable smoothness and image clarity for your
              specific processor and GPU — never guessing from RAM alone.
            </p>

            <div className="rounded border border-emerald-500/30 bg-emerald-950/25 p-2.5 text-[11px] text-emerald-200/95 leading-snug flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-emerald-300">On-Device Privacy First:</span> Used
                solely for local graphics optimization — never for advertising, tracking, IMEI,
                contacts, or location. Kept on your device by default, and changeable or deletable
                anytime in <span className="font-mono text-white">Settings → Device &amp; Performance</span>.
              </div>
            </div>

            {!secureReport.isSecureContext && (
              <div className="rounded border border-amber-400/35 bg-amber-950/30 p-2 text-[10px] font-mono text-amber-200 leading-snug">
                LAN HTTP NOTICE: Your browser limits certain APIs (Device Memory, Client Hints,
                WebGPU) outside HTTPS. OPERATION ZERO will safely use available baseline signals
                and live frame-time calibration.
              </div>
            )}
          </div>

          <div className="rounded border border-slate-700/80 bg-slate-950/70 p-3 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-cyan-300 font-bold">
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>INFORMATION THAT MAY BE AVAILABLE</span>
            </div>
            <ul className="space-y-1 text-[11px] text-slate-300 leading-snug">
              {DIAGNOSTIC_SIGNALS.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="text-[#FFD21F] font-bold shrink-0">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="text-[10px] font-mono text-slate-400 pt-1 border-t border-slate-800/90">
              Availability varies by browser and device. OPERATION ZERO never fabricates hidden
              hardware models.
            </p>
          </div>
        </div>

        {/* Sticky Always-Accessible Action Footer (Never Off-Screen in Portrait OR Landscape) */}
        <div
          className={`shrink-0 border-t border-slate-800 bg-[#090d19]/95 ${
            isCompactLandscape
              ? 'px-4 py-2.5 flex flex-row items-center gap-2.5'
              : 'px-5 py-3.5 flex flex-col gap-2'
          }`}
        >
          <button
            type="button"
            data-testid="device-consent-allow-btn"
            onClick={() => {
              AudioManager.playUiConfirm();
              onAllow();
            }}
            className={`${
              isCompactLandscape ? 'flex-1 py-2.5 text-xs' : 'w-full py-3 text-xs sm:text-sm'
            } min-h-[44px] px-4 rounded bg-gradient-to-r from-[#f59e0b] via-[#fbbf24] to-[#FFD21F] hover:brightness-110 active:scale-[0.99] text-[#110c00] font-display font-black uppercase tracking-wider shadow-[0_0_22px_rgba(255,210,31,0.3)] transition cursor-pointer`}
          >
            ALLOW DEVICE DIAGNOSTICS &amp; OPTIMIZE
          </button>

          <button
            type="button"
            data-testid="device-consent-decline-btn"
            onClick={() => {
              AudioManager.playUiClick();
              onDeclineBasic();
            }}
            className={`${
              isCompactLandscape ? 'flex-1 py-2.5 text-[11px]' : 'w-full py-2.5 text-xs'
            } min-h-[44px] px-4 rounded border border-slate-600/90 bg-slate-900/90 hover:bg-slate-800 hover:border-slate-400 text-slate-200 font-display font-bold uppercase tracking-wider transition cursor-pointer`}
          >
            CONTINUE WITH BASIC AUTO OPTIMIZATION
          </button>
        </div>
      </div>
    </div>
  );
};
