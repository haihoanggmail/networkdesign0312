import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

export async function buildCloudflareWorkerBundle(rootDir = process.cwd()): Promise<string> {
  const absEntry = path.resolve(rootDir, 'src/server/cloudflare/worker.ts');
  const absOut = path.resolve(rootDir, 'worker.js');
  const genaiWebEntry = path.resolve(rootDir, 'node_modules/@google/genai/dist/web/index.mjs');

  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  await build({
    entryPoints: [absEntry],
    outfile: absOut,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'es2022',
    external: ['node:*', 'cloudflare:*'],
    alias: fs.existsSync(genaiWebEntry) ? { '@google/genai': genaiWebEntry } : undefined,
    sourcemap: false,
    minify: false,
    logLevel: 'silent',
    banner: {
      js: '// Auto-generated Cloudflare Worker entrypoint (worker.js) from src/server/cloudflare/worker.ts via scripts/build-cloudflare-worker.ts\n'
    }
  });

  return 'worker.js';
}

const isCliEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]).endsWith(path.join('scripts', 'build-cloudflare-worker.ts'));

if (isCliEntry) {
  buildCloudflareWorkerBundle()
    .then(file => {
      console.log(`[cloudflare-worker] Built self-contained ESM worker: ${file}`);
    })
    .catch(err => {
      console.error('[cloudflare-worker] Failed to bundle worker.js:', err);
      process.exit(1);
    });
}
