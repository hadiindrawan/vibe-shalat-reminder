// The 15 s demo as a pure function of time: seek(t) draws the frame at t seconds.
const $ = id => document.getElementById(id)
const TIMES = [['Fajr','04:05'],['Dhuhr','11:52'],['Asr','15:14'],['Maghrib','18:07'],['Isha','19:22']]
const times = next => '<div class="times">' + TIMES.map(([n, t]) => `<span class="${n === next ? 'next' : ''}">${n} ${t}</span>`).join('') + '</div>'
const btn = (l, k = '', id = '') => `<span class="btn ${k}" ${id ? `id="${id}"` : ''}>${l}</span>`
const BAND = {
  normal: `<div class="line"><span class="head">Next: Asr 15:14 · in 11m</span><span class="muted">Jakarta</span></div>${times('Asr')}<div class="btns">${btn('Collapse')}${btn('Change city')}</div>`,
  headsup: `<div class="line"><span class="head">Next: Asr 15:14 · in 10m</span><span class="muted">Jakarta</span></div>${times('Asr')}<div class="warn">Asr in 10 min, a good point to wrap up</div><div class="btns">${btn('Collapse')}${btn('Change city')}</div>`,
  due: `<div class="line left"><span class="due">It's time for Asr 15:14</span>${btn('Done praying', 'primary', 'done')}${btn('Remind in 10 min')}</div><div class="muted italic">Prompts paused until 15:29 · your message will be kept</div>`,
  after: `<div class="line"><span class="head">Next: Maghrib 18:07 · in 2h 43m</span><span class="muted">Jakarta</span></div>${times('Maghrib')}<div class="btns">${btn('Collapse')}${btn('Change city')}</div>`,
}
const CAPS = [
  [0.6, 3.5, 'Coding with Claude Code…', 'the band above the prompt shows the next prayer'],
  [3.7, 6.5, 'The adzan comes in', 'the band turns green: it’s time for Asr'],
  [6.7, 9.3, 'Your new prompt waits', 'chat is paused while you pray · nothing is lost'],
  [11.3, 13.5, 'Done praying? Pick up where you left off', 'your message comes back in the prompt'],
]
const PROMPT = 'now add retry metrics to the dashboard'
const fade = (t, a, b, f = 0.35) => Math.max(0, Math.min(1, (t - a) / f, (b - t) / f))
const lerp = (a, b, x) => a + (b - a) * Math.max(0, Math.min(1, x))
const ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)
let lastBand = ''
window.seek = t => {
  // clock and band
  const state = t < 1.2 ? 'normal' : t < 3.7 ? 'headsup' : t < 11.35 ? 'due' : 'after'
  $('clock').textContent = t < 1.2 ? '15:03' : t < 3.7 ? '15:04' : t < 9.8 ? '15:14' : '15:24'
  if (state !== lastBand) { $('band').innerHTML = BAND[state]; lastBand = state }
  const done = $('done')
  if (done) done.classList.toggle('pressed', t > 11.05 && t < 11.3)
  // toast
  const toasts = [[1.3, 3.5, 'Asr in 10 min, a good point to wrap up'], [3.8, 6.3, "It's time for Asr 15:14"], [11.5, 13.5, 'Your message is back in the prompt: press Tab to use it.']]
  const on = toasts.find(([a, b]) => t >= a - 0.4 && t <= b + 0.4)
  $('toast').style.opacity = on ? fade(t, on[0], on[1], 0.3) : 0
  if (on) $('toastText').textContent = on[2]
  // composer: typing, held, restored
  let field = '<span class="sug">Type / for commands</span>'
  if (t >= 4.5 && t < 6.6) {
    const n = Math.floor(lerp(0, PROMPT.length, (t - 4.5) / 1.8))
    field = `<span class="txt">${PROMPT.slice(0, n)}</span><span class="caret"></span>`
  } else if (t >= 11.45) {
    field = `<span class="sug">${PROMPT}</span><span class="tabk">Tab</span>`
  }
  $('field').innerHTML = field
  $('input').style.borderColor = t >= 6.6 && t < 11.35 ? '#4a3d17' : ''
  $('notice').style.display = t >= 6.6 && t < 11.35 ? 'block' : 'none'
  $('notice').style.opacity = fade(t, 6.6, 11.35, 0.25)
  // time skip
  $('skip').style.opacity = fade(t, 9.35, 10.35, 0.3)
  // cursor to "Done praying"
  const c = $('cursor')
  if (done && t >= 10.3 && t < 11.6) {
    const r = done.getBoundingClientRect(), s = $('stage').getBoundingClientRect(), k = 1.25
    const x = lerp(1050, (r.left - s.left) / k + r.width / k * 0.55, ease((t - 10.3) / 0.7))
    const y = lerp(520, (r.top - s.top) / k + r.height / k * 0.6, ease((t - 10.3) / 0.7))
    c.style.left = x + 'px'; c.style.top = y + 'px'; c.style.opacity = fade(t, 10.3, 11.6, 0.2)
  } else c.style.opacity = 0
  // captions
  const cap = CAPS.find(([a, b]) => t >= a - 0.4 && t <= b + 0.4)
  $('cap').style.opacity = cap ? fade(t, cap[0], cap[1], 0.3) : 0
  if (cap) $('cap').innerHTML = `${cap[2]}<small>${cap[3]}</small>`
  // window fade-in and end card
  $('stage').style.opacity = Math.min(1, t / 0.4)
  $('end').style.opacity = fade(t, 13.7, 99, 0.5)
}
window.seek(0)
