'use strict'

const seriesStorage = 'TwinGambit/series/1'
const modeStorage = 'TwinGambit/mode'
const points = n => String(n).replace('.5','½').replace('0½','½')

function saveSession() {
  if (inSeries()) localStorage.setItem(seriesStorage,series.export())
  else localStorage.setItem(storage,practice.export())
  localStorage.setItem(modeStorage,inSeries() ? 'series' : 'practice')
}

function paintMode() {
  const active = inSeries()
  $('standings').hidden = $('roundAction').hidden = $('score').hidden = !active
  $('new').hidden = $('undo').hidden = active
  $('save').title = active ? 'Скачать серию' : 'Скачать партию'
  $('save').setAttribute('aria-label',$('save').title)
  $('mode').textContent = active ? 'Серия · партия '+(round+1)+' из 4' : 'Тренировка · 2×2'
  if (!active) return
  const [a,b] = series.score.map(points)
  $('score').textContent = 'А  '+a+' : '+b+'  Б'
  const review = round !== series.round || !live()
  const finish = !review && !series.reason()
  $('roundAction').classList.toggle('finish',finish)
  $('roundAction').textContent = review ? 'К текущей партии' :
    finish ? 'Завершить' : series.complete ? 'Итоги серии' : 'Следующая партия'
}

function openRound(index,review = false) {
  $('tableDialog').close()
  round = index
  match = series.games[round]
  update()
  if (review) show(0)
}

function startSeries(value) {
  series = value
  openRound(series.round)
}

function confirmSeriesImport(value) {
  promptUser('Загрузить серию?',series ?
    'Текущая серия будет заменена. При необходимости сначала скачайте её запись.' :
    'Тренировка сохранится отдельно. Можно продолжить серию или разобрать сыгранные партии.',
    [{label:'Отмена'},{label:'Загрузить',style:'primary',action:()=>{
      startSeries(value)
      showStandings()
    }}])
}

function setupSeries() {
  $('tableDialog').close()
  $('rosterError').textContent = ''
  $('seats').innerHTML = [0,1].map(t=>`<div class="rosterTeam"><h3>${teamLabel(t)}</h3>`+
    [t,t+2].map(side=>`<label style="--color:${color(side)}">${names[side]}
      <input id="seat${side}" maxlength="16" required autocomplete="off"></label>`).join('')+'</div>').join('')
  for (let i=0; i<4; i++) {
    const input = $('seat'+i)
    input.value = series?.players[i] ?? ['А1','Б1','А2','Б2'][i]
    input.onfocus = () => input.select()
  }
  $('setup').showModal()
}

$('roster').onsubmit = event => {
  event.preventDefault()
  let value
  try { value = new Series([0,1,2,3].map(i=>$('seat'+i).value)) }
  catch {
    $('rosterError').textContent = 'Укажите четыре разных имени от 1 до 16 символов.'
    return
  }
  $('setup').close()
  if (!series) return startSeries(value)
  promptUser('Заменить серию?','Старая серия будет заменена. Чтобы оставить копию, сначала скачайте её запись.',
    [{label:'Отмена'},{label:'Заменить',style:'primary',action:()=>startSeries(value)}])
}

function nextRound() {
  series.next()
  openRound(series.round)
}

function showStandings() {
  const [a,b] = series.score
  const title = a === b ? 'Ничья в серии' : 'Победила команда '+(a>b?'А':'Б')
  $('seriesHeading').textContent = series.complete ? title : 'Серия · партия '+(series.round+1)+' из 4'
  $('totals').innerHTML = [a,b].map((n,t)=>`<div class="total">
    <b>${points(n)}</b><h3>${teamLabel(t)}</h3><span></span><span></span></div>`).join('')
  $('totals').querySelectorAll('span').forEach((el,i) => {
    el.textContent = series.players[[0,2,1,3][i]]
  })
  let first = 0, finished = 0
  $('rounds').replaceChildren()
  series.games.forEach((_,i) => {
    const reason = series.reason(i)
    const winner = series.winner(i)
    const result = !reason ? 'Игра идёт' : winner === null ? 'Ничья' : teamLabel(winner)
    const {moves,transfers,drops,blocks,firstPoints} = series.stats(i)
    if (reason) { first += firstPoints; finished++ }
    const button = document.createElement('button')
    button.innerHTML = `<span><b>${i+1}. ${result}${reason?' · '+endNames[reason].toLowerCase():''}</b>
      <small>Ходов ${moves} · Передач ${transfers} · Из резерва ${drops}</small></span>${icon('arrow')}`
    button.title = 'Разобрать партию '+(i+1)
    button.onclick = () => openRound(i,true)
    $('rounds').append(button)
    for (const step of blocks) {
      const highlight = document.createElement('button')
      highlight.className = 'highlight'
      highlight.textContent = 'Защита из резерва · ход '+step
      highlight.onclick = () => {
        openRound(i)
        show(step)
      }
      $('rounds').append(highlight)
    }
  })
  $('balance').textContent = finished ?
    'Очки начинающей стороны — '+points(first)+' из '+finished+'. Выберите партию для разбора.' :
    'За победу — 1 очко, за ничью — ½. После партии игроки меняются местами.'
  const advance = series.reason() && !series.complete
  $('continueSeries').textContent = advance ? 'Начать партию '+(series.round+2) :
    series.complete ? 'К последней позиции' : 'Продолжить серию'
  $('continueSeries').onclick = () => advance ? nextRound() : openRound(series.round)
  $('practiceBtn').hidden = !inSeries()
  $('tableDialog').showModal()
}

function confirmDecision(reason) {
  const resign = reason === 'resignation'
  const team = teamLabel(series.team(match.current.turn))
  promptUser(resign ? team+' сдаётся?' : 'Обе команды согласны на ничью?',
    (resign ? 'Соперники получат очко.' : 'Каждая команда получит по половине очка.')+
    ' Отменить результат нельзя.', [
      {label:'Отмена'},
      {label:resign?'Сдаться':'Подтвердить',style:'primary',action:()=>{
        series.decide(reason)
        update()
        showStandings()
      }}
    ])
}

$('roundAction').onclick = () => {
  if (round !== series.round || !live()) return openRound(series.round)
  if (series.complete) return showStandings()
  if (series.reason()) return nextRound()
  promptUser('Завершить партию?',teamLabel(series.team(match.current.turn))+
    ' может сдаться. Для ничьей нужно согласие обеих команд.',[
      {label:'Отмена'},
      {label:'Сдаться',action:()=>confirmDecision('resignation')},
      {label:'Ничья',action:()=>confirmDecision('agreement')}
    ])
}
$('practiceBtn').onclick = () => {
  $('tableDialog').close()
  round = null
  match = practice
  update()
}
$('seriesBtn').onclick = () => series ? showStandings() : setupSeries()
$('standings').onclick = $('score').onclick = showStandings
$('freshSeries').onclick = setupSeries
$('downloadSeries').onclick = () => download(series)

function resume() {
  buildBoard()
  $('sound').innerHTML = icon('sound')
  const warnings = []
  try {
    const saved = localStorage.getItem(storage)
    if (saved) practice = Match.restore(saved)
  } catch { warnings.push('Тренировка не загружена') }
  match = practice
  try {
    const saved = localStorage.getItem(seriesStorage)
    if (saved) series = Series.restore(saved)
    if (series && localStorage.getItem(modeStorage) === 'series') {
      round = series.round
      match = series.current
    }
  } catch { warnings.push('Серия не загружена') }
  show(match.moves.length)
  if (warnings.length) notice(warnings.join(' · '))
}
resume()
