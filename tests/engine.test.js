const test = require('node:test')
const assert = require('node:assert/strict')
const {initial, legal, name, squares, play, inCheck, result} = require('../game/engine.js')
const at = label => squares.find(i => name(i) === label)
const choices = (state, from) => [...legal(state,at(from) ?? from)]
const moves = (state, from) => choices(state,from).map(m => name(m.to)).sort()
const move = (state,from,to,promote) => play(state, {from:at(from),to:at(to),promote})
function position(pieces) {
  const state = initial()
  state.board.fill(null)
  for (const [label,[side,type]] of Object.entries(pieces)) {
    assert.ok(at(label) !== undefined, label)
    state.board[at(label)] = {side:Number(side),type}
  }
  return state
}

test('cross, armies and turn order', () => {
  let s = initial()
  assert.equal(squares.length,160)
  assert.equal(s.board.filter(Boolean).length,64)
  for (const [from,to] of [['h2','h4'],['b7','d7'],['g13','g11'],['m8','k8']]) {
    assert.equal(result(s),null)
    assert.equal(s.board[at(from)].side,s.turn)
    assert.equal(inCheck(s.board,s.turn),false)
    s = move(s,from,to)
  }
  assert.equal(s.turn,0)
})
test('no moves into corners or through pieces, allies cannot be captured', () => {
  const s = position({h1:'0K',d3:'0R',f3:'2N',d5:'1B'})
  assert.deepEqual(moves(s,'d3'),['d1','d2','d4','d5','e3'])
  assert.throws(() => move(s,'d3','f3'))
  assert.throws(() => move(s,'f3','g5'))
})
test('actual opening capture goes to partner who can drop once', () => {
  let s = initial()
  for (const [from,to] of [['d2','d4'],['b5','c5'],['h13','h12'],['m5','l5'],['d4','c5'],['b7','c7']]) {
    s = move(s,from,to)
  }
  assert.deepEqual(s.reserves,[[],[],['P'],[]])
  assert.ok(!moves(s,'P').includes('h7'))
  assert.ok(!moves(s,'P').includes('g13'))
  s = play(s,{drop:'P',to:at('h13')})
  assert.equal(s.board[at('h13')].side,2)
  assert.deepEqual(s.reserves[2],[])
  assert.deepEqual(moves({...s,turn:2},'P'),[])
  assert.deepEqual(moves({...s,turn:2},'h13'),[])
})
test('king cannot move into check or be captured, a pinned piece cannot leave the file', () => {
  const s = position({h1:'0K',h2:'0R',h5:'1R',j3:'3N',f2:'3K'})
  assert.ok(!moves(s,'h2').includes('g2'))
  assert.ok(!moves(s,'h1').includes('g1'))
  assert.ok(!moves(s,'h2').includes('f2'))
  assert.ok(!moves(s,'h1').includes('i1'))
})
test('promotion offers four pieces and recapture returns a pawn', () => {
  const s = position({h1:'0K',h7:'0P',i8:'1R',a5:'1K'})
  assert.deepEqual(choices(s,'h7').filter(m=>m.to===at('h8')).map(m=>m.promote),['Q','R','B','N'])
  const after = move(s,'h7','h8','N')
  assert.equal(after.board[at('h8')].type,'N')
  assert.deepEqual(move(after,'i8','h8').reserves[3],['P'])
})
test('castling moves both pieces and cannot cross an attacked square', () => {
  const s = initial()
  s.board[at('i1')] = s.board[at('j1')] = null
  const next = move(s,'h1','j1')
  assert.equal(next.board[at('i1')].type,'R')
  assert.equal(next.board[at('k1')],null)
  s.board[at('h3')] = {side:1,type:'N'}
  assert.ok(!moves(s,'h1').includes('j1'))
})
test('mate is avoided if partner sends a blocking piece', () => {
  const s = position({d1:'0K',d5:'1R',e5:'3R',h14:'2K',h13:'2R',i13:'1N',n4:'3K'})
  assert.equal(result(s),'mate')
  const gift = move({...s,turn:2},'h13','i13')
  const reply = move(gift,'n4','n5')
  assert.equal(result(reply),null)
  assert.deepEqual(moves(reply,'N'),['d2','d3','d4'])
  assert.ok(!inCheck(play(reply,{drop:'N',to:at('d3')}).board,0))
})
test('stalemate draws the game', () => {
  const s = position({d1:'0K',e5:'1R',f3:'3N'})
  assert.equal(result(s),'stalemate')
})

const Match = require('../game/match.js')

test('each army has exactly the same opening moves after a quarter turn', () => {
  const s = initial()
  function opening(turn) {
    return squares.flatMap(i=>[...legal({...s,turn},i)].map(m=>[m.from,m.to]))
  }
  const rotate = i => (i%14)*14 + 13 - Math.floor(i/14)
  let previous = opening(0)
  for (const side of [1,2,3,0]) {
    const current = opening(side)
    assert.deepEqual(current.slice().sort(),previous.map(pair=>pair.map(rotate)).sort())
    previous = current
  }
  assert.equal(previous.length,20)
})

test('threefold repetition, replay, game-over guard and undo', () => {
  const match = new Match()
  const cycle = [['e1','f3'],['a10','c9'],['j14','i12'],['n5','l6']]
  for (let i=0; i<4; i++) {
    for (const pair of cycle) {
      const [from,to] = i%2 ? pair.slice().reverse() : pair
      match.append({from:at(from),to:at(to)})
    }
  }
  assert.equal(match.end,'repetition')
  assert.throws(()=>match.append({from:at('e1'),to:at('f3')}))
  assert.deepEqual(Match.restore(match.export()),match)
  match.undo()
  assert.equal(match.end,null)
  assert.equal(match.current.turn,3)
})

test('reject records with changed rules, wrong side or illegal destinations', () => {
  assert.throws(()=>Match.restore('{"rules":"unknown","moves":[]}'))
  for (const move of [{from:at('a10'),to:at('c9')},{from:at('h1'),to:at('h5')}]) {
    assert.throws(()=>Match.restore(JSON.stringify({rules:'TwinGambit/0.1',moves:[move]})))
  }
})

test('example replay leaves yellow with one pawn and a legal drop on h13', () => {
  const match = Match.restore(require('node:fs').readFileSync(
    require.resolve('../examples/first-transfer.json'),'utf8'))
  assert.equal(match.current.turn,2)
  assert.deepEqual(match.current.reserves[2],['P'])
  match.append({drop:'P',to:at('h13')})
  assert.deepEqual(match.current.board[at('h13')],{side:2,type:'P'})
})

test('drops obey relative ranks, occupancy and pawn double-step restrictions', () => {
  const s = position({d1:'0K',h4:'3N'})
  s.reserves[0] = ['P','R']
  const pawn = moves(s,'P')
  assert.ok(pawn.includes('h2') && pawn.includes('h7'))
  for (const cell of ['h1','h4','h8','h14']) assert.ok(!pawn.includes(cell))
  assert.ok(moves(s,'R').includes('h14'))
  const after = play(s,{drop:'P',to:at('h2')})
  assert.deepEqual(moves({...after,turn:0},'h2'),['h3'])
})

test('a rook cannot take an enemy king even before the checked player gets a turn', () => {
  const s = position({d1:'0K',g4:'0R',g6:'1K'})
  assert.equal(inCheck(s.board,1),true)
  assert.deepEqual(moves(s,'g4').filter(n=>n.startsWith('g')),['g1','g2','g3','g5'])
})

test('seeded play preserves pieces, keeps kings safe on their move and replays exactly', () => {
  const match = new Match()
  let seed = 41
  function pick(list) {
    seed = (Math.imul(seed,1664525)+1013904223) >>> 0
    return list[seed % list.length]
  }
  for (let n=0; n<200 && !match.end; n++) {
    const s = match.current
    const sources = [...squares.filter(i=>s.board[i]?.side===s.turn), ...new Set(s.reserves[s.turn])]
    let options = []
    while (sources.length && !options.length) {
      const source = pick(sources)
      sources.splice(sources.indexOf(source),1)
      options = [...legal(s,source)]
    }
    assert.ok(options.length)
    match.append(pick(options))
    const {board,reserves} = match.current
    assert.ok(!inCheck(board,s.turn))
    assert.equal(board.filter(Boolean).length + reserves.flat().length,64)
    assert.equal(board.filter(p=>p?.type === 'K').length,4)
  }
  assert.ok(match.moves.length > 50)
  assert.deepEqual(Match.restore(match.export()).current,match.current)
})
