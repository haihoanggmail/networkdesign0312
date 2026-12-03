import worker, {
  type CloudflareExecutionContext,
  type CloudflareWorkerEnv
} from '../../src/server/cloudflare/worker';

interface PagesFunctionContext {
  request: Request;
  env: CloudflareWorkerEnv;
  waitUntil: (promise: Promise<unknown>) => void;
  passThroughOnException?: () => void;
}

export const onRequest = (context: PagesFunctionContext): Promise<Response> => {
  const execCtx: CloudflareExecutionContext = {
    waitUntil: promise => context.waitUntil(promise),
    passThroughOnException: () => context.passThroughOnException?.()
  };
  return worker.fetch(context.request, context.env, execCtx);
};
