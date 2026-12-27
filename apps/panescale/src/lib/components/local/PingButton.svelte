<script lang="ts">
import { Submission } from "#lib/submit.svelte.ts"

let { name, ip }: { name: string; ip: string } = $props()

const pinging = new Submission()
</script>

<form method="POST" action="?/ping" {@attach pinging.attach}>
  <input type="hidden" name="name" value={name} />
  <input type="hidden" name="ip" value={ip} />
  <button class="btn btn-sm" aria-label="Ping {name}" disabled={pinging.busy}>
    {pinging.busy ? "..." : "Ping"}
  </button>
</form>
