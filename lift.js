// Lift off, one of the three ways from the Timeline to the Universe or the Viewfinder (between.js). The photos you see are what moves.
// They come off the page, each one itself, and fly to their own places in the Universe's cloud or on the Viewfinder's wall, and the rest of
// that comes in around them from outside the window.
//
// It all happens on the page you're leaving, over a picture of the next one that's exact when it ends: those pages go by Opens (space.js),
// and so does this.
const LONG = .9, SPREAD = .18, BG = [0x12 / 255, 0x11 / 255, 0x13 / 255]

// A photo on the canvas with its middle at x, y on the screen, h pixels high there and D away
function put(S, i, x, y, h, D) {
  const k = D / (S.H / 2 * S.LENS), mx = (x - S.W / 2) * k, my = (S.H / 2 - y) * k, { eye, r, u, f } = S
  for (let a = 0; a < 3; a++) S.pos[i * 3 + a] = eye[a] + r[a] * mx + u[a] * my - f[a] * D
  S.size[i] = h * k / S.card[i * 2 + 1]
}
// Where one that isn't yours comes from: straight out from the middle (cx, cy) through its place, from just past the edge of the window.
// So none comes up inside it
function outside(S, i, x, y, w, h, cx, cy) {
  let dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy)
  if (d < 1) { const a = hash(i, 21) * 6.2832; dx = Math.cos(a); dy = Math.sin(a); d = 1 }
  dx /= d; dy /= d
  const m = Math.hypot(w, h) / 2 + 4, far = Math.min(dx > 0 ? (S.W + m - x) / dx : dx < 0 ? (-m - x) / dx : 1e9, dy > 0 ? (S.H + m - y) / dy : dy < 0 ? (-m - y) / dy : 1e9)
  const s = Math.max(0, far) * (1 + hash(i, 22) * .3)
  return [x + dx * s, y + dy * s]
}
// Where the letters of something are, and how far it is from there to those of another
const letters = e => { const r = e.ownerDocument.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
const apart = (a, b) => { const p = letters(a), q = letters(b); return [q.x - p.x, q.y - p.y] }
// Each photo that moves has a track: where it is at first (a) and at last (b), each as its middle on the screen, its height there, how far
// away it is, how dark and how gray. wait: how much later than the first it sets out. top: what flies over it, the photo itself
function fly(S, G, tracks, z) {
  for (const k of tracks) {
    const { i, a, b } = k, t = G.land((z - k.wait) / LONG), h = a[2] * (b[2] / a[2]) ** t, x = mix(a[0], b[0], t), y = mix(a[1], b[1], t)
    put(S, i, x, y, h, mix(a[3], b[3], t)); S.dim[i] = mix(a[4], b[4], t); S.gray[i] = mix(a[5], b[5], t)
    k.top?.(x, y, h, t, z)
  }
}

// The cloud and the wall as they are when those pages open
const Universe = {
  parts: ".bar",
  set(S, words) {
    const { $, $$ } = this.G, U = Opens.universe, P = SITE.photos, cloud = U.fit(U.likeness(P)), above = $(".bar", words).offsetHeight, dist = U.far(S, above) * cloud.near, k = S.H / 2 * S.LENS
    $$("[data-pull]", words).forEach((b, i) => b.setAttribute("aria-pressed", !i))
    U.look(S, cloud.mid, above, U.yaw, U.pitch, dist)
    const [cx, cy] = S.project(...cloud.mid)
    return { fog: U.haze(dist), cx, cy, near: dist * .45, at(i) { const [x, y, D] = S.project(...cloud.pos[i]); return [x, y, S.card[i * 2 + 1] * U.own(P[i]) * k / D, D, 0, 0] } }
  },
}
const Viewfinder = {
  parts: ".bar,.reticle,.at,.hud",
  set(S, words, seats) {
    const { $ } = this.G, { W, H } = S, P = SITE.photos, N = P.length, D = 60, wall = Opens.viewfinder(W, H), [rows, cols] = Opens.grid(N), c = cols - 1 >> 1, r = rows >> 1, mod = (a, n) => ((a % n) + n) % n
    const cell = (x, y) => (mod(c + x, cols) * rows + mod(r + y, rows)) % N, far = (s, x, y) => Math.hypot(s.b.x + s.b.width / 2 - x, s.b.y + s.b.height / 2 - y)
    S.look(0, 0, 0, 0, 0, D)
    // The one closest to the middle of the window is the one in focus
    const mid = seats.reduce((a, b) => far(b, W / 2, wall.mid) < far(a, W / 2, wall.mid) ? b : a), p = P[mid.i], [tw, th] = wall.tile(p), large = wall.CW / 100 * wall.full(th), w = tw * large, h = th * large
    const spot = (i, x, y) => { const tall = wall.tile(P[i])[1], [X, Y, s, on] = wall.at(x, y, wall.full(tall), w, h); return [X, Y, s * tall, x || y ? D : D * .98, 1 - on, x || y ? 1 : 0] }
    const order = Array(N).fill(-1), rest = new Set(P.keys()), ends = new Map(), free = [], nx = Math.ceil((W / 2 + 160) / wall.CW), ny = Math.ceil((H / 2 + 160) / wall.CH)
    const take = (i, x, y) => { order[cell(x, y)] = i; rest.delete(i); ends.set(i, spot(i, x, y)) }
    take(mid.i, 0, 0)
    for (let x = -nx; x <= nx; x++) for (let y = -ny; y <= ny; y++) if ((x || y) && order[cell(x, y)] < 0) { order[cell(x, y)] = -2; free.push([x, y]) }
    // Each of the others you see takes the free place closest to where it hangs, so it hardly has to move
    for (const s of seats.filter(s => s !== mid && rest.has(s.i)).sort((a, b) => far(a, W / 2, wall.mid) - far(b, W / 2, wall.mid))) {
      let best = -1, least = 1e9
      free.forEach(([x, y], j) => { const q = spot(s.i, x, y), d = far(s, q[0], q[1]); if (d < least && q[0] > 40 && q[0] < W - 40 && q[1] > 60 && q[1] < H - 60) { least = d; best = j } })
      if (best >= 0) take(s.i, ...free.splice(best, 1)[0])
    }
    // And all the others are around them at random, as on any visit
    const others = [...rest].map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1])
    for (const [x, y] of free) take(others.pop(), x, y)
    for (let k = 0; k < N; k++) if (order[k] < 0) order[k] = others.pop()
    Opens.tell(p, words); Opens.name(p, $(".at", words)); wall.frame($(".reticle", words), w, h)
    return { fog: [1e4, 2e4], cx: W / 2, cy: wall.mid, near: D * .97, at: i => ends.get(i), mid: mid.i, note: { mid: mid.i, order } }
  },
}

export const out = {
  needs: ["html", "stage"],
  async set(G, to, { html, stage }) {
    const { $ } = G, { box, canvas, S } = stage, P = SITE.photos, N = P.length, way = { universe: Universe, viewfinder: Viewfinder }[to]
    // What you see of the Timeline right now
    const seats = G.seats().filter(s => s.m.naturalWidth)
    if (!seats.length) return null
    // Each of them once more, right over itself: the very picture the page shows, which is the one that flies. It fills the whole pixels
    // between its edges, as the page draws it, so nothing changes when it takes over
    const dots = devicePixelRatio || 1, px = v => Math.round(v * dots) / dots
    for (const s of seats) {
      const { x, y, right, bottom } = s.b
      s.b = { x: px(x), y: px(y), width: px(right) - px(x), height: px(bottom) - px(y), top: s.b.top }
      s.e = Object.assign(new Image(), { alt: "", decoding: "sync", src: s.m.currentSrc })
      s.e.style.cssText = `width:${s.b.width}px;height:${s.b.height}px;transform:translate(${s.b.x}px,${s.b.y}px)`
    }
    await Promise.allSettled(seats.map(s => s.e.decode()))
    const words = G.borrow(html, to, way.parts, box)
    box.classList.add("lifting")
    S.resize(); S.dim.fill(0); S.gray.fill(0)
    way.G = G
    const plan = way.set(S, words, seats), mine = new Map(seats.map(s => [s.i, s])), tracks = []
    seats.sort((a, b) => a.b.y - b.b.y || a.b.x - b.b.x)
    for (let i = 0; i < N; i++) {
      const b = plan.at(i), s = mine.get(i)
      S.alpha[i] = b ? 1 : 0
      if (!b) continue
      if (!s) { const [x, y] = outside(S, i, b[0], b[1], b[2] * S.card[i * 2] / S.card[i * 2 + 1], b[2], plan.cx, plan.cy); tracks.push({ i, a: [x, y, ...b.slice(2)], b, wait: .08 + hash(i, 15) * SPREAD }); continue }
      const e = s.e, w0 = s.b.width, j = seats.indexOf(s), stays = i === plan.mid
      box.append(e)
      tracks.push({
        i, b, a: [s.b.x + w0 / 2, s.b.y + s.b.height / 2, s.b.height, plan.near, 0, 0], wait: j * Math.min(.04, .14 / (seats.length - 1 || 1)),
        // The small copy on the canvas is right under it, and takes its place once the two are the same to the eye
        top(x, y, h, t) { const w = h * w0 / s.b.height; e.style.transform = `translate(${x - w / 2}px,${y - h / 2}px) scale(${w / w0})`; if (!stays) e.style.opacity = .999 - smooth((t - .5) / .4) * .999 },
      })
    }
    for (const s of seats) s.f.style.visibility = "hidden"
    box.classList.add("on"); words.classList.add("on")
    // On a phone both pages have Menu in almost the same place. So it never goes, and only moves over
    const own = $(".bar .menu"), menu = $(".menu", words), over = own.getClientRects().length ? apart(menu, own) : null
    if (over) menu.style.opacity = 1
    G.undo(() => { for (const s of seats) { s.f.style.visibility = ""; s.e.remove() } box.classList.remove("on", "lifting"); canvas.style.opacity = "" })
    return {
      long: LONG + SPREAD + .05, told: plan.note,
      at(z) {
        fly(S, G, tracks, z)
        // Nothing is ever at exactly nought or one before it has been both: the browser would put all the page's layers together anew, in sight
        canvas.style.opacity = clamp(smooth(z / .22), .004, .999); words.style.setProperty("--words", clamp(smooth((z - .6) / .42), .004, .999))
        if (over) { const k = 1 - G.land(z / LONG); menu.style.transform = `translate(${over[0] * k}px,${over[1] * k}px)` }
        S.draw({ bg: BG, fog: plan.fog, sharpOff: true })
      },
      end() { words.classList.add("set") },
    }
  },
}
