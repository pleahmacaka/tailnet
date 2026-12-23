<script lang="ts">
let { refusal }: { refusal: NonNullable<App.Locals["refusal"]> } = $props()

const REASONS: Record<typeof refusal, string> = {
  address: "You are on a different computer.",
  host: "The address you opened is not a localhost address.",
  proxy: "Your request came through a reverse proxy."
}

const setups = [
  {
    title: "With a password",
    env: "PANESCALE_PASSWORD=a-long-password"
  },
  {
    title: "With single sign-on",
    env: [
      "ORIGIN=https://panescale.example.com",
      "OIDC_ISSUER=https://auth.example.com",
      "OIDC_CLIENT_ID=panescale",
      "OIDC_ADMINS=you@example.com"
    ].join("\n")
  }
]
</script>

<section
  class="flex flex-col gap-5 rounded-box border border-base-300 bg-base-100 p-6"
>
  <header class="flex flex-col gap-1.5">
    <h1 class="text-base font-semibold">Sign-in is not set up yet</h1>
    <p class="text-sm text-base-content/70">
      {REASONS[refusal]} Without sign-in, PaneScale only answers the computer it
      runs on, because anyone who can open it controls the whole tailnet.
    </p>
  </header>

  <p class="text-sm">Set the variables for one of these, then restart PaneScale.</p>

  {#each setups as setup (setup.title)}
    <div class="flex flex-col gap-2">
      <h2 class="text-sm font-medium">{setup.title}</h2>
      <pre class="overflow-x-auto rounded-field bg-base-200 p-3 text-xs leading-5">{setup.env}</pre>
    </div>
  {/each}

  <p class="text-sm text-base-content/70">
    On the computer itself, open PaneScale through localhost and it works
    without signing in.
  </p>
</section>
