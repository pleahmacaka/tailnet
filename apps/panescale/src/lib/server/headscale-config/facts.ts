import { getIn } from "./edit.ts"
import { hideCredentials } from "./secrets.ts"

/** A setting that is only shown. Changing it takes an editor and some care. */
export interface Fact {
  label: string
  /** Where it lives in the config file. */
  key: string
  /** One value, or several that belong together. */
  value: string | string[]
  hint?: string
}

export interface ConfigFacts {
  addresses: Fact[]
  machines: Fact[]
  signIn: Fact[]
  relays: Fact[]
  storage: Fact[]
  other: Fact[]
}

type Config = Record<string, unknown>

/**
 * The read-only part of the settings page. Every value is picked by name, so a
 * secret in the file can never end up in it by accident.
 */
export function configFacts(config: Config): ConfigFacts {
  const at = (key: string) => getIn(config, key.split("."))

  const text = (key: string, fallback = "") =>
    hideCredentials(String(at(key) ?? "")) || fallback

  /** What is in a list, which may also be a single value on its own. */
  const list = (key: string, fallback: string[]) => {
    const values = [at(key) ?? []]
      .flat()
      .map(value => hideCredentials(String(value)))
      .filter(Boolean)

    return values.length ? values : fallback
  }

  const isOn = (key: string, fallback: boolean) => {
    const value = at(key)
    if (typeof value === "string") return /^(?:1|t|true)$/i.test(value)

    return typeof value === "boolean" ? value : fallback
  }

  const onOff = (key: string, fallback: boolean) =>
    isOn(key, fallback) ? "On" : "Off"

  const fact = (
    label: string,
    key: string,
    fallback: string,
    hint?: string
  ): Fact => ({ label, key, value: text(key, fallback), hint })

  const certificate = (): Fact => {
    const hostname = text("tls_letsencrypt_hostname")
    if (hostname) {
      return {
        label: "HTTPS",
        key: "tls_letsencrypt_hostname",
        value: `Let's Encrypt certificate for ${hostname}`
      }
    }
    const path = text("tls_cert_path")

    return {
      label: "HTTPS",
      key: "tls_cert_path",
      value: path ? `Certificate from ${path}` : "Not handled by Headscale",
      hint: path ? undefined : "A reverse proxy in front of it has to do it."
    }
  }

  const embeddedRelay = (): Fact[] => {
    const key = "derp.server.enabled"
    if (!isOn(key, false)) {
      return [{ label: "Built-in relay", key, value: "Off" }]
    }

    return [
      {
        label: "Built-in relay",
        key,
        value: [
          "On",
          `Region ${text("derp.server.region_id", "0")} (${text("derp.server.region_name", "no name")})`
        ]
      },
      fact("STUN address", "derp.server.stun_listen_addr", "Not set")
    ]
  }

  const database = (): Fact[] => {
    const type = text("database.type", "Not set")
    if (/^postgres/.test(type)) {
      return [
        fact("Database", "database.type", "Not set"),
        {
          label: "Database server",
          key: "database.postgres.host",
          value: [
            text("database.postgres.host", "Not set"),
            `Database ${text("database.postgres.name", "Not set")}`
          ]
        }
      ]
    }

    return [
      fact("Database", "database.type", "Not set"),
      fact("Database file", "database.sqlite.path", "Not set")
    ]
  }

  const issuer = text("oidc.issuer")

  return {
    addresses: [
      fact(
        "Server address",
        "server_url",
        "Not set",
        "What machines are told to connect to. They keep the address they joined with, so changing it cuts them off."
      ),
      fact("Listens on", "listen_addr", "Not set"),
      fact("Metrics", "metrics_listen_addr", "Off"),
      fact("gRPC", "grpc_listen_addr", ":50443"),
      certificate()
    ],
    machines: [
      fact("IPv4 range", "prefixes.v4", "None"),
      fact("IPv6 range", "prefixes.v6", "None"),
      fact("Address order", "prefixes.allocation", "sequential")
    ],
    signIn: issuer
      ? [
          fact("Provider", "oidc.issuer", ""),
          fact("Client ID", "oidc.client_id", "Not set"),
          {
            label: "Scopes",
            key: "oidc.scope",
            value: list("oidc.scope", ["openid", "profile", "email"])
          },
          {
            label: "Verified email required",
            key: "oidc.email_verified_required",
            value: onOff("oidc.email_verified_required", true)
          },
          {
            label: "PKCE",
            key: "oidc.pkce.enabled",
            value: onOff("oidc.pkce.enabled", false)
          }
        ]
      : [],
    relays: [
      ...embeddedRelay(),
      {
        label: "Relay files",
        key: "derp.paths",
        value: list("derp.paths", ["None"])
      },
      fact("Update every", "derp.update_frequency", "3h")
    ],
    storage: [
      ...database(),
      fact("Server key", "noise.private_key_path", "Not set")
    ],
    other: [
      {
        label: "Taildrop",
        key: "taildrop.enabled",
        value: onOff("taildrop.enabled", true),
        hint: "Sending files between machines."
      },
      {
        label: "Client logs to Tailscale",
        key: "logtail.enabled",
        value: onOff("logtail.enabled", false)
      },
      {
        label: "Automatic client updates",
        key: "auto_update.enabled",
        value: onOff("auto_update.enabled", false),
        hint: "What machines that have not decided for themselves do."
      },
      {
        label: "Checks for new versions",
        key: "disable_check_updates",
        value: isOn("disable_check_updates", false) ? "Off" : "On"
      }
    ]
  }
}

/** Keys Headscale no longer reads, with where the setting went. */
const IGNORED: Record<string, string> = {
  ephemeral_node_inactivity_timeout: "node.ephemeral.inactivity_timeout"
}

/** Settings in the file that do nothing, which is easy to miss by hand. */
export function ignoredKeys(config: Config): { key: string; use: string }[] {
  return Object.entries(IGNORED)
    .filter(([key]) => key in config)
    .map(([key, use]) => ({ key, use }))
}
