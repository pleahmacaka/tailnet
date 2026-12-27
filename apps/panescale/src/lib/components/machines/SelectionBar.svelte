<script lang="ts">
import type { MachineTask } from "./tasks.ts"

/** What can be done with the ticked machines. Stays within sight on a long list. */
let {
  count,
  total,
  tasks,
  ontask,
  onall,
  ondone
}: {
  count: number
  /** How many there are to tick. */
  total: number
  tasks: { name: MachineTask; label: string }[]
  ontask: (task: MachineTask) => void
  onall: () => void
  ondone: () => void
} = $props()
</script>

<div class="bar" role="group" aria-label="Selected machines">
  <div class="flex flex-wrap items-center gap-2">
    <p class="min-w-20 text-sm font-medium" aria-live="polite">{count} selected</p>
    <button type="button" class="btn btn-ghost btn-sm" disabled={!total} onclick={onall}>
      {total && count === total ? "Select none" : `Select all ${total}`}
    </button>
    <div
      class="ml-auto flex flex-wrap gap-1.5 @max-[40rem]/bar:order-last @max-[40rem]/bar:ml-0 @max-[40rem]/bar:basis-full"
    >
      {#each tasks as task (task.name)}
        <button
          type="button"
          class={["btn btn-sm @max-[25rem]/bar:px-2.5", task.name === "delete" && count && "border-transparent bg-error/10 text-error"]}
          disabled={!count}
          onclick={() => ontask(task.name)}
        >
          {task.label}
        </button>
      {/each}
    </div>
    <button
      type="button"
      class="btn btn-ghost btn-sm @max-[40rem]/bar:ml-auto"
      onclick={ondone}
    >
      Done
    </button>
  </div>
</div>

<style>
.bar {
  position: sticky;
  z-index: 10;
  bottom: 0.625rem;
  padding: 0.5rem 0.5rem 0.5rem 1rem;
  margin-top: 0.5rem;
  border-radius: var(--radius-field);
  background-color: var(--color-base-100);
  box-shadow:
    0 0 0 1px var(--color-base-300),
    var(--shadow-lg);
  container: bar / inline-size;
}
</style>
