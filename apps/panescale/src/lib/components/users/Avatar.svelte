<script lang="ts">
import type { Person } from "#lib/tailnet/people.ts"
import { initials } from "#lib/tailnet/users.ts"

let {
  person,
  size = "md"
}: { person: Pick<Person, "label" | "picture">; size?: "xs" | "md" | "lg" } =
  $props()

const SIZES = {
  xs: "size-5 text-[0.5625rem]",
  md: "size-9 text-xs",
  lg: "size-12 text-base"
}

let failed = $state<string | null>(null)
</script>

<span
  class={[
    "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-base-300 font-medium",
    SIZES[size]
  ]}
  aria-hidden="true"
>
  {#if person.picture && failed !== person.picture}
    <img
      src={person.picture}
      alt=""
      class="size-full object-cover"
      referrerpolicy="no-referrer"
      onerror={() => (failed = person.picture)}
    />
  {:else}
    {initials(person.label)}
  {/if}
</span>
