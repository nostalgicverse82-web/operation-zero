import React from 'react';
import { WEAPONS, WeaponId } from '../../shared/weapons';

export function OperationZeroEmblem({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer Dark Armor Shield */}
      <polygon
        points="32,3 58,16 58,48 32,61 6,48 6,16"
        fill="#0b111e"
        stroke="#06b6d4"
        strokeWidth="2.5"
      />
      {/* Interior Geometric Frame */}
      <polygon
        points="32,10 51,20 51,44 32,54 13,44 13,20"
        fill="#111a2e"
        stroke="#38bdf8"
        strokeOpacity="0.45"
        strokeWidth="1.5"
      />
      {/* Tactical Crosshair Reticle Bars */}
      <line x1="32" y1="6" x2="32" y2="19" stroke="#22d3ee" strokeWidth="2.5" />
      <line x1="32" y1="45" x2="32" y2="58" stroke="#22d3ee" strokeWidth="2.5" />
      <line x1="8" y1="32" x2="20" y2="32" stroke="#22d3ee" strokeWidth="2.5" />
      <line x1="44" y1="32" x2="56" y2="32" stroke="#22d3ee" strokeWidth="2.5" />
      {/* Zero Core Ring & Slash */}
      <circle cx="32" cy="32" r="10" stroke="#f8fafc" strokeWidth="3.5" />
      <line x1="25" y1="39" x2="39" y2="25" stroke="#06b6d4" strokeWidth="3" />
    </svg>
  );
}

export function WeaponSilhouetteIcon({
  weaponId,
  className = 'w-16 h-7',
  variant = 'default',
  accentColorOverride,
  secondaryColorOverride,
  bodyColorOverride,
}: {
  weaponId: WeaponId;
  className?: string;
  variant?: 'default' | 'blueprint' | 'carnival' | 'cyber' | 'custom';
  accentColorOverride?: string;
  secondaryColorOverride?: string;
  bodyColorOverride?: string;
}) {
  const def = WEAPONS[weaponId] || WEAPONS.assault_rifle;
  const id = def.id;

  // Determine palette based on variant or weapon identity
  let bodyFill = '#262936';
  let upperFill = '#363b4d';
  let detailFill = '#171922';
  let stroke = accentColorOverride || '#64748b';
  let highlight = secondaryColorOverride || '#94a3b8';

  if (variant === 'blueprint') {
    bodyFill = 'rgba(186, 230, 253, 0.38)';
    upperFill = 'rgba(224, 242, 254, 0.58)';
    detailFill = 'rgba(125, 211, 252, 0.45)';
    stroke = '#e0f2fe';
    highlight = '#ffffff';
  } else if (variant === 'carnival') {
    bodyFill = '#ec4899';
    upperFill = '#312e81';
    detailFill = '#06b6d4';
    stroke = '#f472b6';
    highlight = '#22d3ee';
  } else if (variant === 'cyber') {
    bodyFill = '#10b981';
    upperFill = '#064e3b';
    detailFill = '#a3e635';
    stroke = '#34d399';
    highlight = '#bef264';
  } else if (variant === 'custom' && accentColorOverride) {
    bodyFill = secondaryColorOverride || '#1e2330';
    upperFill = accentColorOverride;
    detailFill = bodyColorOverride || '#0f141d';
    stroke = accentColorOverride;
    highlight = bodyColorOverride || secondaryColorOverride || '#f8fafc';
  } else {
    // Authentic weapon-specific factory finishes matching reference screenshot
    if (id === 'ak47' || id === 'rpk' || id === 'svd_dragunov' || id === 'sks' || id === 'winchester' || id === 'thompson') {
      // Classic blued steel + warm reddish-amber wood furniture
      bodyFill = '#272a35';
      upperFill = '#b45309';
      detailFill = '#78350f';
      stroke = '#d97706';
      highlight = '#94a3b8';
    } else if (id === 'scar' || id === 'm14' || id === 'm249') {
      // FN SCAR Desert Tan / FDE monolithic upper + matte black lower
      bodyFill = '#a18868';
      upperFill = '#c2a882';
      detailFill = '#1e2028';
      stroke = '#d6c1a3';
      highlight = '#475569';
    } else if (id === 'groza' || id === 'an94' || id === 'bizon') {
      // Russian dark charcoal + Bakelite orange magazine accent
      bodyFill = '#222530';
      upperFill = '#323645';
      detailFill = '#ea580c';
      stroke = '#f97316';
      highlight = '#64748b';
    } else if (id === 'xm8' || id === 'aug' || id === 'g36') {
      // Tactical polymer grey-blue with gold/cyan sight accents
      bodyFill = '#2d3344';
      upperFill = '#3b4359';
      detailFill = '#1e293b';
      stroke = '#38bdf8';
      highlight = '#facc15';
    } else {
      bodyFill = '#2b303c';
      upperFill = '#3d4454';
      detailFill = '#181b22';
      stroke = '#64748b';
      highlight = '#94a3b8';
    }
  }

  // 1. M4A1 & Classic Carbine Silhouette (Carry handle, A2 triangular front sight, ribbed handguard, collapsible stock)
  if (id === 'm4a1' || id === 'assault_rifle' || id === 'precision_rifle' || id === 'burst_rifle') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        {/* Collapsible Stock */}
        <path d="M4 11H19V17L10 21L4 19V11Z" fill={detailFill} stroke={stroke} strokeWidth="1.1" />
        <rect x="18" y="12" width="6" height="3.5" fill={bodyFill} />
        {/* Lower & Upper Receiver */}
        <path d="M23 10H48V18H25L23 15V10Z" fill={bodyFill} stroke={stroke} strokeWidth="1.2" />
        {/* Iconic M4 Carry Handle */}
        <path d="M26 6.5H45L46 10H25L26 6.5Z" fill={upperFill} stroke={stroke} strokeWidth="1.1" />
        <rect x="29" y="8" width="13" height="1.6" fill="#090a0f" />
        {/* Pistol Grip */}
        <path d="M25 18L21 27H26L30 18H25Z" fill={detailFill} stroke={stroke} strokeWidth="1" />
        {/* Curved STANAG Magazine */}
        <path d="M39 18L42 30H49L46 18H39Z" fill={upperFill} stroke={stroke} strokeWidth="1.1" />
        {/* Ribbed Cylindrical Handguard */}
        <rect x="48" y="10.5" width="21" height="6" rx="1" fill={upperFill} stroke={stroke} strokeWidth="1.1" />
        <line x1="52" y1="11" x2="52" y2="16" stroke={detailFill} strokeWidth="1" />
        <line x1="56" y1="11" x2="56" y2="16" stroke={detailFill} strokeWidth="1" />
        <line x1="60" y1="11" x2="60" y2="16" stroke={detailFill} strokeWidth="1" />
        <line x1="64" y1="11" x2="64" y2="16" stroke={detailFill} strokeWidth="1" />
        {/* A2 Front Sight Triangle */}
        <path d="M69 11L72 5.5H74.5L74 11H69Z" fill={bodyFill} stroke={stroke} strokeWidth="1" />
        {/* Barrel & Flash Hider */}
        <rect x="69" y="12.2" width="21" height="2.4" fill={highlight} />
        <rect x="89" y="11.6" width="5" height="3.6" rx="0.6" fill={bodyFill} stroke={stroke} strokeWidth="0.9" />
      </svg>
    );
  }

  // 2. AK-47 / Kalashnikov Silhouette (Wood stock, curved banana mag, angled gas block)
  if (id === 'ak47' || id === 'an94' || id === 'heavy_assault_rifle') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        {/* Wood Buttstock */}
        <path d="M3 13L21 11.5V16.5L6 21L3 13Z" fill={upperFill} stroke={stroke} strokeWidth="1.1" />
        {/* Stamped Steel Receiver */}
        <path d="M21 10.5H49L47 17.5H21V10.5Z" fill={bodyFill} stroke={highlight} strokeWidth="1.1" />
        {/* Pistol Grip */}
        <path d="M24 17.5L20 26.5H25L28.5 17.5H24Z" fill={upperFill} stroke={stroke} strokeWidth="1" />
        {/* Iconic Curved Banana Magazine */}
        <path d="M39 17.5C41 23 44 27.5 49 30.5L54 28C49.5 25 47 21.5 45.5 17.5H39Z" fill={detailFill} stroke={stroke} strokeWidth="1.1" />
        {/* Wood Handguard & Gas Tube */}
        <rect x="49" y="10" width="18" height="3" fill={bodyFill} />
        <rect x="49" y="12.5" width="19" height="4.2" rx="0.8" fill={upperFill} stroke={stroke} strokeWidth="1.1" />
        {/* Barrel, Angled Gas Block & Front Sight */}
        <rect x="68" y="12.8" width="22" height="2.2" fill={highlight} />
        <path d="M67 10L71 12.8H67V10Z" fill={bodyFill} />
        <path d="M84 12.8L86 7.5H88.5L88 12.8H84Z" fill={bodyFill} stroke={highlight} strokeWidth="0.9" />
      </svg>
    );
  }

  // 3. SCAR / Heavy Battle Rifle Silhouette (Tan monolithic upper, folding stock, straight mag)
  if (id === 'scar' || id === 'parafal' || id === 'm7' || id === 'kingfisher' || id === 'heavy_rifle') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        {/* Ugg-style Folding Polymer Stock */}
        <path d="M4 10.5H22V17.5L9 19.5L4 17V10.5Z" fill={bodyFill} stroke={stroke} strokeWidth="1.1" />
        {/* Monolithic Flat-Top Upper Receiver (FDE Tan) */}
        <rect x="22" y="9" width="46" height="6.5" rx="0.8" fill={upperFill} stroke={stroke} strokeWidth="1.2" />
        {/* Top Picatinny Rail & Flip Sights */}
        <line x1="23" y1="8.2" x2="67" y2="8.2" stroke={stroke} strokeWidth="1.4" strokeDasharray="2 1.5" />
        <rect x="25" y="5.8" width="2.5" height="3" fill={detailFill} />
        <rect x="63" y="5.8" width="2.5" height="3" fill={detailFill} />
        {/* Lower Receiver, Grip & Straight 7.62 Nato Mag */}
        <path d="M25 15.5H48V19H26L25 15.5Z" fill={detailFill} />
        <path d="M26 18.5L22 27H27L30.5 18.5H26Z" fill={detailFill} stroke={highlight} strokeWidth="0.9" />
        <rect x="39" y="18.5" width="7.5" height="11" transform="rotate(4 39 18.5)" fill={detailFill} stroke={highlight} strokeWidth="1" />
        {/* Barrel & Compensator */}
        <rect x="68" y="11.5" width="22" height="2.4" fill={highlight} />
        <rect x="88" y="10.8" width="5" height="3.8" fill={detailFill} />
      </svg>
    );
  }

  // 4.Bullpup Rifles (FAMAS, GROZA, AUG, P90, TROGON)
  if (id === 'famas' || id === 'groza' || id === 'aug' || id === 'p90' || id === 'trogon') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        {/* Bullpup Rear Receiver & Buttpad */}
        <path d="M8 9.5H62V17.5H10L8 15V9.5Z" fill={bodyFill} stroke={stroke} strokeWidth="1.2" />
        {/* Iconic Carry Handle Arch (FAMAS / Groza) */}
        <path d="M18 5H56L58 9.5H16L18 5Z" fill={upperFill} stroke={stroke} strokeWidth="1.1" />
        <rect x="23" y="7" width="28" height="2.2" fill="#090a10" />
        {/* Bullpup Rear Magazine (behind grip) */}
        <path d="M16 17.5L19 29.5H26L23.5 17.5H16Z" fill={detailFill} stroke={stroke} strokeWidth="1.1" />
        {/* Forward Pistol Grip & Trigger Guard */}
        <path d="M38 17.5L34 27H39.5L43 17.5H38Z" fill={upperFill} stroke={stroke} strokeWidth="1" />
        {/* Forward Foregrip / Suppressor / Barrel */}
        <rect x="62" y="11.5" width="25" height="3.2" rx="1" fill={highlight} stroke={stroke} strokeWidth="0.9" />
      </svg>
    );
  }

  // 5. XM8 / G36 Sleek Integrated-Optic Carbines
  if (id === 'xm8' || id === 'g36') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        <path d="M5 10.5H23L26 9H66L72 12V16L64 17.5H23L7 19.5L5 10.5Z" fill={bodyFill} stroke={stroke} strokeWidth="1.2" />
        <path d="M24 5.5H58L62 9.5H22L24 5.5Z" fill={upperFill} stroke={highlight} strokeWidth="1.1" />
        <ellipse cx="42" cy="7.5" rx="6" ry="1.5" fill={highlight} />
        <path d="M27 17.5L23 26.5H28L31.5 17.5H27Z" fill={detailFill} />
        <path d="M41 17.5L44 29.5H51L47.5 17.5H41Z" fill={upperFill} stroke={stroke} strokeWidth="1" />
        <rect x="72" y="12.5" width="19" height="2.4" fill={highlight} />
      </svg>
    );
  }

  // 6. Crossbow / Bow silhouette
  if (id === 'crossbow') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        <path
          d="M8 15H64L76 4L81 6.5L69 15H88V18H69L81 26.5L76 29L64 18H28L23 27H16L20 18H8V15Z"
          fill={bodyFill}
          stroke={stroke}
          strokeWidth="1.5"
        />
        <line x1="76" y1="5.5" x2="48" y2="16.5" stroke={highlight} strokeWidth="1.2" />
        <line x1="76" y1="27.5" x2="48" y2="16.5" stroke={highlight} strokeWidth="1.2" />
      </svg>
    );
  }

  // 7. Heavy Launchers (FGL-24, M79, MGL140, RGS50)
  if (id === 'fgl24' || id === 'm79' || id === 'mgl140' || id === 'rgs50') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        <path
          d="M6 13H28L33 9.5H78V18.5H56L53 27H46L48 18.5H33L28 28H20L24 18.5H6V13Z"
          fill={bodyFill}
          stroke={stroke}
          strokeWidth="1.5"
        />
        {id === 'mgl140' && (
          <rect x="36" y="8" width="18" height="13" rx="2" fill={upperFill} stroke={highlight} strokeWidth="1.4" />
        )}
        <rect x="78" y="11" width="10" height="9" rx="1" fill={upperFill} stroke={highlight} strokeWidth="1.1" />
      </svg>
    );
  }

  // 8. Rotary / Belt-fed LMGs (Gatling, Kord, M249, M60, RPK)
  if (id === 'gatling' || id === 'kord' || id === 'm249' || id === 'm60' || id === 'rpk') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        <path
          d="M4 13H24L28 8.5H68V12H91V17.5H68L63 20H56V29H41V20H30L25 28H18L22 20H4V13Z"
          fill={bodyFill}
          stroke={stroke}
          strokeWidth="1.5"
        />
        <line x1="68" y1="14.8" x2="91" y2="14.8" stroke={highlight} strokeWidth="1.4" />
        <rect x="42" y="19.5" width="13" height="9" rx="1.5" fill={upperFill} stroke={highlight} strokeWidth="1.1" />
      </svg>
    );
  }

  // 9. Pistols, Revolvers & Hand-Cannons
  if (def.category === 'Pistol' || def.archetype === 'pistol') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        <path
          d="M24 10H68V17H43L37 29H27L32 17.5H24V10Z"
          fill={bodyFill}
          stroke={stroke}
          strokeWidth="1.6"
        />
        <rect x="26" y="7.5" width="38" height="3.2" rx="0.8" fill={upperFill} stroke={highlight} strokeWidth="1" />
        {def.suppressed && (
          <rect x="68" y="11" width="19" height="4.8" rx="1" fill={detailFill} stroke={highlight} strokeWidth="1.2" />
        )}
      </svg>
    );
  }

  // 10. Sniper & Marksman Rifles (AWM, Kar98k, M82B, M24, SVD, Woodpecker, SKS)
  if (def.category === 'Sniper' || def.category === 'DMR' || def.archetype === 'sniper_rifle') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        <path
          d="M3 14.5H21L26 11H62V13.5H93V16H62L57 18.5H46L48 27H40L39 18.5H28L24 27H18L21 18.5H3V14.5Z"
          fill={bodyFill}
          stroke={stroke}
          strokeWidth="1.5"
        />
        {/* High-Power Telescopic Scope */}
        <path d="M29 5.5H59L56 9.5H32L29 5.5Z" fill={upperFill} stroke={highlight} strokeWidth="1.2" />
        <rect x="35" y="9" width="3" height="2.5" fill={detailFill} />
        <rect x="50" y="9" width="3" height="2.5" fill={detailFill} />
      </svg>
    );
  }

  // 11. Submachine Guns (MP40, Vector, UMP, MP5, Thompson, MAC-10)
  if (def.category === 'SMG' || def.archetype === 'smg') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        <path
          d="M12 12.5H27L31 9H64V15H80V17.5H64L59 30H52L55 18.5H39L35 28H28L31 18.5H12V12.5Z"
          fill={bodyFill}
          stroke={stroke}
          strokeWidth="1.5"
        />
        <rect x="37" y="6" width="14" height="3.2" rx="0.8" fill={upperFill} stroke={highlight} strokeWidth="1" />
      </svg>
    );
  }

  // 12. Shotguns (M1887, M1014, SPAS-12, MAG-7, M590)
  if (def.category === 'Shotgun' || def.archetype === 'shotgun') {
    return (
      <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
        <path
          d="M5 14H25L30 10.5H82V15H90V18H50L45 19.5H30L24 28H16L20 19H5V14Z"
          fill={bodyFill}
          stroke={stroke}
          strokeWidth="1.5"
        />
        <rect x="42" y="15" width="30" height="3.8" rx="0.8" fill={upperFill} stroke={highlight} strokeWidth="1" />
      </svg>
    );
  }

  // 13. Experimental / Default Rifle fallback
  return (
    <svg viewBox="0 0 96 34" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 13H23L28 9H66L71 12.5H90V16H71L65 18.5H53L57 29.5H49L45 18.5H31L27 27H20L23 18.5H5V13Z"
        fill={bodyFill}
        stroke={stroke}
        strokeWidth="1.5"
      />
      <rect x="34" y="5.5" width="18" height="3.5" rx="0.8" fill={upperFill} stroke={highlight} strokeWidth="1" />
    </svg>
  );
}

export function VitalityShieldSvg({
  state,
}: {
  state: 'full' | 'cracked' | 'empty';
}) {
  const fill =
    state === 'full' ? '#06b6d4' : state === 'cracked' ? '#f59e0b' : 'rgba(15, 23, 42, 0.7)';
  const stroke =
    state === 'full' ? '#67e8f9' : state === 'cracked' ? '#fcd34d' : 'rgba(148, 163, 184, 0.35)';

  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        d="M12 2L4 5.5V11.5C4 16.8 7.4 21.6 12 23C16.6 21.6 20 16.8 20 11.5V5.5L12 2Z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.8"
      />
      {state === 'cracked' && (
        <path d="M12 5L9.5 11L13.5 13.5L10.5 19" stroke="#090c12" strokeWidth="1.8" fill="none" />
      )}
    </svg>
  );
}
