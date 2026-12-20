'use strict'

const game = TwinGambit
const {icon,piece} = Art
const $ = id => document.getElementById(id)
const names = ['Красные','Синие','Жёлтые','Зелёные']
const types = {K:'Король',Q:'Ферзь',R:'Ладья',B:'Слон',N:'Конь',P:'Пешка'}
const storage = 'TwinGambit/0.1'
let practice = new Match()
let series = null
let round = null
let match = practice
const inSeries = () => round !== null
const ending = () => inSeries() ? series.reason(round) : match.end
const teamLabel = team => 'Команда '+['А','Б'][team]
const endNames = {mate:'Мат',stalemate:'Пат',repetition:'Троекратный повтор',
  agreement:'По соглашению',resignation:'Сдача'}
let cursor = 0
let selected = null, legal = [], drag = null
let muted = false, audio, noticeTimer
const cells = new Map()
const color = side => 'var(--army'+side+')'
const live = () => cursor === match.moves.length

function notice(message) {
  clearTimeout(noticeTimer)
  $('notice').textContent = message
  $('notice').hidden = false
  noticeTimer = setTimeout(()=> $('notice').hidden = true, 2300)
}

function buildBoard() {
  document.body.insertAdjacentHTML('afterbegin', Art.definitions())
  document.querySelectorAll('[data-icon]').forEach(node => node.innerHTML = icon(node.dataset.icon))
  const board = $('board')
  for (const i of game.squares) {
    const x = i%14, y = Math.floor(i/14)
    const cell = document.createElement('button')
    cell.dataset.index = i
    cell.id = game.name(i)
    cell.style.gridArea = (y+1)+' / '+(x+1)
    cell.className = 'square' + ((x+y)%2 ? ' dark' : '')
    cell.onclick = () => choose(i)
    board.append(cell)
    cells.set(i,cell)
  }
  for (let i=0; i<14; i++) {
    const edge = (i<3 || i>10) ? 3 : 0
    const label = (x,y,text) => board.insertAdjacentHTML('beforeend',
      `<span aria-hidden="true" class="coord" style="left:${100*x/14}%;top:${100*y/14}%">${text}</span>`)
    label(i===2 ? 2.32 : i+.5,14.38-edge,'abcdefghijklmn'[i])
    label(edge-.4,i===11 ? 11.74 : i+.5,14-i)
  }
  for (const x of [10,90]) for (const y of [10,90]) {
    board.insertAdjacentHTML('beforeend',`<svg class="star" viewBox="0 0 80 80" fill="none" aria-hidden="true" style="left:${x}%;top:${y}%">
      <path d="M40 1V79M1 40H79M40 15 65 40 40 65 15 40Z" stroke="currentColor" opacity=".6"/>
      <circle cx="40" cy="40" r="31" stroke="currentColor" stroke-dasharray="1 5"/>
      <path fill="currentColor" d="M40 17Q42 38 63 40Q42 42 40 63Q38 42 17 40Q38 38 40 17"/>
    </svg>`)
  }
}

function paintBoard() {
  const {board,turn} = match.states[cursor]
  const last = match.moves[cursor-1]
  const playing = live() && !ending()
  for (const [i,cell] of cells) {
    const p = board[i]
    const target = legal.some(m => m.to === i)
    const check = p?.type === 'K' && game.inCheck(board,p.side)
    cell.classList.toggle('last', last?.to === i || last?.from === i)
    cell.classList.toggle('selected', selected === i)
    cell.classList.toggle('playable', playing && p?.side === turn)
    cell.classList.toggle('target', target)
    cell.classList.toggle('checked', check)
    cell.setAttribute('aria-label',[game.name(i), p && names[p.side],p && types[p.type],
      check && 'Шах', target && 'Доступный ход'].filter(Boolean).join(' '))
    const id = p ? p.side+p.type : ''
    if (cell.dataset.piece !== id) {
      cell.innerHTML = p ? piece(p.side,p.type) : ''
      cell.dataset.piece = id
    }
  }
}

function paintStatus() {
  const {turn,board,reserves} = match.states[cursor]
  const end = live() && ending()
  let title = names[turn]
  let heading = live() ? 'Ход ' + (cursor+1) : 'Разбор · ход ' + cursor
  if (game.inCheck(board,turn)) heading += ' · шах'
  if (end === 'mate' || end === 'resignation') {
    heading = endNames[end]+' · победила'
    title = inSeries() ? teamLabel(series.winner(round)) : 'Команда '+(2-turn%2)
  } else if (end) {
    heading = endNames[end]
    title = 'Ничья'
  }
  $('turnText').parentElement.style.setProperty('--color',end ? 'var(--mint)' : color(turn))
  $('turnText').innerHTML = `<div class="eyebrow"><span class="dot"></span>${heading}</div><div id="title">${title}</div>`
  if (inSeries() && !end) {
    $('title').innerHTML = '<span class="nickname"></span><span class="byline">'+names[turn]+' · '+teamLabel(series.team(turn,round))+'</span>'
    $('title').firstChild.textContent = series.player(turn,round)
  }
  $('players').innerHTML = [0,1].map(t=>`<div class="team"><small>${inSeries() ? teamLabel(t) : 'Команда '+(t+1)}</small>` +
    [t,t+2].map(seat => {
      const side = inSeries() ? (seat+round)%4 : seat
      const current = turn === side && !end
      const count = reserves[side].length
      const summary = [...new Set(reserves[side])].map(type =>
        types[type]+' × '+reserves[side].filter(t=>t===type).length).join(', ')
      const check = game.inCheck(board,side)
      return `<div class="player ${current?'current':''}" style="--color:${color(side)}">
        ${piece(side,'K')}${inSeries() ? '<span class="nickname" data-color="'+side+'"></span>' : names[side]}${check ? '<b title="Шах">!</b>' : ''}
        ${count ? '<button class="count" aria-label="Резерв · '+names[side]+'" title="'+summary+'" data-side="'+side+'">+'+count+'</button>' : ''}
        ${current?'<span class="dot"></span>':''}</div>`
    }).join('')+'</div>').join('')
  for (const label of $('players').querySelectorAll('[data-color]')) {
    const side = Number(label.dataset.color)
    label.textContent = series.player(side,round)
    label.title = names[side]+' · '+label.textContent
  }
  paintCorners(turn,end,title,heading,reserves[turn])
  const reserve = $('reserve')
  reserve.hidden = !reserves[turn].length || !!end
  reserve.textContent = 'Резерв'
  for (const type of new Set(reserves[turn])) {
    const button = document.createElement('button')
    const count = reserves[turn].filter(p=>p===type).length
    button.innerHTML = piece(turn,type)+(count>1 ? count : '')
    button.title = types[type]+' из резерва'
    button.setAttribute('aria-label',button.title)
    button.classList.toggle('active',selected === type)
    button.disabled = !live()
    button.onclick = () => choose(type)
    reserve.append(button)
  }
}

function paintHistory() {
  const count = match.moves.length
  $('empty').hidden = !!count
  $('emptyText').textContent = ending() ? 'Партия без ходов' : 'Сделайте первый ход'
  $('replay').hidden = !count
  $('moves').hidden = !count
  $('undo').disabled = inSeries() || !count || !live()
  $('save').disabled = !count && !inSeries()
  $('prev').disabled = !cursor
  $('next').disabled = $('live').disabled = live()
  $('counter').textContent = cursor+' / '+count
  $('moves').innerHTML = match.moves.map((m,i)=>{
    const {board,turn} = match.states[i]
    const type = m.drop || board[m.from].type
    const prefix = m.drop ? '@' : game.name(m.from)+(board[m.to]?' × ':' → ')
    const text = prefix + game.name(m.to) + (m.promote ? '='+m.promote : '')
    const block = match.blocksCheck(i)
    return `<button class="record ${i+1===cursor?'active':''} ${block?'block':''}"  data-step="${i+1}"><small>${i+1}.</small>
      ${piece(turn,type)}${block?'Защита от шаха':names[turn]}<strong>${text}</strong></button>`
  }).join('')
  const row = $('moves').children[cursor-1]
  if (row) $('moves').scrollTop = row.offsetTop - $('moves').offsetTop - $('moves').clientHeight/2
}

function show(index) {
  cursor = Math.max(0,Math.min(index,match.moves.length))
  selected = null
  legal = []
  $('notice').hidden = true
  paintBoard()
  paintStatus()
  paintHistory()
  paintMode()
}

function update() {
  show(match.moves.length)
  try { saveSession() }
  catch { notice('Автосохранение недоступно. Скачайте запись партии.') }
}

function sound(capture) {
  if (muted || !window.AudioContext) return
  try {
    audio ??= new AudioContext()
    const tone = audio.createOscillator(), gain = audio.createGain()
    const t = audio.currentTime
    tone.type = 'triangle'
    tone.frequency.setValueAtTime(capture ? 430 : 670,t)
    tone.frequency.exponentialRampToValueAtTime(130,t+.07)
    tone.connect(gain).connect(audio.destination)
    gain.gain.setValueAtTime(.16,t)
    gain.gain.exponentialRampToValueAtTime(.0001,t+.11)
    tone.start()
    tone.stop(t+.12)
  } catch { /* Audio may be disabled in an embedded browser. */ }
}

function perform(move) {
  const captured = match.current.board[move.to]
  const recipient = game.partner(match.current.turn)
  if (inSeries()) series.append(move)
  else match.append(move)
  update()
  sound(!!captured)
  if (match.end) {
    if (inSeries()) return showStandings()
    notice(match.end === 'mate' ? 'Мат! Победила команда '+(2-match.current.turn%2) : 'Партия завершена вничью')
  } else if (captured) {
    notice(names[recipient]+' получили фигуру в резерв · '+types[captured.promoted?'P':captured.type])
  }
}

function choose(source) {
  if (!live()) return notice('Вернитесь к партии, чтобы сделать ход')
  if (ending()) return notice('Партия завершена')
  const options = legal.filter(m=>m.to===source)
  if (options.length === 1) return perform(options[0])
  if (options.length > 1) {
    promptUser('Превращение пешки','Выберите новую фигуру',options.map(m=>({
      html:piece(match.current.turn,m.promote),label:types[m.promote],style:'choice',action:()=>perform(m)
    })))
    return
  }
  const p = match.current.board[source]
  const selectable = typeof source === 'string' || p?.side === match.current.turn
  selected = selectable && source !== selected ? source : null
  legal = selected !== null ? [...game.legal(match.current,selected)] : []
  $('notice').hidden = true
  if (selected !== null && !legal.length) notice('У этой фигуры нет допустимых ходов')
  else if (!selectable && p) notice('Сейчас ходят '+names[match.current.turn].toLowerCase())
  paintBoard()
  paintStatus()
}

// Taps and keyboard activation use click. Dragging starts after a small threshold.
$('board').onpointerdown = event => {
  const cell = event.target.closest('.playable')
  if (!cell || !event.isPrimary || event.button !== 0) return
  drag = {cell,x:event.clientX,y:event.clientY,id:event.pointerId}
}
document.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return
  const {cell,x,y} = drag
  if (!drag.ghost) {
    if (Math.hypot(event.clientX-x,event.clientY-y)<6) return
    const index = Number(cell.dataset.index)
    if (selected !== index) choose(index)
    drag.ghost = cell.firstElementChild.cloneNode(true)
    drag.ghost.id = 'ghost'
    drag.ghost.style.width = drag.ghost.style.height = cell.offsetWidth+'px'
    document.body.append(drag.ghost)
    cell.classList.add('dragging')
  }
  drag.ghost.style.left = event.clientX+'px'
  drag.ghost.style.top = event.clientY+'px'
})
function finishDrag(event) {
  if (!drag || drag.id !== event.pointerId) return
  if (drag.ghost) {
    drag.ghost.remove()
    drag.cell.classList.remove('dragging')
    if (event.type === 'pointerup') {
      const cell = document.elementFromPoint(event.clientX,event.clientY)?.closest('.target')
      if (cell) choose(Number(cell.dataset.index))
      // Touch browsers dispatch a synthetic click to the start square.
      const skip = e=>{e.preventDefault();e.stopImmediatePropagation()}
      document.addEventListener('click',skip,{capture:true,once:true})
      setTimeout(()=>document.removeEventListener('click',skip,true),0)
    }
  }
  drag = null
}
document.addEventListener('pointerup',finishDrag)
document.addEventListener('pointercancel',finishDrag)

function promptUser(title,description,options) {
  $('question').textContent = title
  $('details').textContent = description
  $('options').replaceChildren()
  for (const {html,label,style,action} of options) {
    const button = document.createElement('button')
    button.innerHTML = html || label
    button.className = style || ''
    button.setAttribute('aria-label',label)
    button.onclick = () => { $('prompt').close(); action?.() }
    $('options').append(button)
  }
  $('prompt').showModal()
}

function replaceMatch(newMatch,loading) {
  const action = () => {
    round = null
    practice = match = newMatch
    update()
    if (loading) show(0)
  }
  promptUser(loading?'Загрузить партию?':'Начать новую партию?',
    practice.moves.length ? 'Текущая тренировка будет заменена. Чтобы сохранить её, сначала скачайте запись.' :
      'Красные и жёлтые против синих и зелёных. Первыми ходят красные.',
    [{label:'Отмена'},{label:loading?'Загрузить':'Начать',style:'primary',action}])
}
$('players').onclick = event => {
  const button = event.target.closest('.count')
  if (!button) return
  const side = Number(button.dataset.side)
  const reserve = match.states[cursor].reserves[side]
  const summary = [...new Set(reserve)].map(type =>
    types[type]+' × '+reserve.filter(t=>t===type).length).join(', ')
  promptUser('Резерв · '+names[side],summary,[{label:'Закрыть'}])
}
$('new').onclick = () => replaceMatch(new Match(),false)
$('undo').onclick = () => { if (!inSeries() && live()) { match.undo(); update() } }
$('rulesBtn').onclick = () => $('rules').showModal()
document.querySelectorAll('.close').forEach(button=>button.onclick=()=>button.closest('dialog').close())
$('moves').onclick = event => {
  const row = event.target.closest('.record')
  if (row) show(Number(row.dataset.step))
}
$('prev').onclick = () => show(cursor-1)
$('next').onclick = () => show(cursor+1)
$('live').onclick = () => show(match.moves.length)
document.addEventListener('keydown',event=>{
  if (document.querySelector('dialog[open]') || drag || event.altKey || event.ctrlKey) return
  if (event.key === 'ArrowLeft') show(cursor-1)
  if (event.key === 'ArrowRight') show(cursor+1)
  if (event.key === 'Escape') {
    if (focused()) leaveFocus()
    else show(cursor)
  }
  if (event.code === 'KeyF' && !event.repeat && !event.metaKey) {
    if (focused()) leaveFocus()
    else enterFocus()
  }
})
$('save').onclick = () => download(inSeries() ? series : match)
function download(record) {
  const link = document.createElement('a')
  link.download = (record instanceof Series ? 'TwinGambit-Series-' : 'TwinGambit-')+Date.now()+'.json'
  link.href = URL.createObjectURL(new Blob([record.export()],{type:'application/json'}))
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
$('load').onclick = () => $('file').click()
$('file').onchange = async () => {
  const file = $('file').files[0]
  $('file').value = ''
  if (!file) return
  if (file.size > 2000000) return notice('Размер файла превышает 2 МБ')
  try {
    const text = await file.text()
    if (JSON.parse(text).format) confirmSeriesImport(Series.restore(text))
    else replaceMatch(Match.restore(text),true)
  } catch { notice('Не удалось прочитать запись TwinGambit') }
}
$('sound').onclick = () => {
  muted = !muted
  $('sound').innerHTML = icon(muted?'muted':'sound')
  $('sound').title = muted?'Включить звук':'Выключить звук'
  $('sound').setAttribute('aria-label',$('sound').title)
  sound(false)
}

// Keep the largest possible square even where the Fullscreen API is blocked.
const focused = () => document.body.classList.contains('board-only')
function paintCorners(side,end,title,heading,reserve) {
  const panel = $('focusTurn')
  panel.style.setProperty('--color',end ? 'var(--mint)' : color(side))
  panel.innerHTML = '<small></small><strong></strong><span></span>'
  panel.querySelector('small').textContent = heading
  panel.querySelector('strong').textContent = title
  panel.querySelector('span').textContent = inSeries() && !end ? series.player(side,round) : ''
  $('focusReserve').hidden = !reserve.length || !!end || !live()
  $('focusReserve').textContent = 'Резерв · '+reserve.length
  $('focusBack').hidden = live() && !ending()
  $('focusBack').textContent = !live() ? 'К партии' : inSeries() ? 'Таблица' : 'Новая игра'
}

async function enterFocus() {
  document.body.classList.add('board-only')
  $('leaveFocus').focus({preventScroll:true})
  if (document.fullscreenEnabled && !document.fullscreenElement) {
    try { await document.documentElement.requestFullscreen() }
    catch { /* The in-page board still fills the viewport. */ }
  }
}

function restorePanels() {
  document.body.classList.remove('board-only')
  if (!document.querySelector('dialog[open]')) $('screen').focus({preventScroll:true})
}

async function leaveFocus() {
  restorePanels()
  if (document.fullscreenElement) {
    try { await document.exitFullscreen() }
    catch { notice('Для выхода нажмите Esc') }
  }
}

$('screen').onclick = enterFocus
$('leaveFocus').onclick = leaveFocus
document.onfullscreenchange = () => {
  if (!document.fullscreenElement && focused()) restorePanels()
}
$('focusBack').onclick = () => {
  if (!live()) show(match.moves.length)
  else if (inSeries()) showStandings()
  else replaceMatch(new Match(),false)
}
$('focusReserve').onclick = () => {
  const {turn,reserves} = match.current
  const reserve = reserves[turn]
  const choices = [...new Set(reserve)].map(type => ({
    html:piece(turn,type)+'×'+reserve.filter(t=>t===type).length,
    label:types[type],style:'choice',action:()=>choose(type)
  }))
  promptUser('Резерв · '+names[turn],'Выберите фигуру для постановки.',choices)
}
