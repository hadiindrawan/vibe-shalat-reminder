/** Small helpers for reading untrusted JSON without a schema library. */

export type Json = Record<string, unknown>

export function isObject(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function str(value: unknown): string | undefined {
  if (typeof value === 'string') return value
  if (typeof value === 'number') return String(value)

  return undefined
}

export function num(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }

  return undefined
}

export function parseJson(text: string, what: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(`${what} answered something that is not JSON`)
  }
}

// Control characters (incl. ANSI escapes and newlines), bidi overrides and
// zero-width characters: never shown as-is, and never passed on to the model.
const UNSAFE_RANGES: readonly [number, number][] = [
  [0x00, 0x1f], // C0 controls, incl. ESC (ANSI escapes) and newlines
  [0x7f, 0x9f], // DEL and C1 controls
  [0x200b, 0x200f], // zero-width spaces and marks
  [0x202a, 0x202e], // bidi embeddings and overrides
  [0x2060, 0x2069], // word joiner, invisible operators, bidi isolates
  [0xfeff, 0xfeff], // byte order mark
]
const hex = (n: number) => '\\u' + n.toString(16).padStart(4, '0')
const UNSAFE = new RegExp(`[${UNSAFE_RANGES.map(([a, b]) => `${hex(a)}-${hex(b)}`).join('')}]`, 'g')

/**
 * Text from an API or a cache made safe to show: no control or invisible
 * characters, whitespace collapsed, at most `max` characters.
 */
export function cleanText(value: string, max = 80): string {
  const text = value.replace(UNSAFE, ' ').replace(/\s+/g, ' ').trim()

  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

/** `str` and `cleanText` together: a short, safe string, or undefined. */
export function safeStr(value: unknown, max = 80): string | undefined {
  const s = str(value)
  if (s === undefined) return undefined
  const clean = cleanText(s, max)

  return clean === '' ? undefined : clean
}
