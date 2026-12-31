import type { Instrumentation } from 'next';
import { captureFmdgError } from './lib/monitoring/sentry-envelope';

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const errorType = error instanceof Error ? error.name : 'ServerError';
  const digest =
    typeof error === 'object' && error !== null && 'digest' in error
      ? String((error as { digest?: unknown }).digest || '')
      : undefined;

  await captureFmdgError({
    errorType,
    route: context.routePath,
    method: request.method,
    runtime: process.env.NEXT_RUNTIME || 'server',
    digest,
    stack: error instanceof Error ? error.stack : undefined,
  });
};
