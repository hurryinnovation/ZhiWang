// Orca uses the theme-colored path for panels and requires a square PNG for Settings/editor tabs.
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { launch } from './harness.mjs'
import assert from 'node:assert/strict'
const root = new URL('../', import.meta.url)
const manifest = JSON.parse(await readFile(new URL('orca-plugin.json', root), 'utf8'))
const icon = manifest.contributes.panels[0].icon
assert.equal(icon.mode, 'stroke')
assert.match(icon.path, /^M[0-9.a-zA-Z \-,]+$/)
function symbol(color, size) {
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="' +
    icon.viewBox +
    '" fill="none" stroke="' +
    color +
    '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
    icon.path +
    '"/></svg>'
  )
}
const browser = await launch()
try {
  const p = await browser.newPage({ viewport: { width: 256, height: 256 } })
  await p.setContent('<style>body{margin:0}svg{display:block}</style>' + symbol('#686868', 256))
  await p.screenshot({ path: fileURLToPath(new URL(manifest.icon, root)), omitBackground: true })
  await writeFile(new URL('../docs/assets/zhiwang.svg', import.meta.url), symbol('#686868', 256) + '\n', 'utf8')
  const src = new URL('src/index.html', root)
  const html = await readFile(src, 'utf8')
  await writeFile(
    src,
    html.replace(/<div class="logo">.*?<span>/, '<div class="logo">' + symbol('currentColor', 29) + '<span>'),
    'utf8'
  )
} finally {
  await browser.close()
}
