/**
 * Labels by language. Each language is one file, packages/core/i18n/<code>.json,
 * bundled into ./bundle.ts by `npm run i18n`. A key missing from a language
 * falls back to English.
 */

import { BUNDLE } from './bundle.ts'
import type { DurationUnits } from '../time.ts'
import type { PrayerName } from '../types.ts'

export const DEFAULT_LANGUAGE = 'en'

/** Language codes there is a file for, English first. */
export const LANGUAGES: readonly string[] = Object.keys(BUNDLE)

/** Every key path in a language, such as `band.next`. */
export function flattenKeys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix]

  return Object.entries(value).flatMap(([k, v]) =>
    flattenKeys(v, prefix ? `${prefix}.${k}` : k),
  )
}

function lookup(lang: string, key: string): string | undefined {
  let node: unknown = BUNDLE[lang]
  for (const part of key.split('.')) {
    if (typeof node !== 'object' || node === null) return undefined
    node = (node as Record<string, unknown>)[part]
  }

  return typeof node === 'string' ? node : undefined
}

export type Vars = Record<string, string | number>

export type Translator = {
  lang: string
  t: (key: string, vars?: Vars) => string
  prayer: (name: PrayerName) => string
  units: DurationUnits
}

/** A translator for `lang`, English for an unknown language or a missing key. */
export function translator(lang: string | undefined): Translator {
  const code = lang && BUNDLE[lang] ? lang : DEFAULT_LANGUAGE
  const t = (key: string, vars: Vars = {}) => {
    const text = lookup(code, key) ?? lookup(DEFAULT_LANGUAGE, key) ?? key

    return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
      name in vars ? String(vars[name]) : whole,
    )
  }

  return {
    lang: code,
    t,
    prayer: name => t(`prayers.${name}`),
    units: { hours: t('units.hours'), minutes: t('units.minutes') },
  }
}
