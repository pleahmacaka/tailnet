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
  [false, "Headscale cannot reach it"]
])

const POLICY = {
  database: "In the database, so it can be edited here",
  file: "In a file on the server, so it is read-only here"
}
</script>

<Section title="Server">
  <dl class="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-3">
    <div>
      <dt class="text-base-content/70">Version</dt>
      <dd class="font-medium">{server.version ?? "Unknown"}</dd>
    </div>
    <div>
      <dt class="text-base-content/70">Database</dt>
      <dd class={["font-medium", server.database === false && "text-error"]}>
        {server.database === null
          ? "Unknown"
          : DATABASE.get(server.database)}
      </dd>
    </div>
    <div>
      <dt class="text-base-content/70">Access control policy</dt>
      <dd class="font-medium">
        {server.policyMode ? POLICY[server.policyMode] : "Unknown"}
      </dd>
    </div>
  </dl>
</Section>
