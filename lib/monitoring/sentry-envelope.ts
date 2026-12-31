type CaptureInput = {
  errorType?: string;
  route?: string;
  method?: string;
  runtime?: string;
  digest?: string;
  stack?: string;
};

function safeTag(value: string | undefined, max = 80) {
  return (value || 'unknown').replace(/[^a-zA-Z0-9_.:/-]/g, '_').slice(0, max);
}

function parseFrames(stack?: string) {
  if (!stack) return undefined;
  const frames = stack.split('\n').slice(1, 18).map(line => {
    const match = line.match(/^\s*at (.*?) \((.*):(\d+):(\d+)\)$/)
      || line.match(/^\s*at (.*):(\d+):(\d+)$/);
    if (!match) return null;
    const fn = match.length === 5 ? match[1] : '<anonymous>';
    const file = match.length === 5 ? match[2] : match[1];
    const lineNo = Number(match.length === 5 ? match[3] : match[2]);
    const colNo = Number(match.length === 5 ? match[4] : match[3]);
    let filename = file;
    try { filename = new URL(file).pathname; } catch {}
    if (filename.includes('?')) filename = filename.split('?')[0];
    return { function: safeTag(fn, 120), filename: safeTag(filename, 220), lineno: lineNo, colno: colNo, in_app: true };
  }).filter((frame): frame is NonNullable<typeof frame> => Boolean(frame));
  return frames.length ? frames.reverse() : undefined;
}

/**
 * Minimal Sentry envelope transport. It intentionally excludes request bodies,
 * headers, cookies, user identity, raw error messages and other customer data.
 */
export async function captureFmdgError(input: CaptureInput) {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN;
  if (!dsn) return;

  try {
    const parsed = new URL(dsn);
    const publicKey = decodeURIComponent(parsed.username);
    const projectId = parsed.pathname.split('/').filter(Boolean).pop();
    if (parsed.protocol !== 'https:' || !publicKey || !projectId) return;

    const endpoint = new URL('/api/' + encodeURIComponent(projectId) + '/envelope/', parsed.origin);
    endpoint.searchParams.set('sentry_key', publicKey);
    endpoint.searchParams.set('sentry_version', '7');
    endpoint.searchParams.set('sentry_client', 'fmdg-minimal-error-reporter/1.0');

    const eventId = crypto.randomUUID().replace(/-/g, '');
    const errorType = safeTag(input.errorType, 80);
    const frames = parseFrames(input.stack);
    const event = {
      event_id: eventId,
      timestamp: Date.now() / 1000,
      platform: 'javascript',
      level: 'error',
      logger: 'fm-digital-growth',
      environment: safeTag(process.env.VERCEL_ENV || process.env.NODE_ENV || 'production'),
      message: 'Unhandled application error',
      tags: {
        app: 'fm-digital-growth-agenda',
        error_type: errorType,
        route: safeTag(input.route, 120),
        method: safeTag(input.method, 12),
        runtime: safeTag(input.runtime, 24),
      },
      fingerprint: input.digest
        ? ['fmdg', errorType, safeTag(input.digest, 100)]
        : ['fmdg', errorType, safeTag(input.route, 120)],
      ...(frames ? { exception: { values: [{ type: errorType, value: 'Application runtime error', stacktrace: { frames } }] } } : {}),
    };
    const envelope = [
      JSON.stringify({ event_id: eventId, sent_at: new Date().toISOString() }),
      JSON.stringify({ type: 'event' }),
      JSON.stringify(event),
      '',
    ].join('\n');

    await fetch(endpoint.toString(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-sentry-envelope' },
      body: envelope,
      signal: AbortSignal.timeout(2500),
      cache: 'no-store',
    }).catch(() => undefined);
  } catch {
    // A monitoring failure must never affect reservations, authentication or rendering.
  }
}
