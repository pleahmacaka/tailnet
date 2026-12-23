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
  class="flex items-start gap-3 rounded-box border border-base-300 bg-base-100 p-5"
>
  <FileQuestionMark class="mt-0.5 size-5 shrink-0 text-base-content/70" />
  <div class="flex min-w-0 flex-col gap-2 text-sm">
    {#if config.status === "unreadable"}
      <h2 class="font-semibold">PaneScale cannot read Headscale's config file</h2>
      <p class="break-words text-base-content/70">{config.reason}</p>
    {:else}
      <h2 class="font-semibold">PaneScale does not know Headscale's config file</h2>
      <p class="text-base-content/70">
        Headscale has no API for these settings, only its config file. With two
        environment variables, PaneScale can {unlocks}:
      </p>
      <dl class="flex flex-col gap-2">
        <div>
          <dt class="font-medium break-all">HEADSCALE_CONFIG_PATH</dt>
          <dd class="text-base-content/70">
            The path of <code>config.yaml</code>, as this process sees it. Shows the
            settings, and lets you change them when the file is writable.
          </dd>
        </div>
        <div>
          <dt class="font-medium break-all">HEADSCALE_RESTART</dt>
          <dd class="text-base-content/70">
            How to restart the server, which is when it reads the file:
            <code class="break-all">docker:headscale</code>,
            <code class="break-all">systemd:headscale</code> or
            <code class="break-all">command:...</code>. Optional. Without it, you
            restart Headscale yourself.
          </dd>
        </div>
      </dl>
    {/if}
  </div>
</section>
