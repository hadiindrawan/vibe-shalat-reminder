# Contributing

Thank you for helping. Contributions of every size are welcome: a typo, a
translation, a bug report, a new feature, or an adapter for another tool.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md). Found a
security problem? Please follow [SECURITY.md](SECURITY.md) instead of opening
an issue.

## Getting started

You need Node.js 22.12 or newer, and [Claude Code](https://claude.com/claude-code)
to try the band itself.

```sh
git clone https://github.com/<you>/vibe-shalat-reminder
cd vibe-shalat-reminder
npm ci
npm test
```

Try your checkout in Claude Code:

```sh
claude --plugin-dir .
```

Try the CLI:

```sh
npm run shalat -- next
npm run shalat -- today --lang id
```

## Where things live

| Path | What it is |
| --- | --- |
| `packages/core/src/` | Everything that isn't UI: prayer times, location, cache, alerts, labels. No Claude Code dependency; network, storage and clock are passed in. |
| `packages/core/src/node/` | The `shalat` CLI and its file cache (Node only). |
| `packages/core/i18n/` | One JSON file per language. |
| `packages/core/test/` | Core tests (vitest). APIs are always mocked. |
| `hooks/register.tsx` | The Claude Code band. It only reads from the core and draws. |
| `tests/band.test.tsx` | Band tests, run by Claude Code's own test host. |
| `types/index.d.ts` | The band's state contract. |
| `scripts/` | The labels bundler. |

## Checks before a pull request

```sh
npm test                    # labels bundle + core tests
npx tsc -p packages/core    # core types
claude plugin test .        # band tests (needs Claude Code)
claude plugin validate .    # manifest and hooks module
```

CI runs the first two (plus a build and `npm audit`) on every pull request.
If you changed `hooks/`, please run the last two locally and say so in the PR.

## Adding a language

1. Copy `packages/core/i18n/en.json` to `packages/core/i18n/<code>.json` and
   translate the values. Keep the keys and `{placeholders}` exactly as they are.
2. Run `npm run i18n` to regenerate `packages/core/src/i18n/bundle.ts`
   (Claude Code mods can't import JSON, so the bundle is generated and committed).
3. Add your code to `options` under `language` in `.claude-plugin/plugin.json`.
4. Run `npm test`: it checks your file has exactly the English keys and no
   hidden characters.

Use the names people actually use for the prayers in your language, and ask
in the PR if you're unsure.

## Adding an adapter for another tool

The core is editor-agnostic. An adapter passes in `fetch`, `storage` and
`now`, calls `getSnapshot(...)`, and draws `buildView(...)` its own way. See
`hooks/register.tsx` for the Claude Code adapter and `packages/core/src/node/`
for the CLI. Please open an issue first so we can agree on where it lives.

## Guidelines

- Keep the core free of Node, DOM and editor dependencies.
- Network access goes only to the hosts listed in [SECURITY.md](SECURITY.md).
  A new host needs a good reason in the PR.
- Treat everything from an API as untrusted: clean text with `cleanText` or
  `safeStr`, and validate numbers and times.
- Add a test with each fix or feature. Tests never call real APIs; put
  sample answers in `packages/core/test/fixtures/`.
- Keep commits focused, with a message that says what and why.

