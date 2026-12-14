import html
STATES = {
 'normal':   {'clock':'12:15'},
 'collapsed':{'clock':'12:16'},
 'headsup':  {'clock':'15:04'},
 'due':      {'clock':'15:14'},
}
TIMES=[('Fajr','04:05'),('Dhuhr','11:52'),('Asr','15:14'),('Maghrib','18:07'),('Isha','19:22')]
def times_row(next_name='Asr'):
    out=[]
    for n,t in TIMES:
        cls='next' if n==next_name else 'dim'
        out.append(f'<span class="{cls}">{n} {t}</span>')
    return '<div class="row times">'+''.join(out)+'</div>'
def btn(label, primary=False):
    return f'<span class="btn{" primary" if primary else ""}">{label}</span>'
def band(state):
    if state=='normal':
        return f'''<div class="row between"><span class="bold">Next: Asr 15:14 · in 2h 59m</span><span class="dim">Jakarta</span></div>
{times_row()}<div class="row gap">{btn("Collapse")}{btn("Change city")}</div>'''
    if state=='collapsed':
        return f'<div class="row gap"><span class="dim">Asr 15:14 · in 2h 59m</span><span class="plain">Expand</span></div>'
    if state=='headsup':
        return f'''<div class="row between"><span class="bold">Next: Asr 15:14 · in 10m</span><span class="dim">Jakarta</span></div>
{times_row()}<div class="row warn">Asr in 10 min, a good point to wrap up</div><div class="row gap">{btn("Collapse")}{btn("Change city")}</div>'''
    if state=='due':
        return f'''<div class="row gap"><span class="green bold">It's time for Asr 15:14</span>{btn("Done praying",True)}{btn("Remind in 10 min")}</div>
<div class="row dim italic">Prompts paused until 15:29 · your message will be kept</div>'''
TOAST={'headsup':'Asr in 10 min, a good point to wrap up','due':"It's time for Asr 15:14"}
CSS='''
*{box-sizing:border-box;margin:0;padding:0}
body{background:transparent;font-family:'JetBrains Mono','DejaVu Sans Mono',monospace;font-size:15px;line-height:24px;color:#d4d4d8;-webkit-font-smoothing:antialiased}
.win{width:960px;height:540px;background:#161618;border-radius:12px;overflow:hidden;position:relative;box-shadow:0 0 0 1px #2c2c30}
.bar{height:38px;background:#232326;display:flex;align-items:center;padding:0 16px;position:relative;border-bottom:1px solid #2c2c30}
.dot{width:12px;height:12px;border-radius:50%;margin-right:8px}
.title{position:absolute;left:0;right:0;text-align:center;font-size:12.5px;color:#8b8b93}
.clock{position:absolute;right:16px;font-size:12.5px;color:#8b8b93}
.body{padding:18px 26px}
.user{color:#a1a1aa}
.user b{color:#e4e4e7;font-weight:400}
.userbg{background:#232326;border-radius:4px;padding:2px 8px;margin-left:-8px;display:inline-block}
.dot2{color:#e4e4e7}
.ok{color:#4ade80}
.tool{color:#e4e4e7;font-weight:700}
.sub{color:#8b8b93;padding-left:18px}
.msg{padding-left:18px;text-indent:-18px}
.sp{height:12px}
.band{position:absolute;left:26px;right:26px;bottom:92px}
.bandin{position:relative;padding-right:40px}
.mark{position:absolute;right:0;top:0;color:#52525b}
.row{display:flex;align-items:center;min-height:24px}
.between{justify-content:space-between}
.gap{gap:10px}
.times{gap:22px}
.dim{color:#8b8b93}
.bold{font-weight:700;color:#f4f4f5}
.next{color:#d97757;font-weight:700}
.warn{color:#e5a50a;font-style:italic}
.italic{font-style:italic}
.green{color:#4ade80}
.btn{border:1px solid #4a4a52;border-radius:4px;padding:0 9px;line-height:20px;color:#d4d4d8;margin-top:3px}
.btn.primary{background:#14532d;border-color:#22c55e;color:#f0fdf4}
.plain{color:#5b5b63;text-decoration:underline;text-underline-offset:3px}
.prompt{position:absolute;left:18px;right:18px;bottom:36px;height:46px;border:1px solid #52525b;border-radius:8px;padding:10px 14px;color:#e4e4e7}
.prompt .ph{color:#5b5b63}
.cursor{display:inline-block;width:9px;height:18px;background:#d4d4d8;vertical-align:-3px;margin-left:2px}
.foot{position:absolute;left:32px;right:32px;bottom:10px;font-size:12.5px;color:#5b5b63;display:flex;justify-content:space-between}
.toast{position:absolute;right:22px;top:54px;background:#232326;border:1px solid #3a3a40;border-radius:8px;padding:8px 14px;font-size:13px;color:#e4e4e7;box-shadow:0 8px 24px rgba(0,0,0,.45)}
.toast .from{color:#8b8b93;font-size:11.5px;display:block;line-height:16px}
'''
TRANSCRIPT='''
<div><span class="userbg"><span class="user">&gt; </span><b>add exponential backoff to the order retry</b></span></div>
<div class="sp"></div>
<div class="msg"><span class="dot2">⏺ </span>I'll add backoff to the retry loop in the orders client.</div>
<div class="sp"></div>
<div><span class="ok">⏺ </span><span class="tool">Update</span>(src/api/orders.ts)</div>
<div class="sub">⎿&nbsp; Updated src/api/orders.ts with 12 additions and 3 removals</div>
<div class="sp"></div>
<div><span class="ok">⏺ </span><span class="tool">Bash</span>(npm test -- orders)</div>
<div class="sub">⎿&nbsp; ✓ 14 tests passed (1.2s)</div>
<div class="sp"></div>
<div class="msg"><span class="dot2">⏺ </span>Retries now back off exponentially (250 ms, 500 ms, 1 s…), capped at 5 attempts. Tests pass.</div>
'''
for name, st in STATES.items():
    toast = f'<div class="toast"><span class="from">vibe-shalat-reminder</span>{TOAST[name]}</div>' if name in TOAST else ''
    page=f'''<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,400;0,700;1,400&display=block">
<style>{CSS}</style></head><body>
<div class="win">
 <div class="bar"><span class="dot" style="background:#ff5f57"></span><span class="dot" style="background:#febc2e"></span><span class="dot" style="background:#28c840"></span>
  <span class="title">claude — ~/projects/shop</span><span class="clock">{st["clock"]}</span></div>
 <div class="body">{TRANSCRIPT}</div>
 {toast}
 <div class="band"><div class="bandin">{band(name)}<span class="mark">[-]</span></div></div>
 <div class="prompt"><span class="user">&gt; </span><span class="cursor"></span></div>
 <div class="foot"><span>? for shortcuts</span></div>
</div></body></html>'''
    open(f'{name}.html','w').write(page)
