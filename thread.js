// What the picture frame can show besides the best ones in turns, and the line you choose it from (easel.js). It's the line of the menu, lying
// below the photo: this week in other years, the best, the years, and the trips of the year you're at. What you choose runs from its first photo
// to its last, and then it begins again
const { fits, odd, BAD } = await import(`./easel.js${new URL(import.meta.url).search}`)

// ---------- what there is to choose ----------

// This week is today and NEAR days before and after it, in other years. MOST: how many photos that can be, all years together
const NEAR = 3, MOST = 12, DAY = 864e5
// A year has the best of each of its trips. A trip with fewer than FEW of them has some others in it
const FEW = 4

const inTime = (a, b) => a.time - b.time, evenly = (l, n) => l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.floor((i + .5) * l.length / n)])
// Those with a star first (the one everybody sees), then others from all over
const some = (l, n, most = Infinity) => { const top = evenly(l.filter(f => f.p.top), most); return [...top, ...evenly(l.filter(f => !f.p.top), Math.max(0, n - top.length))].sort(inTime) }
// Of a moment only the photo in front, as on the page of its trip
const front = photos => photos.filter(f => !f.p.behind).sort(inTime)

// The newest year first, and each has as many places as another. Only photos whose day is certain
export function week(photos, today) {
  const years = new Map(), around = y => Date.UTC(y, today.getMonth(), today.getDate())
  for (const f of front(photos)) {
    if (f.p.guess || f.p.about) continue
    const day = Math.floor(f.time * 1000 / DAY) * DAY, own = new Date(day).getUTCFullYear(), y = [own, own + 1, own - 1].find(y => y < today.getFullYear() && Math.abs(day - around(y)) <= NEAR * DAY)
    if (y) years.set(y, [...years.get(y) ?? [], f])
  }
  const share = Math.max(2, Math.ceil(MOST / years.size))
  return [...years].sort((a, b) => b[0] - a[0]).flatMap(([, l]) => some(l, share, share))
}
// of: the year a trip belongs to
export const stops = (photos, trips, today) => [
  ...week(photos, today).length ? [{ key: "week", name: "This week" }] : [], { key: "best", name: "The best" },
  ...[...new Set(trips.map(t => t.year))].sort((a, b) => b - a).flatMap(y => [{ key: `${y}`, name: `${y}` }, ...trips.flatMap((t, i) => t.year === y ? [{ key: `t${i}`, name: t.short ?? t.title, of: `${y}` }] : [])]),
]
export function photosOf(key, photos, trips, today) {
  if (key === "week") return week(photos, today)
  const l = front(photos), of = i => l.filter(f => f.trip === i)
  return key[0] === "t" ? of(+key.slice(1)) : trips.flatMap((t, i) => t.year === +key ? some(of(i), FEW) : []).sort(inTime)
}

// ---------- around and around ----------

// In turns of one or two. One that doesn't fill the screen shares it with another from the same place and day, if there is one soon after it
export function inOrder(photos, upright) {
  const left = [...photos], turns = []
  while (left.length) {
    const a = left.shift(), k = fits(a, upright) ? -1 : left.slice(0, 16).findIndex(b => !fits(b, upright) && b.place === a.place && b.day === a.day && odd(a, b) <= BAD)
    turns.push(k < 0 ? [a] : [a, left.splice(k, 1)[0]])
  }
  return turns
}
// at(k): the turn that's k further on from where it began, or before that. After the last comes the first, and before the first the last.
// turned(k, upright): turned over, others share the screen. Gives where the one at k is now. lost: easel.js, rounds()
export function loop(photos, upright) {
  let l = inOrder(photos, upright)
  const at = k => l[(k % l.length + l.length) % l.length]
  return { at, lost: () => false, turned(k, upright) { const [a] = at(k); l = inOrder(photos, upright); return l.findIndex(t => t.includes(a)) } }
}

// ---------- the line ----------

// Its ring is as large beside its name as in the menu, a year's and a trip's. NEXT: how close two names may come. All in the line's own
// letters (style.css). WIDE: how wide each is to press at least, in pixels
const RING = { year: .76, trip: .5 }, NEXT = .7, WIDE = 44

// Where the names are. names: those that are out, each with how long it is (w). at: which of them has the mark
// W, H: the window. F: how large the photo's words are, and size: the line's letters. low: where the line is
// It's as long as most photos above it are wide (3:2, easel.js), and begins where their words do. If the names need more room, it grows on
// both sides. Where the window is too narrow for that it moves along (far), only as far as it takes to have the mark in sight, with a year's
// trips or with what's on either side, and nothing cut off beside them. to: how far, by hand
export function along(names, at, { W, H, F, size, low, far = 0, to }) {
  const last = names.length - 1, long = names.map(s => s.w * size), sum = long.reduce((n, w) => n + w), least = sum + size * NEXT * last
  const room = Math.min(W - 2 * Math.round(F), Math.max(least, 1.5 * (H - 2.45 * F) * low / H)), gap = (Math.max(room, least) - sum) / (last || 1)
  let end = 0; const x = long.map(w => (end += w + gap) - w - gap), edge = Math.max(0, F - gap)
  const trip = names.findLastIndex(s => s.of === names[at].key), a = trip < 0 ? Math.max(0, at - 1) : at, b = trip < 0 ? Math.min(last, at + 1) : trip
  far = Math.max(0, Math.min(end - gap - room, to ?? Math.min(Math.max(far, x[b] + long[b] - room - edge), x[a] + edge)))
  return { gap, far, x: x.map(v => (W - room) / 2 - far + v) }
}
// still: nothing moves there, for someone who doesn't want that
export function thread(still) {
  const el = (tag, o = {}, ...inside) => { const e = Object.assign(document.createElement(tag), o); e.append(...inside); return e }
  const line = el("nav", { className: "thread" }), cord = el("i", { className: "cord" }), pearl = el("i", { className: "pearl" })
  line.setAttribute("aria-label", "What it shows")
  let list = [], at = null, on = false, far = 0
  const me = () => list.find(s => s.key === at), out = () => { const { of, key } = me(); return list.filter(s => !s.of || s.of === (of ?? key)) }
  const letters = e => parseFloat(getComputedStyle(e).fontSize)

  // The trips come out of their year when you're there, as in the menu, and go back into it
  function lay(ms = 480, to) {
    const those = out(), here = me(), box = line.parentNode, size = letters(line), l = along(those, those.indexOf(here), { W: line.clientWidth, H: box.clientHeight, F: letters(box), size, low: line.offsetTop, far, to })
    far = l.far; those.forEach((s, k) => s.x = l.x[k]); for (const s of list) if (!those.includes(s)) s.x = list.find(o => o.key === s.of).x
    const big = s => (s.of ? RING.trip : RING.year) * size, mid = s => s.x + big(s) / 2
    line.style.setProperty("--ms", `${still ? 0 : ms}ms`); line.style.setProperty("--gap", `${l.gap}px`)
    for (const s of list) { s.e.style.transform = `translateX(${s.x}px)`; s.e.style.width = `${s.w * size + l.gap}px`; s.e.classList.toggle("in", !those.includes(s)); s.e.classList.toggle("on", s === here) }
    cord.style.transform = `translateX(${mid(those[0])}px) scaleX(${mid(those.at(-1)) - mid(those[0])})`
    pearl.style.transform = `translateX(${mid(here)}px) scale(${big(here) / size + .08})` // a little more than its ring, so nothing of that shows
  }
  // now: that's what's being shown from now on
  function mark(key, now) { at = key; lay(); if (now) for (const s of list) s.key === key ? s.e.setAttribute("aria-current", "true") : s.e.removeAttribute("aria-current") }
  return {
    line, lay, mark,
    get on() { return on }, get at() { return at },
    // stops: what's on it. key: what's being shown
    show(stops, key) {
      list = stops; at = key; on = true
      for (const s of list) { s.e = el("button", { type: "button", tabIndex: -1, className: s.of ? "" : "year" }, el("i", { className: "knot" }), el("b", {}, s.name)); if (s.key === key) s.e.setAttribute("aria-current", "true") }
      line.replaceChildren(cord, ...list.map(s => s.e), pearl)
      const size = letters(line); for (const s of list) s.w = Math.max(WIDE / size - NEXT, s.e.lastChild.getBoundingClientRect().width / size)
      lay(0); line.classList.add("on")
    },
    hide() { on = false; line.classList.remove("on") },
    // The mark goes on to the next one, or back
    step(d) { const l = out(), s = l[l.indexOf(me()) + d]; if (s) mark(s.key) },
    keyOf: e => list.find(s => s.e === e.closest?.("button"))?.key,
    focus() { me().e.focus({ preventScroll: true }) },
    // Pulled along, and let go of with a speed in pixels a millisecond. It glides on from there
    pull(dx) { lay(0, far - dx) },
    glide(v) { if (Math.abs(v) > .05) lay(600, far - v * 240) },
  }
}
