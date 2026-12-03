export type AssistantPersona = 'architect' | 'rack_power' | 'bom_tia';

export type ChatModelMode = 'deep' | 'fast';

export interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

export interface ProjectContextSummary {
  projectName?: string;
  activeMode?: string;
  activeFloorName?: string;
  deviceCount?: number;
  rackCount?: number;
  cableCount?: number;
  roomCount?: number;
  totalPowerWatts?: number;
  auditSummary?: {
    errorCount: number;
    warningCount: number;
    topIssues: string[];
  };
  sampleDevices?: Array<{
    name: string;
    category: string;
    ipAddress?: string;
    vlan?: string;
    powerWatts?: number;
  }>;
  racksSummary?: Array<{
    name: string;
    totalUnits: number;
    usedUnits: number;
    powerWatts: number;
  }>;
}

export interface ChatRequestBody {
  message: string;
  history: ChatTurnInput[];
  persona: AssistantPersona;
  modelMode: ChatModelMode;
  projectContext?: ProjectContextSummary;
}

export interface ChatHttpResponse {
  statusCode: number;
  headers?: Record<string, string>;
  body: Record<string, unknown>;
}

export type HeaderMap = Record<string, string | string[] | undefined>;

export const MAX_MESSAGE_CHARS = 4000;
export const MAX_HISTORY_TURNS = 16;
export const MAX_TOTAL_HISTORY_CHARS = 24_000;
export const MAX_CHAT_BODY_BYTES = 512 * 1024;
export const GEMINI_TIMEOUT_MS = 45_000;
export const MAX_OUTPUT_TOKENS = 2048;

export const DEFAULT_GEMINI_MODEL_DEEP = 'gemini-2.5-pro';
export const DEFAULT_GEMINI_MODEL_FAST = 'gemini-2.5-flash';

export interface AiRuntimeConfig {
  apiKey: string | undefined;
  aiConfigured: boolean;
}

export function getAiRuntimeConfig(env: Record<string, string | undefined> = process.env): AiRuntimeConfig {
  const rawKey = env.GEMINI_API_KEY?.trim();
  const aiConfigured = Boolean(
    rawKey &&
      rawKey !== 'MY_GEMINI_API_KEY' &&
      rawKey !== 'YOUR_GEMINI_API_KEY'
  );

  return {
    apiKey: aiConfigured ? rawKey : undefined,
    aiConfigured
  };
}
