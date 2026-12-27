<script lang="ts">
import type { ControlPlaneKind } from "@tailnet/core"
import { personCard } from "#lib/personCard.svelte.ts"
import type { Person } from "#lib/tailnet/people.ts"
import Avatar from "./Avatar.svelte"

/** The name of someone, which opens their card. */
let { person, kind }: { person: Person; kind: ControlPlaneKind } = $props()
</script>

<button
  type="button"
  class="flex max-w-full min-w-0 items-center gap-2 rounded-full text-left text-sm hover:text-accent pointer-coarse:-my-3 pointer-coarse:py-3"
  aria-haspopup="dialog"
  title={person.name}
  onclick={() => personCard.open(kind, person)}
>
  <Avatar {person} size="xs" />
  <span class="truncate">{person.label}</span>
</button>
