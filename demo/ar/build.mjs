// Rebuild the portable demo from the released board. Only browser code is embedded.
import { readFile, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8')
const src = (name) => read('../../src/' + name)
const block = (code) => '<script>\n' + code.trim().replace(/<\/script/gi, '<\\/script') + '\n</script>'
function change(text, before, after) {
  if (!text.includes(before)) throw Error('Check demo adapter for ' + before)
  return text.replaceAll(before, () => after)
}
let template = await src('index.html')
let adapter = await src('orca.js')
adapter = change(adapter, 'const api = window.orca', 'const api = arHost')
adapter = change(adapter, 'Orca 已定位到', '示例会话已定位到')
adapter = change(adapter, '正在 Orca 主窗口打开并定位', '正在打开示例会话并定位')
adapter = change(adapter, '从 Orca 导入会话', '重新导入示例会话')
adapter = change(adapter, '在 Orca 打开工作区', '打开示例会话')
adapter = change(adapter, '进入 Orca ', '查看示例 ')
adapter = change(adapter, 'Orca 工作区', '示例工作区')
adapter = change(adapter, 'Orca 当前', '当前示例')
adapter = change(adapter, '正在同步 Orca 项目和会话', '正在同步示例项目和会话')
adapter = change(adapter, '正在读取 Orca 会话', '正在载入示例会话')
adapter = change(
  adapter,
  '    busyUI(false)\n    showStatus()',
  '    busyUI(false)\n    arApp.refreshReader(true)\n    showStatus()'
)
adapter = change(
  adapter,
  '在 Orca 聊天后可刷新，也可以先写一张本地草稿',
  '用「添加卡片」创建本地草稿，或切换示例工作区'
)
adapter = change(adapter, '连接失败，请在 Orca 中重新打开织网', '读取演示失败，请刷新或复原示例')
adapter = change(adapter, '读取 Orca 会话失败，请重试', '读取示例失败，请重试或复原示例')
adapter = change(adapter, 'start().catch', 'start().then(() => arApp.boot()).catch')
const canvas = (await src('canvas.js'))
  .replace('fit(true)', 'fit(w.id !== study.main.id || view.clientWidth < 700)')
  .replace(
    '每个 Orca 工作区都有独立画布。左上角切换画布，「导入项目」会重新读取本机 Orca 的项目和用户提示词。添加卡片也可新建本地草稿。批注、位置、别名与草稿保存在插件私有存储中。',
    '本页模拟 Orca，三个演示工作区相互独立。「导入项目」只刷新内置示例。历史聊天跳转在本页模拟，所有编辑仅保存在演示中。'
  )
  .replaceAll('在 Orca 工作区阅读此轮', '在示例会话阅读此轮')
  .replaceAll('在 Orca 打开 ', '查看示例 ')
const styles = (await src('board.css')) + '\n' + (await read('ar.css'))
const codes = [
  await src('model.js'),
  await read('scenario.js'),
  await read('host.js'),
  canvas,
  await read('app.js'),
  adapter
]
const scripts = codes.map(block).join('\n')
const hashes = Array.from(
  scripts.matchAll(/<script>([\s\S]*?)<\/script>/g),
  (m) => "'sha256-" + createHash('sha256').update(m[1].replaceAll('\r\n', '\n')).digest('base64') + "'"
)
const policy = `default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src ${hashes.join(' ')}; connect-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'`
const shell = change(await read('shell.html'), '<!-- optical view -->', await read('glasses.svg'))
template = change(
  template,
  '<title>织网 · Orca</title>',
  `<meta http-equiv="Content-Security-Policy" content="${policy}"><title>AR 眼镜 · 光机电系统制备 | 织网</title>`
)
template = change(template, '<link rel="stylesheet" href="./board.css">', '<style>\n' + styles + '\n</style>')
template = change(template, '<body>', '<body data-scene="network">\n' + shell)
template = change(template, '从 Orca 导入项目、刷新会话', '仅导入本页内置示例')
template = change(template, '正在读取 Orca 会话', '正在载入示例会话')
template = template.replace(/<script src="\.\/model\.js">[\s\S]*?<\/body>/, () => scripts + '\n</body>')
if (template.includes('script src=') || !template.includes('arApp.boot()'))
  throw Error('Standalone build failed')
const target = new URL('Threadboard.html', import.meta.url)
if (process.argv.includes('--check')) {
  if ((await readFile(target, 'utf8')) !== template)
    throw Error('Run node demo/ar/build.mjs to regenerate Threadboard.html')
} else await writeFile(target, template)
console.log('demo/ar/Threadboard.html', Buffer.byteLength(template), 'bytes')
