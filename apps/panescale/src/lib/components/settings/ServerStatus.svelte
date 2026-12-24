<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"

let {
  server,
  config = null
}: {
  server: {
    version: string | null
    database: boolean | null
    policyMode: "database" | "file" | null
  }
  config?: { path: string; locked: string | null } | null
} = $props()

const DATABASE = new Map([
  [true, "Working"],
  [false, "Not reachable"]
])

const POLICY = {
  database: "Database",
  file: "File, read-only here"
}
</script>

<Section title="Server">
  <dl class="flex flex-wrap gap-x-12 gap-y-3 text-sm">
    <div>
      <dt class="text-xs text-faint">Version</dt>
      <dd>{server.version ?? "Unknown"}</dd>
    </div>
    <div>
      <dt class="text-xs text-faint">Database</dt>
      <dd class={[server.database === false && "font-medium text-error"]}>
        {server.database === null
          ? "Unknown"
          : DATABASE.get(server.database)}
      </dd>
    </div>
    <div>
      <dt class="text-xs text-faint">Access policy</dt>
      <dd>{server.policyMode ? POLICY[server.policyMode] : "Unknown"}</dd>
    </div>
    {#if config}
      <div class="min-w-0">
        <dt class="text-xs text-faint">Config file</dt>
        <dd>
          <code class="break-all">{config.path}</code>
          <span class="block text-faint">
            {config.locked}
            <code>HEADSCALE_</code> variables on the server override it.
          </span>
        </dd>
      </div>
    {/if}
  </dl>
</Section>
