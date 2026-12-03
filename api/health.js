// Auto-generated for Vercel Node.js ESM runtime from src/server/vercel/*.ts via scripts/build-vercel-api.ts


// src/server/chatService.ts
import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// src/server/chatTypes.ts
var MAX_CHAT_BODY_BYTES = 512 * 1024;
function getAiRuntimeConfig(env = process.env) {
  const rawKey = env.GEMINI_API_KEY?.trim();
  const aiConfigured = Boolean(
    rawKey && rawKey !== "MY_GEMINI_API_KEY" && rawKey !== "YOUR_GEMINI_API_KEY"
  );
  return {
    apiKey: aiConfigured ? rawKey : void 0,
    aiConfigured
  };
}

// src/server/admin/adminSecurity.ts
var SESSION_TTL_SECONDS = 4 * 60 * 60;
var DEFAULT_ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1e3;

// src/server/chatService.ts
function buildHealthPayload(version, env = process.env) {
  const cfg = getAiRuntimeConfig(env);
  const trackingConfigured = Boolean(
    env.URL_SHEET?.trim() && (env.SERECT_SHEET || env.SECRET_SHEET)?.trim()
  );
  return {
    ok: true,
    service: "hachihi-designer-api",
    ...version ? { version } : {},
    aiConfigured: cfg.aiConfigured,
    chatAvailable: true,
    trackingConfigured
  };
}

// src/server/vercel/health.ts
function handler(_req, res) {
  res.status(200).json(buildHealthPayload());
}
export {
  handler as default
};
