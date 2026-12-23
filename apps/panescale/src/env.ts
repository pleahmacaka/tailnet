import { defineEnvVars } from "@sveltejs/kit/env"

/** Compose files tend to pass unset variables on as empty strings. */
const optional = (value: string | undefined) => value?.trim() || undefined

export const variables = defineEnvVars({
  HEADSCALE_URL: {
    description: "Base URL of the Headscale server",
    schema: value => optional(value) ?? "http://127.0.0.1:8080"
  },
  HEADSCALE_API_KEY: {
    description: "From `headscale apikeys create`. Turns Headscale on",
    schema: optional
  },
  HEADSCALE_CONFIG_PATH: {
    description: "Headscale's config.yaml, for DNS and server settings",
    schema: optional
  },
  TAILSCALE_API_KEY: {
    description: "An API access token. Turns Tailscale on",
    schema: optional
  },
  TAILSCALE_OAUTH_CLIENT_ID: {
    description: "An OAuth client, which does not expire. Turns Tailscale on",
    schema: optional
  },
  TAILSCALE_OAUTH_CLIENT_SECRET: {
    description: "The secret of that client, which is used over an API key",
    schema: optional
  },
  TAILSCALE_API_URL: {
    description: "Overrides the API address, for a proxy or a mock",
    schema: optional
  },
  TAILSCALE_TAILNET: {
    description: "The tailnet to manage. Defaults to the token's own",
    schema: value => optional(value) ?? "-"
  }
})
