const POLL_EVERY = 300

/** One request to `/health`, which needs no credentials. */
export async function isHealthy(url: string): Promise<boolean> {
  try {
    const response = await fetch(`${url.replace(/\/+$/, "")}/health`, {
      signal: AbortSignal.timeout(2000)
    })

    return response.ok
  } catch {
    return false
  }
}

/**
 * Waits for the server to answer twice in a row, so one that comes up and
 * falls over right away does not count.
 */
export async function waitUntilHealthy(
  url: string,
  limit: number
): Promise<boolean> {
  const deadline = Date.now() + limit
  let passes = 0
  while (Date.now() < deadline) {
    passes = (await isHealthy(url)) ? passes + 1 : 0
    if (passes === 2) return true

    await new Promise(resolve => setTimeout(resolve, POLL_EVERY))
  }

  return false
}

/**
 * When the server process started, read from its metrics listener. Null when
 * that listener is off, out of reach, or belongs to something else.
 */
export async function metricsStartTime(
  listenAddress: string,
  serverUrl: string
): Promise<Date | null> {
  const match = /^(.*):(\d+)$/.exec(listenAddress)
  if (!match) return null

  const host = match[1] ?? ""
  const anywhere = ["", "0.0.0.0", "[::]", "*"].includes(host)
  const reachable = anywhere ? URL.parse(serverUrl)?.hostname : host
  try {
    const response = await fetch(`http://${reachable}:${match[2]}/metrics`, {
      signal: AbortSignal.timeout(1000)
    })
    const metrics = response.ok ? await response.text() : ""
    // Prometheus itself often sits on the same port and has a start time too
    if (!/^headscale_/m.test(metrics)) return null

    const seconds = /^process_start_time_seconds (\S+)$/m.exec(metrics)?.[1]

    return seconds ? new Date(Number(seconds) * 1000) : null
  } catch {
    return null
  }
}
