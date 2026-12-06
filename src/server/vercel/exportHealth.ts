import { buildExportHealthPayload } from '../export/exportHtmlHealth';

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  json: (data: unknown) => void;
}

export default async function handler(_req: unknown, res: ServerlessRes) {
  const payload = await buildExportHealthPayload();
  res.setHeader('Cache-Control', 'no-store');
  res.status(payload.success ? 200 : 503).json(payload);
}
