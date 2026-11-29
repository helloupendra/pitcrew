import { randomBytes } from 'node:crypto'
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

/** A key as Pitcrew makes one: 24 random bytes, base64url (32 characters). */
const KEY = /^[A-Za-z0-9_-]{32,}$/

export function newKey(): string {
  return randomBytes(24).toString('base64url')
}

/**
 * The key kept in `file`, so the link stays the same across restarts.
 * A missing file gets a new key, written readable by its owner only; a file
 * holding anything else than a key is refused, never silently replaced.
 */
export function keyFromFile(file: string): string {
  let text: string | undefined
  try {
    text = readFileSync(file, 'utf8').trim()
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
  }
  if (text !== undefined) {
    if (!KEY.test(text)) throw new Error(`${file} does not hold a Pitcrew key (32 or more of A-Z a-z 0-9 _ -)`)
    return text
  }
  const key = newKey()
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  writeFileSync(file, key + '\n', { mode: 0o600, flag: 'wx' })
  chmodSync(file, 0o600)
  return key
}
