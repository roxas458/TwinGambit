// Board indices run from a14 (0) to n1 (195), including the missing corners.
const TwinGambit = (() => {
  const size = 14
  const files = 'abcdefghijklmn'
  const back = 'RNBQKBNR'
  const promotions = ['Q', 'R', 'B', 'N']
  const diagonal = [[1,1], [1,-1], [-1,1], [-1,-1]]
  const straight = [[1,0], [0,1], [-1,0], [0,-1]]
  const around = straight.concat(diagonal)
  const jumps = diagonal.flatMap(([x,y]) => [[2*x,y], [x,2*y]])
  const forward = [[0,-1], [1,0], [0,1], [-1,0]]
  const partner = side => (side + 2) % 4
  const allied = (a,b) => a % 2 === b % 2
  const name = i => files[i%size] + (size - Math.floor(i/size))
  const valid = (x,y) => x >= 0 && y >= 0 && x < size && y < size &&
    ((x >= 3 && x <= 10) || (y >= 3 && y <= 10))
  const squares = Array.from({length: size*size}, (_,i) => i)
    .filter(i => valid(i%size, Math.floor(i/size)))

  function step(i, [dx,dy]) {
    const x = i%size + dx
    const y = Math.floor(i/size) + dy
    return valid(x,y) ? y*size+x : -1
  }

  function home(side, column, row = 0) {
    let x = column + 3, y = 13 - row
    for (let n=0; n<side; n++) [x,y] = [13-y,x]
    return y*size+x
  }

  function rank(i, side) {
    const x = i%size, y = Math.floor(i/size)
    return [14-y, x+1, y+1, 14-x][side]
  }

  function initial() {
    const board = Array(size*size).fill(null)
    const reserves = [[],[],[],[]]
    for (let side=0; side<4; side++) {
      for (let c=0; c<8; c++) {
        board[home(side,c)] = {side, type:back[c], fresh:true}
        board[home(side,c,1)] = {side, type:'P', fresh:true}
      }
    }
    return {board, turn:0, reserves}
  }

  // Attacks ignore pins and include protected squares. Castling is never an attack.
  function* targets(board, from, attacks = false) {
    const {side,type,fresh} = board[from]
    if (type === 'P') {
      const [x,y] = forward[side]
      for (const sign of [-1,1]) {
        const to = step(from, [x+sign*y,y+sign*x])
        if (to >= 0 && (attacks || board[to])) yield to
      }
      const one = step(from, forward[side])
      if (attacks || one < 0 || board[one]) return
      yield one
      const two = step(one, forward[side])
      if (fresh && two >= 0 && !board[two]) yield two
      return
    }
    const dirs = {K:around, Q:around, B:diagonal, R:straight, N:jumps}[type]
    for (const dir of dirs) {
      for (let to=step(from,dir); to>=0; to=step(to,dir)) {
        yield to
        if (board[to] || type === 'K' || type === 'N') break
      }
    }
  }

  function inCheck(board, side) {
    const king = board.findIndex(p => p?.side === side && p.type === 'K')
    for (const i of squares) {
      if (!board[i] || allied(board[i].side,side)) continue
      for (const to of targets(board,i,true)) if (to === king) return true
    }
    return false
  }

  function movedBoard(board, side, move) {
    const next = board.slice()
    const {from,to,drop,promote,rook,rookTo} = move
    if (drop) next[to] = {side,type:drop}
    else {
      next[to] = promote ? {side,type:promote,promoted:true} : {...board[from],fresh:false}
      next[from] = null
      if (rook !== undefined) {
        next[rookTo] = {side,type:'R'}
        next[rook] = null
      }
    }
    return next
  }

  function* castles(board,side,from) {
    if (!board[from].fresh || inCheck(board,side)) return
    for (const column of [0,7]) {
      const rook = home(side,column)
      if (board[rook]?.side !== side || board[rook].type !== 'R' || !board[rook].fresh) continue
      const dir = column === 0 ? -1 : 1
      const rookTo = home(side,4+dir), to = home(side,4+2*dir)
      if (board[rookTo] || board[to] || (dir < 0 && board[home(side,1)])) continue
      if (!inCheck(movedBoard(board,side,{from,to:rookTo}),side)) yield {from,to,rook,rookTo}
    }
  }

  // A numeric source is a board square. A piece letter is a reserve drop.
  function* candidates({board,turn,reserves}, from) {
    if (typeof from === 'string') {
      if (!reserves[turn].includes(from)) return
      for (const to of squares) {
        if (board[to]) continue
        if (from === 'P' && (rank(to,turn) < 2 || rank(to,turn) >= 8)) continue
        yield {drop:from,to}
      }
      return
    }
    if (board[from]?.side !== turn) return
    const {type} = board[from]
    for (const to of targets(board,from)) {
      if (board[to] && (allied(board[to].side,turn) || board[to].type === 'K')) continue
      if (type === 'P' && rank(to,turn) === 8) {
        for (const promote of promotions) yield {from,to,promote}
      } else yield {from,to}
    }
    if (type === 'K') yield* castles(board,turn,from)
  }

  function* legal(state,source) {
    for (const move of candidates(state,source)) {
      const after = movedBoard(state.board,state.turn,move)
      if (!inCheck(after,state.turn)) yield move
    }
  }

  function result(state) {
    const sources = [...squares, ...new Set(state.reserves[state.turn])]
    for (const source of sources) if (!legal(state,source).next().done) return null
    return inCheck(state.board,state.turn) ? 'mate' : 'stalemate'
  }

  function advance(state, request) {
    const {board,turn} = state
    const source = request.drop ?? request.from
    if (request.drop !== undefined ? typeof source !== 'string' || request.from !== undefined
        : !Number.isInteger(source)) throw new Error('Invalid source')
    let move
    for (const candidate of legal(state,source)) {
      if (candidate.to === request.to && candidate.promote === request.promote) {
        move = candidate
        break
      }
    }
    if (!move) throw new Error('Illegal move')
    const reserves = state.reserves.map(r => r.slice())
    if (move.drop) reserves[turn].splice(reserves[turn].indexOf(move.drop),1)
    const captured = board[move.to]
    if (captured) reserves[partner(turn)].push(captured.promoted ? 'P' : captured.type)
    const next = {board:movedBoard(board,turn,move), reserves, turn:(turn+1)%4}
    return {move,next}
  }

  const play = (state,request) => advance(state,request).next
  return {squares, name, partner, initial, inCheck, legal, result, advance, play}
})()

if (typeof module !== 'undefined') module.exports = TwinGambit
