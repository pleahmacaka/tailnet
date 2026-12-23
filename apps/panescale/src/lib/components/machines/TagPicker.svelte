<script lang="ts">
import Plus from "@lucide/svelte/icons/plus"
import X from "@lucide/svelte/icons/x"
import type { ControlPlaneKind } from "@tailnet/core"

let {
  kind,
  known,
  value = $bindable(),
  allowNew = false
}: {
  kind: ControlPlaneKind
  /** The tags the policy defines. */
  known: string[]
  value: string[]
  /** Accepts tags the policy does not define, where the server does too. */
  allowNew?: boolean
} = $props()

let draft = $state("")

const isKnown = (tag: string) => known.includes(tag)

const unused = $derived(known.filter(tag => !value.includes(tag)))

function add() {
  const name = draft.trim().toLowerCase().replace(/^tag:/, "")
  draft = ""

  if (!name || value.includes(`tag:${name}`)) return
  value = [...value, `tag:${name}`]
}
</script>

<div class="flex flex-col gap-3">
  {#each value as tag (tag)}
    <input type="hidden" name="tags" value={tag} />
  {/each}

  {#if value.length}
    <ul class="flex flex-wrap gap-1.5" aria-label="Chosen tags">
      {#each value as tag (tag)}
        <li>
          <button
            type="button"
            class={[
              "flex items-center gap-1 rounded-selector border px-2 py-0.5 text-sm",
              isKnown(tag)
                ? "border-primary/40 bg-primary/10"
                : "border-warning/60 bg-warning/10"
            ]}
            onclick={() => (value = value.filter(entry => entry !== tag))}
            aria-label="Remove {tag}"
          >
            {tag}
            <X class="size-3.5 opacity-70" />
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if unused.length}
    <ul class="flex flex-wrap gap-1.5" aria-label="Tags in the policy">
      {#each unused as tag (tag)}
        <li>
          <button
            type="button"
            class="flex items-center gap-1 rounded-selector border border-dashed border-base-content/30 px-2 py-0.5 text-sm text-base-content/80 hover:border-primary hover:text-primary"
            onclick={() => (value = [...value, tag])}
            aria-label="Add {tag}"
          >
            <Plus class="size-3.5 opacity-70" />
            {tag}
          </button>
        </li>
      {/each}
    </ul>
  {/if}

  {#if allowNew}
    <div class="join max-w-xs">
      <input
        class="input input-sm join-item"
        placeholder="Another tag"
        aria-label="Another tag"
        bind:value={draft}
        onkeydown={event => {
          if (event.key !== "Enter") return
          event.preventDefault()
          add()
        }}
      />
      <button type="button" class="btn btn-sm join-item" onclick={add}>Add</button>
    </div>
  {:else if !known.length}
    <p class="text-sm text-base-content/70">
      The policy defines no tags yet. Add them under tagOwners in
      <a class="link" href="/{kind}/access">access control</a> first.
    </p>
  {/if}

  {#if !value.every(isKnown)}
    <p class="text-sm text-warning">
      {allowNew
        ? "The policy does not define every tag here, so no rule matches those yet."
        : "The policy no longer defines every tag here. Saving needs those removed."}
    </p>
  {/if}
</div>
