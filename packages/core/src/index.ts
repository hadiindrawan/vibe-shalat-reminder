/**
 * @vibe-shalat/core: prayer times, location, cache, alerts and i18n.
 *
 * No Node, DOM or editor dependency: network, storage and the clock come in
 * as `Deps`, so the same code runs in Node (the `shalat` CLI), in a Claude
 * Code mod, or in any other editor's adapter.
 */

export * from './types.ts'
export { cleanText } from './json.ts'
export * from './time.ts'
export * from './alerts.ts'
export * from './location.ts'
export * from './service.ts'
export * from './view.ts'
export * from './i18n/index.ts'
export {
  searchCities,
  bestCity,
  displayName,
  fetchToday,
  indonesiaZone,
  provinceZone,
  INDONESIA_ZONES,
  MYQURAN_BASE,
  type MyQuranCity,
  type IndonesiaZone,
} from './providers/myquran.ts'
export {
  fetchAlAdhan,
  parseAlAdhan,
  aladhanPath,
  ALADHAN_HOSTS,
  KEMENAG_METHOD,
  NotFound,
  type AlAdhanQuery,
} from './providers/aladhan.ts'
