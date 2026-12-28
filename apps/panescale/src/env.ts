import { homedir } from "node:os"
import { join } from "node:path"
import { defineEnvVars } from "@sveltejs/kit/env"
import { RESTART_FORMAT, splitRestartSpec } from "#lib/server/restart/spec.ts"

/** Compose files tend to pass unset variables on as empty strings. */
const optional = (value: string | undefined) => value?.trim() || undefined

export const variables = defineEnvVars({
  HEADSCALE_URL: {
    description:
      "Base URL of the Headscale server, whose API keys then open PaneScale",
    schema: optional
  },
  HEADSCALE_API_KEY: {
    description:
      "From `headscale apikeys create`, for everyone who signs in without one",
    schema: optional
  },
  HEADSCALE_CONFIG_PATH: {
    description: "Headscale's config.yaml, for DNS and server settings",
    schema: optional
  },
  TAILSCALE_API_KEY: {
    description: "An API access token, for everyone who signs in without one",
    schema: optional
  },
  TAILSCALE_OAUTH_CLIENT_ID: {
    description:
      "An OAuth client, which does not expire, in place of the token",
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
    description:
      "The Tailnet ID to manage, whose API access tokens then open PaneScale",
    schema: value => optional(value) ?? "-"
  },
  HEADSCALE_RESTART: {
    description:
      "How to restart Headscale after its config changed: docker:<container>, systemd:<unit> or command:<shell command>",
    schema: value => {
      const spec = optional(value)
      if (spec && !splitRestartSpec(spec)) throw new Error(RESTART_FORMAT)

      return spec
    }
  },
  DOCKER_SOCKET: {
    description: "The Docker socket used by HEADSCALE_RESTART=docker:...",
    schema: value => optional(value) ?? "/var/run/docker.sock"
  },
  PANESCALE_DATA_DIR: {
    description:
      "Where the uptime history is kept, once it is switched on. Nothing else is stored",
    schema: value =>
      optional(value) ?? join(homedir(), ".local/state/panescale")
  },
  ORIGIN: {
    description:
      "The address people open, such as https://panescale.example.com",
    schema: optional
  },
  PANESCALE_KEY_SIGN_IN: {
    description: "Set to off to refuse API keys at sign-in",
    schema: value => {
      const choice = optional(value) ?? "on"
      if (choice !== "on" && choice !== "off") {
        throw new Error("PANESCALE_KEY_SIGN_IN is either on or off")
      }

      return choice === "on"
    }
  },
  PANESCALE_PASSWORD: {
    description: "Turns on password sign-in with full access",
    // spaces can be part of a password, so it is not trimmed
    schema: value => value || undefined
  },
  PANESCALE_PASSWORD_HASH: {
    description: "The same password as an argon2id hash, instead of plain text",
    schema: optional
  },
  PANESCALE_VIEWER_PASSWORD: {
    description: "A second password that can look but not change anything",
    schema: value => value || undefined
  },
  PANESCALE_SESSION_SECRET: {
    description: "Encrypts session cookies. Without it a restart ends sessions",
    schema: optional
  },
  OIDC_ISSUER: {
    description: "Turns on single sign-on with this OpenID Connect issuer",
    schema: optional
  },
  OIDC_CLIENT_ID: {
    description: "The client registered for PaneScale",
    schema: optional
  },
  OIDC_CLIENT_SECRET: {
    description: "Leave out for a public client. PKCE is used either way",
    schema: optional
  },
  OIDC_SCOPES: {
    description: "Scopes to ask for, separated by spaces",
    schema: value => optional(value) ?? "openid profile email"
  },
  OIDC_GROUPS_CLAIM: {
    description: "The claim that lists a person's groups",
    schema: value => optional(value) ?? "groups"
  },
  OIDC_ADMINS: {
    description: "Emails and group:name entries with full access",
    schema: optional
  },
  OIDC_VIEWERS: {
    description: "Emails and group:name entries that can look but not change",
    schema: optional
  }
})
