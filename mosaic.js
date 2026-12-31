// One layout for All (wall.js) and the picture frame (easel.js). All needs it before its first paint.
// In blocks exactly as wide as the page, with no photo cropped: the starred ones large, and what was taken around them small beside
// them. It goes through every way to cut the list into blocks, and keeps the best.
// A block is a tree: { row: [...] }, { col: [...] } or a photo { r, top, i }. The width of any of them is a × its height + b
window.Mosaic = (() => {
  // On a phone, a tablet, a computer and a large screen. star, rest: how large a photo should be (the root of its area), as a part of
  // the width. alone: the same without any starred ones. least: no side gets smaller. across, most: how many in a row, and in a block
  const DENSE = [
    { gap: 2, star: .38, rest: .19, least: 34, high: 220, across: 6, most: 10 },
    { gap: 3, star: .27, rest: .13, least: 40, high: 260, across: 10, most: 14 },
    { gap: 3, star: .18, rest: .088, least: 44, high: 300, across: 16, most: 20 },
    { gap: 3, star: .135, rest: .066, least: 50, high: 360, across: 20, most: 26 },
  ], SPACED = [
    { side: 16, gap: 16, above: 20, below: 80, narrow: true, star: .95, rest: .46, alone: .95, least: 90, high: 700, across: 3, most: 5, lone: 0, block: .05 },
    { side: 32, gap: 24, above: 28, below: 90, star: .56, rest: .27, alone: .42, across: 7, most: 8 },
    { side: 64, gap: 40, above: 44, below: 120, star: .46, rest: .2, alone: .28, across: 9, most: 9 },
    { side: 64, gap: 40, above: 44, below: 120, star: .38, rest: .165, alone: .21, across: 10, most: 10 },
  ]
  // For a window this large. led: there are starred ones. W: how wide the wall is
  const look = (dense, width, height, led) => {
    const o = (dense ? DENSE : SPACED)[width < 560 ? 0 : width < 1000 ? 1 : width < 2000 ? 2 : 3], { side = 0 } = o, W = width - 2 * side
    return { side, above: 0, below: 0, W, high: Math.max(Math.min(560, W * .4), height - 150), least: 60, lone: 80, block: .06, first: 1.5, ...dense && { double: true, fat: 2 }, ...o, ...!led && o.alone && { rest: o.alone } }
  }

  const affine = (t, gap) => {
    if (t.r) return t.f = [t.r, 0]
    if (t.row) { let a = 0, b = (t.row.length - 1) * gap; for (const c of t.row) { const f = affine(c, gap); a += f[0]; b += f[1] } return t.f = [a, b] }
    let s = 0, q = 0
    for (const c of t.col) { const f = affine(c, gap); s += 1 / f[0]; q += f[1] / f[0] }
    return t.f = [1 / s, (q - (t.col.length - 1) * gap) / s]
  }
  const place = (t, x, y, w, h, gap, out) => {
    if (t.r) out.push({ i: t.i, top: t.top, x, y, w, h })
    else if (t.row) for (const c of t.row) { const k = c.f[0] * h + c.f[1]; place(c, x, y, k, h, gap, out); x += k + gap }
    else for (const c of t.col) { const k = (w - c.f[1]) / c.f[0]; place(c, x, y, w, k, gap, out); y += k + gap }
    return out
  }
  // Every way to break some photos into rows
  const cuts = (n, rows, most) => { if (!n) return [[]]; if (!rows) return []; const out = []; for (let k = 1; k <= Math.min(n, most); k++) for (const rest of cuts(n - k, rows - 1, most)) out.push([k, ...rest]); return out }
  const known = new Map(), ways = (...a) => known.get(a.join()) ?? known.set(a.join(), cuts(...a)).get(a.join())
  const rows = (list, cut) => { let i = 0; return cut.map(k => k > 1 ? { row: list.slice(i, i += k) } : list[i++]) }
  const stack = (list, cut) => { const l = rows(list, cut); return l.length > 1 ? { col: l } : l[0] }

  // The blocks these photos could make. true: it can also stand the other way round, with what's beside the large one first
  function* blocks(list, o) {
    const n = list.length, tops = list.filter(p => p.top), rest = list.filter(p => !p.top)
    if (n === 1) return yield [list[0]]
    if (n <= o.across) yield [{ row: list }]
    if (o.double) { // dense: starred ones as high as two rows, and what's between them in those two, all in their order
      if (!tops.length || n < 4) return
      const runs = []
      for (const p of list) if (p.top || !runs.length || runs.at(-1).top) runs.push(p.top ? p : [p]); else runs.at(-1).push(p)
      if (runs.length > 1) for (const half of [Math.ceil, Math.floor]) yield [{ row: runs.map(r => r.top ? r : r.length < 2 ? r[0] : stack(r, [half(r.length / 2), r.length - half(r.length / 2)])) }]
      return
    }
    if (o.narrow) { // a phone: starred ones as wide as it is, and what was taken around them in one row
      if (!tops.length || tops.length > 2 || rest.length < 2 || rest.length > o.across) return
      const low = { row: rest }, [a, b] = tops, first = !list[0].top
      if (!b) { yield [{ col: [a, low] }]; if (first) yield [{ col: [low, a] }] }
      else { yield [{ col: [a, low, b] }]; yield [{ col: [a, b, low] }]; if (first) yield [{ col: [low, a, b] }] }
      return
    }
    if (!tops.length || n < 3) return
    if (tops.length === 1) for (const cut of ways(rest.length, 4, 3)) yield [{ row: [tops[0], stack(rest, cut)] }, true]
    if (tops.length === 2 && rest.length) {
      const [a, b] = tops
      for (const [big, second] of [[a, b], [b, a]]) for (const cut of ways(rest.length, 2, 3)) yield [{ row: [big, { col: [second, ...rows(rest, cut)] }] }, true]
      for (const cut of ways(rest.length, 4, 2)) yield [{ row: [a, b, stack(rest, cut)] }, true]
    }
    if (tops.length === 3) for (const big of tops) {
      const two = tops.filter(p => p !== big), low = rest.length ? rows(rest, [rest.length]) : []
      yield [{ row: [big, { col: [...two, ...low] }] }, true]
      if (low.length) yield [{ row: [big, { col: [{ row: two }, ...low] }] }, true]
    }
  }
  // How far a block is from what it should be
  function judge(t, W, o) {
    const [a, b] = affine(t, o.gap)
    let h = (W - b) / a, w = W, cost = 0
    if (h <= 0) return null
    const most = t.r && !t.top && !o.narrow ? o.high * .72 : o.high
    if (t.r && h > most) { h = most; w = h * t.r; cost += t.top ? o.lone : o.lone * 1.6 }
    const all = place(t, 0, 0, w, h, o.gap, [])
    if (!t.r && all.some(p => p.w < o.least || p.h < o.least)) return null
    let star = Infinity, plain = 0
    for (const p of all) {
      const s = Math.sqrt(p.w * p.h) / W, d = Math.log(s / (p.top ? o.star : o.rest))
      if (p.top) star = Math.min(star, s); else plain = Math.max(plain, s)
      cost += (p.top ? d < 0 ? 4 : o.fat ?? .5 : d < 0 ? 1.6 : 1.1) * d * d
      if (p.h > o.high * 1.01) cost += 1 + 8 * Math.log(p.h / o.high)
    }
    // The starred ones are clearly the large ones, and all of it can be seen at once
    if (star < Infinity && plain && star / plain < 1.7) cost += 4 * Math.log(1.7 / (star / plain)) ** 2
    if (h > o.high * 1.01 && !o.narrow) cost += .3 + 6 * Math.log(h / o.high)
    // Frames of the same moment belong next to each other
    for (const p of all) if (o.twins?.has(p.i)) { const q = all.find(q => q.i === p.i + 1); if (!q || Math.abs(q.y - p.y) > .5 || Math.abs(q.h - p.h) > .5) cost += .3 }
    return { t, w, h, cost }
  }
  // photos: [{ r: width / height, top: starred }]. Gives back where each is, and the blocks: { y, h, from, n }, by the number of a photo
  function layout(photos, W, o) {
    const n = photos.length, led = photos.some(p => p.top), best = Array.from({ length: n + 1 }, () => [null, null, null])
    // The best way to get to each photo, by the side the last large one was on. They like to take turns
    best[0][0] = { cost: 0 }
    for (let i = 0; i < n; i++) for (let k = 1; k <= Math.min(o.most, n - i); k++) {
      const part = photos.slice(i, i + k).map((p, j) => ({ r: p.r, top: p.top, i: i + j })), tops = part.filter(p => p.top).length, fit = [null, null]
      if (tops > (o.double ? 6 : 3)) break
      for (const [t, turns = false] of blocks(part, o)) { const v = judge(t, W, o); if (v && !(fit[+turns]?.cost <= v.cost)) fit[+turns] = v }
      const more = o.block + (!i && led && !tops ? o.first : 0) // it starts with a large one
      for (const side of [0, 1, 2]) for (const was of [0, 1, 2]) {
        const v = fit[+!!side], from = best[i][was], to = side || was
        if (!v || !from) continue
        const cost = from.cost + v.cost + more + (side && side === was ? .5 : 0)
        if (!(best[i + k][to]?.cost <= cost)) best[i + k][to] = { cost, from: i, was, side, v }
      }
    }
    const way = []
    for (let j = n, s = [0, 1, 2].filter(s => best[n][s]).sort((a, b) => best[n][a].cost - best[n][b].cost)[0]; j;) { const b = best[j][s]; way.unshift({ ...b, n: j - b.from }); j = b.from; s = b.was }
    const at = [], made = []
    let y = 0
    for (const { v: { t, w, h }, side, from, n } of way) {
      for (const p of place(side === 2 ? { row: [t.row.at(-1), ...t.row.slice(0, -1)] } : t, 0, y, w, h, o.gap, [])) at[p.i] = p
      made.push({ y, h, from, n }); y += h + o.gap
    }
    return { at, blocks: made, height: Math.max(0, y - o.gap) }
  }
  // One after the other, look-alikes are frames of the same moment: within a minute and a half, and the same way up. t: when, in seconds
  const twins = photos => new Set(photos.flatMap((p, i) => { const q = photos[i + 1]; return q && Math.abs(p.r - q.r) < .1 && Math.abs(p.t - q.t) <= 90 ? [i] : [] }))
  return { look, layout, twins }
})()
