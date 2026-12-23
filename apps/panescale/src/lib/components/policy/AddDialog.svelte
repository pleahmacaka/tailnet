<script lang="ts">
import ListField from "#lib/components/settings/ListField.svelte"
import Dialog from "#lib/components/ui/Dialog.svelte"
import {
  addGroupMember,
  addRule,
  addTagOwner,
  type TextChange
} from "#lib/policy/edits.ts"
import type { PolicyOverview } from "#lib/policy/overview.ts"
import type { Addition } from "./PolicyOverview.svelte"

let {
  what,
  text,
  overview,
  people,
  onclose,
  onadd
}: {
  what: Addition | null
  text: string
  overview: PolicyOverview
  people: string[]
  onclose: () => void
  onadd: (changes: TextChange[]) => void
} = $props()

const id = $props.id()

const COPY: Record<Addition, { title: string; name: string; who: string }> = {
  group: { title: "Add a group member", name: "Group", who: "Member" },
  tag: { title: "Add a tag owner", name: "Tag", who: "Owner" },
  rule: { title: "Add a rule", name: "", who: "" }
}

let name = $state("")
let who = $state("")
let sources = $state([""])
let destinations = $state([""])
let ports = $state("*")
let protocol = $state("")
let problem = $state("")

const groups = $derived(overview.groups.map(group => group.name))
const tags = $derived(overview.tagOwners.map(tag => tag.name))
const everything = $derived([
  "*",
  "autogroup:member",
  "autogroup:tagged",
  ...groups,
  ...tags,
  ...overview.hosts.map(host => host.name),
  ...people
])

$effect(() => {
  if (!what) return
  name = ""
  who = ""
  sources = [""]
  destinations = [""]
  ports = "*"
  protocol = ""
  problem = ""
})

const filled = (values: string[]) =>
  values.map(value => value.trim()).filter(Boolean)

const withPrefix = (prefix: string, value: string) =>
  value.trim().startsWith(prefix) ? value.trim() : `${prefix}${value.trim()}`

function changes(): TextChange[] | null {
  if (what === "group") {
    return addGroupMember(text, withPrefix("group:", name), who.trim())
  }
  if (what === "tag") {
    return addTagOwner(text, withPrefix("tag:", name), who.trim())
  }

  return addRule(text, {
    sources: filled(sources),
    destinations: filled(destinations).map(
      entry => `${entry}:${ports.replaceAll(/\s/g, "") || "*"}`
    ),
    protocol
  })
}

function submit(event: SubmitEvent) {
  event.preventDefault()
  if (
    what === "rule" &&
    !(filled(sources).length && filled(destinations).length)
  ) {
    problem = "A rule needs at least one source and one destination."

    return
  }

  const result = changes()
  if (!result) {
    problem = "The policy has a syntax error. Fix that in the editor first."
  } else if (!result.length) {
    problem = "That is already in the policy."
  } else onadd(result)
}
</script>

<Dialog
  open={what !== null}
  {onclose}
  title={what ? COPY[what].title : ""}
  description="This goes into the text on this page. Nothing applies until you review and save it."
>
  <form id="{id}-form" class="flex flex-col gap-4" onsubmit={submit}>
    {#if what === "rule"}
      <ListField
        bind:values={sources}
        label="From"
        hint="People, groups, tags, addresses or * for everyone."
        entry="source"
        placeholder="group:admin"
        suggestions={everything}
      />
      <ListField
        bind:values={destinations}
        label="To"
        hint="Without the ports, which are below."
        entry="destination"
        placeholder="tag:server"
        suggestions={everything}
      />
      <div class="grid grid-cols-2 gap-4">
        <label class="flex flex-col gap-1">
          <span class="text-sm font-medium">Ports</span>
          <input
            bind:value={ports}
            class="input input-sm w-full"
            placeholder="22,80,8000-8100"
            autocomplete="off"
          />
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-sm font-medium">Protocol</span>
          <select bind:value={protocol} class="select select-sm w-full">
            <option value="">TCP, UDP and ping</option>
            <option value="tcp">TCP</option>
            <option value="udp">UDP</option>
            <option value="icmp">ICMP</option>
          </select>
        </label>
      </div>
    {:else if what}
      <label class="flex flex-col gap-1">
        <span class="text-sm font-medium">{COPY[what].name}</span>
        <input
          bind:value={name}
          required
          list="{id}-names"
          class="input input-sm w-full"
          placeholder={what === "group" ? "group:admin" : "tag:server"}
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
        />
        <span class="text-xs text-base-content/70">
          A name that is not in the policy yet is added.
        </span>
      </label>
      <label class="flex flex-col gap-1">
        <span class="text-sm font-medium">{COPY[what].who}</span>
        <input
          bind:value={who}
          required
          list="{id}-people"
          class="input input-sm w-full"
          placeholder={people[0] ?? "alice@example.com"}
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
        />
      </label>
      <datalist id="{id}-names">
        {#each what === "group" ? groups : tags as option (option)}
          <option value={option}></option>
        {/each}
      </datalist>
      <datalist id="{id}-people">
        {#each what === "group" ? people : [...groups, ...people] as option (option)}
          <option value={option}></option>
        {/each}
      </datalist>
    {/if}
    {#if problem}
      <p class="text-sm text-error" role="alert">{problem}</p>
    {/if}
  </form>

  {#snippet footer()}
    <span class="flex-1"></span>
    <button type="button" class="btn btn-ghost btn-sm" onclick={onclose}>
      Cancel
    </button>
    <button form="{id}-form" class="btn btn-primary btn-sm">Add to the text</button>
  {/snippet}
</Dialog>
