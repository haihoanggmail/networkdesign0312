import { build } from 'esbuild';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const RUNTIME_ENTRY = 'src/components/canvas/three/viewer3dRuntimeEntry.ts';
const RUNTIME_OUTFILE = 'public/assets/viewer-3d-runtime.js';
const RUNTIME_META_OUTFILE = 'public/assets/viewer-3d-runtime.meta.json';

export async function buildViewer3DRuntimes(rootDir = process.cwd()): Promise<string> {
  const absEntry = path.resolve(rootDir, RUNTIME_ENTRY);
  const absOut = path.resolve(rootDir, RUNTIME_OUTFILE);
  const absMetaOut = path.resolve(rootDir, RUNTIME_META_OUTFILE);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  await build({
    entryPoints: [absEntry],
    outfile: absOut,
    bundle: true,
    platform: 'browser',
    format: 'iife',
    target: 'es2020',
    minify: true,
    legalComments: 'eof',
    sourcemap: false,
    logLevel: 'silent'
  });

  const built = fs.readFileSync(absOut, 'utf8');
  if (!built.includes('HachihiViewer3D')) {
    throw new Error('Built viewer-3d-runtime.js does not expose HachihiViewer3D.');
  }

  const hash = crypto.createHash('sha256').update(built, 'utf8').digest('hex').slice(0, 8);
  const metaPayload = {
    file: '/assets/viewer-3d-runtime.js',
    versionedFile: `/assets/viewer-3d-runtime.${hash}.js`,
    hash,
    versionedUrl: `/assets/viewer-3d-runtime.js?v=${hash}`,
    bytes: Buffer.byteLength(built, 'utf8')
  };
  fs.writeFileSync(absMetaOut, JSON.stringify(metaPayload, null, 2) + '\n', 'utf8');

  return RUNTIME_OUTFILE;
}

const isCliEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]).endsWith(path.join('scripts', 'build-viewer-3d-runtime.ts'));

if (isCliEntry) {
  buildViewer3DRuntimes()
    .then(file => {
      const sizeKb = (fs.statSync(path.resolve(process.cwd(), file)).size / 1024).toFixed(1);
      console.log(`[viewer-3d-runtime] Built ${file} (${sizeKb} KB) from ${RUNTIME_ENTRY}`);
    })
    .catch(err => {
      console.error('[viewer-3d-runtime] Failed to build offline 3D viewer runtime:', err);
      process.exit(1);
    });
}
