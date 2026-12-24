import { FormError } from "#lib/server/errors.ts"
import type { Restarter } from "./restarter.ts"

export interface ApplySteps {
  /** Puts the new config in place. */
  write(): Promise<void>
  /** Puts the old config back. */
  restore(): Promise<void>
  /** Null when nothing is set up to restart the server. */
  restarter: Pick<Restarter, "restart" | "configTest"> | null
  /** Waits for the server to answer. */
  comesUp(): Promise<boolean>
  /** Whether the server answers right now. */
  isUp(): Promise<boolean>
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

/**
 * Writes a new config and restarts the server with it. A config the server
 * does not come up with is taken back. Resolves to whether the server runs
 * with the new config now.
 */
export async function applyConfig(steps: ApplySteps): Promise<boolean> {
  const { restarter } = steps
  await steps.write()
  if (!restarter) return false

  const problem = await restarter.configTest().catch(() => null)
  if (problem) {
    await steps.restore()
    // a test that fails with the old config as well says nothing about the
    // new one, for example because this process may not read the database
    if (!(await restarter.configTest().catch(() => "failed"))) {
      throw new FormError(
        `Headscale refuses this config, so the old one was put back and nothing changed.\n${problem}`
      )
    }
    await steps.write()
  }

  let failure = "Headscale did not come back up with the new config"
  let restarted = true
  try {
    await restarter.restart()
    if (await steps.comesUp()) return true
  } catch (error) {
    failure = `Headscale could not be restarted. ${messageOf(error)}`
    restarted = false
  }

  await steps.restore()
  if (!restarted && (await steps.isUp())) {
    throw new FormError(
      `${failure}\nThe old config was put back. Headscale is still running with it.`
    )
  }

  let why = "It does not answer, so check its log."
  const recovered = await restarter
    .restart()
    .then(steps.comesUp)
    .catch(error => {
      why = messageOf(error)

      return false
    })

  throw new FormError(
    recovered
      ? `${failure}, so the old one was put back. Headscale is running with it again. Its log says what was wrong.`
      : `${failure}. The old config was put back, but Headscale is still down.\n${why}`
  )
}
