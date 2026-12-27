<script lang="ts">
import { RANGES, type RangeKey } from "#lib/uptime.ts"
import { page } from "$app/state"

let { range }: { range: RangeKey } = $props()

const KEYS = Object.keys(RANGES) as RangeKey[]

function hrefOf(key: RangeKey) {
  const params = new URLSearchParams(page.url.search)
  if (key === "day") params.delete("range")
  else params.set("range", key)

  return `?${params}`
}
</script>

<div class="flex shrink-0 rounded-full bg-base-200 p-0.5" role="group" aria-label="Period">
  {#each KEYS as key (key)}
    <a
      href={hrefOf(key)}
      data-sveltekit-noscroll
      data-sveltekit-replacestate
      class={[
        "flex h-7 items-center rounded-full px-3 text-xs transition-colors pointer-coarse:h-10",
        range === key
          ? "bg-base-300 font-medium text-base-content"
          : "text-soft hover:text-base-content"
      ]}
      aria-current={range === key ? "true" : undefined}
    >
      {RANGES[key].label}
    </a>
  {/each}
</div>
