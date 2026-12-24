/**
 * Gives every tag a stable colour, so the same tag reads the same on every
 * screen and a row can be scanned by colour instead of by text. Reds are left
 * out, since red marks a tag the policy does not know.
 */
export function tagHue(tag: string): number {
  let hash = 0
  for (const character of tag) {
    hash = (hash * 31 + character.charCodeAt(0)) % 280
  }

  return 55 + hash
}
