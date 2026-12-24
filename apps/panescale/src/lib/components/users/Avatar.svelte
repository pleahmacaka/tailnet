<script lang="ts">
import type { Person } from "#lib/tailnet/people.ts"

/** Someone's profile picture. Without one there is nothing worth showing. */
let {
  person,
  size = "md"
}: { person: Pick<Person, "picture">; size?: "xs" | "md" | "lg" } = $props()

const SIZES = { xs: "size-5", md: "size-9", lg: "size-12" }

let failed = $state<string | null>(null)
</script>

{#if person.picture && failed !== person.picture}
  <img
    src={person.picture}
    alt=""
    class={["shrink-0 rounded-full bg-base-300 object-cover", SIZES[size]]}
    referrerpolicy="no-referrer"
    onerror={() => (failed = person.picture)}
  />
{/if}
