// The picture frame. Left alone for five seconds, the front page goes dark softly and becomes one: its best photos take turns by themselves,
// each as large as it can be and never cropped, with where and when below it. The arrow keys, or a finger, bring the next one and the one
// before, and ↓ or a tap a line with whatever else it can show (thread.js). splash.js starts it, and only then is this file loaded.
//   await easel({ alone, hear, rest, wake })   until it's over. Fails if the photos can't be loaded
//   alone()          whether still nobody's there, now that the first photo has come
//   hear(f)          from now on f is told about everything someone does. null: that's over
//   rest(), wake()   the page below is out of sight, so it needn't draw. And now it's in sight again
const BUILD = new URL(import.meta.url).search
// How long each one stays, and how long it takes to change, to get dark and to get back. The pointer and the way to All go when the pointer
// has rested for as long as SHOWN. Resting on that way they stay, and the photo with them, but not for longer than HELD
// STEP: how large the photo still is when it has stepped back. BAR: how high the bar is at the top of All
const STEP = .84, BAR = 56
const STAY = 15000, CHANGE = 2600, DUSK = 2400, DAWN = 600, SHOWN = 2000, HELD = 60000
// When somebody asks for another one: how long it takes to change, and how soon after that person has gone the next one may come by itself.
// The line goes when nobody has touched it for as long as REST
const QUICK = 700, AFTER = 4000, REST = 6000

// ---------- which ones, and what comes after what ----------

// Those with a star. When there are only a few of them, all there are
export const best = photos => { const l = photos.filter(p => p.top); return l.length < 20 ? photos : l }
// What counts about a photo here. p: as it is in the list of photos. place, day: as they're written below it
export const facts = (p, place, day) => ({ p, place, day, trip: p.t, ratio: p.w / p.h, pos: p.pos, time: Date.parse(`${p.at.replace(" ", "T")}Z`) / 1000, light: p.c.match(/\w\w/g).reduce((n, x, k) => n + parseInt(x, 16) * [.3, .59, .11][k], 0) / 255 })

const shuffled = (l, random) => l.map(x => [random(), x]).sort((a, b) => a[0] - b[0]).map(x => x[1])
// Whether a photo fills this screen best by itself. An upright one on a screen that's across shares it with another, and the other way around
export const fits = (p, upright) => upright ? p.ratio < 1.05 : p.ratio > .95
// How different two photos look (space.js puts those that are alike near each other). 5 is the same scene again, 30 any two.
// Within two minutes at one place it's the same scene too, even if someone has moved
const far = (a, b) => a.place === b.place && Math.abs(a.time - b.time) < 120 ? 0 : a.pos && b.pos ? Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1], a.pos[2] - b.pos[2]) : 20
// How badly two go together: best from the same place, about as bright, and not nearly the same photo twice. BAD: rather one alone
export const odd = (a, b) => (a.place !== b.place ? a.trip === b.trip ? 3 : 4.5 : a.day === b.day ? 0 : 1) + Math.abs(a.light - b.light) * 14 + Math.abs(a.ratio - b.ratio) * 6 + Math.max(0, 1 - far(a, b) / 8) * 14, BAD = 7.7
// Of two, the newer one comes first, as everywhere
const newest = (a, b) => b.time - a.time
function pairs(l, random) {
  const left = shuffled(l, random), out = []
  while (left.length > 1) out.push(left.splice(0, 2))
  // Any two pairs trade partners, as long as both together are better off. A bad pair counts more than a few that aren't quite right
  const cost = ([a, b]) => odd(a, b) ** 2, n = out.length
  for (let k = 0; k < Math.min(n * n * 6, 3e4) && n > 1; k++) {
    const x = Math.floor(random() * n), y = Math.floor(random() * n); if (x === y) continue
    const [a, b] = out[x], [c, d] = random() < .5 ? out[y] : [out[y][1], out[y][0]]; if (cost([a, c]) + cost([b, d]) < cost([a, b]) + cost([c, d])) { out[x] = [a, c]; out[y] = [b, d] }
  }
  return [...out.flatMap(p => odd(...p) > BAD ? p.map(a => [a]) : [p.sort(newest)]), ...left.map(a => [a])]
}
// How much one turn is like another: the same photo again, the same place, the same trip, or it looks alike
const like = (x, y) => { let m = 0; for (const a of x) for (const b of y) m = Math.max(m, (a === b ? 40 : a.place === b.place ? 5 : a.trip === b.trip ? 1 : 0) + Math.max(0, 1 - far(a, b) / 15) * 5); return m }
const light = x => x.reduce((n, p) => n + p.light, 0) / x.length, REACH = 12 // turns, so what's alike is minutes apart

// The first turn: any of them, with the one that goes with it best if it needs one
export function first(photos, { upright, random = Math.random }) {
  const a = photos[Math.floor(random() * photos.length)], others = fits(a, upright) ? [] : photos.filter(p => p !== a && !fits(p, upright))
  const b = others.length && others.reduce((m, p) => odd(a, p) < odd(a, m) ? p : m)
  return b && odd(a, b) <= BAD ? [a, b].sort(newest) : [a]
}
// All of them once, in turns of one or two. before: the last turns there were
export function round(photos, { upright, before = [], random = Math.random }) {
  const kinds = [photos.filter(p => fits(p, upright)).map(p => [p]), pairs(photos.filter(p => !fits(p, upright)), random)].map(l => shuffled(l, random)), two = kinds[1].length, n = kinds[0].length + two
  // Those that share the screen are spread evenly among the others
  const plan = Array.from({ length: n }, (_, k) => Math.floor((k + 1) * two / n) - Math.floor(k * two / n)), past = before.slice(-REACH), held = past.length
  // Then any two of a kind change places, as long as that makes neighbours less alike, and the way from dark to bright shorter
  const l = [...past, ...plan.map(k => kinds[k].shift())], size = l.length, id = l.map((_, k) => k), lit = l.map(light), known = new Float32Array(size * size).fill(-1)
  const same = (a, b) => { const k = a * size + b; return known[k] < 0 ? known[k] = known[b * size + a] = like(l[a], l[b]) : known[k] }
  const at = k => { const a = id[k]; let c = 0; for (let o = Math.max(0, k - REACH); o <= k + REACH && o < size; o++) if (o !== k) { const b = id[o], g = Math.abs(o - k); c += same(a, b) / g; if (g === 1) c += 14 * (lit[a] - lit[b]) ** 2 } return c }
  for (let k = 0; k < n * 150; k++) {
    const a = held + Math.floor(random() * n), b = held + Math.floor(random() * n); if (a === b || plan[a - held] !== plan[b - held]) continue
    const was = at(a) + at(b); [id[a], id[b]] = [id[b], id[a]]; if (at(a) + at(b) > was) [id[a], id[b]] = [id[b], id[a]]
  }
  return id.slice(held).map(k => l[k])
}
// All of them round after round, as a row that has no end on either side. at(k): the turn that's k further on from the first, or before it.
// Whatever has been at k stays there, so you can always go back. What comes before the first is from the end of what's planned
// lost(k): that one can't be loaded. Its photos have another try at the end of the round, and what comes after it moves up
// turned(k, upright): turned over, other photos share the screen, from the one after k on. Gives where the one at k is now
export function rounds(photos, { upright, random = Math.random }) {
  const ahead = [first(photos, { upright, random })], behind = [], again = new Set()
  let left = shuffled(photos.filter(p => !ahead[0].includes(p)), random), plan = []
  function planned() {
    if (plan.length) return plan
    if (!left.length) { left = shuffled(photos, random); again.clear() }
    return plan = round(left.splice(0, 180), { upright, before: ahead, random }) // never more at once, so it doesn't take long
  }
  return {
    at(k) {
      while (k >= ahead.length) ahead.push(planned().shift())
      while (-k > behind.length) behind.push(planned().pop())
      return k < 0 ? behind[-k - 1] : ahead[k]
    },
    lost(k) {
      if (k < 1) return false
      for (const p of ahead.splice(k, 1).flat()) if (!again.has(p)) { again.add(p); left.push(p) }
      return true
    },
    turned(k, now) {
      if (now !== upright) { upright = now; left.unshift(...ahead.splice(Math.max(0, k) + 1).flat(), ...plan.flat()); plan = [] }
      return k
    },
  }
}

// ---------- where they are on the screen ----------

// F: how large the words are. They stand below their photo at its left, on one line if there's room for that, and on two if there isn't.
// Two photos from the same place and day have them once. How long they are is in each photo's wide, measured in F: { line, name, stop, day, way }
// hover: there may be a mouse. With one, each photo also has its way to All, right behind its words. Then each of two on top of each other
// needs a line of its own. Of two side by side, the left one can be too narrow for all that. There the way takes the place of the day
// (tight 1), or of the trip as well (2), or of everything (3)
export function seats(turn, W, H, F, hover = false) {
  const upright = H > W
  if (turn.length > 1 && turn.every(p => fits(p, upright))) turn = turn.slice(0, 1) // they shared a screen until it was turned
  const two = turn.length > 1, [a, b] = turn, stacked = two && upright, one = !two || a.place === b.place && a.day === b.day && !(stacked && hover), gap = Math.round(F * .6), edge = Math.round(F)
  function set(lines) {
    const foot = Math.round(F * (1.05 + 1.4 * lines)), at = []
    if (stacked) {
      const between = one ? gap : foot + gap, w = Math.round(Math.min(W, (H - foot - between) / (1 / a.ratio + 1 / b.ratio))), hs = turn.map(p => Math.round(w / p.ratio)), x = Math.round((W - w) / 2)
      let y = Math.round((H - hs[0] - hs[1] - between - foot) / 2); for (const h of hs) { at.push({ x, y, w, h }); y += h + between }
    } else {
      const between = two ? gap : 0, h = Math.round(Math.min(H - foot, (W - between) / turn.reduce((n, p) => n + p.ratio, 0))), ws = turn.map(p => Math.round(h * p.ratio))
      let x = Math.round((W - ws.reduce((n, w) => n + w) - between) / 2); const y = Math.round((H - h - foot) / 2); for (const w of ws) { at.push({ x, y, w, h }); x += w + gap }
    }
    const under = r => ({ x: Math.max(r.x, edge), y: r.y + r.h + Math.round(F * .5) }), says = turn.map((p, k) => {
      if (one && k !== (stacked ? 1 : 0)) return null
      const u = under(at[k]), room = (two && !stacked && !one && !k ? at[0].x + at[0].w : W - edge) - u.x
      return { ...u, room, whole: p.wide.line * F <= room, brief: lines > 1 && p.wide.name * F > room }
    })
    const ways = turn.map(({ wide }, k) => {
      if (one && stacked && !k) return null
      // It ends where its photo does, in the line of its words
      const { x, y } = under(at[k]), said = says[k], right = two && !stacked && !k ? Math.round(at[1].x - (one ? gap : 1.4 * F)) : Math.min(at[k].x + at[k].w, W - edge), room = right - x
      const ends = [...lines > 1 ? [wide.day] : [wide.line, wide.name, wide.stop], -1.4], tight = said ? ends.findIndex((v, i) => i === ends.length - 1 || (v + 1.4 + wide.way) * F <= room) : ends.length - 1
      return { x: Math.round(right - wide.way * F), y: Math.round(y + (lines - 1) * 1.4 * F), tight }
    })
    return { at, says, ways, lines, whole: says.every(s => !s || s.whole), aim: (x, y) => +(two && (stacked ? y >= at[1].y - gap / 2 : x >= at[1].x - gap / 2)) }
  }
  const s = set(1)
  return s.whole ? s : set(2)
}

// A tile on All, and a window onto the wall. Mapping the photo you've grabbed back to its place gives us
// the scale and origin of the whole wall. Keep an edge within reach, even on a wall smaller than the screen.
export function windowOn(tile, r, W, H, wide, high) {
  const z = r.w / tile.w, start = [r.x - tile.x * z, r.y - tile.y * z]
  const bound = (v, length, screen, from) => {
    const rest = screen - length * z, edge = Math.max(screen / 5, rest / 2)
    return Math.min(Math.max(from, edge), Math.max(Math.min(from, rest - edge), v))
  }
  let x = start[0], y = start[1]
  return { z, move(dx, dy) {
    x = bound(x + dx, wide, W, start[0]); y = bound(y + dy, high, H, start[1])
    // Only the photos in sight and a little way beyond it need files or places in the page.
    return { x, y, left: (-.25 * W - x) / z, right: (1.25 * W - x) / z, top: (-.25 * H - y) / z, bottom: (1.25 * H - y) / z }
  } }
}

// ---------- after dark ----------

// About when the sun is down, from the date and the clock alone. Half an hour more or less doesn't matter here
export function dark(d = new Date()) {
  const zone = m => -new Date(d.getFullYear(), m, 1).getTimezoneOffset() / 60, noon = 12.2 - d.getTimezoneOffset() / 60 - Math.min(zone(0), zone(6)), day = (d - new Date(d.getFullYear(), 0, 1)) / 864e5
  return Math.abs(d.getHours() + d.getMinutes() / 60 - noon) > 6.1 + (zone(0) > zone(6) ? -1 : 1) * 1.4 * Math.sin((day - 80) / 365.25 * 2 * Math.PI)
}

// ---------- the frame ----------

export async function easel({ alone, hear, rest, wake }) {
  const [{ alone: full }, { thread, stops, photosOf, loop }] = await Promise.all(["full", "thread"].map(f => import(`./${f}.js${BUILD}`))), root = document.documentElement, el = (tag, o = {}, ...inside) => { const e = Object.assign(document.createElement(tag), o); e.append(...inside); return e }
  // The photos of this site, each once it's needed
  const known = new Map(), about = p => known.get(p) ?? (known.set(p, facts(p, Pic.where(p), Pic.when(p).split(",")[0])), known.get(p)), every = () => SITE.photos.map(about)
  const box = el("div", { className: "easel" }), off = new AbortController()
  const tall = () => innerHeight > innerWidth, hovers = matchMedia("(any-hover:hover)"), fade = (e, to, ms, delay = 0) => e.animate({ opacity: to ? [0, 1] : [1, 0] }, { duration: ms, delay, easing: "ease-in-out", fill: "both" })
  const scene = box.appendChild(el("div", { className: "scene" })) // all of it: the photos, their words and the wall around them
  const line = thread(root.classList.contains("still")); box.append(line.line) // whatever else it can show, below the photo
  // The × of an opened photo (site.js). It's there whenever something else is besides the photo, and does what a click on that does: all of it goes.
  // A second tap that comes with the first is one with it, and pressing it takes nothing away from where the keyboard is
  const closer = box.appendChild(el("button", { className: "x", type: "button", tabIndex: -1, title: "Close (Esc)", innerHTML: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>`, onmousedown: e => e.preventDefault(), onclick: e => { e.stopPropagation(); if (performance.now() - called > 350) end() } })); closer.setAttribute("aria-label", "Close the picture frame")
  // over: someone's back. deep: the page can't be seen any more
  let now, over = false, deep = false, done
  const pause = ms => new Promise(ok => setTimeout(ok, ms))

  // ---------- one turn: a photo or two, and the words below ----------

  function make(turn) {
    const t = { turn, imgs: [], got: [], pics: el("div", { className: "pics" }), below: el("div", { className: "below" }) }
    t.says = turn.map(({ p, place, day }) => { const stop = Pic.place(p); return el("p", {}, el("b", {}, stop, el("i", {}, place.slice(stop.length))), el("span", {}, day)) })
    t.ways = turn.map((p, k) => way(p, e => go(e, t, k)))
    for (const e of [t.pics, ...t.says]) e.setAttribute("aria-hidden", "true") // nothing of this is read out. What's on the page below it still is
    t.below.append(...t.says, ...t.ways); t.pics.style.opacity = t.below.style.opacity = 0
    box.append(t.below) // not where it might have stepped back: that would make them shorter
    const F = parseFloat(getComputedStyle(box).fontSize), words = document.createRange(), w = e => { words.selectNodeContents(e); return words.getBoundingClientRect().width / F }
    turn.forEach((p, k) => { const [name, trip, day] = t.says[k].querySelectorAll("b,i,span"); p.wide ??= { line: w(t.says[k]), name: w(name), stop: w(name) - w(trip), day: w(day), way: w(t.ways[k]) } })
    scene.append(t.below)
    // One that hasn't come in a minute and a half counts as one that won't
    t.ready = Promise.race([put(t), new Promise((_, no) => setTimeout(no, 9e4))]); t.ready.catch(() => {})
    return t
  }
  // Puts everything in its place, for the window as it is
  function put(t) {
    const W = innerWidth, H = innerHeight, F = Math.max(15, Math.max(W, H) * .0142), s = t.s = seats(t.turn, W, H, F, hovers.matches)
    const spot = (e, r) => { e.style.display = r ? "" : "none"; if (r) { e.style.left = `${r.x}px`; e.style.top = `${r.y}px` } }
    box.style.fontSize = `${F}px`
    t.says.forEach((e, k) => { const r = s.says[k]; spot(e, r); if (r) { e.style.maxWidth = `${r.room}px`; e.className = [s.lines > 1 && "two", r.brief && "brief", `tight${s.ways[k]?.tight}`].filter(Boolean).join(" ") } })
    t.ways.forEach((e, k) => spot(e, s.ways[k]))
    if (t.around) { for (const e of t.around) e.remove(); t.around = null; t.spot = null }
    t.imgs.forEach((m, k) => hang(m, s.at[k]))
    return Promise.all(s.at.map((r, k) => bring(t, k, r)))
  }
  const hang = (m, r) => m.style.cssText = r ? `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px` : "display:none"
  // Each comes in the smallest copy that has a dot for every one of the screen's. The app also has the originals, for a screen that shows more
  // than the largest copy has, as long as the computer they're on answers (app/ui/unreached.js). When the window grows, a larger one takes the place of
  // the one that's there, once it has come
  async function bring(t, k, r) {
    const { p } = t.turn[k], need = r.w * devicePixelRatio / p.w / 1.02, size = Pic.copy(need * Math.max(p.w, p.h))
    const src = need > 1 && window.VIEW && !("unreached" in root.dataset) ? `${ORIGINALS}${p.id}.jpg` : Pic.src(p, size), got = t.got[k]
    const get = async src => { const m = el("img", { alt: "", draggable: false, src }), there = new AbortController(); try { await Promise.race([m.decode(), new Promise((_, no) => addEventListener("unreached", no, { signal: there.signal }))]) } finally { there.abort() } return el("div", {}, m) }
    if (got?.need >= need || got?.src === src) return
    const mine = t.got[k] = { need, src }, m = await get(src).catch(e => { if (src === Pic.src(p, size)) throw e; return get(Pic.src(p, "l")) })
    if (mine !== t.got[k] && t.imgs[k]) return // the window has changed once more
    hang(m, t.s.at[k]); t.imgs[k] ? t.imgs[k].replaceWith(m) : t.pics.append(m); t.imgs[k] = m
  }

  // stage: what's on the screen. That's one turn, and while it changes also what was there before. All of it adds up to exactly one all the
  // way (plus-lighter, style.css), so nothing in between is darker than the rest, even if you don't wait for one to be all there. The words
  // don't overlap: the old ones go first, the new ones come last
  const stage = new Set()
  let changes = 0
  async function show(t, ms = CHANGE) {
    const mine = ++changes
    now = t; put(t).catch(() => {}); dim(t); light(-1); awake(); later()
    enter(t); for (const o of stage) { turnTo(o.pics, o === t ? 1 : 0, ms); turnTo(o.below, o === t ? 1 : 0, ms * .4, o === t ? ms * .6 : 0) }
    await pause(ms + 50); if (mine === changes) for (const o of stage) if (o !== t) leave(o)
  }
  const enter = t => { slide(t, 0); if (!stage.has(t)) { stage.add(t); scene.append(t.pics, t.below) } }
  function leave(t) { stage.delete(t); for (const e of [t.pics, t.below, ...t.around ?? []]) { e.style.opacity = 0; e.remove() } t.around = t.spot = null }
  // From as much of it as there is now
  function turnTo(e, to, ms, delay = 0) {
    const from = getComputedStyle(e).opacity
    for (const a of e.getAnimations()) a.cancel()
    e.style.opacity = to
    if (ms && +from !== to) e.animate({ opacity: [from, to] }, { duration: ms, delay, easing: "ease-in-out", fill: "backwards" })
  }
  const dim = t => { for (const e of [t.pics, t.below, line.line, closer]) e.classList.toggle("night", dark()) }

  // ---------- turn after turn ----------

  // reel: what comes one after the other, forwards and backwards. The best ones without an end (rounds), or what you've chosen, around and
  // around (thread.js). here: where in there it is. goal: where you've asked it to go. made: turns that are ready, or on their way
  let upright = tall(), here = 0, goal = 0, timer, since = 0
  const bests = { reel: rounds(best(SITE.photos).map(about), { upright }), here }, made = new Map()
  let reel = bests.reel, chosen = "best", day, calls = 0, came = 0, hands = false
  // From now on it runs through this, from the beginning. The best ones go on where they were
  function run(key) {
    day = new Date().toDateString(); const l = key === "best" ? [] : photosOf(key, every(), SITE.trips, new Date())
    if (chosen === "best") bests.here = here
    chosen = l.length ? key : "best"; reel = l.length ? loop(l, upright) : bests.reel; here = goal = l.length ? -1 : reel.turned(bests.here, upright)
  }
  const today = () => { if (chosen === "week" && day !== new Date().toDateString()) run("week") } // it's another week every day
  const turnAt = k => { const turn = reel.at(k); if (!made.has(turn)) made.set(turn, make(turn)); return made.get(turn) }
  const drop = t => { made.delete(t.turn); if (!stage.has(t)) t.below.remove() }
  // The next one is ready before its time. Once somebody has been here, so is the one before
  function nearby() {
    const l = [here + 1, goal, ...hands ? [here - 1] : []].map(turnAt)
    for (const t of made.values()) if (t !== now && !l.includes(t)) drop(t)
  }
  // To the next one (1), or the one before (-1). Presses that come quickly add up, and on the way there whatever has come in shows. If that
  // takes a moment, you see that it's coming (.waiting, style.css). One that can't be loaded is passed over, and each time that happens the
  // wait is longer. The next press then counts from what's on the screen
  async function step(d, ms = QUICK) {
    const mine = ++calls, from = reel, own = ms === CHANGE, stale = () => over || from !== reel || came > mine
    let k = own ? here + d : goal += d, t
    clearTimeout(timer); if (!own) box.classList.add("waiting")
    for (let wait = 0; ; wait = Math.min(wait * 2 || 2000, 3e5)) {
      t = turnAt(k); if (wait && mine === calls) { goal = here; box.classList.remove("waiting") }
      try { await t.ready; for (const m of t.imgs) await m?.firstChild.decode().catch(() => {}); break } catch { } // by now the browser may have let go of it
      if (stale()) return
      drop(t); if (d < 0 || !reel.lost(k)) k += d
      await pause(wait)
      if (stale()) return
    }
    if (stale()) return
    if (own && someone()) return later(200)
    came = mine; here = k; if (mine === calls) { goal = k; box.classList.remove("waiting") }
    if (t.turn.length === now.s.at.length && t.turn.every(p => now.turn.includes(p))) return later() // the only one there is
    const done = show(t, stage.size > 1 ? Math.min(ms, 350) : ms)
    if (!hands) await done
    if (!over && from === reel) nearby()
  }
  // By itself it goes on once this one has been there for as long as STAY, and nobody's at it
  const someone = () => aim >= 0 || grip || pan || line.on || land
  function later(ms = STAY) {
    if (ms === STAY) since = performance.now()
    clearTimeout(timer); timer = setTimeout(() => { if (someone()) return later(200); today(); step(1, CHANGE) }, ms)
  }
  // Whoever was there has gone
  const gone = () => later(Math.max(AFTER, since + STAY - performance.now()))

  // ---------- stepping back: the wall around it ----------

  // All takes the same photos newest first. Use the same rounded shapes, time, Dense setting and space
  // above the app's strip. Work this out once, during the fade, so a hand on the photo gets an answer at once.
  const hung = [...SITE.photos].reverse(), nth = new Map(hung.map((p, i) => [p.id, i]))
  const list = hung.map(p => ({ r: +(p.w / p.h).toFixed(4), top: !!p.top, t: Date.parse(`${p.at.replace(" ", "T")}Z`) / 1000 }))
  let wall, Mosaic
  function hangWall() {
    const W = root.clientWidth, H = innerHeight - (parseFloat(getComputedStyle(document.body).paddingBottom) || 0)
    let dense = false
    try { dense = localStorage.dense === "1" } catch { }
    if (wall?.W === W && wall.H === H && wall.dense === dense) return wall
    const o = Mosaic.look(dense, W, H, list.some(p => p.top))
    return wall = { W, H, dense, o, ...Mosaic.layout(list, o.W, { ...o, twins: Mosaic.twins(list) }) }
  }
  function tile(i, r, scale, src) {
    const p = hung[i], edge = Math.max(r.w, r.h) * scale * devicePixelRatio
    const m = el("img", { alt: "", draggable: false, onload: () => m.classList.add("came") })
    m.dataset.id = p.id; hang(m, r)
    m.src = src || Pic.src(p, Pic.copy(edge))
    if (m.naturalWidth) m.classList.add("came")
    return m
  }
  // Each of two photos has its own neighbours on its side. The single one takes a small step towards
  // its place on All. There's always room below it for the words and the way there.
  function surround(t) {
    const { o, at, blocks } = hangWall(), W = innerWidth, H = innerHeight, F = parseFloat(box.style.fontSize), q = t.s.at
    const two = q.length > 1, tall = two && q[0].x === q[1].x, s = STEP
    const eyes = q.map((r, k) => { const i = nth.get(t.turn[k].p.id), m = at[i]; return { i, m, z: r.w / m.w, r } })
    let X = W / 2 * (1 - s), Y = H / 2 * (1 - s)
    if (!two) {
      const [{ m, z }] = eyes, part = Math.min(.4, Math.log(1 / s) / Math.log(Math.max(1.02, z)))
      X += (o.side + m.x + m.w / 2 - W / 2) * part
      X = Math.max(0, Math.min(W * (1 - s), X))
      Y += Math.min(BAR / 2 * part, Y)
    }
    t.back = `translate(${X}px,${Y}px) scale(${s})`; t.low = Y + (Math.max(...t.s.ways.map(r => r?.y ?? 0)) + 1.9 * F) * s // that's how far down the way there can be pressed
    t.spot = (x, y) => [(x - X) / s, (y - Y) / s]
    t.around = eyes.map(({ i: own, m, z, r }, k) => {
      const e = el("div", { className: `around${t.pics.matches(".night") ? " night" : ""}` })
      const low = Math.max(0, (1.05 + 1.4 * t.s.lines) * F - o.gap * z)
      const put = (p, i) => {
        if (i === own) return
        const x = r.x + (p.x - m.x) * z, y = r.y + (p.y - m.y) * z + (p.y >= m.y + m.h - 1 ? low : 0), w = p.w * z, h = p.h * z
        if (x * s + X > W || (x + w) * s + X < 0 || y * s + Y > H || (y + h) * s + Y < 0) return
        if (two && (tall ? k ? y + h - r.y : r.y + r.h - y : k ? x + w - r.x : r.x + r.w - x) < F) return
        e.append(tile(i, { x, y, w, h }, s))
      }
      at.forEach(put)
      if (two) {
        e.style.clipPath = tall ? k ? `inset(${r.y}px -50% -50%)` : `inset(-50% -50% ${H - r.y - r.h}px)`
          : k ? `inset(-50% -50% -50% ${r.x}px)` : `inset(-50% ${W - r.x - r.w}px -50% -50%)`
        // At a row's edge, a glimpse of the next row or the previous one.
        if (!tall) blocks.forEach((b, n) => {
          const c = blocks[n + (k ? 1 : -1)]
          if (!c || m.y > b.y + b.h + H / z || m.y + m.h < b.y - H / z) return
          const f = b.h / c.h, from = k ? o.W + o.gap : -o.gap - o.W * f
          for (let i = c.from; i < c.from + c.n; i++) put({ x: from + at[i].x * f, y: b.y + (at[i].y - c.y) * f, w: at[i].w * f, h: at[i].h * f }, i)
        })
      }
      return e
    })
    scene.prepend(...t.around)
  }

  // ---------- taking hold of the wall ----------

  // A drag takes the wall of the photo under your hand. It starts from that photo's actual place,
  // even halfway through the step back. Only this layer moves; the page and its scroll position rest.
  let grip = null, pan = null
  function explore(k) {
    if (pan) return
    if (!now.imgs[k]?.offsetWidth) k = 0 // a second photo may still be on its way after a rotation
    const { o, height, at, blocks } = hangWall(), id = now.turn[k].p.id, own = nth.get(id), r = now.imgs[k].getBoundingClientRect()
    const view = windowOn(at[own], { x: r.left, y: r.top, w: r.width }, innerWidth, innerHeight, o.W, height)
    const layer = el("div", { className: `pan${now.pics.matches(".night") ? " night" : ""}` }), plane = layer.appendChild(el("div"))
    const tiles = new Map(), z = view.z
    function shift(dx, dy, keys) {
      const { x, y, left, top, right, bottom } = view.move(dx, dy), near = new Set()
      let center = null, best = Infinity
      for (const b of blocks) {
        if (b.y > bottom) break
        if (b.y + b.h < top) continue
        for (let i = b.from; i < b.from + b.n; i++) {
          const p = at[i]
          if (p.x > right || p.x + p.w < left || p.y > bottom || p.y + p.h < top) continue
          near.add(i)
          if (!tiles.has(i)) {
            const m = tile(i, { x: p.x * z, y: p.y * z, w: p.w * z, h: p.h * z }, 1, i === own && now.imgs[k].firstChild.src)
            plane.append(m); tiles.set(i, m)
          }
          if (keys) {
            const dx = Math.abs(x + (p.x + p.w / 2) * z - innerWidth / 2), dy = Math.abs(y + (p.y + p.h / 2) * z - innerHeight / 2)
            const d = Math.hypot(Math.max(0, dx - p.w * z / 2), Math.max(0, dy - p.h * z / 2))
            if (d < best) { best = d; center = tiles.get(i) }
          }
        }
      }
      for (const [i, m] of tiles) if (!near.has(i)) { m.remove(); tiles.delete(i) }
      plane.style.transform = `translate3d(${x}px,${y}px,0)`
      layer.querySelector(".chosen")?.classList.remove("chosen"); center?.classList.add("chosen")
      hold()
    }
    pan = { layer, shift, k }; back(); clearTimeout(resting); box.append(layer); box.classList.add("exploring")
    shift(0, 0)
    if (!root.classList.contains("still")) fade(layer, true, 220)
  }
  function hold() { clearTimeout(resting); if (!grip) resting = setTimeout(returnToFrame, STAY) }
  function returnToFrame() {
    if (!pan) return
    const { layer } = pan
    pan = null; box.classList.remove("exploring"); light(-1); gone()
    if (root.classList.contains("still")) layer.remove()
    else { layer.style.pointerEvents = "none"; fade(layer, false, DAWN).finished.then(() => layer.remove()) }
  }

  // ---------- with a mouse: the way to All ----------

  // From a photo to its place among all of them. What it says is here, where it is in seats(), and how it looks in style.css (.easel a).
  // That page is on its way as soon as you point at it
  let there; const near = () => there ??= fetch("all.html").then(r => r.text()).catch(() => {})
  const way = (p, onclick) => { const e = el("a", { href: `all.html#${p.p.id}`, tabIndex: -1, draggable: false, onclick, onpointerenter: near }, "View in All"); e.setAttribute("aria-label", `View in All: ${[p.place, p.day].filter(Boolean).join(", ")}`); return e }
  // A link with a modifier works as usual. Otherwise All receives the chosen photo, together with those
  // that are in sight here. Move each only once, even if the two views of the wall overlap.
  function go(e, t, k, picked) {
    if (e && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return
    const id = picked?.dataset.id ?? t.turn[k].p.id, main = new Map(), more = new Map()
    if (!pan) t.s.at.forEach((_, i) => main.set(t.turn[i].p.id, t.imgs[i]))
    const layer = pan?.layer ?? t.around?.[k]
    for (const m of layer?.querySelectorAll(".came") ?? []) {
      const r = m.getBoundingClientRect()
      if (!main.has(m.dataset.id) && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight) more.set(m.dataset.id, m)
    }
    if (picked) { more.delete(id); main.set(id, picked) }
    const night = t.pics.matches(".night") ? " night" : "", kind = `seen framed${night}`, how = `seen framed afar${night}`
    const wide = [...main.values()].map(m => (m.firstChild || m).naturalWidth || Math.ceil(m.getBoundingClientRect().width * devicePixelRatio))
    try { sessionStorage.fromFrame = JSON.stringify({ id, all: [...main.keys()], more: [...more.keys()], wide, kind, how, keys: !!was || !!picked?.matches(".chosen") }) }
    catch { if (!e) location.href = `all.html#${id}`; return }
    e?.preventDefault(); clearTimeout(timer); clearTimeout(resting)
    // Remove the scale, keeping the exact screen rectangles. The browser animates from those.
    if (!pan && scene.style.transform) {
      const back = getComputedStyle(scene).transform, rects = [...main.values(), ...layer.children].map(m => [m, m.getBoundingClientRect()])
      for (const e of t.around) if (e !== layer) { e.style.transformOrigin = "0 0"; e.style.transform = back }
      layer.style.clipPath = ""
      scene.style.transition = "none"; scene.style.transform = ""; t.below.style.transformOrigin = "0 0"; t.below.style.transform = back
      for (const [m, r] of rects) hang(m, { x: r.x, y: r.y, w: r.width, h: r.height })
    }
    for (const [i, m] of main) travels(m, `p${i}`, kind)
    for (const [i, m] of more) travels(m, `p${i}`, how)
    travels(document.querySelector(".dock"), "none")
    location.href = "all.html"
  }
  // aim: which photo's way is in sight. A pointer that moves shows it, and so does Tab, which goes there, or to the × (to)
  let aim = -1, resting, stirred = 0, was = null, own = false
  function light(k, to) {
    if (k !== aim) for (const e of box.querySelectorAll(".on")) e.classList.remove("on")
    if (!to) back()
    aim = k; stirred = performance.now(); clearTimeout(resting); box.classList.toggle("awake", k >= 0)
    if (k < 0) return stand()
    for (const e of [now.ways[k], now.says[k]]) e.classList.add("on")
    if (Mosaic) {
      if (!now.around) surround(now)
      stand(); now.around.forEach((e, i) => e.classList.toggle("mine", i === k))
    }
    if (to) { near(); was ??= document.activeElement; to.focus({ preventScroll: true }) }
    resting = setTimeout(settle, SHOWN)
  }
  function settle() {
    if (grip || pan || aim < 0) return
    if ((now.ways[aim].matches(":hover,:focus") || closer.matches(":hover,:focus") || scene.querySelector(".came:hover")) && performance.now() - stirred < HELD) resting = setTimeout(settle, 300)
    else { light(-1); gone() }
  }
  // Where the photo stands: stepped back to its neighbors, or only as far as the line below it needs, or as large as it can be
  function stand() {
    let to = aim >= 0 && now.back || ""
    if (aim < 0 && line.on) {
      const { at, says, lines } = now.s, high = line.line.offsetTop, top = Math.min(...at.map(r => r.y)), low = Math.max(...says.map(s => s?.y ?? 0)) + (1.4 * lines + .55) * parseFloat(box.style.fontSize), z = Math.min(1, high / (low - top))
      if (low > high) to = `translate(${innerWidth / 2 * (1 - z)}px,${high - low * z}px) scale(${z})`
    }
    scene.style.transform = to
  }
  // The keyboard is where it was on the page
  const back = () => { if (!box.contains(document.activeElement)) return; const e = was; was = null; own = true; document.activeElement.blur(); if (e !== document.body) e?.focus({ preventScroll: true }); own = false }

  // ---------- the line ----------

  // It comes up below the photo, and goes again when nobody has touched it for as long as REST. Under a resting mouse it stays, and while
  // what you've chosen is on its way, but not for longer than HELD. keys: the arrows move along it now. led: the mouse has gone to where it
  // is, so it goes when the mouse does
  let called = 0, idle, led = false, shutter = null
  function call(keys) {
    if (!line.on) {
      light(-1); today(); called = performance.now(); line.show(stops(every(), SITE.trips, new Date()), chosen); stand()
      try { shutter = new CloseWatcher(); shutter.onclose = away } catch { } // a phone's Back puts it away first
    }
    if (keys) { led = false; was ??= document.activeElement; line.focus() }
    stirred = performance.now(); linger()
  }
  function linger(ms = REST) { clearTimeout(idle); idle = setTimeout(() => (box.matches(".waiting") || by === "mouse" && line.line.matches(":hover")) && performance.now() - stirred < HELD ? linger(300) : away(), ms) }
  function away() {
    if (!line.on) return
    clearTimeout(idle); back(); line.hide(); box.classList.remove("pointed"); led = false; shutter?.destroy(); shutter = null; stand(); gone()
  }
  // What you choose comes, and the line goes with it. stays: it's there for a while longer, at a year because its trips have just come out,
  // and with a mouse because that's still on it
  async function choose(key, stays) {
    if (!key || key === chosen) return key ? away() : linger()
    run(key); line.mark(chosen, true); stirred = performance.now(); linger()
    const mine = reel
    await step(1)
    if (reel !== mine) return
    if (stays) { stirred = -HELD; linger() } else away()
  }

  // ---------- with a finger ----------

  // The photo follows it, and right beside comes the next one, or the one before, as when you've opened a photo (site.js). Let go of, it goes on
  // from there. While the other one isn't there yet, it comes back, and changes as soon as it can. land: has it arrive at once
  const GAP = 24
  let beside = null, land = null
  const slide = (t, x) => { for (const e of [t.pics, t.below]) e.style.transform = x ? `translateX(${x}px)` : "" }
  function swipe(dx) {
    const d = dx < 0 ? 1 : -1
    if (!beside) { changes++; for (const o of stage) o === now ? [o.pics, o.below].forEach(e => turnTo(e, 1, 0)) : leave(o) } // whatever was changing has changed
    if (beside?.d !== d) {
      if (beside?.there) leave(beside.t)
      const t = turnAt(here + d), b = beside = { d, t, z: new DOMMatrix(getComputedStyle(scene).transform).a, there: false }
      if (t !== now) t.ready.then(() => { if (beside !== b) return; b.there = true; dim(t); enter(t); for (const e of [t.pics, t.below]) turnTo(e, 1, 0); draw() }, () => { })
    }
    beside.x = beside.t === now ? dx / 4 : dx; draw()
  }
  function draw() { const { d, t, z, x, there } = beside; slide(now, x / z); if (there) slide(t, (x + d * (innerWidth + GAP)) / z) }
  // v: how fast it was going, in pixels a millisecond. off: it was taken away
  function letGo(v, off) {
    const { d, t, z, x, there } = beside, far = d * (innerWidth + GAP), on = !off && there && (v * d < -.35 || v * d < .1 && Math.abs(x) > Math.min(90, innerWidth * .2)), soon = !off && !there && t !== now && Math.abs(x) > 40
    const ms = on ? Math.max(0, 1 - Math.abs(x) / innerWidth) * 160 + 90 : 200, glide = (t, from, to) => { slide(t, to / z); for (const e of [t.pics, t.below]) e.animate({ transform: [`translateX(${from / z}px)`, `translateX(${to / z}px)`] }, { duration: ms, easing: "cubic-bezier(.2,.7,.3,1)" }) }
    glide(now, x, on ? -far : 0); if (there) glide(t, x + far, on ? 0 : far)
    beside = null
    const end = setTimeout(land = () => {
      clearTimeout(end); land = null; if (over) return
      for (const o of stage) for (const e of [o.pics, o.below]) for (const a of e.getAnimations()) a.finish()
      if (!on) { if (there) leave(t); slide(now, 0); return soon ? void step(d) : gone() }
      const was = now; now = t; came = ++calls; here = goal = here + d; leave(was); light(-1); awake(); later(); nearby()
    }, ms)
  }

  // ---------- someone's there ----------

  let by = "", below = false, down = false, wheel = 0, sized = 0, y = scrollY
  const mine = e => (e.key ? e.key === "Enter" : !/move|wheel/.test(e.type)) && [...now.ways, closer].includes(e.key ? document.activeElement : e.target)
  const apart = e => /^(F\d+|(Audio|Media|Brightness)\w+)$/.test(e.key), theirs = e => apart(e) || e.ctrlKey || e.metaKey || e.altKey
  const which = e => now.s.aim(...aim >= 0 && now.spot ? now.spot(e.clientX, e.clientY) : [e.clientX, e.clientY])
  // A click on the frame still dismisses it. A tap brings up the line, and with that there, one beside it dismisses the frame too. Wait until
  // release to tell them from a drag. A drag with the mouse takes the wall. A finger that sets off to the side goes to the next photo, or the
  // one before, and only takes the wall when it sets off up or down. What it moves: "line", "photo" or "wall"
  function take(e) {
    if (e.pointerId !== grip?.id) return
    const g = grip, dx = e.clientX - g.x, dy = e.clientY - g.y, mouse = by === "mouse"
    if (e.type === "pointermove") {
      if (!g.moved && Math.hypot(dx, dy) < (mouse ? 5 : 9)) return
      if (!g.moved) {
        g.moves = g.line ? "line" : !mouse && !pan && Math.abs(dx) > Math.abs(dy) ? "photo" : Mosaic ? "wall" : ""
        g.moved = true; g.from = e.clientX
        if (g.moves === "wall") {
          box.classList.add("pulling"); try { box.setPointerCapture(g.id) } catch { }
          explore(g.k); away()
        }
      }
      g.was = [...g.was.slice(-5), [e.timeStamp, e.clientX]]
      if (g.moves === "wall") pan.shift(dx, dy)
      if (g.moves === "photo") swipe(e.clientX - g.from)
      if (g.moves === "line") { line.pull(dx); linger() }
      g.x = e.clientX; g.y = e.clientY
    } else if (e.type === "pointerup" || e.type === "pointercancel") {
      grip = null; box.classList.remove("pulling")
      if (pan) hold()
      else if (aim >= 0) resting = setTimeout(settle, SHOWN)
      const off = e.type === "pointercancel", [a, b] = [g.was[0], g.was.at(-1)], v = b?.[0] > a?.[0] && e.timeStamp - b[0] < 90 ? (b[1] - a[1]) / (b[0] - a[0]) : 0
      if (g.moves === "photo") return beside && letGo(v, off)
      if (g.moves === "line") return line.glide(v)
      if (g.moved || off) return
      if (g.tile?.isConnected) return go(null, now, g.k, g.tile)
      if (g.line) { const key = line.keyOf(g.on); return mouse && key === chosen ? linger() : choose(key, mouse || /^\d+$/.test(key)) }
      if (!mouse && !line.on && !pan) return call()
      if (performance.now() - called > 350) end() // a second tap that comes with the first is one with it
    }
  }
  function heard(e) {
    if (e.type === "visibilitychange") return document.hidden && end(true)
    if (e.type === "resize") {
      sized = performance.now(); y = scrollY; awake()
      if (beside) letGo(0, true)
      land?.(); grip = null; box.classList.remove("pulling"); returnToFrame()
      // Turned over, other photos share the screen
      if (upright !== tall()) { upright = tall(); here = goal = reel.turned(here, upright); for (const t of made.values()) if (t !== now) drop(t) }
      for (const t of stage) put(t).catch(() => {})
      light(-1); if (line.on) line.lay(0)
      return
    }
    if (over) return
    if (e.type === "pointermove") {
      if (grip || e.pointerType === "touch") return
      if (pan) return hold()
      if (!deep) return end()
      // Down where the line is, and below the way to All, a mouse brings it up, and takes it along when it leaves
      by = e.pointerType; const low = by === "mouse" && e.clientY > (led ? line.line.offsetTop - 24 : Math.max(line.line.offsetTop, aim >= 0 && now.low || 0))
      if (line.on && (low || !led)) { box.classList.add("pointed"); stirred = performance.now(); return linger() }
      if (low) { led = true; return call() }
      away(); return light(which(e))
    }
    if (e.type === "pointerdown") {
      by = e.pointerType; below = deep && !box.contains(e.target)
      if (grip || mine(e)) return
      if (deep && !below && !e.button && e.isPrimary) {
        clearTimeout(resting); land?.()
        grip = { id: e.pointerId, x: e.clientX, y: e.clientY, k: pan?.k ?? which(e), tile: e.target.closest(".came"), on: e.target, line: line.line.contains(e.target), was: [] }
        if (by !== "mouse" && !hands) { hands = true; nearby() } // it may be about to go back
        return
      }
    }
    if (e.type === "touchstart" && grip) return
    if (e.type === "wheel" && (Mosaic && (aim >= 0 || pan) || line.on) && !theirs(e)) {
      const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1
      if (line.on) { line.pull(-unit * (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY)); return linger() }
      explore(aim); pan.shift(-e.deltaX * unit, -e.deltaY * unit); return
    }
    if (/^(pointerup|pointercancel|touchmove|touchend|touchcancel|contextmenu|pageshow)$/.test(e.type) || mine(e) || e.type === "keydown" && kept(e) || e.type === "focusin" && (own || box.contains(e.target))) return
    if (e.type === "scroll" && (Math.abs(scrollY - y) < 2 || performance.now() - sized < 800)) return void (y = scrollY)
    end()
  }
  // The arrows go to the next photo and the one before. Once you're on the wall they move over it instead, and once you've brought up the line,
  // along that. Held down, they don't race
  let pressed = 0
  function kept(e) {
    if (apart(e) || (aim >= 0 || pan || line.on) && /^(Shift|Control|Alt|Meta)$/.test(e.key)) return true
    if (theirs(e)) return false
    if (e.key?.toLowerCase() === "f") { if (!e.repeat) { asked = true; lone.set(!lone.on); asked = false } return true }
    if (!deep) return false
    const arrow = /^Arrow(Left|Right|Up|Down)$/.test(e.key), way = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (Mosaic && arrow && (pan || was && aim >= 0)) {
      explore(Math.max(0, aim))
      pan.shift(({ ArrowLeft: 1, ArrowRight: -1 }[e.key] || 0) * innerWidth * .4, ({ ArrowUp: 1, ArrowDown: -1 }[e.key] || 0) * innerHeight * .4, true)
      return true
    }
    if (e.key === "Enter" && pan) { const m = pan.layer.querySelector(".chosen"); if (m) go(null, now, pan.k, m); return true }
    if (arrow || e.key === "Enter") {
      if (e.repeat && performance.now() - pressed < 200) return true
      pressed = performance.now(); hands = true; land?.()
      if (!line.on || led && way) way ? step(way) : e.key !== "ArrowUp" && call(true)
      else if (way) { line.step(way); line.focus(); linger() }
      else if (e.key === "Enter") choose(line.at)
      else if (e.key === "ArrowUp") away()
      else call(true)
      return true
    }
    if (e.key === "Escape" && line.on) { away(); return true }
    if (e.key !== "Tab") return false
    returnToFrame(); away()
    const l = [...now.ways.filter((_, k) => now.s.ways[k]), closer], i = l.indexOf(document.activeElement), to = l[i < 0 ? e.shiftKey ? l.length - 1 : 0 : i + (e.shiftKey ? -1 : 1)]
    if (to) light(to === closer ? Math.max(aim, now.ways.indexOf(l[0])) : now.ways.indexOf(to), to)
    return !!to
  }
  // Whatever ends it does nothing else, and nor does the rest of it: the button that's let go of, the finger that goes on, the trackpad that
  // rolls out. A click that comes without a pointer, or on the page below while that's out of sight, is from someone who listens to it. For
  // them there's no frame, so that one counts. And as long as it's only getting dark, whatever you do is meant for the page
  function stop(e) {
    if (e.type === "wheel") wheel = e.timeStamp
    if (/^(pointer(down|up|cancel)|touch(start|end|cancel))$/.test(e.type)) down = e.touches ? e.touches.length > 0 : e.buttons > 0
    if (over && !deep) return
    if (!over && grip) take(e)
    if (!over && mine(e)) return
    if (e.type === "click" && (below || !e.detail) && !box.contains(e.target)) return end()
    if (e.type === "click" && !e.detail && line.on) choose(line.keyOf(e.target))
    e.stopImmediatePropagation()
    if (e.cancelable && !(e.key && theirs(e))) e.preventDefault()
  }

  // The screen stays on only for a frame that's meant to be one: in full screen, or opened from a phone's or a tablet's Home Screen
  let lock = null, asked = false
  const lone = full(big => { if (!big && !asked) line.on ? away() : end() }, off.signal), media = q => matchMedia(q).matches
  async function awake() {
    if (over || !(document.fullscreenElement || media("(display-mode:fullscreen)") || navigator.standalone || media("(display-mode:standalone) and (pointer:coarse)"))) return void lock?.release().catch(() => {})
    if (lock && !lock.released || document.hidden) return
    try { lock = await navigator.wakeLock.request("screen"); if (over) lock.release() } catch { }
  }
  document.addEventListener("fullscreenchange", awake, { signal: off.signal })

  // ---------- it begins, and it ends ----------

  const bars = document.querySelector("meta[name=theme-color]"), color = bars?.content, most = () => Math.max(1, root.scrollHeight - innerHeight), at = scrollY / most()
  let still = [], covered = false, closing = null
  // The page is there again as it was. In a window that has another size by now, it's as far down as it was
  function uncover() {
    if (!covered) return
    covered = false
    if (sized) scrollTo({ top: at * most(), behavior: "instant" })
    for (const a of still) a.play()
    if (bars) bars.content = color
    wake()
  }
  function shut() {
    if (off.signal.aborted) return
    off.abort(); hear(null); closing?.destroy(); shutter?.destroy(); box.remove(); travels(document.querySelector(".dock"), ""); done()
    if (!deep) return
    // For a moment a trackpad can still be rolling out, or a key be held down
    const tail = new AbortController(), more = e => { if (e.repeat || e.type === "wheel" && e.timeStamp - wheel < 180) { wheel = e.timeStamp; e.preventDefault(); e.stopImmediatePropagation() } else tail.abort() }
    for (const type of ["wheel", "keydown"]) addEventListener(type, more, { capture: true, passive: false, signal: tail.signal })
    setTimeout(() => tail.abort(), 1500)
  }
  // quick: nobody sees the page now, or it's about to go
  async function end(quick) {
    if (over && !quick) return
    const seen = +getComputedStyle(box).opacity, big = lone.on
    over = true; for (const t of [timer, resting, idle]) clearTimeout(t); back(); awake() // now, because what's no longer in sight can't give the keyboard back
    if (quick) { lone.set(false); uncover(); return shut() }
    box.classList.remove("awake", "deep")
    try { delete sessionStorage.fromFrame } catch { }
    // The window changes in the dark
    if (big) {
      for (const e of box.children) e.animate({ opacity: 0 }, { duration: 250, fill: "forwards" }) // the wall and the × too
      await pause(260); lone.set(false); await new Promise(ok => { addEventListener("resize", () => setTimeout(ok, 150), { once: true }); setTimeout(ok, 700) })
    }
    uncover()
    await box.animate({ opacity: [seen, 0] }, { duration: Math.max(200, DAWN * seen), easing: "ease-in-out", fill: "both" }).finished
    while (down) await pause(30)
    shut()
  }

  document.body.append(box)
  try { now = turnAt(0); await now.ready } catch (e) { off.abort(); box.remove(); throw e }
  if (!alone()) { off.abort(); return box.remove() }
  hear(heard); addEventListener("pagehide", () => end(true), { signal: off.signal })
  for (const type of "pointerdown pointerup pointercancel pointermove mousedown mouseup mousemove click auxclick dblclick contextmenu touchstart touchmove touchend touchcancel wheel keydown keypress keyup".split(" ")) addEventListener(type, stop, { capture: true, passive: false, signal: off.signal })
  try { closing = new CloseWatcher(); closing.onclose = () => end() } catch { } // a phone's Back only ends it, too
  covered = true; if (bars) bars.content = "#000"
  // A missing wall mustn't take away the frame or its ordinary link.
  import(`./mosaic.js${BUILD}`).then(() => {
    if (!over) { Mosaic = window.Mosaic; hangWall(); box.classList.add("movable"); if (aim >= 0) light(aim, was && document.activeElement) }
  }).catch(() => { Mosaic = null })
  put(now).catch(() => {}); dim(now); awake(); enter(now); box.classList.add("up")
  turnTo(now.pics, 1, CHANGE, DUSK - 400); turnTo(now.below, 1, CHANGE * .4, DUSK - 400 + CHANGE * .6)
  fade(box, true, DUSK).finished.then(() => {
    if (over) return
    deep = true; box.classList.add("deep"); rest()
    // Now the mouse leaves the page, and that can start something there once more. Then all of it stops
    setTimeout(() => {
      if (over) return
      still = document.getAnimations().filter(a => a.playState === "running" && !box.contains(a.effect?.target))
      for (const a of still) a.pause()
    }, 500)
  })
  pause(DUSK + CHANGE).then(() => { if (over) return; nearby(); later() }).catch(e => { console.warn(e); end() })
  return new Promise(ok => done = ok)
}
