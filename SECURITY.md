# Security policy

## Reporting a vulnerability

Please report security problems **privately**, not in a public issue:

1. Go to the repository's **Security** tab.
2. Click **Report a vulnerability**. You can also go straight to
   <https://github.com/hadiindrawan/vibe-shalat-reminder/security/advisories/new>.
3. Describe the problem, how to reproduce it, and what an attacker could do.

You'll get a reply within 7 days. Once a fix is released, you'll be credited
in the advisory, unless you'd rather not be.

## Supported versions

Only the latest release gets security fixes.

## What the mod can access

vibe-shalat-reminder runs inside Claude Code as a hooks module. It has no
access to Node, your file system or your shell. It can only use these Claude
Code APIs (`claude plugin validate .` lists them):

| Access | Used for |
| --- | --- |
| `$.http.fetch` | HTTPS GET requests to `api.myquran.com`, `api.aladhan.com`, `aladhan.api.islamic.network`, `ipwho.is` and `ipapi.co`. Nothing else. |
| `$.store` | The plugin's own cache: today's times, your location, the band's settings, and a prompt held during the adzan pause. |
| `prompt.submit` hook | Does nothing unless you turn on `pauseAtAdzan`. Then, during the pause, it holds the prompts you type (in the app, the terminal, or from your phone or the web). Slash commands and prompts from notifications, schedules or other sessions always pass. |
| `$.prompt.suggest` | Gives a held prompt back to you as a suggestion. It is never sent for you. |
| `$.ui.toast`, `$.ui.notify` | Alerts. |
| `/shalat` command | Shows the times and lifts the adzan pause. |

It does not hook tool calls, read the conversation, add anything to Claude's context or edit the system prompt.

## How API answers are handled

- Every text field from an API is cleaned before it's shown or stored:
  control characters (including terminal escape codes), bidi overrides and
  zero-width characters are removed, and length is capped. API text is never
  added to Claude's context.
- Prayer times must be five times in order, within two days of now, with a
  real UTC offset. Anything else is refused.
- City ids are only used in a URL if they are plain ids, and every value
  placed in a URL is encoded.
- A damaged or edited cache is ignored and fetched again.
- The CLI's cache file (`~/.cache/vibe-shalat-reminder/cache.json`) is created
  readable by you only (mode 600).

## Privacy

To find your city, your public IP address is sent to `ipwho.is` (or
`ipapi.co`) once a day. Your city or coordinates are sent to MyQuran or AlAdhan
to get the times. Set a city by hand to skip the IP lookup. Nothing is sent
anywhere else, and there is no telemetry.
