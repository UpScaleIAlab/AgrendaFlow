
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,

  // Monitoreo de rendimiento
  tracesSampleRate:
    process.env.NODE_ENV === "development" ? 1.0 : 0.1,

  // Control de recopilación de información
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,

    graphQL: {
      document: false,
      variables: false,
    },

    genAI: {
      inputs: false,
      outputs: false,
    },

    mcp: {
      inputs: false,
      outputs: false,
    },

    databaseQueryData: false,
    queues: false,
    stackFrameVariables: false,
  },
});

// Captura los cambios de navegación de Next.js
export const onRouterTransitionStart =
  Sentry.captureRouterTransitionStart;
