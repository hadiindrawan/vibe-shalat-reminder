<div align="center">

<img src=".claude-plugin/icon.png" width="128" height="128" alt="vibe-shalat-reminder icon: a crescent and star above a row of five dots, one for each prayer">

<h1>vibe-shalat-reminder</h1>

<p><b>Prayer-time reminders for Claude Code</b></p>

<p>
A band above the prompt that keeps the five daily prayers in view while you code:<br>
the next prayer and a countdown, today's times, a quiet heads-up 10 minutes before,<br>
and a green reminder at adzan. Optionally, your prompts wait until you've prayed.
</p>

<p>
<a href="https://github.com/hadiindrawan/vibe-shalat-reminder/actions/workflows/ci.yml"><img alt="CI status" src="https://github.com/hadiindrawan/vibe-shalat-reminder/actions/workflows/ci.yml/badge.svg"></a>
<a href=".claude-plugin/plugin.json"><img alt="Plugin version" src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fhadiindrawan%2Fvibe-shalat-reminder%2Fmain%2F.claude-plugin%2Fplugin.json&query=%24.version&prefix=v&label=plugin&color=0f3d2e"></a>
<a href="https://claude.com/claude-code"><img alt="Claude Code plugin" src="https://img.shields.io/badge/Claude%20Code-plugin-d97757"></a>
<a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/github/license/hadiindrawan/vibe-shalat-reminder?color=blue"></a>
<a href="#adding-a-language"><img alt="Languages: English and Indonesian" src="https://img.shields.io/badge/languages-English%20%C2%B7%20Indonesia-5fae8c"></a>
<a href="CONTRIBUTING.md"><img alt="Pull requests welcome" src="https://img.shields.io/badge/PRs-welcome-brightgreen"></a>
</p>

<p>
<a href="#install">Install</a> ·
<a href="#what-it-does">What It Does</a> ·
<a href="#configuration">Configuration</a> ·
<a href="#pause-at-adzan">Pause at Adzan</a> ·
<a href="#the-shalat-cli">CLI</a> ·
<a href="#architecture">Architecture</a> ·
<a href="#adding-a-language">Add a Language</a> ·
<a href="CONTRIBUTING.md">Contributing</a> ·
<a href="SECURITY.md">Security</a>
</p>

</div>

---

**In the terminal**

![Demo in the terminal: the band above the Claude Code prompt, cycling through the normal state (Next: Asr 15:14 · in 2h 59m with today's five times), collapsed, the 10-minute heads-up, and the green "It's time for Asr" state with Done praying and Remind in 10 min](docs/demo.gif)

**In the Claude Desktop app (Code tab)**

![Demo in the Claude Desktop app: the same band in the Code tab, in the card above the prompt box, cycling through the normal, collapsed, heads-up and prayer-time states](docs/demo-desktop.gif)

<sub>Mockups of the band, cycling through normal (12:15), collapsed, the heads-up (15:04) and prayer time (15:14, with the optional adzan pause on). The band's text is what the mod draws; the surrounding app is drawn for the demo, and exact colours follow your theme.</sub>

## What it does

- **Normal:** `Next: Asr 15:14 · in 2h 59m` with your city on the right, a
  row with today's Fajr, Dhuhr, Asr, Maghrib and Isha (the next one
  highlighted), and **Collapse** and **Change city** buttons.
- **Collapsed:** one line, `Asr 15:14 · in 2h 59m`. The mod remembers this
  between sessions.
- **10 minutes before:** a quiet heads-up, *"Asr in 10 min, a good point to
  wrap up"*, in the band and once as a toast.
- **At the time:** a green *"It's time for Asr 15:14"* with **Done praying**
  and **Remind in 10 min**. It goes away by itself after an hour, or when the
  next prayer's heads-up starts.
- **Prayer times:**
  - In Indonesia, the Kemenag schedule from [MyQuran](https://api.myquran.com).
  - Everywhere else, [AlAdhan](https://aladhan.com/prayer-times-api) using the
    Kemenag calculation method (method 20).
  - Times are fetched once a day and cached, so the band keeps working offline
    (it then shows *offline*).
- **Pause at adzan (optional, off by default):** at prayer time, your new
  prompts are held until you press **Done praying**, so you step away instead
  of starting another task. See [Pause at adzan](#pause-at-adzan).
- **Location:** your city is detected by IP once a day. **Change city** sets it
  by hand, and a city you set stays until you press **Use my location**.

## Install

In Claude Code, type:

```
/plugin install vibe-shalat-reminder --marketplace hadiindrawan/vibe-shalat-reminder
```

Answer `y` to add the marketplace, then pick a scope (user scope keeps it on
in every project). The band appears right away.

Other marketplaces can list the mod by pointing at this repository: it holds
its own `.claude-plugin/marketplace.json`.

## Configuration

Run `/config` and find **vibe-shalat-reminder**:

| Option | Values | Default | What it does |
| --- | --- | --- | --- |
| `language` | `en`, `id` | `en` | `en` labels: Fajr, Dhuhr, Asr, Maghrib, Isha. `id` labels: Subuh, Dzuhur, Ashar, Maghrib, Isya. |
| `notify` | `true`, `false` | `false` | Also sends a system notification for the heads-up and at prayer time. |
| `pauseAtAdzan` | `true`, `false` | `false` | Holds your new prompts at prayer time. See below. |
| `pauseMinutes` | `1` to `60` | `15` | How long the pause lasts if you don't press **Done praying**. |

### Pause at adzan

The pause is off until you turn on `pauseAtAdzan`. When it's on:

- From the prayer time, a prompt you send isn't sent. You see *"Paused for
  Asr until 15:29. Press Done praying to continue, or type /shalat skip."*
- Your message is kept. When the pause ends, it comes back as a suggestion in
  the prompt box: press **Tab** to use it.
- The pause ends when you press **Done praying**, when `pauseMinutes` have
  passed, or for 10 minutes when you press **Remind in 10 min**.
- `/shalat skip` lifts it right away for this prayer, for something urgent.
  The green reminder stays.
- Only your own prompts are held. Work Claude is already doing keeps running,
  and slash commands, background-task notifications, scheduled tasks and
  messages from other sessions are never held.

`/shalat` on its own prints the next prayer and today's times.

### Setting your city

Click **Change city** in the band (or focus the band with `ctrl+x tab`) and
type one of:

- an Indonesian city: `Bandung`, `Kota Bogor`, `Kab. Bandung`
- a city elsewhere, with its country: `Istanbul, Turkey`, `London, UK`

**Use my location** goes back to IP detection.

## The `shalat` CLI

The core also works without Claude Code:

```sh
npm install
npm run build
node packages/core/dist/node/cli.js next          # Next: Asr 15:14 · in 2h 59m
node packages/core/dist/node/cli.js next --json   # the same, as JSON
node packages/core/dist/node/cli.js today --lang id
node packages/core/dist/node/cli.js city "Istanbul, Turkey"
node packages/core/dist/node/cli.js city --clear
```

On Node 22.18 or newer you can skip the build and run the source:
`npm run shalat -- next`.

The CLI caches to `~/.cache/vibe-shalat-reminder/cache.json`. Set
`SHALAT_CACHE_DIR` to change the folder, and `SHALAT_LANG` to change the
default language.

## Architecture

```
packages/core/          ← everything that isn't UI; no Claude Code dependency
  src/time.ts             time math (absolute instants + UTC offset, no tz database)
  src/providers/          MyQuran v3 and AlAdhan clients
  src/location.ts         IP lookup (ipwho.is, fallback ipapi.co), city input
  src/service.ts          daily cache, offline fallback, manual city override
  src/alerts.ts           normal / heads-up / due, done and snooze
  src/view.ts             the band's text, for any adapter
  src/i18n/               labels; one JSON file per language in packages/core/i18n/
  src/node/               the CLI and its file cache (Node only)
hooks/register.tsx      ← the Claude Code adapter: reads the core, draws the band
types/index.d.ts          the adapter's state contract
```

The core never touches the network, disk or clock directly. Each host passes
in a `fetch`, a key/value `storage` and a `now()`:

- The CLI passes Node's `fetch` and a JSON file.
- The Claude Code band passes `$.http.fetch` and `$.store`.

An adapter for another tool (Codex, Cursor, OpenCode, …) does the same and
draws `buildView(...)` in its own UI, without changing the core.

## Adding a language

Each language is one file in `packages/core/i18n/`:

1. Copy `packages/core/i18n/en.json` to `packages/core/i18n/<code>.json` (for
   example `ms.json` or `ar.json`) and translate the values. Keep the keys and
   the `{placeholders}` as they are.
2. Run `npm run i18n`. This regenerates `packages/core/src/i18n/bundle.ts`.
   Claude Code mods can import `.ts` files but not `.json`, so the bundle is
   generated and committed.
3. Add your code to `options` under `language` in `.claude-plugin/plugin.json`
   so it shows in `/config`.
4. Run `npm test`. It checks that your file has exactly the English keys and
   that the bundle is up to date.

A key missing from a language falls back to English.

## Development

```sh
npm install
npm test             # core: time math, city lookup, cache, alerts, i18n, CLI (APIs mocked)
npm run test:plugin  # the band, run by Claude Code's own test host
npm run typecheck
npm run validate     # claude plugin validate .
claude --plugin-dir .   # try the band from this checkout
```

The tests never call the real APIs. The fixtures in `packages/core/test/fixtures/`
follow the documented response formats.

## Contributing

Contributions are welcome, from a typo or a new language to an adapter for
another tool. See [CONTRIBUTING.md](CONTRIBUTING.md) for setup, tests and how
to add a language, and the [code of conduct](CODE_OF_CONDUCT.md).

## Security

Please report vulnerabilities privately, as described in
[SECURITY.md](SECURITY.md). That file also lists exactly what the mod can
access in your Claude Code session.

## Privacy

- To detect your city, the mod sends your public IP to `ipwho.is` (or
  `ipapi.co` as a fallback), once a day.
- Your city or coordinates go to MyQuran or AlAdhan to get the times.
- Nothing else leaves your machine. The cache stays on your machine, in Claude
  Code's plugin store or the CLI's cache file.

## Credits

- **[MyQuran](https://api.myquran.com)** provides the Kemenag RI prayer
  schedule for every kabupaten/kota in Indonesia. Thank you for the free API.
- **[AlAdhan](https://aladhan.com)**, part of
  [Islamic Network](https://islamic.network), provides prayer times worldwide.
  Thank you for the free API.
- **[ipwho.is](https://ipwho.is)** and **[ipapi.co](https://ipapi.co)** provide
  free IP location lookup.

## License

[MIT](LICENSE) © Hadi Indrawan
