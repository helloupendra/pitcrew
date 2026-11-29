import { describe, expect, it } from 'vitest'
import { inline, parseProse, plain } from '../web/src/prose.js'

const text = (s: string) => ({ t: 'text', s })

describe('reading an agent\'s Markdown', () => {
  it('keeps plain sentences as one paragraph, line breaks and all', () => {
    expect(parseProse('First line.\nSecond line.\n\nNext paragraph.')).toEqual([
      { t: 'p', c: [text('First line.\nSecond line.')] },
      { t: 'p', c: [text('Next paragraph.')] },
    ])
  })

  it('reads code, bold and links inside a line', () => {
    expect(inline('Run `npm test` in **the `web` folder**, see [the docs](https://example.com/a).')).toEqual([
      text('Run '),
      { t: 'code', s: 'npm test' },
      text(' in '),
      { t: 'strong', c: [text('the '), { t: 'code', s: 'web' }, text(' folder')] },
      text(', see '),
      { t: 'link', s: 'the docs', href: 'https://example.com/a' },
      text('.'),
    ])
  })

  it('reads *emphasis* only where it can be nothing else', () => {
    expect(inline('It rounds *before* tax (*not after*).')).toEqual([
      text('It rounds '),
      { t: 'em', c: [text('before')] },
      text(' tax ('),
      { t: 'em', c: [text('not after')] },
      text(').'),
    ])
  })

  it('leaves what only looks like Markdown alone', () => {
    const untouched = [
      '2 ** 3 and 4 ** 5',
      'src/**/*.ts and *.md',
      '*.ts,*.md',
      'snake_case_name and __init__',
      'a * b * c',
      '2*3*4',
      'char *p, *q',
      '*args and **kwargs',
      'a lone ` backtick',
      '[not a link](javascript:alert(1))',
      '[relative](/etc/passwd)',
    ]
    for (const s of untouched) expect(inline(s), s).toEqual([text(s)])
  })

  it('keeps stars and pipes inside code as they are', () => {
    expect(inline('`a ** b` and ``code with ` inside``')).toEqual([{ t: 'code', s: 'a ** b' }, text(' and '), { t: 'code', s: 'code with ` inside' }])
  })

  it('reads headings, rules and quotes', () => {
    expect(parseProse('# Title\n\n#### Deep\n\n---\n\n> quoted\n> words')).toEqual([
      { t: 'h', level: 1, c: [text('Title')] },
      { t: 'h', level: 3, c: [text('Deep')] },
      { t: 'rule' },
      { t: 'quote', c: [text('quoted\nwords')] },
    ])
    // A # with no space after it is not a heading (an issue number, a shell comment in a sentence).
    expect(parseProse('#42 is fixed')).toEqual([{ t: 'p', c: [text('#42 is fixed')] }])
  })

  it('reads a fenced block as code, untouched, even when the reply was cut before it closed', () => {
    expect(parseProse('Before\n```ts\nconst a = **1**\n\n# not a heading\n```\nAfter')).toEqual([
      { t: 'p', c: [text('Before')] },
      { t: 'code', s: 'const a = **1**\n\n# not a heading', lang: 'ts' },
      { t: 'p', c: [text('After')] },
    ])
    expect(parseProse('```\nnpm test')).toEqual([{ t: 'code', s: 'npm test' }])
  })

  it('reads lists: bullets, numbers as written, nesting, and a line that carries on', () => {
    expect(parseProse('Steps:\n- one\n  - inner\n- two\n  carries on\n\n3. third\n4) fourth\n\nDone.')).toEqual([
      { t: 'p', c: [text('Steps:')] },
      {
        t: 'list',
        items: [
          { depth: 0, c: [text('one')] },
          { depth: 1, c: [text('inner')] },
          { depth: 0, c: [text('two\ncarries on')] },
          { depth: 0, n: '3.', c: [text('third')] },
          { depth: 0, n: '4)', c: [text('fourth')] },
        ],
      },
      { t: 'p', c: [text('Done.')] },
    ])
  })

  it('ends a list at the first line that is not part of it', () => {
    expect(parseProse('- one\nNot in the list')).toEqual([
      { t: 'list', items: [{ depth: 0, c: [text('one')] }] },
      { t: 'p', c: [text('Not in the list')] },
    ])
  })

  it('reads a table, with a pipe inside code kept in its cell', () => {
    expect(parseProse('| File | Change |\n|---|:--|\n| `a|b.ts` | **new** |\n| c.ts | edited \\| moved |')).toEqual([
      {
        t: 'table',
        head: [[text('File')], [text('Change')]],
        rows: [
          [[{ t: 'code', s: 'a|b.ts' }], [{ t: 'strong', c: [text('new')] }]],
          [[text('c.ts')], [text('edited | moved')]],
        ],
      },
    ])
    // Pipes without a divider line under them are just text.
    expect(parseProse('| not | a table |')).toEqual([{ t: 'p', c: [text('| not | a table |')] }])
  })

  it('takes the marks off for a one-line summary', () => {
    expect(plain('Finished: **Done.** The guide is *now* at `docs/start.md`, see [the site](https://example.com).')).toBe('Finished: Done. The guide is now at docs/start.md, see the site.')
    expect(plain('Last said: ## Summary All 14 tests pass')).toBe('Last said: Summary All 14 tests pass')
    expect(plain('Running: grep "#include" src/**/*.c')).toBe('Running: grep "#include" src/**/*.c')
  })

  it('stays quick on a long line full of unmatched marks', () => {
    const nasty = '`a **b '.repeat(900)
    const started = Date.now()
    parseProse(nasty)
    expect(Date.now() - started).toBeLessThan(500)
  })
})
