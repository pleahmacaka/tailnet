/** One of several views of the same page, named in its address as `?tab=`. */
export interface Tab<Key extends string = string> {
  key: Key
  label: string
}

export type Tabs<Key extends string = string> = readonly [
  Tab<Key>,
  ...Tab<Key>[]
]

/** The tab an address asks for. The first one is where it goes without a word. */
export function readTab<Key extends string>(
  tabs: Tabs<Key>,
  params: { get(name: string): string | null }
): Key {
  const wanted = params.get("tab")

  return (tabs.find(({ key }) => key === wanted) ?? tabs[0]).key
}

export function tabHref(tabs: Tabs, key: string): string {
  return key === tabs[0].key ? "?" : `?tab=${key}`
}
