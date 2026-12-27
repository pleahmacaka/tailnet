import { Buffer } from "node:buffer"

const IV_BYTES = 12

interface Envelope {
  /** When it stops being valid, in milliseconds. */
  until: number
  value: unknown
}

/**
 * Encrypts small values for cookies with AES-GCM. Each purpose has its own key,
 * so a cookie made for one thing cannot be passed off as another.
 */
export class Sealer {
  private readonly keys = new Map<string, Promise<CryptoKey>>()

  constructor(private readonly secret: string) {}

  async seal(purpose: string, value: unknown, seconds: number) {
    const until = Date.now() + seconds * 1000
    const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES))
    const body = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv },
      await this.key(purpose),
      Buffer.from(JSON.stringify({ until, value } satisfies Envelope))
    )

    return Buffer.concat([iv, Buffer.from(body)]).toString("base64url")
  }

  /** Null when it was altered, made with another secret, or has run out. */
  async open<T>(purpose: string, token: string): Promise<T | null> {
    const bytes = Buffer.from(token, "base64url")

    let envelope: Envelope
    try {
      const body = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: bytes.subarray(0, IV_BYTES) },
        await this.key(purpose),
        bytes.subarray(IV_BYTES)
      )
      envelope = JSON.parse(Buffer.from(body).toString())
    } catch {
      return null
    }

    return envelope.until > Date.now() ? (envelope.value as T) : null
  }

  /** A fingerprint of a setting that is safe to put inside a sealed value. */
  async stamp(setting: string): Promise<string> {
    const mac = await crypto.subtle.sign(
      "HMAC",
      await this.derive("stamp", { name: "HMAC", hash: "SHA-256" }, ["sign"]),
      Buffer.from(setting)
    )

    return Buffer.from(mac).toString("base64url")
  }

  private key(purpose: string): Promise<CryptoKey> {
    const known = this.keys.get(purpose)
    if (known) return known

    const key = this.derive(purpose, { name: "AES-GCM", length: 256 }, [
      "encrypt",
      "decrypt"
    ])
    this.keys.set(purpose, key)

    return key
  }

  private async derive(
    purpose: string,
    algorithm: AesKeyGenParams | HmacImportParams,
    usages: KeyUsage[]
  ): Promise<CryptoKey> {
    const base = await crypto.subtle.importKey(
      "raw",
      Buffer.from(this.secret),
      "HKDF",
      false,
      ["deriveKey"]
    )

    return crypto.subtle.deriveKey(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt: new Uint8Array(),
        info: Buffer.from(`panescale ${purpose}`)
      },
      base,
      algorithm,
      false,
      usages
    )
  }
}
