<script lang="ts">
import FileQuestionMark from "@lucide/svelte/icons/file-question-mark"
import type { ConfigState } from "#lib/server/headscale-config/index.ts"

let {
  config,
  unlocks
}: {
  config: Exclude<ConfigState, { status: "ready" }>
  /** What becomes possible on this page, as the end of a sentence. */
  unlocks: string
} = $props()
</script>

<section
  class="flex items-start gap-3 panel p-5"
>
  <FileQuestionMark class="mt-0.5 size-5 shrink-0 text-soft" />
  <div class="flex min-w-0 flex-col gap-2 text-sm">
    {#if config.status === "unreadable"}
      <h2 class="font-semibold">PaneScale cannot read Headscale's config file</h2>
      <p class="break-words text-soft">{config.reason}</p>
    {:else}
      <h2 class="font-semibold">Headscale's config file is not set up</h2>
      <p class="text-soft">
        Set these variables to {unlocks}.
      </p>
      <dl class="flex flex-col gap-2">
        <div>
          <dt class="font-medium break-all">HEADSCALE_CONFIG_PATH</dt>
          <dd class="text-soft">
            Path of <code>config.yaml</code>
          </dd>
        </div>
        <div>
          <dt class="font-medium break-all">HEADSCALE_RESTART</dt>
          <dd class="text-soft">
            <code class="break-all">docker:headscale</code>,
            <code class="break-all">systemd:headscale</code> or
            <code class="break-all">command:...</code> (optional)
          </dd>
        </div>
      </dl>
    {/if}
  </div>
</section>
