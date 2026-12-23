import { randomUUID } from "node:crypto"
import { constants } from "node:fs"
import {
  access,
  chmod,
  open,
  readFile,
  realpath,
  rename,
  rm,
  stat,
  writeFile
} from "node:fs/promises"
import { basename, dirname, join } from "node:path"
import { FormError } from "#lib/server/errors.ts"

export async function isWritable(path: string): Promise<boolean> {
  try {
    await access(path, constants.W_OK)

    return true
  } catch {
    return false
  }
}

const NO_NEW_FILES = new Set(["EACCES", "EPERM", "EROFS", "EBUSY", "EXDEV"])

const codeOf = (error: unknown) => (error as { code?: string }).code ?? ""

/** Says why a file could not be read or written, without a stack trace. */
export function fileProblem(path: string, error: unknown): string {
  const reasons: Record<string, string> = {
    ENOENT: "there is no such file",
    EACCES: "this process is not allowed to",
    EPERM: "this process is not allowed to",
    EROFS: "it is mounted read-only",
    EISDIR: "it is a directory",
    ENOSPC: "the disk is full"
  }

  return `${path}: ${reasons[codeOf(error)] ?? String(error)}`
}

/** Swaps the file in one step, so nobody ever reads half of it. */
async function replaceFile(path: string, text: string): Promise<boolean> {
  const { mode, uid, gid } = await stat(path)
  const temporary = join(
    dirname(path),
    `.${basename(path)}.${randomUUID().slice(0, 8)}.tmp`
  )

  try {
    const file = await open(temporary, "wx", mode)
    try {
      const own = await file.stat()
      if (own.uid !== uid || own.gid !== gid) await file.chown(uid, gid)
      // the process umask may have narrowed the mode given to open()
      await file.chmod(mode)
      await file.writeFile(text)
      await file.sync()
    } finally {
      await file.close()
    }
    await rename(temporary, path)

    return true
  } catch (error) {
    await rm(temporary, { force: true })
    if (NO_NEW_FILES.has(codeOf(error))) return false

    throw error
  }
}

/**
 * Writes `next` over a file that still holds `previous`.
 *
 * When only the file itself is writable it is overwritten in place, which is
 * not atomic. That is the case for a single file bind-mounted into a
 * container, where a rename fails with EBUSY, and for a file owned by someone
 * this process cannot give the new file to.
 */
export async function writeTextFile(
  target: string,
  next: string,
  previous: string
): Promise<void> {
  // replacing a symlink itself would detach the file it points at
  const path = await realpath(target)
  if ((await readFile(path, "utf8")) !== previous) {
    throw new FormError(
      `${basename(target)} was changed on disk in the meantime, so nothing was written. Reload the page and try again.`
    )
  }

  try {
    if (!(await replaceFile(path, next))) await writeFile(path, next)
  } catch (error) {
    throw new FormError(`Could not write ${fileProblem(target, error)}`)
  }
}

/** Keeps the last version next to the file, readable by the same people. */
export async function keepBackup(target: string, text: string) {
  const path = await realpath(target)
  const { mode } = await stat(path)
  const backup = `${path}.bak`

  try {
    await writeFile(backup, text, { mode })
    await chmod(backup, mode)
  } catch (error) {
    // a directory this process cannot write to has no room for a backup
    if (!NO_NEW_FILES.has(codeOf(error))) throw error
  }
}
