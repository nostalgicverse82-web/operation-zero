/**
 * OPERATION ZERO — Reproducible HTTP Health & Auth Burst Load Test
 *
 * SAFETY GUARD: Refuses non-localhost targets unless `--allow-remote` is explicitly passed.
 * NEVER run 100,000-user floods against production or a single-node dev container.
 *
 * Usage:
 *   npx tsx scripts/load-tests/login_burst_load_test.ts --url http://127.0.0.1:3000 --endpoint /api/health --requests 40 --concurrency 10
 *   npx tsx scripts/load-tests/login_burst_load_test.ts --url https://staging.example.com --allow-remote --endpoint /api/auth/login --requests 1000 --concurrency 100
 */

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

async function main() {
  const baseUrl = parseArg('url', 'http://127.0.0.1:3000').replace(/\/+$/, '');
  const endpoint = parseArg('endpoint', '/api/health');
  const totalRequests = Math.max(1, parseInt(parseArg('requests', '30'), 10) || 30);
  const concurrency = Math.max(1, Math.min(totalRequests, parseInt(parseArg('concurrency', '10'), 10) || 10));
  const allowRemote = hasFlag('allow-remote');

  const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(baseUrl);
  if (!isLocal && !allowRemote) {
    console.error(
      `[SAFETY ABORT] Target ${baseUrl} is non-local. Pass --allow-remote ONLY against an authorized staging environment.`
    );
    process.exit(1);
  }
  if (isLocal && totalRequests > 500) {
    console.error(
      `[SAFETY ABORT] Refusing >500 requests against local dev server (${totalRequests}). Use a dedicated staging cluster for large ramps.`
    );
    process.exit(1);
  }

  const targetUrl = `${baseUrl}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const isPostAuth = endpoint.includes('/api/auth/');
  const latencies: number[] = [];
  const statusCounts = new Map<number | string, number>();
  let completed = 0;
  let nextIdx = 0;

  const startAll = performance.now();

  const worker = async () => {
    while (true) {
      const i = nextIdx++;
      if (i >= totalRequests) break;
      const t0 = performance.now();
      try {
        const res = await fetch(targetUrl, {
          method: isPostAuth ? 'POST' : 'GET',
          headers: isPostAuth ? { 'Content-Type': 'application/json' } : undefined,
          body: isPostAuth
            ? JSON.stringify({
                identifier: `synthetic_load_user_${i}@staging.invalid`,
                password: 'SyntheticLoadPassword123!',
              })
            : undefined,
        });
        await res.text();
        const ms = performance.now() - t0;
        latencies.push(ms);
        statusCounts.set(res.status, (statusCounts.get(res.status) || 0) + 1);
      } catch (err) {
        latencies.push(performance.now() - t0);
        const key = err instanceof Error ? err.name : 'NETWORK_ERR';
        statusCounts.set(key, (statusCounts.get(key) || 0) + 1);
      }
      completed++;
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const totalMs = performance.now() - startAll;
  latencies.sort((a, b) => a - b);

  const summary = {
    targetUrl,
    totalRequests: completed,
    concurrency,
    durationMs: Number(totalMs.toFixed(1)),
    throughputRps: Number(((completed / totalMs) * 1000).toFixed(1)),
    latencyMs: {
      min: Number((latencies[0] ?? 0).toFixed(2)),
      p50: percentile(latencies, 50),
      p95: percentile(latencies, 95),
      p99: percentile(latencies, 99),
      max: Number((latencies[latencies.length - 1] ?? 0).toFixed(2)),
    },
    statusCodes: Object.fromEntries(statusCounts.entries()),
  };

  console.log(JSON.stringify(summary, null, 2));
}

void main();
