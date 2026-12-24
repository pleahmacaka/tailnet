<script lang="ts">
import type { Person } from "#lib/tailnet/people.ts"

/** Someone's profile picture. Without one there is nothing worth showing. */
let {
  person,
  size = "md"
}: { person: Pick<Person, "picture">; size?: "xs" | "sm" | "md" | "lg" } =
  $props()

const SIZES = { xs: "size-5", sm: "size-6", md: "size-9", lg: "size-12" }

let failed = $state<string | null>(null)

/** An `onerror` attribute would be an inline script, which the policy forbids. */
function watch(image: HTMLImageElement) {
  const fail = () => (failed = person.picture)
  if (image.complete && !image.naturalWidth) fail()
  image.addEventListener("error", fail)

  return () => image.removeEventListener("error", fail)
}
</script>

{#if person.picture && failed !== person.picture}
  <img
    src={person.picture}
    alt=""
    class={["shrink-0 rounded-full bg-base-300 object-cover", SIZES[size]]}
    referrerpolicy="no-referrer"
    {@attach watch}
  />
{/if}
