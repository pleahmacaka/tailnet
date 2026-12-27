<script lang="ts">
import { dateTime, timeAgo } from "#lib/tailnet/format.ts"

let {
  timestamp,
  fallback = "never"
}: { timestamp: string | null; fallback?: string } = $props()
</script>

{#if timestamp}
  <time datetime={timestamp} title={dateTime(timestamp)}>{timeAgo(timestamp)}</time>
{:else}
  {fallback}
{/if}
