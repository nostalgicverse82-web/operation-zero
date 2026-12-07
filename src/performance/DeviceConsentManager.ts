/**
 * Local-only consent & secure-context capability manager for OPERATION ZERO
 * Device Intelligence & Hardware-Aware Optimization.
 *
 * PRIVACY & HONESTY GUARANTEES:
 * 1. Never collects IMEI, serial numbers, MAC addresses, contacts, files, location, or installed apps.
 * 2. Never transmits detailed device diagnostics to remote servers.
 * 3. Gates high-entropy browser APIs (UA-CH getHighEntropyValues, WebGPU adapter info) behind
 *    explicit one-time in-app user consent.
 * 4. Declining NEVER blocks gameplay — basic low-entropy signals + live frame pacing remain active.
 */

export type DeviceDiagnosticsConsentStatus = 'pending' | 'granted' | 'declined';

export interface StoredExtendedDiagnostics {
  deviceManufacturer: string | null;
  deviceModel: string | null;
  platformVersion: string | null;
  browserFullVersion: string | null;
  processorModelReported: string | null;
  cpuArchitecture: string | null;
  webgpuSupported: boolean;
  webgpuAdapterDescription: string | null;
  nativeBridgeAvailable: boolean;
  capturedAtIso: string;
}

export interface DeviceConsentRecord {
  status: DeviceDiagnosticsConsentStatus;
  decidedAtIso: string | null;
  savedDiagnostics: StoredExtendedDiagnostics | null;
}

export interface SecureContextReport {
  isSecureContext: boolean;
  originProtocol: string;
  isLanHttp: boolean;
  restrictedApis: string[];
  summaryNote: string;
}

export const DEVICE_CONSENT_STORAGE_KEY = 'oz_device_diagnostics_consent_v1';

const DEFAULT_RECORD: DeviceConsentRecord = {
  status: 'pending',
  decidedAtIso: null,
  savedDiagnostics: null,
};

/**
 * Pure secure-context capability evaluator.
 * Detects local HTTP LAN origins (e.g. http://192.168.x.x:3000) where browsers restrict
 * Device Memory, high-entropy Client Hints, WebGPU, and PWA service workers.
 */
export function evaluateSecureContextCapabilities(input?: {
  isSecureContext?: boolean;
  protocol?: string;
  hostname?: string;
  hasDeviceMemory?: boolean;
  hasUserAgentData?: boolean;
  hasWebGpu?: boolean;
}): SecureContextReport {
  const isSecureContext =
    typeof input?.isSecureContext === 'boolean'
      ? input.isSecureContext
      : typeof window !== 'undefined'
        ? Boolean(window.isSecureContext)
        : true;

  const protocol =
    input?.protocol ??
    (typeof window !== 'undefined' ? window.location?.protocol || 'https:' : 'https:');

  const hostname =
    input?.hostname ??
    (typeof window !== 'undefined' ? window.location?.hostname || 'localhost' : 'localhost');

  const isLocalhost =
    hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
  const isLanHttp = !isSecureContext && protocol === 'http:' && !isLocalhost;

  const restrictedApis: string[] = [];
  if (!isSecureContext) {
    restrictedApis.push('navigator.deviceMemory (requires HTTPS/localhost)');
    restrictedApis.push('navigator.userAgentData.getHighEntropyValues (requires HTTPS/localhost)');
    restrictedApis.push('navigator.gpu / WebGPU adapter info (requires HTTPS/localhost)');
    restrictedApis.push('Service Worker / PWA home-screen install (requires HTTPS/localhost)');
  } else {
    if (input?.hasDeviceMemory === false) {
      restrictedApis.push('navigator.deviceMemory (not exposed by this browser)');
    }
    if (input?.hasUserAgentData === false) {
      restrictedApis.push('User-Agent Client Hints (not exposed by this browser)');
    }
    if (input?.hasWebGpu === false) {
      restrictedApis.push('WebGPU adapter info (not available in this browser)');
    }
  }

  const summaryNote = isLanHttp
    ? 'Running over non-secure LAN HTTP. Browser security restricts Device Memory, high-entropy Client Hints, WebGPU, and PWA install until served over HTTPS. Safe baseline profiling & runtime frame-time calibration remain active.'
    : !isSecureContext
      ? 'Running in a non-secure browser context. Some hardware APIs are unavailable by browser design; safe baseline profiling remains active.'
      : 'Secure browser context active (HTTPS or localhost). Browser-permitted optimization APIs can be queried after consent.';

  return {
    isSecureContext,
    originProtocol: protocol,
    isLanHttp,
    restrictedApis,
    summaryNote,
  };
}

function readFromStorage(storage?: Pick<Storage, 'getItem'> | null): DeviceConsentRecord {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return { ...DEFAULT_RECORD };
  try {
    const raw = store.getItem(DEVICE_CONSENT_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_RECORD };
    const parsed = JSON.parse(raw) as Partial<DeviceConsentRecord>;
    const status: DeviceDiagnosticsConsentStatus =
      parsed.status === 'granted' || parsed.status === 'declined' ? parsed.status : 'pending';
    return {
      status,
      decidedAtIso: typeof parsed.decidedAtIso === 'string' ? parsed.decidedAtIso : null,
      savedDiagnostics:
        status === 'granted' && parsed.savedDiagnostics && typeof parsed.savedDiagnostics === 'object'
          ? parsed.savedDiagnostics
          : null,
    };
  } catch {
    return { ...DEFAULT_RECORD };
  }
}

function writeToStorage(
  record: DeviceConsentRecord,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return;
  try {
    store.setItem(DEVICE_CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Ignore private-mode storage quota errors
  }
}

class DeviceConsentManagerImpl {
  private record: DeviceConsentRecord;
  private readonly listeners = new Set<() => void>();

  constructor() {
    this.record = readFromStorage();
  }

  public getRecord(): DeviceConsentRecord {
    return {
      status: this.record.status,
      decidedAtIso: this.record.decidedAtIso,
      savedDiagnostics: this.record.savedDiagnostics
        ? { ...this.record.savedDiagnostics }
        : null,
    };
  }

  public getStatus(): DeviceDiagnosticsConsentStatus {
    return this.record.status;
  }

  public hasDecided(): boolean {
    return this.record.status === 'granted' || this.record.status === 'declined';
  }

  public isDiagnosticsAllowed(): boolean {
    return this.record.status === 'granted';
  }

  public grantConsent(nowIso = new Date().toISOString()): DeviceConsentRecord {
    this.record = {
      ...this.record,
      status: 'granted',
      decidedAtIso: nowIso,
    };
    writeToStorage(this.record);
    this.emit();
    return this.getRecord();
  }

  public declineConsent(nowIso = new Date().toISOString()): DeviceConsentRecord {
    this.record = {
      status: 'declined',
      decidedAtIso: nowIso,
      savedDiagnostics: null,
    };
    writeToStorage(this.record);
    this.emit();
    return this.getRecord();
  }

  public saveExtendedDiagnostics(diag: StoredExtendedDiagnostics): DeviceConsentRecord {
    if (this.record.status !== 'granted') {
      return this.getRecord();
    }
    this.record = {
      ...this.record,
      savedDiagnostics: { ...diag },
    };
    writeToStorage(this.record);
    this.emit();
    return this.getRecord();
  }

  public deleteSavedDiagnostics(): DeviceConsentRecord {
    this.record = {
      ...this.record,
      savedDiagnostics: null,
    };
    writeToStorage(this.record);
    this.emit();
    return this.getRecord();
  }

  public resetForTests(storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null): void {
    this.record = { ...DEFAULT_RECORD };
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    try {
      store?.removeItem?.(DEVICE_CONSENT_STORAGE_KEY);
    } catch {
      // ignore
    }
    this.emit();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener();
      } catch {
        // ignore listener errors
      }
    }
  }
}

export const DeviceConsentManager = new DeviceConsentManagerImpl();
