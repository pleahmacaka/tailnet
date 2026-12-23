<script lang="ts">
import PageHeader from "#lib/components/layout/PageHeader.svelte"

let { data } = $props()
</script>

<PageHeader title="Keys" count="{data.keys.length} auth keys" />
