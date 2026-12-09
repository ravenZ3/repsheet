/**
 * Central error handling for API routes.
 *
 * - `PublicError` marks a message that is safe to show the user, such as
 *   "username not found". Anything else is treated as internal.
 * - `reportError` writes one structured JSON line per failure, which Vercel's
 *   log search can filter on. It is the single place to plug in an error
 *   tracker such as Sentry later.
 * - `errorResponse` turns any error into a safe status and message. Internal
 *   errors get a generic message plus a reference id that matches the log line,
 *   so database or library details never reach the client.
 */

export class PublicError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
    this.name = "PublicError";
  }
}

export interface ErrorReport {
  ref: string;
  context: string;
  name: string;
  message: string;
  stack?: string;
}

export function reportError(context: string, error: unknown): ErrorReport {
  const err = error instanceof Error ? error : new Error(String(error));
  const report: ErrorReport = {
    ref: crypto.randomUUID().slice(0, 8),
    context,
    name: err.name,
    message: err.message,
    stack: err.stack,
  };
  console.error(JSON.stringify({ level: "error", ...report }));
  return report;
}

export function errorResponse(
  context: string,
  error: unknown,
  fallback = "Something went wrong"
): { status: number; message: string } {
  if (error instanceof PublicError) {
    return { status: error.status, message: error.message };
  }
  const { ref } = reportError(context, error);
  return { status: 500, message: `${fallback} (ref ${ref})` };
}
