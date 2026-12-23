<script lang="ts">
let { before, after, label }: { before: string; after: string; label: string } =
  $props()

function show(parent: HTMLElement) {
  const versions = { before, after, label }
  let view: { destroy(): void } | undefined
  let gone = false

  import("./editor.ts").then(({ createDiff }) => {
    if (!gone) view = createDiff(parent, versions)
  })

  return () => {
    gone = true
    view?.destroy()
  }
}
</script>

<div class="max-h-[60vh] min-h-24 overflow-auto" {@attach show}></div>
