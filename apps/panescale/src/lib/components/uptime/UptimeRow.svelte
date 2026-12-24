<script lang="ts">
import {
  duration,
  isOngoing,
  percent,
  type Span,
  summarize,
  type Window
} from "#lib/uptime.ts"
import UptimeBars from "./UptimeBars.svelte"

let {
  machine,
  window,
  href
}: {
  machine: { name: string; online: boolean; spans: Span[] }
  window: Window
  href: string
} = $props()

const { uptime } = $derived(summarize(machine.spans, window))
const last = $derived(machine.spans.at(-1))
const lasted = $derived(
  last && isOngoing(last, window.now) ? duration(window.now - last.since) : ""
)
</script>

<li class="uptime tile grid items-center gap-x-5 gap-y-2.5 px-4 py-3">
  <div class="name min-w-0">
    <a
      {href}
      class={[
        "block truncate text-sm font-medium hover:text-accent",
        !machine.online && "text-soft"
      ]}
      title={machine.name}
    >
      {machine.name}
    </a>
    <p class="flex items-center gap-1.5 text-xs text-soft">
      <span
        class={["size-1.5 rounded-full", machine.online ? "bg-success" : "bg-error"]}
      ></span>
      <span class={lasted && "sr-only"}>{machine.online ? "Online" : "Offline"}</span>
      {lasted}
    </p>
  </div>

  <div class="bars min-w-0"><UptimeBars spans={machine.spans} {window} /></div>

  <p
    class={[
      "share text-right text-sm",
      uptime === null ? "text-faint" : "font-medium"
    ]}
  >
    {uptime === null ? "No data" : percent(uptime)}
  </p>
</li>

<style>
.uptime {
  grid-template:
    "name share" auto
    "bars bars" auto
    / minmax(0, 1fr) auto;
}

.name {
  grid-area: name;
}

.bars {
  grid-area: bars;
}

.share {
  grid-area: share;
}

@media (width >= 64rem) {
  .uptime {
    grid-template: "name bars share" auto / 12rem minmax(0, 1fr) 4rem;
  }
}
</style>
