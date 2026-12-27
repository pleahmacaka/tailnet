import { join } from "node:path"
import {
  MOCK_API_KEY,
  startMock
} from "../../../../../packages/tailscale/tests/mock.ts"
import { Daemon, freePorts, OUTPUT, run } from "./process.ts"

const APP = join(import.meta.dir, "../../..")

let build: Promise<unknown> | undefined

/** The production build, made once per run. */
function ensureBuilt() {
  build ??= process.env.E2E_SKIP_BUILD
    ? Promise.resolve()
    : run([process.execPath, "run", "build"], APP)

  return build
}

export interface App {
  url: string
  stop(): Promise<void>
}

let started = 0

/** Runs PaneScale the way a deployment does, with only the variables given. */
export async function startApp(env: Record<string, string>): Promise<App> {
  await ensureBuilt()

  const [port] = await freePorts(1)
  const url = `http://127.0.0.1:${port}`
  const daemon = await Daemon.start({
    name: `panescale-${++started}`,
    command: [process.execPath, "build/index.js"],
    cwd: APP,
    env: {
      HOST: "127.0.0.1",
      PORT: String(port),
      ORIGIN: url,
      // a socket that cannot exist, unless the test has a daemon to show
      TAILSCALE_LOCALAPI_SOCKET: join(OUTPUT, "no-daemon.sock"),
      // nor a history from some earlier run
      PANESCALE_DATA_DIR: join(OUTPUT, "no-data"),
      ...env
    },
    // an error page is an answer too, some flows are about those
    ready: async () => (await fetch(url, { redirect: "manual" })).status > 0
  })

  return { url, stop: () => daemon.stop() }
}

/** A stand-in for Tailscale's API, and what PaneScale needs to use it. */
export function startTailscale(): Record<string, string> {
  const { baseUrl } = startMock()

  return { TAILSCALE_API_KEY: MOCK_API_KEY, TAILSCALE_API_URL: baseUrl }
}
