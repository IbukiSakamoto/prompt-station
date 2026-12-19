import {validate,merge} from './core.js?v=1.0.0'
const $ = id => document.getElementById(id)
function element(tag, text, cls) {
  const el = document.createElement(tag)
  if (text != null) el.textContent = text
  if (cls) el.className = cls
  return el
}
const theme = $('theme')
theme.onchange = () => {
  document.documentElement.dataset.theme = theme.value
  try { localStorage.setItem('ps.theme',theme.value) } catch {}
}
try { theme.value = localStorage.getItem('ps.theme') || 'system' } catch {}
if (!theme.value) theme.value = 'system'
theme.onchange()

const paths = [
 'M5 4h14v17H5z M9 2h6v4H9z M8 13l3 3 5-6',
 'M3 21V6l12-3v18M15 10h6v11M1 21h22M7 9h1m3 0h.5M7 13h1m3 0h.5M7 17h1m3 0h.5',
 'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
 'M14 3H4v18h16v-8M9 15l1-4 9-9 3 3-9 9z',
 'M3 4h18v13H10l-6 4v-4H3z M7 9h10M7 13h6'
]
function icon(i) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg','svg')
  const path = document.createElementNS(svg.namespaceURI,'path')
  path.setAttribute('d',paths[i] || 'M3 4h18v16H3z M3 10h18')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('aria-hidden','true')
  svg.append(path)
  return svg
}
const badge = effort => element('span',effort,'badge '+(['Instant','Medium','High'].includes(effort)?effort:''))
const query = $('query'), results = $('results')
let current, inputs = [], revision = 0, attempt = 0
const dirty = () => inputs.some(input => input.value.length)
const count = text => (text.length - (text.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g)?.length || 0)).toLocaleString('ja-JP')
const values = () => inputs.map(input => input.value)
function resetMessage() {
  $('notice').textContent = $('manual').value = ''
  $('manual').hidden = $('link').hidden = true
}
function refresh() {
  revision++
  resetMessage()
  const v = values(), output = merge(current,v)
  $('inputCount').textContent = '入力 '+count(v.join(''))+' 文字'
  $('outputCount').textContent = '結合後 '+count(output)+' 文字'
  $('merged').textContent = $('preview').open ? output : ''
  $('clear').disabled = !dirty()
}
$('preview').ontoggle = () => { $('merged').textContent = $('preview').open ? merge(current,values()) : '' }
function clear() {
  for (const input of inputs) input.value = ''
  refresh()
}
$('clear').onclick = () => { if (confirm('入力内容をすべて消去しますか？')) clear() }
window.addEventListener('pagehide',() => {
  query.value = ''
  results.hidden = true
  results.replaceChildren()
  if (current) clear()
})
function init({categories,prompts}) {
  const group = category => prompts.filter(p => p.category === category)
  const cards = categories.map((category,i) => {
    const list = group(category), card = element('button')
    card.append(icon(i),element('span',category),element('small',list.length+'件'))
    card.disabled = !list.length
    card.onclick = () => { if (category !== current.category) select(list[0]) }
    $('categories').append(card)
    return card
  })
  function select(p) {
    if (p === current) return
    if (dirty() && !confirm('プロンプトを変更すると入力内容が消えます。変更しますか？')) {
      for (const r of $('choices').querySelectorAll('input')) r.checked = r.value === current.id
      $('choices').querySelector(':checked').focus()
      return
    }
    const changed = p.category !== current?.category
    current = p
    query.value = ''
    results.hidden = true
    cards.forEach((card,i) => card.setAttribute('aria-pressed',String(categories[i] === p.category)))
    const list = group(p.category)
    $('total').textContent = list.length+'件'
    if (changed) $('choices').replaceChildren(...list.map(item => {
      const label = element('label'), radio = element('input')
      radio.type = 'radio'
      radio.name = 'prompt'
      radio.value = item.id
      radio.autocomplete = 'off'
      radio.onchange = () => select(item)
      label.append(radio,element('span',item.name),badge(item.effort))
      return label
    }))
    for (const r of $('choices').querySelectorAll('input')) r.checked = r.value === p.id
    for (const key of ['name','model','reason']) $(key).textContent = p[key]
    $('effort').replaceChildren(badge(p.effort))
    $('preview').open = $('original').open = false
    $('template').textContent = p.prompt
    $('fields').replaceChildren()
    inputs = p.fields.map(f => {
      const label = element('label',f.label)
      const control = element(f.type === 'text' ? 'input' : 'textarea')
      control.required = f.required
      control.autocomplete = 'off'
      control.spellcheck = false
      control.setAttribute('autocorrect','off')
      control.setAttribute('autocapitalize','off')
      control.placeholder = f.label + (f.type === 'text' ? 'を入力' : 'を入力または貼り付け')
      control.oninput = refresh
      label.append(element('small',f.required?'必須':'任意',f.required?'required':''),control)
      $('fields').append(label)
      return control
    })
    refresh()
  }
  const normalize = s => s.normalize('NFKC').toLowerCase().replace(/\s/g,'')
  query.oninput = () => {
    const term = normalize(query.value)
    results.hidden = !term
    const matches = prompts.filter(p => normalize(p.name).includes(term))
    results.replaceChildren(...matches.map(p => {
      const button = element('button',p.name)
      button.append(element('small',p.category))
      button.onclick = () => {
        select(p)
        results.hidden = true
        query.value = ''
        $('choices').querySelector(':checked').focus()
      }
      return button
    }))
    if (!matches.length) results.textContent = '該当するプロンプトがありません'
  }
  query.onfocus = query.oninput
  query.onkeydown = e => {
    if (!results.hidden && e.key === 'Enter') results.firstElementChild?.click()
    if (!results.hidden && e.key === 'ArrowDown') results.firstElementChild?.focus()
  }
  document.addEventListener('keydown',e => { if (e.key === 'Escape') results.hidden = true })
  document.addEventListener('click',e => { if (!e.target.closest('.search')) results.hidden = true })
  document.addEventListener('focusin',e => { if (!e.target.closest('.search')) results.hidden = true })
  select(group(categories.find(c => group(c).length))[0])
  $('workspace').hidden = false
  $('loading').hidden = true
}
async function copy(raw,open) {
  const version = revision, job = ++attempt
  resetMessage()
  const missing = inputs.findIndex(input => input.required && !input.value.trim())
  if (!raw && missing >= 0) {
    $('notice').textContent = current.fields[missing].label+'は必須です。入力してください。'
    inputs[missing].focus()
    return
  }
  const text = raw ? current.prompt : merge(current,values())
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    if (version !== revision || job !== attempt) return
    $('notice').textContent = 'コピーに失敗しました。下の文章を選択して手動でコピーしてください。'
    const box = $('manual')
    box.hidden = false
    box.value = text
    box.focus()
    box.select()
    $('link').hidden = !open
    return
  }
  if (version !== revision || job !== attempt) return
  $('notice').textContent = (raw?'原文':'結合結果')+'をコピーしました。'
  if (open) {
    try {
      const tab = window.open('about:blank','_blank')
      if (!tab) throw new Error()
      tab.opener = null
      tab.location.replace($('link').href)
    } catch {
      $('notice').textContent += ' 下のリンクからChatGPTを開いてください。'
      $('link').hidden = false
    }
  }
}
$('raw').onclick = () => copy(true,false)
$('copy').onclick = () => copy(false,false)
$('open').onclick = () => copy(false,true)
try {
  const response = await fetch('./prompts.json',{cache:'no-store',credentials:'omit',redirect:'error'})
  if (!response.ok) throw new Error()
  init(validate(await response.json()))
} catch {
  $('loading').textContent = 'プロンプトを読み込めません。通信環境とprompts.jsonの形式・挿入位置を確認して再読み込みしてください。'
}
