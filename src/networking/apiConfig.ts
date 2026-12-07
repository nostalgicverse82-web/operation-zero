/**
 * Dynamic API & Socket.IO origin configuration.
 *
 * Uses relative same-origin paths by default so LAN clients accessing
 * http://<HOST_LAN_IP>:3000 automatically talk to the same central backend
 * without any hardcoded localhost or private IP addresses.
 *
 * Optionally overridden via VITE_API_BASE_URL / VITE_SOCKET_URL when the
 * frontend and backend are deployed on separate origins.
 */

import {
  type AppRuntimeEnv,
  resolveAppRuntimeEnv,
  validateEndpointUrlForEnv,
} from './runtimeEnv';

const envRecord: Record<string, string | undefined> =
  typeof import.meta !== 'undefined' &&
  (import.meta as { env?: Record<string, string | undefined> }).env
    ? ((import.meta as { env?: Record<string, string | undefined> }).env as Record<
        string,
        string | undefined
      >)
    : {};

export const APP_RUNTIME_ENV: AppRuntimeEnv = resolveAppRuntimeEnv(envRecord);

const apiCheck = validateEndpointUrlForEnv(envRecord.VITE_API_BASE_URL, APP_RUNTIME_ENV);
const socketCheck = validateEndpointUrlForEnv(envRecord.VITE_SOCKET_URL, APP_RUNTIME_ENV);

if (!apiCheck.valid && typeof console !== 'undefined') {
  console.error(`[OPERATION ZERO] Invalid VITE_API_BASE_URL: ${apiCheck.reason}`);
}
if (!socketCheck.valid && typeof console !== 'undefined') {
  console.error(`[OPERATION ZERO] Invalid VITE_SOCKET_URL: ${socketCheck.reason}`);
}

export const API_BASE_URL = apiCheck.valid ? apiCheck.sanitizedUrl : '';
export const SOCKET_BASE_URL =
  (socketCheck.valid ? socketCheck.sanitizedUrl : '') || API_BASE_URL;

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

