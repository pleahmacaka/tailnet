<script lang="ts">
let { class: className = "size-5" }: { class?: string } = $props()
</script>

<!--
  The dot grid of PlaneMark, where dots have grown together into panes that spell P.
  The icon of the browser tab is the same drawing, in assets/favicon.svg.
-->
<svg viewBox="0 0 24 24" fill="currentColor" class="shrink-0 {className}" aria-hidden="true">
  <rect x="1" y="1" width="6" height="22" rx="3" />
  <rect x="9" y="1" width="14" height="14" rx="3" />
  <circle cx="12" cy="20" r="3" opacity="0.2" />
  <circle cx="20" cy="20" r="3" opacity="0.2" />
</svg>
