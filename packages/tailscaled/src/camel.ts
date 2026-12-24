const WORD =
  /IPv[46]|ICMPv[46]|UPnP|API(?=URL)|[A-Z]+s(?![a-z])|[A-Z]+(?![a-z])|[A-Z][a-z]*|[a-z]+|\d+/g

/** A Go field name. Any other key is data, such as a node key or a domain. */
const FIELD = /^[A-Z][A-Za-z0-9]*$/

export function toCamelCase(key: string): string {
  const words = key.match(WORD)
  if (!words) return key

  return words
    .map((word, i) =>
      i === 0
        ? word.toLowerCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    )
    .join("")
}

export function toPascalCase(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1)
}

export function camelizeKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(camelizeKeys)

  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {}
    for (const [key, nested] of Object.entries(value)) {
      if (!FIELD.test(key)) out[key] = camelizeKeys(nested)
      // whoever wrote the policy chose what a capability holds
      else if (key === "CapMap") out.capMap = nested
      else out[toCamelCase(key)] = camelizeKeys(nested)
    }

    return out
  }

  return value
}
