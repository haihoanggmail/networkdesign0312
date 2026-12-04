import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

interface ApiEntry {
  entryPoint: string;
  outfile: string;
}

const API_ENTRIES: ApiEntry[] = [
  // V4 endpoints are checked-in JS bundles, regenerated on every build.
  { entryPoint: 'src/server/vercel/health.ts', outfile: 'api/health.js' },
  { entryPoint: 'src/server/vercel/track.ts', outfile: 'api/track.js' },
  { entryPoint: 'src/server/vercel/geminiChat.ts', outfile: 'api/gemini/chat.js' },
  { entryPoint: 'src/server/vercel/adminAuth.ts', outfile: 'api/admin/auth.js' },
  { entryPoint: 'src/server/vercel/adminTemplates.ts', outfile: 'api/admin/templates.js' },
  { entryPoint: 'src/server/vercel/exportHtml.ts', outfile: 'api/v1/export/html.js' },
  { entryPoint: 'src/server/vercel/exportHtml.ts', outfile: 'api/v1/project/validate.js' }
];

export async function buildVercelApiBundles(rootDir = process.cwd()): Promise<string[]> {
  const builtFiles: string[] = [];

  for (const item of API_ENTRIES) {
    const absEntry = path.resolve(rootDir, item.entryPoint);
    const absOut = path.resolve(rootDir, item.outfile);
    fs.mkdirSync(path.dirname(absOut), { recursive: true });

    await build({
      entryPoints: [absEntry],
      outfile: absOut,
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node20',
      packages: 'external',
      sourcemap: false,
      minify: false,
      logLevel: 'silent',
      banner: {
        js: '// Auto-generated for Vercel Node.js ESM runtime from src/server/vercel/*.ts via scripts/build-vercel-api.ts\n'
      }
    });
    builtFiles.push(item.outfile);
  }

  return builtFiles;
}

const isCliEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]).endsWith(path.join('scripts', 'build-vercel-api.ts'));

if (isCliEntry) {
  buildVercelApiBundles()
    .then(files => {
      console.log(`[vercel-api] Built ${files.length} ESM serverless handlers: ${files.join(', ')}`);
    })
    .catch(err => {
      console.error('[vercel-api] Failed to bundle Vercel API handlers:', err);
      process.exit(1);
    });
}
