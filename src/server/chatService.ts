import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  ChatHttpResponse,
  DEFAULT_GEMINI_MODEL_DEEP,
  DEFAULT_GEMINI_MODEL_FAST,
  GEMINI_TIMEOUT_MS,
  getAiRuntimeConfig,
  HeaderMap,
  MAX_OUTPUT_TOKENS
} from './chatTypes';
import {
  checkChatRateAndQuota,
  classifyAndSanitizeAiError,
  extractTrustedClientIp,
  isOriginAllowed
} from './chatSecurity';
import { buildSystemInstruction, validateChatRequest } from './chatValidation';
import { getAdminUserFromHeadersAsync } from './admin/adminSecurity';

export interface UnifiedChatInput {
  method?: string;
  headers: HeaderMap;
  body: unknown;
  rawByteLength?: number;
  remoteIp?: string;
  env?: Record<string, string | undefined>;
}

export function buildHealthPayload(
  version?: string,
  env: Record<string, string | undefined> = process.env
) {
  const cfg = getAiRuntimeConfig(env);
  const trackingConfigured = Boolean(
    env.URL_SHEET?.trim() && (env.SERECT_SHEET || env.SECRET_SHEET)?.trim()
  );
  return {
    ok: true,
    service: 'hachihi-designer-api',
    ...(version ? { version } : {}),
    aiConfigured: cfg.aiConfigured,
    chatAvailable: true,
    trackingConfigured
  };
}

export async function handleChatRequest(input: UnifiedChatInput): Promise<ChatHttpResponse> {
  const env = input.env || process.env;
  const startedAtMs = Date.now();
  const clientIp = extractTrustedClientIp(input.headers, input.remoteIp, env);

  if (input.method && input.method.toUpperCase() !== 'POST') {
    return {
      statusCode: 405,
      headers: { Allow: 'POST' },
      body: { error: 'Method Not Allowed' }
    };
  }

  if (!isOriginAllowed(input.headers, env)) {
    console.warn('[/api/gemini/chat]', JSON.stringify({ event: 'forbidden_origin', clientIp }));
    return {
      statusCode: 403,
      body: { error: 'Origin không được phép truy cập API.' }
    };
  }

  const user = await getAdminUserFromHeadersAsync(input.headers, env);
  if (!user) {
    console.warn('[/api/gemini/chat]', JSON.stringify({ event: 'unauthorized', clientIp }));
    return {
      statusCode: 401,
      body: {
        error: 'Xin lỗi dịch vụ này chỉ dùng cho nội bộ',
        requiresAuth: true
      }
    };
  }

  const cfg = getAiRuntimeConfig(env);
  if (!cfg.apiKey) {
    return {
      statusCode: 503,
      body: {
        error: 'Thiếu GEMINI_API_KEY trên máy chủ. Vui lòng cấu hình biến GEMINI_API_KEY để sử dụng Gemini AI.'
      }
    };
  }

  const rateResult = checkChatRateAndQuota(`${user.username}:${clientIp}`, env, startedAtMs);
  if (!rateResult.allowed) {
    console.warn(
      '[/api/gemini/chat]',
      JSON.stringify({
        event: rateResult.reason,
        user: user.username,
        clientIp,
        retryAfterSeconds: rateResult.retryAfterSeconds
      })
    );
    return {
      statusCode: 429,
      headers: {
        'Retry-After': String(rateResult.retryAfterSeconds),
        'Cache-Control': 'no-store'
      },
      body: { error: rateResult.error }
    };
  }

  const validated = validateChatRequest(input.body, input.rawByteLength);
  if (!validated.ok) {
    return {
      statusCode: validated.statusCode,
      body: { error: validated.error }
    };
  }

  const { message, history, persona, modelMode, projectContext } = validated.value;
  const fastMode = modelMode === 'fast';
  const model = fastMode
    ? env.GEMINI_MODEL_FAST?.trim() || DEFAULT_GEMINI_MODEL_FAST
    : env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL_DEEP;

  const abortController = new AbortController();
  let timeoutTimer: ReturnType<typeof setTimeout> | undefined;

  try {
    const ai = new GoogleGenAI({
      apiKey: cfg.apiKey,
      httpOptions: {
        timeout: GEMINI_TIMEOUT_MS,
        headers: {
          'User-Agent': 'hachihi-designer-api'
        }
      }
    });

    const chatConfig = {
      systemInstruction: buildSystemInstruction(persona, projectContext),
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      thinkingConfig: {
        thinkingLevel: fastMode ? ThinkingLevel.LOW : ThinkingLevel.MEDIUM
      }
    };

    const chat = ai.chats.create({
      model,
      history: history.map(turn => ({
        role: turn.role,
        parts: [{ text: turn.text }]
      })),
      config: chatConfig
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutTimer = setTimeout(() => {
        abortController.abort(new Error('GEMINI_TIMEOUT'));
        reject(new Error('GEMINI_TIMEOUT'));
      }, GEMINI_TIMEOUT_MS);
    });

    // Pass complete chatConfig alongside abortSignal because @google/genai per-request config overrides chat-level config
    const response = await Promise.race([
      chat.sendMessage({
        message,
        config: {
          ...chatConfig,
          abortSignal: abortController.signal
        }
      }),
      timeoutPromise
    ]);

    const reply = (response.text || '').trim();
    console.info(
      '[/api/gemini/chat]',
      JSON.stringify({
        event: 'chat_ok',
        user: user.username,
        clientIp,
        model,
        durationMs: Date.now() - startedAtMs,
        remainingDaily: rateResult.remainingDaily
      })
    );

    return {
      statusCode: 200,
      headers: { 'Cache-Control': 'no-store' },
      body: {
        reply: reply || 'Trợ lý kỹ thuật chưa nhận được nội dung phản hồi. Vui lòng thử diễn đạt lại câu hỏi.',
        modelUsed: model
      }
    };
  } catch (err: unknown) {
    const sanitized = classifyAndSanitizeAiError(err);
    console.error(
      '[/api/gemini/chat]',
      JSON.stringify({
        event: 'chat_error',
        user: user.username,
        clientIp,
        model,
        statusCode: sanitized.statusCode,
        durationMs: Date.now() - startedAtMs
      })
    );
    return {
      statusCode: sanitized.statusCode,
      headers: { 'Cache-Control': 'no-store' },
      body: { error: sanitized.error }
    };
  } finally {
    if (timeoutTimer !== undefined) {
      clearTimeout(timeoutTimer);
    }
  }
}
