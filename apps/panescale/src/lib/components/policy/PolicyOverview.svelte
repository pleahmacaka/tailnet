<script lang="ts">
import Plus from "@lucide/svelte/icons/plus"
import type {
  NamedList,
  PolicyOverview,
  PolicyRule,
  PolicyTest,
  Span
} from "#lib/policy/overview.ts"
import Names from "./Names.svelte"
import OverviewSection from "./OverviewSection.svelte"

export type Addition = "group" | "tag" | "rule"

let {
  overview,
  onshow,
  onadd
}: {
  overview: PolicyOverview
  /** Selects the entry in the editor. */
  onshow: (span: Span) => void
  /** Left out when the policy cannot be changed. */
  onadd?: (what: Addition) => void
} = $props()

function expectations(test: PolicyTest): [string, string[]][] {
  const all: [string, string[]][] = [
    ["reaches", test.accept],
    ["signs in again for", test.check],
    ["cannot reach", test.deny]
  ]

  return all.filter(([, names]) => names.length)
}
</script>

{#snippet add(what: Addition, label: string)}
  {#if onadd}
    <button
      type="button"
      class="btn btn-ghost btn-xs shrink-0 gap-1"
      onclick={() => onadd(what)}
    >
      <Plus class="size-3.5" />
      {label}
    </button>
  {/if}
{/snippet}

{#snippet jump(span: Span, name: string)}
  <button
    type="button"
    class="text-left text-xs font-medium break-all underline decoration-base-content/30 underline-offset-2 hover:decoration-current"
    title="Show in the editor"
    onclick={() => onshow(span)}
  >
    {name}
  </button>
{/snippet}

{#snippet lists(entries: NamedList[], name: string, content: string, none = "nobody")}
  <table class="w-full table-fixed text-left align-top">
    <thead class="text-xs text-base-content/70">
      <tr>
        <th class="w-2/5 pb-1 font-normal" scope="col">{name}</th>
        <th class="pb-1 font-normal" scope="col">{content}</th>
      </tr>
    </thead>
    <tbody>
      {#each entries as entry (entry.from)}
        <tr class="align-top">
          <th class="py-1 pr-3 font-normal" scope="row">
            {@render jump(entry, entry.name)}
          </th>
          <td class="py-1"><Names names={entry.entries} {none} /></td>
        </tr>
      {/each}
    </tbody>
  </table>
{/snippet}

{#snippet rules(entries: PolicyRule[])}
  <table class="w-full table-fixed text-left">
    <thead class="text-xs text-base-content/70">
      <tr>
        <th class="w-16 pb-1 font-normal" scope="col">Rule</th>
        <th class="pb-1 font-normal" scope="col">From</th>
        <th class="pb-1 font-normal" scope="col">To</th>
      </tr>
    </thead>
    <tbody>
      {#each entries as rule (rule.from)}
        <tr class="align-top">
          <th class="py-1 pr-2 font-normal" scope="row">
            {@render jump(rule, rule.kind === "grant" ? "grant" : rule.action)}
          </th>
          <td class="py-1 pr-2"><Names names={rule.sources} none="nothing" /></td>
          <td class="py-1">
            <Names names={rule.destinations} none="nothing" />
            {#if rule.details.length}
              <p class="mt-1 text-xs break-words text-base-content/70">
                {rule.details.join("; ")}
              </p>
            {/if}
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
{/snippet}

<OverviewSection
  title="Rules"
  hint={overview.open
    ? "Without acls or grants, every machine can reach every other one."
    : "Whatever no rule accepts is blocked."}
  count={overview.rules.length}
>
  {#snippet action()}{@render add("rule", "Rule")}{/snippet}
  {@render rules(overview.rules)}
</OverviewSection>

<OverviewSection title="Groups" count={overview.groups.length}>
  {#snippet action()}{@render add("group", "Member")}{/snippet}
  {@render lists(overview.groups, "Group", "Members")}
</OverviewSection>

<OverviewSection
  title="Tag owners"
  hint="Who may put a tag on a machine."
  count={overview.tagOwners.length}
>
  {#snippet action()}{@render add("tag", "Owner")}{/snippet}
  {@render lists(
    overview.tagOwners,
    "Tag",
    "Owners",
    "administrators only"
  )}
</OverviewSection>

{#if overview.hosts.length}
  <OverviewSection
    title="Hosts"
    hint="Names for addresses, for use in rules."
    count={overview.hosts.length}
  >
    {@render lists(
      overview.hosts.map(host => ({ ...host, entries: [host.value] })),
      "Name",
      "Address"
    )}
  </OverviewSection>
{/if}

{#if overview.ssh.length}
  <OverviewSection
    title="SSH"
    hint="Who may open a Tailscale SSH session."
    count={overview.ssh.length}
  >
    {@render rules(overview.ssh)}
  </OverviewSection>
{/if}

{#if overview.approvers.length}
  <OverviewSection
    title="Automatic approval"
    hint="Routes these machines offer need no approval."
    count={overview.approvers.length}
  >
    {@render lists(overview.approvers, "Route", "Approved for")}
  </OverviewSection>
{/if}

{#if overview.attributes.length}
  <OverviewSection title="Node attributes" count={overview.attributes.length}>
    {@render lists(overview.attributes, "Machines", "Attributes", "none")}
  </OverviewSection>
{/if}

{#if overview.tests.length}
  <OverviewSection
    title="Tests"
    hint="The server refuses a policy that fails one of these."
    count={overview.tests.length}
  >
    <table class="w-full table-fixed text-left">
      <thead class="text-xs text-base-content/70">
        <tr>
          <th class="w-2/5 pb-1 font-normal" scope="col">From</th>
          <th class="pb-1 font-normal" scope="col">Expected</th>
        </tr>
      </thead>
      <tbody>
        {#each overview.tests as test (test.from)}
          <tr class="align-top">
            <th class="py-1 pr-3 font-normal" scope="row">
              {@render jump(test, test.source)}
              <span class="block text-xs text-base-content/70">
                {test.kind === "ssh" ? "SSH" : ""}
                {test.details.join("; ")}
              </span>
            </th>
            <td class="py-1 text-xs">
              {#each expectations(test) as [word, names] (word)}
                  <div class="mb-1 flex flex-wrap items-center gap-1">
                    <span class="text-base-content/70">{word}</span>
                    <Names {names} />
                  </div>
              {/each}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </OverviewSection>
{/if}

{#if overview.others.length}
  <OverviewSection
    title="Other settings"
    hint="Only shown in the text."
    count={overview.others.length}
  >
    <Names names={overview.others} />
  </OverviewSection>
{/if}
