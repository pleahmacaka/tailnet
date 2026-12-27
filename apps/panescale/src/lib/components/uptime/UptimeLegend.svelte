<script lang="ts">
const LOOKS = [
  { label: "Online", class: "h-3.5 bg-success" },
  { label: "Interrupted", class: "h-2.5 bg-warning" },
  { label: "Offline", class: "h-1.5 bg-error" },
  { label: "No data", class: "h-1 bg-base-content/25" }
]
</script>

<ul class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-faint">
  {#each LOOKS as look (look.label)}
    <li class="flex items-center gap-1.5">
      <span class="flex h-3.5 items-end">
        <span class={["w-1 rounded-full", look.class]}></span>
      </span>
      {look.label}
    </li>
  {/each}
</ul>
