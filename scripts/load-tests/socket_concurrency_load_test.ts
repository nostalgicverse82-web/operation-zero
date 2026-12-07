/**
 * OPERATION ZERO — Reproducible Socket.IO Concurrency & Reconnect-Storm Load Test
 *
 * SAFETY GUARD: Refuses non-localhost targets unless `--allow-remote` is explicitly passed,
 * and caps local dev runs to <= 100 synthetic sockets so the dev container is never flooded.
 *
 * Usage:
 *   npx tsx scripts/load-tests/socket_concurrency_load_test.ts --url http://127.0.0.1:3000 --clients 20 --holdMs 1200
 *   npx tsx scripts/load-tests/socket_concurrency_load_test.ts --url https://staging.example.com --allow-remote --clients 2000 --stormDropPct 50
 */
import { io as ioClient, type Socket } from 'socket.io-client';

function parseArg(name: string, fallback: string): string {
  const idx = process.argv.indexOf(`--${name}`);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

async function fetchHealth(baseUrl: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function main() {
  const baseUrl = parseArg('url', 'http://127.0.0.1:3000').replace(/\/+$/, '');
  const clients = Math.max(1, parseInt(parseArg('clients', '20'), 10) || 20);
  const holdMs = Math.max(200, parseInt(parseArg('holdMs', '1000'), 10) || 1000);
  const stormDropPct = Math.max(0, Math.min(100, parseInt(parseArg('stormDropPct', '0'), 10) || 0));
  const allowRemote = hasFlag('allow-remote');

  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(baseUrl);
  if (!isLocal && !allowRemote) {
    console.error(
      `[SAFETY ABORT] Target ${baseUrl} is non-local. Pass --allow-remote ONLY against an authorized staging cluster.`
    );
    process.exit(1);
  }
  if (isLocal && clients > 100) {
    console.error(
      `[SAFETY ABORT] Refusing >100 sockets against local dev server (${clients}). Use a multi-node staging environment for high-concurrency testing.`
    );
    process.exit(1);
  }

  const healthBefore = await fetchHealth(baseUrl);
  const sockets: Socket[] = [];
  const connectTimesMs: number[] = [];
  let connectedCount = 0;
  let failedCount = 0;
  let reconnectSuccess = 0;

  const connectOne = (idx: number): Promise<void> =>
    new Promise((resolve) => {
      const t0 = performance.now();
      const s = ioClient(baseUrl, {
        transports: ['websocket', 'polling'],
        reconnection: false,
        timeout: 6000,
      });
      sockets.push(s);

      const done = (ok: boolean) => {
        if (ok) {
          connectedCount++;
          connectTimesMs.push(performance.now() - t0);
        } else {
          failedCount++;
        }
        resolve();
      };

      s.once('connect', () => done(true));
      s.once('connect_error', () => done(false));
      setTimeout(() => {
        if (!s.connected && idx >= 0) done(false);
      }, 6500);
    });

  await Promise.all(Array.from({ length: clients }, (_, i) => connectOne(i)));
  const healthPeak = await fetchHealth(baseUrl);

  // Optional jittered reconnect storm simulation
  if (stormDropPct > 0) {
    const dropCount = Math.round((sockets.length * stormDropPct) / 100);
    const toDrop = sockets.slice(0, dropCount);
    for (const s of toDrop) s.disconnect();
    await Promise.all(
      toDrop.map(
        (s) =>
          new Promise<void>((resolve) => {
            const jitterMs = Math.floor(Math.random() * 600);
            setTimeout(() => {
              s.once('connect', () => {
                reconnectSuccess++;
                resolve();
              });
              s.once('connect_error', () => resolve());
              s.connect();
              setTimeout(resolve, 4000);
            }, jitterMs);
          })
      )
    );
  }

  await new Promise((r) => setTimeout(r, holdMs));
  for (const s of sockets) {
    s.disconnect();
  }
  await new Promise((r) => setTimeout(r, 250));
  const healthAfter = await fetchHealth(baseUrl);

  connectTimesMs.sort((a, b) => a - b);
  console.log(
    JSON.stringify(
      {
        targetUrl: baseUrl,
        requestedClients: clients,
        connectedCount,
        failedCount,
        stormDropPct,
        reconnectSuccess,
        connectLatencyMs: {
          p50: percentile(connectTimesMs, 50),
          p95: percentile(connectTimesMs, 95),
          max: Number((connectTimesMs[connectTimesMs.length - 1] ?? 0).toFixed(2)),
        },
        healthBefore,
        healthPeak,
        healthAfter,
      },
      null,
      2
    )
  );
}

void main();
