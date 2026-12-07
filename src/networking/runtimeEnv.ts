/**
 * Runtime Environment & Production Endpoint Validation for OPERATION ZERO.
 *
 * Strictly separates:
 * - development: Local PC dev server & Wi-Fi LAN testing (localhost / 192.168.x.x allowed)
 * - staging: Pre-production HTTPS/WSS testing
 * - production: Public web & Google Play Store Android release (HTTPS/WSS only;
 *               local/private LAN URLs are explicitly rejected!)
 */

export type AppRuntimeEnv = 'development' | 'staging' | 'production';

const PRIVATE_OR_LOCAL_HOST_PATTERN =
  /^(localhost|127\.0\.0\.1|0\.0\.0\.0|::1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})$/i;

export function resolveAppRuntimeEnv(envSource?: Record<string, string | undefined>): AppRuntimeEnv {
  const explicit = String(envSource?.VITE_APP_ENV || '').trim().toLowerCase();
  if (explicit === 'production' || explicit === 'prod') return 'production';
  if (explicit === 'staging' || explicit === 'stage') return 'staging';
  if (explicit === 'development' || explicit === 'dev') return 'development';

  const mode = String(envSource?.MODE || envSource?.NODE_ENV || '').trim().toLowerCase();
  if (mode === 'production') return 'production';
  if (mode === 'staging') return 'staging';
  return 'development';
}

export function isLocalOrPrivateHost(hostname: string): boolean {
  const clean = hostname.trim().replace(/^\[|\]$/g, '');
  if (!clean) return false;
  return PRIVATE_OR_LOCAL_HOST_PATTERN.test(clean) || clean.endsWith('.local');
}

export interface EndpointValidationResult {
  valid: boolean;
  sanitizedUrl: string;
  reason?: string;
}

/**
 * Validates an API or Socket.IO endpoint URL against the active environment.
 * - Empty string is valid for same-origin web hosting (relative `/api/*` and current origin).
 * - In `production`, refuses `localhost`, private LAN IPs (`192.168.*`, `10.*`, `172.16-31.*`),
 *   and plaintext `http://` / `ws://` endpoints.
 */
export function validateEndpointUrlForEnv(
  rawUrl: string | undefined | null,
  appEnv: AppRuntimeEnv
): EndpointValidationResult {
  const trimmed = String(rawUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return { valid: true, sanitizedUrl: '' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      sanitizedUrl: '',
      reason: `Malformed endpoint URL: "${trimmed}"`,
    };
  }

  const proto = parsed.protocol.toLowerCase();
  if (proto !== 'https:' && proto !== 'http:' && proto !== 'wss:' && proto !== 'ws:') {
    return {
      valid: false,
      sanitizedUrl: '',
      reason: `Unsupported protocol "${parsed.protocol}" in endpoint URL.`,
    };
  }

  if (appEnv === 'production') {
    if (isLocalOrPrivateHost(parsed.hostname)) {
      return {
        valid: false,
        sanitizedUrl: '',
        reason: `Production builds cannot target local or private LAN host "${parsed.hostname}". Configure a public HTTPS/WSS endpoint.`,
      };
    }
    if (proto === 'http:' || proto === 'ws:') {
      return {
        valid: false,
        sanitizedUrl: '',
        reason: `Production builds require TLS (https:// or wss://), received "${parsed.protocol}".`,
      };
    }
  }

  return { valid: true, sanitizedUrl: trimmed };
}
