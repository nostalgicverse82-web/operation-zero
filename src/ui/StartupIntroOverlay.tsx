import React, { useEffect, useRef, useState } from 'react';
import { FastForward, Shield, Sparkles } from 'lucide-react';
import { WeaponId } from '../../shared/weapons';
import { AudioManager } from '../core/AudioManager';
import { useResponsivePresentation } from './ResponsivePresentationEngine';
import { WeaponPreview3D } from './WeaponPreview3D';

export interface StartupIntroOverlayProps {
  operatorSkinId: string;
  weaponId: WeaponId;
  weaponSkinId: string;
  profileReady: boolean;
  onComplete: () => void;
}

type IntroSceneIndex = 1 | 2 | 3 | 4 | 5;

const OPERATOR_LABELS: Record<string, { title: string; subtitle: string; accent: string }> = {
  char_vanguard_default: {
    title: 'VANGUARD MK-IX AEGIS',
    subtitle: 'SOVEREIGN TACTICAL ARMOUR // UNIT 01',
    accent: '#FFD21F',
  },
  char_kuro_oni_omega: {
    title: 'KURO-ONI MK-X SHOGUN',
    subtitle: 'CYBER-SAMURAI VANGUARD // UNIT 02',
    accent: '#fb7185',
  },
  char_foundry_hazard: {
    title: 'FOUNDRY HAZARD SPEC',
    subtitle: 'THERMAL INDUSTRIAL BREACHER // UNIT 03',
    accent: '#f59e0b',
  },
  char_cobalt_spectre: {
    title: 'COBALT SPECTRE',
    subtitle: 'STEALTH RECON INFILTRATOR // UNIT 04',
    accent: '#38bdf8',
  },
  char_apex_striker: {
    title: 'APEX STRIKER CHASSIS',
    subtitle: 'ASSAULT EXO-FRAME // UNIT 05',
    accent: '#ef4444',
  },
  char_cyber_ronin: {
    title: 'CYBER-RONIN 1999',
    subtitle: 'NEON STREET SAMURAI // UNIT 06',
    accent: '#a855f7',
  },
  char_bio_viper: {
    title: 'BIO-VIPER OPERATIVE',
    subtitle: 'HAZMAT TOXIN SPECIALIST // UNIT 07',
    accent: '#22c55e',
  },
};

export const StartupIntroOverlay: React.FC<StartupIntroOverlayProps> = ({
  operatorSkinId,
  weaponId,
  weaponSkinId,
  profileReady,
  onComplete,
}) => {
  const [sceneIndex, setSceneIndex] = useState<IntroSceneIndex>(1);
  const [exiting, setExiting] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);
  const [stage3dReady, setStage3dReady] = useState(false);
  const completedRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const presentation = useResponsivePresentation();
  const isPortrait = presentation.orientation === 'portrait';

  const operatorMeta =
    OPERATOR_LABELS[operatorSkinId] ?? OPERATOR_LABELS.char_vanguard_default;

  const finishIntro = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      onCompleteRef.current();
    }, 340);
  };

  useEffect(() => {
    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, []);

  // Real readiness: fonts check
  useEffect(() => {
    let active = true;
    if (typeof document !== 'undefined' && 'fonts' in document && document.fonts?.ready) {
      document.fonts.ready
        .then(() => {
          if (active) setFontsReady(true);
        })
        .catch(() => {
          if (active) setFontsReady(true);
        });
    } else {
      setFontsReady(true);
    }
    return () => {
      active = false;
    };
  }, []);

  // Choreographed 5-scene timeline (~6.8s total) + reduced-motion fast exit
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      finishIntro();
      return;
    }

    AudioManager.playIntroAtmosphere();

    const timers: number[] = [];
    timers.push(
      window.setTimeout(() => {
        setSceneIndex(2);
        AudioManager.playLogoReveal();
      }, 1050)
    );
    timers.push(
      window.setTimeout(() => {
        setSceneIndex(3);
      }, 2400)
    );
    timers.push(
      window.setTimeout(() => {
        setSceneIndex(4);
      }, 4050)
    );
    timers.push(
      window.setTimeout(() => {
        setSceneIndex(5);
      }, 5750)
    );
    timers.push(
      window.setTimeout(() => {
        finishIntro();
      }, 6850)
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        AudioManager.playUiClick();
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  // Real readiness checklist count (3 genuine signals, no fake timer %)
  const readyCount = (fontsReady ? 1 : 0) + (profileReady ? 1 : 0) + (stage3dReady ? 1 : 0);
  const readinessRatio = Math.round((readyCount / 3) * 100);

  const stage3dOpacity =
    sceneIndex >= 3 ? (sceneIndex === 5 ? 'opacity-90' : 'opacity-100') : 'opacity-0';

  return (
    <div
      data-testid="startup-intro-overlay"
      className={`fixed inset-0 z-[95] overflow-hidden bg-[#050811] text-slate-100 select-none transition-opacity duration-300 ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Full-Bleed 3D Tactical Hangar + Selected Operator Stage (mounted early so first frame warms cleanly) */}
      <div
        className={`absolute inset-0 transition-opacity duration-700 ${stage3dOpacity}`}
      >
        <WeaponPreview3D
          weaponId={weaponId}
          skinId={weaponSkinId}
          previewSubject="character"
          characterSkinId={operatorSkinId}
          holdWeaponByDefault={true}
          lobbyShowcase={true}
          cinematicCameraSweep={true}
          showroom={true}
          hideControls={true}
          initialAnimMode="turntable"
          onSceneReady={() => setStage3dReady(true)}
          className="w-full h-full"
        />
      </div>

      {/* Atmospheric vignette & theatrical framing bars */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            sceneIndex <= 2
              ? 'radial-gradient(ellipse at 50% 42%, rgba(16, 26, 48, 0.72) 0%, rgba(5, 8, 17, 0.98) 72%)'
              : 'linear-gradient(180deg, rgba(5, 8, 17, 0.86) 0%, rgba(5, 8, 17, 0.14) 24%, rgba(5, 8, 17, 0.12) 72%, rgba(5, 8, 17, 0.94) 100%)',
        }}
      />

      {/* Scene 1 & 2: Sweeping key-light beam across emblem */}
      {sceneIndex <= 2 && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div
            className="oz-intro-sweep absolute top-0 bottom-0 w-1/3"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(255, 210, 31, 0.14) 50%, transparent 100%)',
            }}
          />
        </div>
      )}

      {/* Top Cinematic Header Bar — Safe-Area Aware */}
      <div
        className="relative z-20 flex items-center justify-between gap-2"
        style={{
          paddingTop: 'max(12px, env(safe-area-inset-top, 0px))',
          paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.2em] text-slate-300 min-w-0 truncate">
          <Shield className="w-4 h-4 text-[#FFD21F] shrink-0" />
          <span className="truncate">OPERATION ZERO // TACTICAL DEPLOYMENT</span>
        </div>

        <button
          type="button"
          data-testid="skip-intro-btn"
          onClick={() => {
            AudioManager.playUiClick();
            finishIntro();
          }}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 bg-[#101726]/95 hover:bg-[#192338] active:scale-95 border border-slate-600 hover:border-[#FFD21F] text-slate-100 hover:text-[#FFD21F] font-display text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer shrink-0"
        >
          <FastForward className="w-3.5 h-3.5" />
          SKIP INTRO
        </button>
      </div>

      {/* Scene 1 & 2 Center Emblem / Title Reveal (Portrait & Landscape Adaptive) */}
      <div
        className={`absolute inset-0 z-10 flex flex-col items-center justify-center ${
          isPortrait ? 'px-5 pb-16' : 'px-6'
        } text-center pointer-events-none transition-all duration-700 ${
          sceneIndex <= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-6'
        }`}
      >
        <div className="inline-flex items-center gap-2 px-3 py-1 mb-3 border border-[#FFD21F]/40 bg-[#0d1424] text-[9px] sm:text-[10px] font-mono uppercase tracking-[0.2em] sm:tracking-[0.24em] text-[#FFD21F] max-w-full">
          <Sparkles className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">
            {sceneIndex === 1 ? 'INITIALIZING HANGAR BAY 01' : 'NEON FOUNDRY COMMAND'}
          </span>
        </div>

        <h1
          className={`font-display ${
            isPortrait
              ? 'text-3xl leading-[1.05] tracking-[0.1em]'
              : 'text-3xl sm:text-5xl md:text-7xl tracking-[0.14em]'
          } font-black uppercase text-white transition-all duration-700 max-w-full break-words ${
            sceneIndex >= 2 ? 'opacity-100 scale-100' : 'opacity-30 scale-95'
          }`}
          style={{
            textShadow: '0 8px 36px rgba(0, 0, 0, 0.9), 0 0 28px rgba(255, 210, 31, 0.22)',
          }}
        >
          OPERATION <span className="text-[#FFD21F]">ZERO</span>
        </h1>

        <p
          className={`mt-2 sm:mt-3 ${
            isPortrait ? 'text-[10px] tracking-[0.16em] max-w-[280px]' : 'text-[11px] sm:text-sm tracking-[0.24em]'
          } font-mono uppercase text-cyan-300 transition-opacity duration-500 ${
            sceneIndex >= 2 ? 'opacity-90' : 'opacity-0'
          }`}
        >
          MULTIPLAYER TACTICAL COMBAT // LIVE 3D ARMORY
        </p>
      </div>

      {/* Scene 3 & 4 Operator & Hangar Presentation Lower Callout */}
      <div
        className={`absolute ${
          isPortrait ? 'bottom-20 text-center flex justify-center' : 'bottom-16 sm:bottom-20'
        } z-20 pointer-events-none transition-all duration-500 ${
          sceneIndex >= 3 && sceneIndex <= 5
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-5'
        }`}
        style={{
          left: 'max(16px, env(safe-area-inset-left, 0px))',
          right: 'max(16px, env(safe-area-inset-right, 0px))',
        }}
      >
        <div
          className={`inline-block max-w-full ${
            isPortrait ? 'border-t-2 px-4 py-2 text-center' : 'border-l-2 pl-3 py-1 pr-4'
          } bg-[#080d18]/88`}
          style={{ borderColor: operatorMeta.accent }}
        >
          <div className="text-[10px] font-mono uppercase tracking-[0.18em] text-cyan-300">
            {sceneIndex === 3
              ? 'HANGAR DECK ILLUMINATION'
              : sceneIndex === 4
              ? 'ACTIVE OPERATOR ON STAGE'
              : 'ENTERING LIVING LOBBY'}
          </div>
          <div className={`font-display ${isPortrait ? 'text-lg' : 'text-xl sm:text-3xl'} font-black uppercase tracking-wider text-white mt-0.5 truncate`}>
            {operatorMeta.title}
          </div>
          <div className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.12em] text-slate-300 truncate">
            {operatorMeta.subtitle}
          </div>
        </div>
      </div>

      {/* Bottom Real Readiness Bar — Safe-Area Aware */}
      <div
        className="absolute left-0 right-0 bottom-0 z-20 flex flex-col gap-1.5"
        style={{
          paddingBottom: 'max(12px, env(safe-area-inset-bottom, 0px))',
          paddingLeft: 'max(16px, env(safe-area-inset-left, 0px))',
          paddingRight: 'max(16px, env(safe-area-inset-right, 0px))',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-slate-300">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <span className={fontsReady ? 'text-emerald-400' : 'text-slate-400'}>
              {fontsReady ? '[OK]' : '[..]'} TYPOGRAPHY
            </span>
            <span className={profileReady ? 'text-emerald-400' : 'text-slate-400'}>
              {profileReady ? '[OK]' : '[..]'} PROFILE
            </span>
            <span className={stage3dReady ? 'text-emerald-400' : 'text-slate-400'}>
              {stage3dReady ? '[OK]' : '[..]'} 3D STAGE
            </span>
          </div>
          <span className="text-[#FFD21F] tabular-nums shrink-0">
            SCENE 0{sceneIndex}/05 · {readinessRatio}% READY
          </span>
        </div>

        <div className="h-1.5 w-full bg-slate-900 border border-slate-700/80 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-cyan-400 via-[#FFD21F] to-amber-300 transition-all duration-500"
            style={{ width: `${Math.max(12, readinessRatio)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
