<script lang="ts">
import RotateCw from "@lucide/svelte/icons/rotate-cw"
import type { RestartState } from "#lib/server/headscale-config/index.ts"
import { Submission } from "#lib/submit.svelte.ts"

let {
  restart,
  path,
  canWrite
}: { restart: RestartState; path: string; canWrite: boolean } = $props()

const submission = new Submission()
</script>

{#if restart.pending}
  <section
    class="flex flex-wrap items-start gap-3 rounded-box border border-warning bg-base-100 p-4"
  >
    <RotateCw class="mt-0.5 size-5 shrink-0 text-warning" />
    <div class="min-w-0 flex-1 basis-60">
      <h2 class="text-sm font-semibold">Headscale has to be restarted</h2>
      <p class="mt-1 text-sm break-words text-base-content/70">
        {restart.certain
          ? `${path} changed after the server started, so it still runs with older settings than the ones below.`
          : `Settings were saved to ${path}. The server reads that file only when it starts.`}
      </p>
    </div>
    {#if canWrite && (restart.command || !restart.certain)}
      <form
        method="POST"
        action={restart.command ? "?/restart" : "?/restarted"}
        {@attach submission.attach}
      >
        <button class="btn btn-sm" disabled={submission.busy}>
          {#if submission.busy}
            <span class="loading loading-spinner loading-xs"></span>
          {/if}
          {restart.command ? "Restart Headscale" : "I restarted it"}
        </button>
      </form>
    {/if}
  </section>
{/if}
