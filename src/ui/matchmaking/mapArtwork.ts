import type { ControllerFamily } from '../../input/InputManager';

export interface MapVisualAsset {
  id: string;
  imageUrl: string;
  fallbackGradient: string;
  accentHex: string;
}

export const MAP_VISUAL_ASSETS: Record<string, MapVisualAsset> = {
  neon_foundry: {
    id: 'neon_foundry',
    imageUrl: '/src/assets/images/map_neon_foundry_1795705233980.jpg',
    fallbackGradient: 'linear-gradient(135deg, #0b1422 0%, #10253a 55%, #070d17 100%)',
    accentHex: '#22d3ee',
  },
  dustline_outpost: {
    id: 'dustline_outpost',
    imageUrl: '/src/assets/images/map_dustline_outpost_1795705234940.jpg',
    fallbackGradient: 'linear-gradient(135deg, #241910 0%, #3d2817 55%, #120d09 100%)',
    accentHex: '#f59e0b',
  },
  skyport_terminal: {
    id: 'skyport_terminal',
    imageUrl: '/src/assets/images/map_skyport_terminal_1795705236046.jpg',
    fallbackGradient: 'linear-gradient(135deg, #0d1726 0%, #172b45 55%, #0a101b 100%)',
    accentHex: '#38bdf8',
  },
  cyberia_1999: {
    id: 'cyberia_1999',
    imageUrl: '/src/assets/images/map_cyberia_1999_1795705238004.jpg',
    fallbackGradient: 'linear-gradient(135deg, #140a29 0%, #26114d 55%, #0b0718 100%)',
    accentHex: '#c084fc',
  },
};

export function getMapVisualAsset(mapId: string): MapVisualAsset {
  return MAP_VISUAL_ASSETS[mapId] || MAP_VISUAL_ASSETS.neon_foundry;
}

const OPERATOR_LABELS: Record<string, string> = {
  char_vanguard_default: 'Vanguard MK-IX Aegis',
  char_kuro_oni_omega: 'Kuro-Oni MK-X Shogun',
  char_foundry_hazard: 'Foundry Hazard Spec',
  char_cobalt_spectre: 'Cobalt Spectre',
  char_crimson_apex: 'Apex Striker Chassis',
  char_cyber_ronin_99: 'Cyber-Ronin 1999',
  char_emerald_phantom: 'Bio-Viper Operative',
  char_bio_viper: 'Bio-Viper Operative',
};

export function getOperatorDisplayName(operatorId?: string): string {
  if (!operatorId) return 'Vanguard MK-IX Aegis';
  return OPERATOR_LABELS[operatorId] || operatorId.replace(/^char_/, '').replace(/_/g, ' ');
}

export function formatKeyCodeLabel(code?: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  switch (code) {
    case 'Space':
      return 'Space';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'Shift';
    case 'ControlLeft':
    case 'ControlRight':
      return 'Ctrl';
    case 'AltLeft':
    case 'AltRight':
      return 'Alt';
    case 'Escape':
      return 'Esc';
    case 'Tab':
      return 'Tab';
    case 'Enter':
      return 'Enter';
    case 'Backquote':
      return '`';
    default:
      return code;
  }
}

export function formatControllerButtonLabel(
  buttonIndex: number | undefined,
  family: ControllerFamily | string = 'xbox'
): string {
  if (buttonIndex === undefined || buttonIndex === null) return '—';
  const isPlayStation = family === 'playstation';
  const isNintendo = family === 'nintendo';

  switch (buttonIndex) {
    case 0:
      return isPlayStation ? 'Cross' : isNintendo ? 'B' : 'A';
    case 1:
      return isPlayStation ? 'Circle' : isNintendo ? 'A' : 'B';
    case 2:
      return isPlayStation ? 'Square' : isNintendo ? 'Y' : 'X';
    case 3:
      return isPlayStation ? 'Triangle' : isNintendo ? 'X' : 'Y';
    case 4:
      return isPlayStation ? 'L1' : isNintendo ? 'L' : 'LB';
    case 5:
      return isPlayStation ? 'R1' : isNintendo ? 'R' : 'RB';
    case 6:
      return isPlayStation ? 'L2' : isNintendo ? 'ZL' : 'LT';
    case 7:
      return isPlayStation ? 'R2' : isNintendo ? 'ZR' : 'RT';
    case 8:
      return isPlayStation ? 'Create' : isNintendo ? 'Minus' : 'View';
    case 9:
      return isPlayStation ? 'Options' : isNintendo ? 'Plus' : 'Menu';
    case 10:
      return 'L3';
    case 11:
      return 'R3';
    case 12:
      return 'D-Pad Up';
    case 13:
      return 'D-Pad Down';
    case 14:
      return 'D-Pad Left';
    case 15:
      return 'D-Pad Right';
    default:
      return `Btn ${buttonIndex}`;
  }
}
