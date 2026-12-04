# V4 Vercel runtime fix

Replace the files in this ZIP and DELETE the two obsolete TypeScript functions:
- api/v1/export/html.ts
- api/v1/project/validate.ts

Keep src/server/vercel/exportHtml.ts and all other TS source. Keep the previous TS2322 patch. Do not delete existing API routes.

The two checked-in JS files are working Node 22 bootstrap bundles; prebuild regenerates them via the existing esbuild pipeline. Expected log: `[vercel-api] Built 7 ESM serverless handlers`.

Local native Node 22 reproduced ERR_MODULE_NOT_FOUND with the old TypeScript entry. The new JS entries passed HTTP tests with no API key (401), missing configuration (503), invalid project (422), valid validation (200), 2D export (200, 1,104,033 bytes), and combined 2D+3D export (200, 1,982,386 bytes). Full Vercel build and deployed runtime are not verified; the original production stack trace was not provided. If the error persists, inspect Vercel Runtime Logs filtered to /api/v1/export/html and obtain the exception and stack trace without secrets.

After deployment: curl.exe -i -X POST "https://networkdesign0312-h8jm.vercel.app/api/v1/export/html" -H "Content-Type: application/json" -d "{}"
Expected 401 if configured, 503 if no configured secret.
