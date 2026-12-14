# Desktop-app mockups of the band (Code tab): one HTML page per state, desktop-<state>.html.
# Sample content only: no real sessions, paths or accounts.
TIMES=[('Fajr','04:05'),('Dhuhr','11:52'),('Asr','15:14'),('Maghrib','18:07'),('Isha','19:22')]
CLOCK={'normal':'12:15','collapsed':'12:16','headsup':'15:04','due':'15:14'}
TOAST={'headsup':'Asr in 10 min, a good point to wrap up','due':"It's time for Asr 15:14"}
def times():
    return '<div class="times">'+''.join(
        f'<span class="{"next" if n=="Asr" else ""}">{n} {t}</span>' for n,t in TIMES)+'</div>'
def btn(label, kind=''):
    return f'<span class="btn {kind}">{label}</span>'
def band(s):
    if s=='normal':
        return f'<div class="line"><span class="head">Next: Asr 15:14 · in 2h 59m</span><span class="muted">Jakarta</span></div>{times()}<div class="btns">{btn("Collapse")}{btn("Change city")}</div>'
    if s=='collapsed':
        return f'<div class="line left"><span class="muted">Asr 15:14 · in 2h 59m</span>{btn("Expand","link")}</div>'
    if s=='headsup':
        return f'<div class="line"><span class="head">Next: Asr 15:14 · in 10m</span><span class="muted">Jakarta</span></div>{times()}<div class="warn">Asr in 10 min, a good point to wrap up</div><div class="btns">{btn("Collapse")}{btn("Change city")}</div>'
    return f'<div class="line left"><span class="due">It\'s time for Asr 15:14</span>{btn("Done praying","primary")}{btn("Remind in 10 min")}</div><div class="muted italic">Prompts paused until 15:29 · your message will be kept</div>'
I = {  # tiny line icons
 'new':'<svg viewBox="0 0 16 16"><path d="M8 3v10M3 8h10"/></svg>',
 'search':'<svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2 13 13"/></svg>',
 'proj':'<svg viewBox="0 0 16 16"><rect x="3" y="3.5" width="10" height="9" rx="1.5"/><path d="M3 6.5h10"/></svg>',
 'art':'<svg viewBox="0 0 16 16"><rect x="3.5" y="3.5" width="9" height="9" rx="2"/><path d="M6 8h4"/></svg>',
 'plug':'<svg viewBox="0 0 16 16"><path d="M6 3v3M10 3v3M4.5 6h7v2.5a3.5 3.5 0 0 1-7 0zM8 12v2"/></svg>',
 'more':'<svg viewBox="0 0 16 16"><path d="M4 8h.01M8 8h.01M12 8h.01" stroke-width="2.2"/></svg>',
 'pc':'<svg viewBox="0 0 16 16"><rect x="2.5" y="3.5" width="11" height="7.5" rx="1"/><path d="M6 13.5h4"/></svg>',
 'dir':'<svg viewBox="0 0 16 16"><path d="M2.5 5a1 1 0 0 1 1-1h3l1.5 1.5h4.5a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/></svg>',
 'br':'<svg viewBox="0 0 16 16"><circle cx="5" cy="4" r="1.5"/><circle cx="5" cy="12" r="1.5"/><circle cx="11" cy="6" r="1.5"/><path d="M5 5.5v5M11 7.5c0 2-6 1.5-6 3"/></svg>',
 'file':'<svg viewBox="0 0 16 16"><path d="M4 2.5h5l3 3v8H4z"/><path d="M9 2.5v3h3"/></svg>',
 'mic':'<svg viewBox="0 0 16 16"><rect x="6" y="2.5" width="4" height="7" rx="2"/><path d="M4 8a4 4 0 0 0 8 0M8 12v1.5"/></svg>',
}
CSS='''
*{box-sizing:border-box;margin:0;padding:0}
body{background:transparent;font-family:Inter,system-ui,sans-serif;font-size:13.5px;line-height:20px;color:#e5e5e5;-webkit-font-smoothing:antialiased}
svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round;flex:none}
.win{width:1200px;height:700px;background:#1c1c1c;border-radius:12px;overflow:hidden;display:flex;box-shadow:0 0 0 1px #333}
.side{width:220px;background:#191919;border-right:1px solid #2b2b2b;display:flex;flex-direction:column}
.lights{height:40px;display:flex;align-items:center;padding:0 14px;gap:8px}
.dot{width:12px;height:12px;border-radius:50%}
.nav{padding:4px 8px 10px}
.nav div{display:flex;align-items:center;gap:10px;padding:5px 8px;color:#d4d4d4}
.beta{font-size:10.5px;color:#a3a3a3;border:1px solid #3a3a3a;border-radius:4px;padding:0 5px;line-height:15px}
.grp{font-size:11.5px;color:#a3a3a3;padding:12px 16px 4px}
.s{padding:5px 16px;color:#d4d4d4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.s.on{background:#2a2a2a;margin:0 6px;padding:5px 10px;border-radius:6px;border-left:2px solid #e5e5e5;color:#fafafa}
.me{margin-top:auto;padding:12px 14px;border-top:1px solid #2b2b2b;display:flex;align-items:center;gap:8px;color:#d4d4d4}
.av{width:20px;height:20px;border-radius:50%;background:#3b82f6;color:#fff;font-size:11px;display:flex;align-items:center;justify-content:center}
.center{flex:1;display:flex;flex-direction:column;position:relative;min-width:0}
.top{height:40px;display:flex;align-items:center;padding:0 16px;border-bottom:1px solid #2b2b2b;color:#e5e5e5;gap:8px}
.top .clock{margin-left:auto;color:#8a8a8a;font-size:12px}
.col{width:620px;margin:0 auto;flex:1;display:flex;flex-direction:column;min-height:0}
.conv{flex:1;padding-top:18px;overflow:hidden}
.p{margin-bottom:12px}
.you{background:#2a2a2a;border-radius:10px;padding:8px 12px;margin-bottom:14px;color:#fafafa;display:inline-block}
.act{color:#a3a3a3;margin-bottom:8px;display:flex;gap:6px;align-items:center}
.add{color:#4ade80}.del{color:#f87171}
.code{background:#141414;border:1px solid #2b2b2b;border-radius:8px;padding:8px 12px;font-family:'JetBrains Mono',monospace;font-size:11.5px;line-height:17px;color:#bdbdbd;margin-bottom:12px}
.code .c{color:#8a8a8a}
code{font-family:'JetBrains Mono',monospace;font-size:12px;background:#2a2a2a;border-radius:4px;padding:0 4px}
.band{border:1px solid #2f2f2f;background:#1f1f1f;border-radius:10px;padding:10px 14px;margin-bottom:12px}
.line{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:24px}
.line.left{justify-content:flex-start}
.head{font-weight:600;color:#fafafa}
.muted{color:#a3a3a3}
.times{display:flex;gap:16px;margin:3px 0 7px;color:#a3a3a3;font-size:13px;font-variant-numeric:tabular-nums}
.times .next{color:#e8835f;font-weight:600}
.btns{display:flex;gap:8px}
.btn{font-size:12.5px;line-height:18px;padding:3px 10px;border-radius:6px;border:1px solid #3a3a3a;background:#262626;color:#e5e5e5}
.btn.primary{background:#16a34a;border-color:#16a34a;color:#fff;font-weight:600}
.btn.link{background:none;border:none;color:#a3a3a3;text-decoration:underline;text-underline-offset:3px;padding:0 2px}
.italic{font-style:italic;font-size:12.5px;margin-top:3px}
.warn{color:#eab308;font-style:italic;font-size:12.5px;margin:-1px 0 7px}
.due{color:#4ade80;font-weight:600}
.status{display:flex;align-items:center;gap:16px;background:#232323;border-radius:10px 10px 0 0;padding:7px 14px;font-size:12.5px;color:#d4d4d4;margin:0 0 -1px}
.status .g{width:8px;height:8px;border-radius:50%;background:#60a5fa;display:inline-block;margin-right:6px}
.status .r{margin-left:auto;display:flex;gap:22px}
.input{border:1px solid #3a3a3a;border-radius:10px;padding:10px 12px;display:flex;align-items:center;gap:10px;color:#8a8a8a;background:#1c1c1c}
.input .mic{margin-left:auto;color:#d4d4d4}
.model{display:flex;justify-content:flex-end;gap:14px;font-size:12px;color:#d4d4d4;padding:8px 4px 14px}
.right{width:230px;border-left:1px solid #2b2b2b;background:#191919;padding:14px 14px;font-size:12.5px}
.h{color:#d4d4d4;margin:4px 0 8px}
.kv{display:flex;align-items:center;gap:8px;color:#d4d4d4;padding:4px 0;white-space:nowrap;overflow:hidden}
.kv .x{margin-left:auto;color:#a3a3a3}
.bar{height:4px;border-radius:2px;background:#333;margin:6px 0 10px;overflow:hidden;display:flex}
.bar i{display:block;height:100%}
.toast{position:absolute;right:24px;top:52px;background:#262626;border:1px solid #3a3a3a;border-radius:10px;padding:8px 14px;box-shadow:0 10px 30px rgba(0,0,0,.5);font-size:13px}
.toast small{display:block;color:#a3a3a3;font-size:11px;line-height:15px}
'''
CONV=f'''
<div class="you">add exponential backoff to the order retry</div>
<div class="p">I'll add backoff to the retry loop in the orders client, then run its tests.</div>
<div class="act">Edited orders.ts, ran a command <span class="add">+12</span><span class="del">−3</span> ⌄</div>
<div class="code"><span class="c">$</span> npm test -- orders<br>✓ 14 tests passed (1.2s)</div>
<div class="p">Retries now back off exponentially (250 ms, 500 ms, 1 s…), capped at 5 attempts, with jitter so clients don't retry in lockstep. All 14 order tests pass.</div>
'''
SIDE=f'''<div class="lights"><span class="dot" style="background:#ff5f57"></span><span class="dot" style="background:#febc2e"></span><span class="dot" style="background:#28c840"></span></div>
<div class="nav"><div>{I["new"]}New</div><div>{I["search"]}Search</div><div>{I["proj"]}Projects <span class="beta">Beta</span></div><div>{I["art"]}Artifacts</div><div>{I["plug"]}Plugins</div><div>{I["more"]}More</div></div>
<div class="grp">shop ⌄</div><div class="s on">Order retry backoff</div><div class="s">Fix checkout tax rounding</div>
<div class="grp">api ⌄</div><div class="s">Upgrade to Node 22</div><div class="s">Rate limit dashboard</div>
<div class="grp">No folder ⌄</div><div class="s">Weekend trip packing list</div>
<div class="me"><span class="av">Y</span>You · Pro</div>'''
RIGHT=f'''<div class="h">Environment</div>
<div class="kv">{I["pc"]}This computer</div><div class="kv">{I["dir"]}shop · ~/projects/shop</div><div class="kv">{I["br"]}main</div>
<div class="h" style="margin-top:16px">Context</div>
<div class="kv">38% used<span class="x">152K / 400K</span></div>
<div class="bar"><i style="width:26%;background:#3b82f6"></i><i style="width:5%;background:#f97316"></i><i style="width:4%;background:#14b8a6"></i><i style="width:3%;background:#eab308"></i></div>
<div class="h" style="margin-top:16px">Plugins</div>
<div class="kv">{I["plug"]}vibe-shalat-reminder<span class="x">on</span></div>
<div class="h" style="margin-top:16px">Outputs</div>
<div class="kv">{I["file"]}src/api/orders.ts</div><div class="kv">{I["file"]}test/orders.test.ts</div>'''
for s in CLOCK:
    toast=f'<div class="toast"><small>vibe-shalat-reminder</small>{TOAST[s]}</div>' if s in TOAST else ''
    page=f'''<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,600;1,400&family=JetBrains+Mono&display=block">
<style>{CSS}</style></head><body><div class="win">
<div class="side">{SIDE}</div>
<div class="center"><div class="top">Order retry backoff <span class="muted">···</span><span class="clock">{CLOCK[s]}</span></div>
<div class="col"><div class="conv">{CONV}</div>
<div class="band">{band(s)}</div>
<div class="status"><span><span class="g"></span>auto</span><span>$0.42</span><span>3m 12s</span><span class="r"><span>Review</span><span>Details</span></span></div>
<div class="input">{I["new"]}<span>Type / for commands</span><span class="mic">{I["mic"]}</span></div>
<div class="model"><span>Opus 5.5</span><span>Medium</span><span>Auto</span></div></div>{toast}</div>
<div class="right">{RIGHT}</div>
</div></body></html>'''
    open(f'desktop-{s}.html','w').write(page)
