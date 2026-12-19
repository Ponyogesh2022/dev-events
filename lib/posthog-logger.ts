import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs"
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http"
import { resourceFromAttributes } from "@opentelemetry/resources"
import type { Logger } from "@opentelemetry/api-logs"

// Server-side only. Dedicated PostHog logger: only lines emitted through it are exported,
// the app's other logs (console, etc.) are not routed here.
const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()
const host = (process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com").replace(/\/+$/, "")

let provider: LoggerProvider | undefined

if (token) {
  provider = new LoggerProvider({
    resource: resourceFromAttributes({
      "service.name": "my-app-next",
      "deployment.environment": process.env.NODE_ENV ?? "development",
    }),
    processors: [
      new BatchLogRecordProcessor(
        {
          exporter: new OTLPLogExporter({
            url: `${host}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }),
        }
      ),
    ],
  })
} else if (process.env.NODE_ENV !== "production") {
  console.warn(
    "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured"
  )
}

// Taken from the LoggerProvider we construct, not the global logs API. Undefined when PostHog is not configured.
export const posthogLogger: Logger | undefined = provider?.getLogger("my-app-next")

// Flush at shutdown only, with a bounded wait. Never awaited during boot or request handling.
async function flushPostHogLogs(timeoutMs = 3000): Promise<void> {
  if (!provider) return
  await Promise.race([
    provider.shutdown().catch(() => {}),
    new Promise<void>(resolve => setTimeout(resolve, timeoutMs)),
  ])
}

if (provider) {
  process.once("SIGTERM", () => {
    void flushPostHogLogs(3000)
  })
}
