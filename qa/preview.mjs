import { launch, session } from './harness.mjs'
import { fileURLToPath } from 'node:url'
const browser = await launch()
try {
  const { p, read, click, approvedNote, wire, zoomFit, group, done } = await session(browser)
  const a = await approvedNote('talpha1', '优先使用范围选择工具')
  const b = await approvedNote('tbeta1', '先核对交互反馈')
  const c = await approvedNote('talpha1', '绘制单色图标')
  const d = await approvedNote('tgamma3', '窄屏需要适配')
  await wire(a, 'tbeta1')
  await wire(c, 'talpha3')
  await wire(b, 'tgamma2')
  await wire(d, 'tbeta3')
  await zoomFit()
  await group('calpha', 'cbeta', '需求与设计')
  await zoomFit()
  await click('[data-inside]')
  await zoomFit()
  await read(() => { tell(''); choose('') })
  await p.mouse.move(5, 5)
  await p.screenshot({path: fileURLToPath(new URL('../docs/assets/preview.png', import.meta.url)), animations:'disabled'})
  await done()
} finally {
  await browser.close()
}
