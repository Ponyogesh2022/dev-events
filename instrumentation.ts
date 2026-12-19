import { SeverityNumber } from "@opentelemetry/api-logs";
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { posthogLogger } = await import("./lib/posthog-logger");

  posthogLogger?.emit({
    body: "Next.js server started",
    severityNumber: SeverityNumber.INFO,
    attributes: {
      runtime: "nodejs",
      node_env: process.env.NODE_ENV ?? "unknown",
    },
  });
}

// Logs failed server requests (render errors, route handler errors). Sends route info and the
// error digest only, never the request body, headers or error message.
export async function onRequestError(
  error: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routePath: string; routeType: string },
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { posthogLogger } = await import("./lib/posthog-logger");

  posthogLogger?.emit({
    body: "Server request failed",
    severityNumber: SeverityNumber.ERROR,
    attributes: {
      route_path: context.routePath,
      route_type: context.routeType,
      router_kind: context.routerKind,
      http_method: request.method,
      error_digest: (error as { digest?: string } | null)?.digest ?? "none",
    },
  });
}
