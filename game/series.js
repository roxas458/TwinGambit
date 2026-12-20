// Fixed pairs play four games. Every player starts from each edge once.
// Player indices 0 and 2 form team A, 1 and 3 form team B.
const Series = (() => {
  const Game = typeof module === 'undefined' ? Match : require('./match.js')
  const format = 'TwinGambit/series/1'
  const decisions = ['resignation','agreement']

  return class Series {
    constructor(players) {
      if (!Array.isArray(players) || players.length !== 4 ||
          players.some(p => typeof p !== 'string' || !p.trim() || p.length > 16)) {
        throw new Error('Invalid roster')
      }
      this.players = players.map(p => p.trim())
      if (new Set(this.players.map(p => p.toLowerCase())).size !== 4) {
        throw new Error('Duplicate names')
      }
      this.games = [new Game()]
      this.decisions = [null]
    }

    get round() { return this.games.length - 1 }
    get current() { return this.games[this.round] }
    get complete() { return this.round === 3 && !!this.reason() }

    player(side,round = this.round) { return this.players[(side-round+4)%4] }
    team(side,round = this.round) { return (side+round)%2 }
    reason(round = this.round) { return this.games[round].end || this.decisions[round] }

    // In a mate or resignation the team whose turn it is loses.
    winner(round = this.round) {
      if (!['mate','resignation'].includes(this.reason(round))) return null
      return 1-this.team(this.games[round].current.turn,round)
    }

    get score() {
      const points = [0,0]
      for (let i=0; i<this.games.length; i++) {
        if (!this.reason(i)) continue
        const winner = this.winner(i)
        if (winner === null) {
          points[0] += .5
          points[1] += .5
        } else points[winner]++
      }
      return points
    }

    stats(i) {
      const game = this.games[i]
      const transfers = game.moves.filter((m,j) => game.states[j].board[m.to]).length
      const drops = game.moves.filter(m => m.drop).length
      const blocks = game.moves.flatMap((m,j) => game.blocksCheck(j) ? [j+1] : [])
      const winner = this.winner(i)
      const firstPoints = !this.reason(i) ? 0 : winner === null ? .5 : Number(winner === this.team(0,i))
      return {moves:game.moves.length,transfers,drops,blocks,firstPoints}
    }

    append(move) {
      if (this.reason()) throw new Error('Round finished')
      this.current.append(move)
    }

    decide(reason) {
      if (this.reason() || !decisions.includes(reason)) throw new Error('Invalid decision')
      this.decisions[this.round] = reason
    }

    next() {
      if (!this.reason() || this.complete) throw new Error('Cannot start a new round')
      this.games.push(new Game())
      this.decisions.push(null)
    }

    export() {
      const rounds = this.games.map((game,i) => ({
        game:JSON.parse(game.export()), decision:this.decisions[i]
      }))
      return JSON.stringify({format,players:this.players,rounds})
    }

    static restore(text) {
      const data = JSON.parse(text)
      if (data.format !== format || !Array.isArray(data.rounds) ||
          data.rounds.length < 1 || data.rounds.length > 4) throw new Error('Invalid series')
      const series = new Series(data.players)
      for (const [i,entry] of data.rounds.entries()) {
        if (i > 0) series.next()
        series.games[i] = Game.restore(JSON.stringify(entry.game))
        if (entry.decision !== null) series.decide(entry.decision)
      }
      return series
    }
  }
})()

if (typeof module !== 'undefined') module.exports = Series
