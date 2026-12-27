<script lang="ts">
import CenteredPage from "#lib/components/ui/CenteredPage.svelte"

let { children } = $props()
</script>

<CenteredPage>{@render children()}</CenteredPage>
