/** How the API reports failure, with the details only policies come with. */
export interface PolicyProblems {
  message?: string
  data?: { user?: string; errors?: string[]; warnings?: string[] }[]
}

/** The message, followed by a line for each failing policy test. */
export function describeProblems({ message, data }: PolicyProblems): string {
  const errors = (Array.isArray(data) ? data : []).flatMap(entry =>
    (entry.errors ?? []).map(error =>
      entry.user ? `${entry.user}: ${error}` : error
    )
  )

  return [message, ...errors].join("\n")
}
