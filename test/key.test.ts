import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { keyFromFile, newKey } from '../src/core/key.js'

const folder = () => mkdtempSync(path.join(tmpdir(), 'pitcrew-key-'))

describe('keyFromFile', () => {
  it('makes a key on first use and gives the same one after a restart', () => {
    const file = path.join(folder(), 'nested', 'key')
    const first = keyFromFile(file)
    expect(first).toMatch(/^[A-Za-z0-9_-]{32}$/)
    expect(keyFromFile(file)).toBe(first)
    expect(readFileSync(file, 'utf8')).toBe(first + '\n')
  })

  it('keeps the file readable by its owner only', () => {
    if (process.platform === 'win32') return
    const file = path.join(folder(), 'key')
    keyFromFile(file)
    expect(statSync(file).mode & 0o777).toBe(0o600)
  })

  it('refuses a file that does not hold a key, and leaves it alone', () => {
    const file = path.join(folder(), 'key')
    writeFileSync(file, 'hello\n')
    expect(() => keyFromFile(file)).toThrow(/does not hold a Pitcrew key/)
    expect(readFileSync(file, 'utf8')).toBe('hello\n')
  })

  it('makes a fresh key each time without a file', () => {
    expect(newKey()).not.toBe(newKey())
  })
})
