import type { Instrumentation } from "next";

// Server-side error hook. Today: one structured log line per error (visible in Vercel logs).
// Sentry plugs in here once there is a DSN (roadmap Phase 7), e.g. Sentry.captureRequestError.
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const error = err instanceof Error ? err : new Error(String(err));
  console.error(JSON.stringify({
    level: "error",
    message: error.message,
    digest: "digest" in error ? String(error.digest) : undefined, // matches "Mã lỗi" on the error page
    method: request.method,
    path: request.path.split("?")[0], // no query string: it can contain personal data
    route: context.routePath,
    kind: context.routeType,
  }));
};
