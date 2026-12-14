// Records video.html frame by frame into an MP4 (1920x1080, 30 fps) through ffmpeg.
const { chromium } = require('playwright')
const { spawn } = require('child_process')
const [, , out, seconds = '15', fps = '30'] = process.argv
;(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy
  const b = await chromium.launch(proxy ? { proxy: { server: proxy } } : {})
  const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.2, ignoreHTTPSErrors: true })
  await p.goto('file://' + process.cwd() + '/video.html')
  await p.evaluate(() => document.fonts.ready)
  const ff = spawn('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', fps, '-i', '-',
    '-vf', 'scale=1920:1080:flags=lanczos', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { stdio: ['pipe', 'inherit', 'inherit'] })
  const total = Math.round(+seconds * +fps)
  for (let i = 0; i < total; i++) {
    await p.evaluate(t => window.seek(t), i / +fps)
    const buf = await p.screenshot({ type: 'jpeg', quality: 95 })
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r))
  }
  ff.stdin.end()
  await new Promise(r => ff.on('close', r))
  await b.close()
  console.log('wrote', out, total, 'frames')
})()
