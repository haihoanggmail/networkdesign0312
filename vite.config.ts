import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { buildTemplateCatalogFromDir } from './scripts/build-template-catalog';

const LIBREDWG_WASM_SOURCE = path.resolve(
  __dirname,
  'node_modules/@mlightcad/libredwg-web/wasm/libredwg-web.wasm'
);

function libredwgWasmPlugin(): Plugin {
  return {
    name: 'hachihi-libredwg-wasm',
    transform(code, id) {
      if (id.includes('@mlightcad/libredwg-web') && code.includes('new URL("libredwg-web.wasm",import.meta.url)')) {
        return {
          code: code.replaceAll('new URL("libredwg-web.wasm",import.meta.url).href', '"/wasm/libredwg-web.wasm"'),
          map: null
        };
      }
      if (id.includes('@mlightcad/libredwg-web') && code.includes("new URL('libredwg-web.wasm', import.meta.url)")) {
        return {
          code: code.replaceAll("new URL('libredwg-web.wasm', import.meta.url).href", '"/wasm/libredwg-web.wasm"'),
          map: null
        };
      }
      return null;
    },
    configureServer(server) {
      server.middlewares.use('/wasm/libredwg-web.wasm', (_req, res, next) => {
        if (!fs.existsSync(LIBREDWG_WASM_SOURCE)) {
          next();
          return;
        }
        res.setHeader('Content-Type', 'application/wasm');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        fs.createReadStream(LIBREDWG_WASM_SOURCE).pipe(res);
      });
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      if (!fs.existsSync(distDir) || !fs.existsSync(LIBREDWG_WASM_SOURCE)) return;
      const targetDir = path.join(distDir, 'wasm');
      fs.mkdirSync(targetDir, { recursive: true });
      fs.copyFileSync(LIBREDWG_WASM_SOURCE, path.join(targetDir, 'libredwg-web.wasm'));
    }
  };
}

function templateCatalogSyncPlugin(): Plugin {
  const templatesDir = path.resolve(__dirname, 'public', 'templates');
  return {
    name: 'hachihi-template-catalog-sync',
    buildStart() {
      if (fs.existsSync(templatesDir)) {
        buildTemplateCatalogFromDir(templatesDir);
      }
    }
  };
}

function computeTemplateCatalogHash(templatesDir: string): string {
  try {
    if (!fs.existsSync(templatesDir)) return 'empty';
    const hasher = crypto.createHash('sha256');
    const folders = fs
      .readdirSync(templatesDir, { withFileTypes: true })
      .filter(d => d.isDirectory() && !d.name.startsWith('.'))
      .sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));

    for (const folder of folders) {
      hasher.update(folder.name);
      const folderPath = path.join(templatesDir, folder.name);
      const files = fs
        .readdirSync(folderPath, { withFileTypes: true })
        .filter(f => f.isFile())
        .sort((a, b) => a.name.localeCompare(b.name, 'en'));
      for (const file of files) {
        hasher.update(file.name);
        hasher.update(fs.readFileSync(path.join(folderPath, file.name)));
      }
    }
    return hasher.digest('hex').slice(0, 10) || 'empty';
  } catch {
    return 'local';
  }
}

function viewer3dRuntimePlugin(viewer3dHash: string): Plugin {
  const publicRuntimePath = path.resolve(__dirname, 'public', 'assets', 'viewer-3d-runtime.js');
  const versionedAssetName = `viewer-3d-runtime.${viewer3dHash}.js`;

  return {
    name: 'hachihi-viewer3d-runtime-versioning',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url || '').split('?')[0];
        if (
          reqPath === '/assets/viewer-3d-runtime.js' ||
          reqPath === `/assets/${versionedAssetName}`
        ) {
          if (!fs.existsSync(publicRuntimePath)) {
            next();
            return;
          }
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader(
            'Cache-Control',
            reqPath === `/assets/${versionedAssetName}`
              ? 'public, max-age=31536000, immutable'
              : 'no-cache, must-revalidate'
          );
          fs.createReadStream(publicRuntimePath).pipe(res);
          return;
        }
        next();
      });
    },
    closeBundle() {
      const distAssetsDir = path.resolve(__dirname, 'dist', 'assets');
      const distRuntimePath = path.join(distAssetsDir, 'viewer-3d-runtime.js');
      if (!fs.existsSync(distRuntimePath)) return;
      if (/^[a-f0-9]{6,32}$/i.test(viewer3dHash)) {
        fs.copyFileSync(distRuntimePath, path.join(distAssetsDir, versionedAssetName));
      }
    }
  };
}

function resolveBuildMetadata() {
  let version = '3.1.1';
  try {
    const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf8'));
    if (typeof pkg.version === 'string' && pkg.version.trim()) {
      version = pkg.version.trim();
    }
  } catch {
    // fallback version
  }
  let buildHash = 'local';
  try {
    buildHash = execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString('utf8')
      .trim() || 'local';
  } catch {
    buildHash = 'local';
  }
  const buildDate = new Date().toISOString().slice(0, 10);
  let viewer3dHash = buildHash;
  try {
    const runtimePath = path.resolve(__dirname, 'public/assets/viewer-3d-runtime.js');
    if (fs.existsSync(runtimePath)) {
      viewer3dHash = crypto
        .createHash('sha256')
        .update(fs.readFileSync(runtimePath))
        .digest('hex')
        .slice(0, 8);
    }
  } catch {
    viewer3dHash = buildHash;
  }
  const templateCatalogHash = computeTemplateCatalogHash(
    path.resolve(__dirname, 'public', 'templates')
  );
  return { version, buildHash, buildDate, viewer3dHash, templateCatalogHash };
}

const CODE_SPLITTING_CONFIG = {
  groups: [
    {
      name: 'vite-preload',
      test: /vite[\\/]preload-helper|preload-helper/,
      priority: 100,
      minSize: 0
    },
    {
      name: 'react-vendor',
      test: /node_modules[\\/](?:react|react-dom|scheduler)[\\/]/,
      priority: 95,
      minSize: 0
    },
    {
      name: 'icons-vendor',
      test: /node_modules[\\/]lucide-react[\\/]/,
      priority: 95,
      minSize: 0
    },
    {
      name: 'fflate-vendor',
      test: /node_modules[\\/]fflate[\\/]/,
      priority: 90,
      minSize: 0
    },
    {
      name: 'dwg-vendor',
      test: /node_modules[\\/]@mlightcad[\\/]libredwg-web[\\/]/,
      priority: 70,
      minSize: 0
    },
    {
      name: 'three-vendor',
      test: /node_modules[\\/]three[\\/]/,
      priority: 70,
      minSize: 0
    },
    {
      name: 'exceljs-vendor',
      test: /node_modules[\\/]exceljs[\\/]/,
      priority: 70,
      minSize: 0
    },
    {
      name: 'recharts-vendor',
      test: /node_modules[\\/](?:recharts|d3-[^\\/]+)[\\/]/,
      priority: 70,
      minSize: 0
    },
    {
      name: 'jspdf-vendor',
      test: /node_modules[\\/]jspdf[\\/]/,
      priority: 70,
      minSize: 0
    },
    {
      name: 'html2canvas-vendor',
      test: /node_modules[\\/](?:html2canvas|canvg|dompurify)[\\/]/,
      priority: 70,
      minSize: 0
    }
  ]
};

export default defineConfig(() => {
  const buildMeta = resolveBuildMetadata();

  return {
    define: {
      __APP_VERSION__: JSON.stringify(buildMeta.version),
      __BUILD_HASH__: JSON.stringify(buildMeta.buildHash),
      __BUILD_DATE__: JSON.stringify(buildMeta.buildDate),
      __VIEWER_3D_RUNTIME_HASH__: JSON.stringify(buildMeta.viewer3dHash),
      __TEMPLATE_CATALOG_HASH__: JSON.stringify(buildMeta.templateCatalogHash)
    },
    plugins: [
      react(),
      tailwindcss(),
      libredwgWasmPlugin(),
      viewer3dRuntimePlugin(buildMeta.viewer3dHash),
      templateCatalogSyncPlugin(),
      VitePWA({
        registerType: 'prompt',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
        manifest: {
          id: '/',
          name: 'HACHIHI Network & Electrical Designer',
          short_name: 'HACHIHI',
          description: 'Phần mềm thiết kế hạ tầng mạng, điện kỹ thuật, tủ Server Rack và hồ sơ thi công chuyên nghiệp.',
          theme_color: '#1d4ed8',
          background_color: '#f8fafc',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any'
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable'
            }
          ],
          file_handlers: [
            {
              action: '/',
              accept: {
                'application/vnd.hachihi.project+json': ['.hachihi.json'],
                'application/json': ['.hachihi.json', '.json']
              }
            }
          ]
        },
        workbox: {
          cleanupOutdatedCaches: true,
          navigateFallbackDenylist: [/^\/api\//],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: [
            '**/iso_*',
            '**/templates/**',
            '**/wasm/**',
            '**/*.wasm',
            '**/three-vendor*',
            '**/Network3DScene*',
            '**/Rack3DVisualizer*',
            '**/viewer3dRuntimeBundle*',
            '**/viewer-3d-runtime*.js',
            '**/viewer-3d-runtime.meta.json',
            '**/dwg-vendor*',
            '**/DWGImporter*',
            '**/libredwg*',
            '**/cadImport.worker*',
            '**/CADImportDialog*',
            '**/CADWorkspace*',
            '**/CADExportService*',
            '**/exceljs*',
            '**/excelService*',
            '**/excelTreeImporter*',
            '**/quickTemplateBuilder*',
            '**/ExcelTreeImportModal*',
            '**/QuickTemplateModal*',
            '**/pdf-vendor*',
            '**/jspdf*',
            '**/html2canvas*',
            '**/pdfExporter*',
            '**/ExportModal*',
            '**/exportPdf*',
            '**/recharts-vendor*',
            '**/PowerEnergyTabPanel*',
            '**/AdminPortal*',
            '**/*.map'
          ],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          runtimeCaching: [
            {
              urlPattern: /\/assets\/(?!viewer-3d-runtime\.js).*\.js$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'hachihi-lazy-chunks',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 30 * 24 * 60 * 60
                },
                cacheableResponse: {
                  statuses: [0, 200]
                }
              }
            },
            {
              urlPattern: /\/assets\/.*\.(?:jpg|jpeg|png|webp)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'hachihi-media-assets',
                expiration: {
                  maxEntries: 40,
                  maxAgeSeconds: 30 * 24 * 60 * 60
                }
              }
            }
          ]
        },
        devOptions: {
          enabled: process.env.VITE_PWA_DEV === 'true',
          type: 'module'
        }
      })
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    worker: {
      format: 'es' as const,
      plugins: () => [libredwgWasmPlugin()],
      rollupOptions: {
        output: {
          codeSplitting: CODE_SPLITTING_CONFIG
        }
      }
    },
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          codeSplitting: CODE_SPLITTING_CONFIG
        }
      }
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
