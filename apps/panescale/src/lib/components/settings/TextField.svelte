<script lang="ts">
let {
  value = $bindable(),
  label,
  hint = "",
  placeholder = "",
  type = "text",
  min,
  max,
  suffix = "",
  disabled = false
}: {
  value: string | number
  label: string
  hint?: string
  placeholder?: string
  type?: "text" | "number"
  min?: number
  max?: number
  /** The unit behind a number. */
  suffix?: string
  disabled?: boolean
} = $props()

const id = $props.id()
</script>

<div class="flex flex-col gap-1">
  <label for={id} class="text-sm font-medium">{label}</label>
  <span class="flex items-center gap-2">
    <input
      {id}
      {type}
      {min}
      {max}
      bind:value
      {disabled}
      {placeholder}
      class={["input input-sm", type === "number" ? "w-28" : "w-full max-w-sm"]}
      aria-describedby={hint ? `${id}-hint` : undefined}
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
    />
    {#if suffix}
      <span class="text-sm text-base-content/70">{suffix}</span>
    {/if}
  </span>
  {#if hint}
    <span id="{id}-hint" class="text-sm text-base-content/70">{hint}</span>
  {/if}
</div>
