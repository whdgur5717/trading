import * as Sentry from "@sentry/nextjs"
import posthog from "posthog-js"

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  integrations: [
    Sentry.captureConsoleIntegration({
      levels: ["error"],
    }),
  ],
  beforeSend(event, hint) {
    if (event.logger !== "console") {
      return event
    }

    return hint.originalException instanceof Error ? event : null
  },
})

const posthogToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST

if (process.env.NODE_ENV === "production" && posthogToken && posthogHost) {
  posthog.init(posthogToken, {
    api_host: posthogHost,
    defaults: "2026-08-30",
    disable_session_recording: true,
  })
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart
