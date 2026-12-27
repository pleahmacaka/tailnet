type Pressed = Pick<
  KeyboardEvent,
  "key" | "code" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
>

/** Where the keys are, for a layout that types no Latin letters with them. */
const CODES: Record<string, string> = { KeyK: "k", Comma: "," }

const isApple = () => /mac|iphone|ipad/i.test(navigator.platform)

/** Whether this is Ctrl, or Command on a Mac, together with `key`. */
export function isShortcut(
  event: Pressed,
  key: "k" | ",",
  apple = isApple()
): boolean {
  const [held, other] = apple
    ? [event.metaKey, event.ctrlKey]
    : [event.ctrlKey, event.metaKey]
  if (!held || other || event.altKey || event.shiftKey) return false

  // a Korean layout reports the k key as ㅏ, a Dvorak one has k elsewhere
  const isLatin = /^[\x20-\x7e]$/.test(event.key)

  return (isLatin ? event.key.toLowerCase() : CODES[event.code]) === key
}

/** How the shortcut is written on this machine, such as `Ctrl K` or `⌘ K`. */
export function shortcutLabel(key: string, apple = isApple()): string {
  return `${apple ? "⌘" : "Ctrl"} ${key.toUpperCase()}`
}
