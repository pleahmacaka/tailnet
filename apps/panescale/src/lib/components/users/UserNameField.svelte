<script lang="ts">
let { value = "" }: { value?: string } = $props()
</script>

<label class="flex flex-col gap-1 text-sm">
  <span class="font-medium">Name</span>
  <input
    name="name"
    {value}
    required
    minlength="2"
    pattern="[A-Za-z][\w.\-]*(@[\w.\-]*)?"
    title="Letters, digits, dots, dashes and underscores, starting with a letter"
    autocomplete="off"
    spellcheck="false"
    class="input w-full"
  />
  <span class="text-base-content/70">
    Letters, digits, dots, dashes and underscores. Access rules write it with an
    @ at the end, like alice@.
  </span>
</label>
