// Original 48-unit pieces. All four armies share the same silhouettes.
const Art = (() => {
  const palette = [
    ['#ffb3a5','#ff7268','#c13d4c'],
    ['#b2d8ff','#699fff','#395ab6'],
    ['#fff0a5','#ffcd57','#cb812c'],
    ['#b0f4d0','#4dd4a4','#198373']
  ]
  const base = '<path d="M11 36 Q13 33 16 33 H32 Q35 33 37 36 L39 40 Q40 43 37 43 H11 Q8 43 9 40 Z"/><path d="M11 39H37" opacity=".42" stroke-width="1.6"/>'
  const shapes = {
    P: '<path d="M18 22 A8.2 8.2 0 1 1 30 22 Q28 23 29 26 Q30 31 34 35 L36 40 Q37 42 34 42 H14 Q11 42 12 40 L14 35 Q18 31 19 26 Q20 23 18 22Z"/><path d="M17 25H31 M15 35H33"/><path stroke="white" opacity=".65" d="M20 15Q21 12 24 12"/>',
    R: '<path d="M12 35 Q17 30 16 19 L10 15 V6 H16 V11 H21 V6 H27 V11 H32 V6 H38 V15 L32 19 Q31 30 36 35 Z"/><path d="M16 19H32 M17 23H31"/>' + base,
    B: '<circle cx="24" cy="7" r="3.3"/><path d="M11 36 Q18 31 17 26 Q8 19 24 10 Q40 19 31 26 Q30 31 37 36 Z"/><path d="M29 15L23 22 M16 27H32"/>' + base,
    N: '<path d="M12 35 Q13 29 22 22 Q20 21 18 22 L12 26 Q9 27 7 24 L6 21 L15 11 L15 5 L21 8 L25 4 L26 9 Q39 12 37 35Z"/><path d="M26 10 Q35 16 32 29 M10 22 L11 21 M17 16 L19 15"/>' + base,
    Q: '<path d="M14 35 L8 13 L19 23 L24 9 L29 23 L40 13 L34 35Z"/><circle cx="8" cy="12" r="3.2"/><circle cx="24" cy="8" r="3.4"/><circle cx="40" cy="12" r="3.2"/><path d="M14 29H34"/>' + base,
    K: '<path d="M24 3V13M19 7H29" stroke-width="3.5"/><path d="M15 34 Q14 29 10 24 C4 14 14 10 20 16 Q21 12 24 12 Q27 12 28 16 C34 10 44 14 38 24 Q34 29 33 34Z"/><path d="M20 16L24 25L28 16 M15 29Q24 26 33 29"/>' + base
  }

  function definitions() {
    return '<svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs>' +
      palette.map(([light,mid,dark],side) => `
        <linearGradient id="army${side}" x1="20%" x2="65%" y1="0%" y2="100%">
          <stop stop-color="${light}"/><stop offset=".52" stop-color="${mid}"/>
          <stop offset="1" stop-color="${dark}"/>
        </linearGradient>`).join('') +
      Object.entries(shapes).map(([type,body]) => `<symbol id="piece${type}" viewBox="0 0 48 48">
        <g stroke="#191d2a" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.45">${body}</g>
      </symbol>`).join('') + '</defs></svg>'
  }
  function piece(side,type) {
    return `<svg class="piece" aria-hidden="true" fill="url(#army${side})"><use href="#piece${type}"/></svg>`
  }

  const paths = {
    plus:'M12 5v14M5 12h14',
    undo:'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
    book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    sound:'M11 4 5 9H2v6h3l6 5ZM15 8q4 4 0 8M18 5q7 7 0 14',
    muted:'M11 4 5 9H2v6h3l6 5ZM16 9l6 6m0-6-6 6',
    expand:'M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6',
    shrink:'M3 9h6V3m12 6h-6V3m-6 18v-6H3m12 6v-6h6',
    history:'M3 11a9 9 0 1 1 2 7M3 5v6h6M12 7v5l3 2',
    team:'M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m2 3a5 5 0 0 1 4 5v1',
    close:'M6 6l12 12M6 18 18 6',
    arrow:'M4 12h16m-6-6 6 6-6 6'
  }
  function icon(id) {
    return `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`
  }
  return {piece, icon, definitions}
})()
