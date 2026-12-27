<script lang="ts">
import CenteredPage from "#lib/components/ui/CenteredPage.svelte"
import { page } from "$app/state"
</script>

<svelte:head><title>{page.error?.status} | PaneScale</title></svelte:head>

<!-- an address that belongs to no page, so there is no menu around this one -->
<CenteredPage>
  <section class="panel flex flex-col gap-4 p-6">
    <h1 class="text-base font-semibold break-words">
      {page.status === 404 ? "There is no such page" : page.error?.message}
    </h1>
    <a class="btn btn-primary btn-sm self-start" href="/">Back to the overview</a>
  </section>
</CenteredPage>
