import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import {
  chmod,
  lstat,
  mkdtemp,
  readdir,
  readFile,
  rm,
  stat,
  symlink,
  writeFile
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { keepBackup, writeTextFile } from "#lib/server/headscale-config/file.ts"

let folder = ""
let path = ""

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "panescale-"))
  path = join(folder, "config.yaml")
  await writeFile(path, "old")
  await chmod(path, 0o640)
})

afterEach(() => rm(folder, { recursive: true }))

describe("writeTextFile", () => {
  test("swaps the file and keeps its mode", async () => {
    const before = await stat(path)
    await writeTextFile(path, "new", "old")
    const after = await stat(path)

    expect(await readFile(path, "utf8")).toBe("new")
    expect(after.ino).not.toBe(before.ino)
    expect(after.mode).toBe(before.mode)
    expect(await readdir(folder)).toEqual(["config.yaml"])
  })

  test("refuses when someone else changed the file", async () => {
    await writeFile(path, "theirs")

    expect(writeTextFile(path, "new", "old")).rejects.toThrow("changed on disk")
    expect(await readFile(path, "utf8")).toBe("theirs")
  })

  test("writes through a symlink instead of replacing it", async () => {
    const link = join(folder, "link.yaml")
    await symlink(path, link)
    await writeTextFile(link, "new", "old")

    expect((await lstat(link)).isSymbolicLink()).toBe(true)
    expect(await readFile(path, "utf8")).toBe("new")
  })
})

test("keepBackup copies the mode, since a config can hold secrets", async () => {
  await keepBackup(path, "old")
  const backup = await stat(`${path}.bak`)

  expect(await readFile(`${path}.bak`, "utf8")).toBe("old")
  expect(backup.mode & 0o777).toBe(0o640)
})
