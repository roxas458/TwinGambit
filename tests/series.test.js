const test = require('node:test')
const assert = require('node:assert/strict')
const Series = require('../game/series.js')
const {squares,name} = require('../game/engine.js')
const at = label => squares.find(i => name(i) === label)
const players = ['А1','Б1','А2','Б2']
const opening = {from:at('h2'), to:at('h4')}

test('each player occupies every seat once and stays with the same partner', () => {
  const s = new Series(players)
  for (const player of players) {
    const seats = new Set()
    for (let i=0; i<4; i++) {
      const seat = [0,1,2,3].find(c => s.player(c,i) === player)
      seats.add(seat)
      assert.equal(s.team(seat,i),players.indexOf(player)%2)
      assert.equal(s.team(seat,i),s.team((seat+2)%4,i))
    }
    assert.equal(seats.size,4)
  }
})

test('fixed team scoring despite seat changes and resignation by different colours', () => {
  const s = new Series(players)
  assert.throws(()=>s.next())
  s.decide('resignation')
  assert.deepEqual(s.score,[0,1])
  assert.throws(()=>s.append(opening))
  assert.throws(()=>s.decide('agreement'))
  s.next()
  assert.equal(s.player(0),'Б2')
  s.append(opening)
  s.decide('resignation')
  assert.deepEqual(s.score,[0,2])
  assert.equal(s.stats(1).firstPoints,1)
  s.next()
  s.decide('agreement')
  s.next()
  assert.equal(s.complete,false)
  s.decide('resignation')
  assert.deepEqual(s.score,[1.5,2.5])
  assert.equal(s.complete,true)
  assert.throws(()=>s.next())
  assert.deepEqual(Series.restore(s.export()),s)
})

test('repetition automatically ends the round, without duplicate points on restore', () => {
  const s = new Series(players)
  for (let i=0; i<4; i++) {
    for (const [a,b] of [['e1','f3'],['a10','c9'],['j14','i12'],['n5','l6']]) {
      s.append({from:at(i%2?b:a),to:at(i%2?a:b)})
    }
  }
  assert.equal(s.reason(),'repetition')
  assert.throws(()=>s.decide('resignation'))
  s.next()
  s.append(opening)
  const copy = Series.restore(s.export())
  assert.deepEqual(copy.score,[.5,.5])
  assert.deepEqual(copy.current,s.current)
  assert.equal(copy.reason(),null)
})

test('statistics count captures and drops, but award no points mid-round', () => {
  const s = new Series(players)
  for (const move of require('../examples/first-transfer.json').moves) s.append(move)
  s.append({drop:'P',to:at('h13')})
  assert.deepEqual(s.stats(0),{moves:7,transfers:1,drops:1,blocks:[],firstPoints:0})
  assert.deepEqual(s.score,[0,0])
})

test('invalid players, unfinished rounds and forged decisions are rejected', () => {
  for (const roster of [['A'],[' ','B','C','D'],['A','B','C',' a '],['A','B','C',{}]]) {
    assert.throws(()=>new Series(roster))
  }
  const s = new Series(players)
  const data = JSON.parse(s.export())
  const round = data.rounds[0]
  for (const rounds of [[],[round,round],[{...round,decision:'mate'}],
    Array(5).fill({...round,decision:'agreement'})]) {
    assert.throws(()=>Series.restore(JSON.stringify({...data,rounds})))
  }
})

test('example highlights the exact drop blocking the discovered check, including after reload', () => {
  const record = require('../examples/reserve-save.json')
  const s = Series.restore(JSON.stringify(record))
  assert.deepEqual(s.stats(0),{moves:9,transfers:1,drops:1,blocks:[9],firstPoints:0})
  assert.equal(s.current.states[8].reserves[0][0],'P')
  assert.equal(s.current.states[9].board[at('g2')].side,0)
  assert.deepEqual(Series.restore(s.export()).stats(0).blocks,[9])
})
