import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'

// The Orca test runner loads ESM through the plugin loader. Browser automation
// belongs to the separate QA package, never to the installed worker.
const { chromium } = createRequire(new URL('../qa/package.json', import.meta.url))('playwright-core')

export async function launch() {
  const executablePath = [
    process.env.ZHIWANG_BROWSER,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium'
  ].find((path) => path && existsSync(path))
  if (!executablePath) throw new Error('Set ZHIWANG_BROWSER to the local Chromium executable')
  return chromium.launch({ executablePath, headless: true })
}
