<script lang="ts">
import { initials, type UserView } from "#lib/tailnet/users.ts"

let { user }: { user: Pick<UserView, "name" | "displayName" | "picture"> } =
  $props()

let failed = $state<string | null>(null)
</script>

<span
  class="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-base-300 bg-base-200 text-xs font-medium"
  aria-hidden="true"
>
  {#if user.picture && failed !== user.picture}
    <img
      src={user.picture}
      alt=""
      class="size-full object-cover"
      referrerpolicy="no-referrer"
      onerror={() => (failed = user.picture)}
    />
  {:else}
    {initials(user)}
  {/if}
</span>
