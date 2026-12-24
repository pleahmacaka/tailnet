const HIDDEN = "***"

/** Names of settings that hold a secret itself, not the path to one. */
const SECRET_NAME = /(?:secret|pass|password|token|api_?key|private_?key)$/i

const SECRET_ENTRY =
  /((?:secret|pass|password|token|api_?key|private_?key)["']?\s*:\s*)("(?:[^"\\]|\\.)*"|'(?:[^']|'')*'|[^\s"',}][^,}]*)/gi

/** Such as `https://user:password@host`. */
const URL_PASSWORD = /(:\/\/[^\s/:@"']*:)[^\s/@"']+@/g

const URL_TOKEN =
  /([?&][^=&\s]*(?:secret|pass|password|token|key|sig|signature|auth)=)[^&\s"'#]+/gi

/** Hides credentials that are part of an address and leaves the rest. */
export function hideCredentials(text: string): string {
  return text
    .replace(URL_PASSWORD, `$1${HIDDEN}@`)
    .replace(URL_TOKEN, `$1${HIDDEN}`)
}

/** Every secret in the config, however it was written in the file. */
export function secretValues(data: unknown, name = ""): string[] {
  if (Array.isArray(data)) return data.flatMap(entry => secretValues(entry))
  if (data !== null && typeof data === "object") {
    return Object.entries(data).flatMap(([key, value]) =>
      secretValues(value, key)
    )
  }

  return SECRET_NAME.test(name) && data ? [String(data)] : []
}

/**
 * Makes a line of the config safe to show. A list written on one line can
 * share it with a secret, and one over several lines can leave the secret
 * without its name, so known values are looked for as well.
 */
export function hideSecrets(line: string, known: string[]): string {
  const visible = known
    // a very short one would tear holes into unrelated words
    .filter(secret => secret.length > 3)
    .reduce(
      (text, secret) => text.replaceAll(secret, HIDDEN),
      line.replace(SECRET_ENTRY, `$1${HIDDEN}`)
    )

  return hideCredentials(visible)
}
