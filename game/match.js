const Match = (() => {
  const rules = 'TwinGambit/0.1'
  const engine = typeof module === 'undefined' ? TwinGambit : require('./engine.js')

  // Only rights that can affect a future move matter. A promoted piece
  // returns as a pawn when taken, so its origin matters even without pawns.
  function key({board,turn,reserves}) {
    const canCastle = [0,1,2,3].map(side => board.some(p =>
      p?.side === side && p.type === 'K' && p.fresh))
    const pieces = engine.squares.map(i => {
      const p = board[i]
      if (!p) return '-'
      const fresh = p.fresh && (p.type === 'P' || (p.type === 'R' && canCastle[p.side]))
      return p.side + p.type + (p.promoted ? '*' : fresh ? '+' : '')
    })
    return [turn, pieces.join(''), ...reserves.map(r=>r.slice().sort().join(''))].join('|')
  }

  return class Match {
    constructor() {
      this.moves = []
      this.states = [engine.initial()]
      this.keys = [key(this.current)]
      this.end = null
    }
    get current() { return this.states.at(-1) }

    blocksCheck(index) {
      const before = this.states[index]
      return !!this.moves[index]?.drop && engine.inCheck(before.board,before.turn)
    }

    append(request) {
      if (this.end) throw new Error('Game over')
      const {move:action,next} = engine.advance(this.current,request)
      const id = key(next)
      this.moves.push(action)
      this.states.push(next)
      this.keys.push(id)
      this.end = engine.result(next)
      if (!this.end && this.keys.filter(k=>k===id).length >= 3) this.end = 'repetition'
    }

    undo() {
      if (!this.moves.length) return
      this.moves.pop()
      this.keys.pop()
      this.states.pop()
      this.end = null
    }

    export() {
      return JSON.stringify({rules,moves:this.moves})
    }

    static restore(text) {
      const data = JSON.parse(text)
      if (data.rules !== rules || !Array.isArray(data.moves)) throw new Error('Invalid format')
      const match = new this()
      for (const move of data.moves) match.append(move)
      return match
    }
  }
})()

if (typeof module !== 'undefined') module.exports = Match
