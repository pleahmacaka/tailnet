export class TailcatError extends Error {
  constructor(message: string) {
    super(message)
    this.name = new.target.name
  }
}

export class TailcatMissingError extends TailcatError {
  readonly binary: string

  constructor(binary: string) {
    super(`Cannot find the tailcat binary at ${binary}`)
    this.binary = binary
  }
}

/** The CLI was still busy when its time ran out, and was stopped. */
export class TailcatTimeoutError extends TailcatError {
  constructor(what: string, milliseconds: number) {
    super(`${what} within ${milliseconds / 1000}s`)
  }
}

/** Picks the error out of the usage text and log lines the CLI prints first. */
function reason(stderr: string): string | undefined {
  const last = stderr.trim().split("\n").at(-1)

  return last?.replace(/^\d{4}\/\d\d\/\d\d \d\d:\d\d:\d\d /, "")
}

/** The CLI exited non-zero. `stderr` holds everything it printed. */
export class TailcatExitError extends TailcatError {
  readonly exitCode: number

  readonly stderr: string

  constructor(exitCode: number, stderr: string) {
    super(reason(stderr) || `tailcat exited with ${exitCode}`)
    this.exitCode = exitCode
    this.stderr = stderr
  }
}
