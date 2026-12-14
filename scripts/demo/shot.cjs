const { chromium } = require('playwright')
;(async () => {
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy
  const b = await chromium.launch(proxy ? { proxy: { server: proxy } } : {})
  const p = await b.newPage({ viewport: { width: +(process.env.W || 960), height: +(process.env.H || 540) }, deviceScaleFactor: 2, ignoreHTTPSErrors: true })
  for (const n of process.argv.slice(2)) {
    await p.goto('file://' + process.cwd() + '/' + n + '.html')
    await p.evaluate(() => document.fonts.ready)
    const font = await p.evaluate(() => document.fonts.check('15px "JetBrains Mono"'))
    await p.screenshot({ path: n + '.png', omitBackground: true })
    console.log(n, 'jetbrains:', font)
  }
  await b.close()
})()
