# Desktop-app mockups of the band: one HTML page per state (desktop-<state>.html).
TIMES=[('Fajr','04:05'),('Dhuhr','11:52'),('Asr','15:14'),('Maghrib','18:07'),('Isha','19:22')]
CLOCK={'normal':'12:15','collapsed':'12:16','headsup':'15:04','due':'15:14'}
TOAST={'headsup':'Asr in 10 min, a good point to wrap up','due':"It's time for Asr 15:14"}
def times():
    return '<div class="times">'+''.join(
        f'<span class="t{" next" if n=="Asr" else ""}"><span class="tn">{n}</span> {t}</span>' for n,t in TIMES)+'</div>'
def btn(label, kind=''):
    return f'<button class="{kind}">{label}</button>'
def band(s):
    if s=='normal':
        return f'''<div class="line"><span class="head">Next: Asr 15:14 · in 2h 59m</span><span class="city">Jakarta</span></div>{times()}<div class="btns">{btn("Collapse")}{btn("Change city")}</div>'''
    if s=='collapsed':
        return f'<div class="line left"><span class="muted">Asr 15:14 · in 2h 59m</span>{btn("Expand","link")}</div>'
    if s=='headsup':
        return f'''<div class="line"><span class="head">Next: Asr 15:14 · in 10m</span><span class="city">Jakarta</span></div>{times()}<div class="warn">Asr in 10 min, a good point to wrap up</div><div class="btns">{btn("Collapse")}{btn("Change city")}</div>'''
    return f'''<div class="line left"><span class="due">It's time for Asr 15:14</span>{btn("Done praying","primary")}{btn("Remind in 10 min")}</div><div class="muted italic">Prompts paused until 15:29 · your message will be kept</div>'''
CSS='''
*{box-sizing:border-box;margin:0;padding:0}
body{background:transparent;font-family:Inter,system-ui,sans-serif;font-size:14px;line-height:21px;color:#e7e5e4;-webkit-font-smoothing:antialiased}
.win{width:1100px;height:660px;background:#1f1e1d;border-radius:12px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 0 0 1px #34322f}
.bar{height:40px;display:flex;align-items:center;padding:0 16px;background:#1a1918;border-bottom:1px solid #2e2c2a;position:relative}
.dot{width:12px;height:12px;border-radius:50%;margin-right:8px}
.tabs{position:absolute;left:50%;transform:translateX(-50%);display:flex;gap:4px;background:#262523;border-radius:8px;padding:3px}
.tab{padding:2px 14px;border-radius:6px;font-size:12.5px;color:#a8a29e}
.tab.on{background:#3a3835;color:#f5f5f4}
.clock{position:absolute;right:16px;font-size:12.5px;color:#a8a29e}
.main{flex:1;display:flex;min-height:0}
.side{width:230px;background:#1a1918;border-right:1px solid #2e2c2a;padding:14px 10px}
.new{border:1px solid #3a3835;border-radius:8px;padding:6px 10px;font-size:13px;color:#d6d3d1;margin-bottom:16px}
.label{font-size:11.5px;color:#78716c;padding:0 8px 6px;letter-spacing:.02em}
.item{padding:6px 8px;border-radius:6px;font-size:13px;color:#a8a29e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.item.on{background:#2a2927;color:#f5f5f4}
.item small{display:block;font-size:11.5px;color:#78716c;line-height:16px}
.chat{flex:1;display:flex;flex-direction:column;position:relative;min-width:0}
.top{height:44px;display:flex;align-items:center;padding:0 24px;border-bottom:1px solid #2e2c2a;font-size:13px;color:#d6d3d1;gap:10px}
.top .repo{color:#78716c}
.conv{flex:1;padding:22px 56px 0;overflow:hidden}
.you{display:flex;justify-content:flex-end;margin-bottom:18px}
.you div{background:#33312e;border-radius:14px;padding:9px 14px;max-width:70%}
.reply{margin-bottom:12px;color:#e7e5e4}
.tool{display:flex;align-items:center;gap:8px;border:1px solid #34322f;border-radius:8px;padding:7px 12px;margin-bottom:8px;font-size:13px;color:#a8a29e;background:#232220}
.tool b{color:#e7e5e4;font-weight:600}
.tool .mono{font-family:'JetBrains Mono',monospace;font-size:12px}
.ok{width:8px;height:8px;border-radius:50%;background:#4ade80;display:inline-block}
.diff{margin-left:auto;font-family:'JetBrains Mono',monospace;font-size:12px}.add{color:#4ade80}.del{color:#f87171}
.composer{padding:0 56px 20px}
.band{background:#262523;border:1px solid #34322f;border-bottom:none;border-radius:12px 12px 0 0;padding:10px 14px 10px;margin:0 10px}
.line{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:26px}
.line.left{justify-content:flex-start}
.head{font-weight:600;color:#fafaf9}
.city{color:#a8a29e;font-size:13px}
.times{display:flex;gap:18px;margin:4px 0 8px;font-size:13px;color:#a8a29e}
.t{font-variant-numeric:tabular-nums}
.t.next{color:#e9825f;font-weight:600}
.btns{display:flex;gap:8px}
button{font:inherit;font-size:12.5px;line-height:18px;padding:4px 11px;border-radius:7px;border:1px solid #44413d;background:#2e2c2a;color:#e7e5e4}
button.primary{background:#16a34a;border-color:#16a34a;color:#fff;font-weight:600}
button.link{background:none;border:none;color:#a8a29e;text-decoration:underline;text-underline-offset:3px;padding:0 4px}
.muted{color:#a8a29e}
.italic{font-style:italic;font-size:13px;margin-top:4px}
.warn{color:#eab308;font-style:italic;font-size:13px;margin:-2px 0 8px}
.due{color:#4ade80;font-weight:600}
.box{background:#2a2927;border:1px solid #3f3d39;border-radius:14px;padding:12px 14px 10px}
.ph{color:#78716c}
.row2{display:flex;justify-content:space-between;align-items:center;margin-top:14px;font-size:12px;color:#78716c}
.send{width:28px;height:28px;border-radius:8px;background:#c2410c;display:flex;align-items:center;justify-content:center;color:#fff;font-size:15px}
.toast{position:absolute;right:56px;bottom:250px;background:#2a2927;border:1px solid #44413d;border-radius:10px;padding:9px 14px;font-size:13px;box-shadow:0 10px 30px rgba(0,0,0,.45)}
.toast small{display:block;color:#a8a29e;font-size:11.5px;line-height:16px}
'''
CONV='''
<div class="you"><div>add exponential backoff to the order retry</div></div>
<div class="reply">I'll add backoff to the retry loop in the orders client.</div>
<div class="tool"><span class="ok"></span><b>Edit</b><span class="mono">src/api/orders.ts</span><span class="diff"><span class="add">+12</span> <span class="del">−3</span></span></div>
<div class="tool"><span class="ok"></span><b>Bash</b><span class="mono">npm test -- orders</span><span class="diff">14 passed</span></div>
<div class="reply" style="margin-top:12px">Retries now back off exponentially (250 ms, 500 ms, 1 s…), capped at 5 attempts. Tests pass.</div>
'''
SIDE='''<div class="new">+ New session</div><div class="label">Today</div>
<div class="item on">Order retry backoff<small>shop · now</small></div>
<div class="item">Fix checkout tax rounding<small>shop · 2h ago</small></div>
<div class="item">Upgrade to Node 22<small>api · yesterday</small></div>'''
for s in CLOCK:
    toast=f'<div class="toast"><small>vibe-shalat-reminder</small>{TOAST[s]}</div>' if s in TOAST else ''
    page=f'''<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,600;1,400&family=JetBrains+Mono&display=block">
<style>{CSS}</style></head><body><div class="win">
<div class="bar"><span class="dot" style="background:#ff5f57"></span><span class="dot" style="background:#febc2e"></span><span class="dot" style="background:#28c840"></span>
<div class="tabs"><span class="tab">Chat</span><span class="tab on">Code</span></div><span class="clock">{CLOCK[s]}</span></div>
<div class="main"><div class="side">{SIDE}</div>
<div class="chat"><div class="top">Order retry backoff <span class="repo">· shop</span></div>
<div class="conv">{CONV}</div>{toast}
<div class="composer"><div class="band">{band(s)}</div>
<div class="box"><span class="ph">Reply to Claude…</span><div class="row2"><span>shop · main</span><span class="send">↑</span></div></div></div>
</div></div></div></body></html>'''
    open(f'desktop-{s}.html','w').write(page)
