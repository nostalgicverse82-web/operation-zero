import React, { useEffect, useState } from 'react';
import type { GameSettings } from '../../core/SettingsManager';
import type { ActiveInputScheme, ControllerFamily } from '../../input/InputManager';
import {
  ControllerHardwareDiagram,
  KeyboardMouseDiagram,
  MobileChassisDiagram,
} from './ControlsHardwareDiagrams';

export interface AdaptiveControlsBriefingProps {
  settings: GameSettings;
  activeInputScheme: ActiveInputScheme;
  activeControllerFamily: ControllerFamily;
  activeControllerShortLabel: string;
  mode?: string;
  compact?: boolean;
}

type GuideDeviceTab = 'pc' | 'controller' | 'mobile';

function schemeToTab(scheme: ActiveInputScheme): GuideDeviceTab {
  if (scheme === 'gamepad') return 'controller';
  if (scheme === 'touch') return 'mobile';
  return 'pc';
}

export const AdaptiveControlsBriefing: React.FC<AdaptiveControlsBriefingProps> = ({
  settings,
  activeInputScheme,
  activeControllerFamily,
  activeControllerShortLabel,
  compact = false,
}) => {
  const detectedTab = schemeToTab(activeInputScheme);
  const [selectedTab, setSelectedTab] = useState<GuideDeviceTab>(detectedTab);
  const [userOverrodeTab, setUserOverrodeTab] = useState(false);

  // Auto-follow live input scheme changes unless user manually clicked a preview tab
  useEffect(() => {
    if (!userOverrodeTab) {
      setSelectedTab(detectedTab);
    }
  }, [detectedTab, userOverrodeTab]);

  const detectedLabel =
    activeInputScheme === 'gamepad'
      ? `ACTIVE: ${activeControllerShortLabel || 'CONTROLLER'}`
      : activeInputScheme === 'touch'
      ? 'ACTIVE: MOBILE TOUCH'
      : 'ACTIVE: KEYBOARD & MOUSE';

  return (
    <div
      data-testid="adaptive-controls-briefing"
      className="rounded-lg border border-slate-700/80 bg-[#0b101d]/95 p-3 sm:p-4 space-y-3"
    >
      {/* Header Row + 3-Device Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-widest text-cyan-300 font-bold">
            VISUAL HARDWARE CONTROLS GUIDE
          </div>
          <div className="font-mono text-[10px] text-slate-400 mt-0.5">
            {detectedLabel}
            {selectedTab !== detectedTab && (
              <span className="ml-2 text-amber-300">· Previewing {selectedTab.toUpperCase()}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1" role="tablist" aria-label="Controls Guide Platform">
          {(
            [
              { id: 'pc', label: 'PC' },
              { id: 'controller', label: 'CONTROLLER' },
              { id: 'mobile', label: 'MOBILE' },
            ] as const
          ).map((tab) => {
            const isSelected = selectedTab === tab.id;
            const isDetected = detectedTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-testid={`controls-tab-${tab.id}`}
                onClick={() => {
                  setSelectedTab(tab.id);
                  setUserOverrodeTab(tab.id !== detectedTab);
                }}
                className={`min-h-[36px] px-2.5 sm:px-3 py-1 rounded border font-mono text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                    : 'bg-slate-900/85 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
                {isDetected ? ' ●' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Hardware Illustration */}
      {selectedTab === 'pc' && <KeyboardMouseDiagram settings={settings} compact={compact} />}
      {selectedTab === 'controller' && (
        <ControllerHardwareDiagram
          family={activeControllerFamily}
          shortLabel={activeControllerShortLabel}
          isControllerActive={activeInputScheme === 'gamepad'}
          compact={compact}
        />
      )}
      {selectedTab === 'mobile' && <MobileChassisDiagram settings={settings} compact={compact} />}
    </div>
  );
};
