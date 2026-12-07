import React from 'react';
import { Crosshair, Home, Shield, ShoppingBag, Wrench } from 'lucide-react';
import { AudioManager } from '../../core/AudioManager';
import type { MenuPanel } from '../MainMenu';

export interface MobileBottomNavProps {
  activePanel: MenuPanel;
  onNavigate: (panel: MenuPanel) => void;
  isLandscape: boolean;
}

const PRIMARY_MOBILE_TABS: Array<{
  id: MenuPanel;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'none', label: 'Lobby', icon: Home },
  { id: 'marketplace', label: 'Market', icon: ShoppingBag },
  { id: 'armory', label: 'Armory', icon: Crosshair },
  { id: 'workshop', label: 'Gunsmith', icon: Wrench },
  { id: 'locker', label: 'Locker', icon: Shield },
];

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activePanel,
  onNavigate,
  isLandscape,
}) => {
  return (
    <nav
      aria-label="Primary Mobile Navigation"
      data-testid="mobile-bottom-nav"
      className={`oz-mobile-bottom-nav w-full shrink-0 z-30 select-none ${
        isLandscape ? 'h-[44px]' : 'min-h-[54px]'
      } px-1`}
      style={{
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="grid grid-cols-5 h-full max-w-screen-sm mx-auto">
        {PRIMARY_MOBILE_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activePanel === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              data-testid={`mobile-bottom-tab-${tab.id}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                AudioManager.playUiClick();
                onNavigate(tab.id);
              }}
              className={`relative flex ${
                isLandscape ? 'flex-row gap-1.5 py-1' : 'flex-col gap-0.5 py-1.5'
              } items-center justify-center min-h-[44px] cursor-pointer transition-colors ${
                isActive ? 'text-[#FFD21F]' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 left-2 right-2 h-[2px] bg-[#FFD21F] rounded-full"
                />
              )}
              <Icon className={isLandscape ? 'w-4 h-4 shrink-0' : 'w-[18px] h-[18px] shrink-0'} />
              <span className="font-display font-bold text-[10px] uppercase tracking-wider leading-none whitespace-nowrap">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
