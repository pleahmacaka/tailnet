<script lang="ts">
import Section from "#lib/components/layout/Section.svelte"

let {
  server
}: {
  server: {
    version: string | null
    database: boolean | null
    policyMode: "database" | "file" | null
  }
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
  <dl class="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
    <div>
      <dt class="text-faint">Version</dt>
      <dd class="font-medium">{server.version ?? "Unknown"}</dd>
    </div>
    <div>
      <dt class="text-faint">Database</dt>
      <dd class={["font-medium", server.database === false && "text-error"]}>
        {server.database === null
          ? "Unknown"
          : DATABASE.get(server.database)}
      </dd>
    </div>
    <div>
      <dt class="text-faint">Access policy</dt>
      <dd class="font-medium">
        {server.policyMode ? POLICY[server.policyMode] : "Unknown"}
      </dd>
    </div>
  </dl>
</Section>
