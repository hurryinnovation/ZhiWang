'use strict'
const THEME_KEY = 'appearance.theme.v1'
const themeNames = { dark: '深色', light: '浅色', circuit: '电路', sketch: '手绘' }
const themeRoot = document.documentElement
// 同一份主题控制画布、连线、侧栏和对话框，工作区快照不保存外观偏好。
const themePicker = $('#themePicker')
const themeIcons = { dark: 'moon', light: 'sun', circuit: 'chip', sketch: 'pen' }
const circuitMode = () => themeRoot.dataset.theme === 'circuit'
const sketchMode = () => themeRoot.dataset.theme === 'sketch'
function themePreview(id) {
  const schematic = id === 'circuit',
    paper = id === 'sketch',
    radius = schematic ? 0 : 5
  const line = paper
    ? 'M55 41Q62 43 68 35T80 32Q85 34 90 32'
    : schematic
      ? 'M55 41H73V32H90'
      : 'M55 41C77 41 68 32 90 32'
  const card = (x, y, ink) => `<g transform="translate(${x} ${y})">
   ${schematic ? '<rect x="-3" y="-3" width="51" height="45" stroke="var(--symbol-guide)" stroke-dasharray="1.3 1.4"/>' : ''}
   <rect width="45" height="39" rx="${radius}" fill="var(--card)" stroke="var(--outline)" stroke-width=".9"/>
   <rect x="6" y="6" width="7" height="7" rx="${schematic ? 0 : 2}" fill="${ink}"/>
   <path d="M18 9.5h19" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/>
   <path d="M7 20h29M7 26h18" stroke="var(--dim)" stroke-width="2" opacity=".7" stroke-linecap="round"/>
   <path d="M7 33h7m5 0h7" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>
   ${paper ? '<path d="M12 -1L31 1" stroke="#e2c169" stroke-width="6" opacity=".8"/>' : ''}
 </g>`
  return `<span class="themeThumb" data-theme="${id}" aria-hidden="true"><svg viewBox="0 0 145 76" fill="none">
   ${card(10, 11, 'var(--node-0)')}${card(90, 22, 'var(--node-4)')}
   <path d="${line}" stroke="var(--node-0)" stroke-width="1.8"/>
   <circle cx="55" cy="41" r="3" fill="var(--node-0)"/><circle cx="90" cy="32" r="3" fill="var(--node-4)"/>
 </svg></span>`
}
$('#themeOptions').innerHTML = Object.entries(themeNames)
  .map(
    ([id, name]) => `<button data-choose-theme="${id}">
 ${themePreview(id)}<span class="themeLabel">${ic(themeIcons[id], 16)}${name}<i class="spacer"></i>${ic('check', 16)}</span></button>`
  )
  .join('')
function syncTheme() {
  const id = themeRoot.dataset.theme
  for (const button of $$('.themeButton')) button.title = '切换主题 · 当前为' + themeNames[id]
  for (const option of $$('#themeOptions button'))
    option.setAttribute('aria-pressed', option.dataset.chooseTheme === id)
}

let themeRequest = 0
let themeSave = Promise.resolve()
function applyTheme(id) {
  if (!Object.hasOwn(themeNames, id) || id === themeRoot.dataset.theme) return
  themeRoot.classList.add('changingTheme')
  try {
    themeRoot.dataset.theme = id
    syncTheme()
    if (editor && ready) {
      for (const root of nodes()) adjustContents(root)
      spaceForUnits()
      route()
      mini()
    }
  } finally {
    themeRoot.classList.remove('changingTheme')
  }
}
async function loadTheme() {
  const request = ++themeRequest
  try {
    const saved = await api.storage.get(THEME_KEY)
    if (request === themeRequest) applyTheme(Object.hasOwn(themeNames, saved) ? saved : 'dark')
  } catch {
    /* Keep the current theme when the host cannot read preferences. */
  }
}
function chooseTheme(id) {
  if (!Object.hasOwn(themeNames, id)) return
  themeRequest++
  applyTheme(id)
  themeSave = themeSave
    .then(() => api.storage.set(THEME_KEY, id))
    .catch(() => tell('主题未能保存，仅在本页生效'))
}
function watchTheme() {
  api.storage?.onDidChange?.(({ key }) => {
    if (key === THEME_KEY) loadTheme()
  })
  window.addEventListener('focus', loadTheme)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) loadTheme()
  })
  return loadTheme()
}
for (const button of $$('.themeButton')) {
  button.innerHTML = ic('palette', 18) + '<span>主题</span>'
  button.onclick = (e) => {
    menu.hidden = true
    const rect = button.getBoundingClientRect()
    const width = Math.min(342, innerWidth - 16)
    themePicker.style.right = Math.max(8, Math.min(innerWidth - width - 8, innerWidth - rect.right)) + 'px'
    themePicker.style.top = rect.bottom + 7 + 'px'
    if (e.detail === 0) requestAnimationFrame(() => themePicker.querySelector('[aria-pressed=true]').focus())
  }
}
themePicker.onclick = (e) => {
  const option = e.target.closest('[data-choose-theme]')
  if (!option) return
  themePicker.hidePopover()
  chooseTheme(option.dataset.chooseTheme)
}
themePicker.onkeydown = (e) => {
  const buttons = $$('#themeOptions button'),
    i = buttons.indexOf(document.activeElement)
  const move = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key]
  if (move) {
    e.preventDefault()
    buttons[(i + move + buttons.length) % buttons.length].focus()
  }
}
syncTheme()
