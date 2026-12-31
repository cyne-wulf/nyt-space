// Into the cloud the Timeline begins as (fly.html, straight.js), from the two pages that show every photo: Timeline in the menu of the
// Universe and of the Viewfinder (between.js). On the Viewfinder the photos lift off the wall and form that cloud. In the Universe you fly
// into its cloud, which becomes that one. Then it's the cloud of the way into the Timeline, at rest, with Scroll below it, and scrolling
// flies straight on from there. Nothing here scrolls by itself.
//
// That cloud has only the photos that hang on the Timeline. The others of the Universe and of the wall stay behind, and the haze takes them.
//
// It all happens on the page you're leaving. The way into the Timeline is there already, over this page and as good as out of sight, with
// its cloud as it begins (READY.cloud). It says where each of its photos is in that picture, and that's where they go. Once they're there,
// that page is what you see, and the one that opens then begins with the very same picture (flown in straight.js).
const LONG = 1.02, SHOWS = .2, BG = [0x12 / 255, 0x11 / 255, 0x13 / 255]

// A photo on a canvas with its middle at x, y in the window, h pixels high there and D away
function put(S, i, x, y, h, D) {
  const k = D / (S.H / 2 * S.LENS), mx = (x - S.W / 2) * k, my = (S.H / 2 - y) * k, { eye, r, u, f } = S
  for (let a = 0; a < 3; a++) S.pos[i * 3 + a] = eye[a] + r[a] * mx + u[a] * my - f[a] * D
  S.size[i] = h * k / S.card[i * 2 + 1]
}
// Where the letters of something are, and how far it is from there to those of another, which is in a frame of its own
const letters = e => { const r = e.ownerDocument.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect() }
const apart = (a, b) => { const p = letters(a), q = letters(b); return [q.x - p.x, q.y - p.y] }
// What both have in common. The cloud's own page comes over everything at the end, while its photos are exactly where this page has
// them by then, so nobody sees one take over from the other. Its Scroll is at the foot of the window, wherever a phone's address bar is.
// Menu is in almost the same place on both pages, so this one stays, and moves over to where that one has its own
function arrival(G, cloud, marks) {
  const { $, $$ } = G, { frame, it, is } = cloud, low = Math.max(0, frame.getBoundingClientRect().height - innerHeight), hint = it.querySelector(".hint")
  if (hint) hint.style.bottom = low ? `${low}px` : ""
  const own = $(".bar .menu"), theirs = [...it.querySelectorAll(".bar .menu")].find(e => e.getClientRects().length), over = own?.getClientRects().length && theirs ? apart(own, theirs) : null
  const fades = marks.flatMap(s => $$(over && s === ".bar" ? ".bar>:not(.menu)" : s))
  is.again()
  frame.classList.add("on")
  G.root.classList.add("going-in")
  G.undo(() => { G.root.classList.remove("going-in"); frame.classList.remove("on"); frame.style.opacity = ""; for (const e of [...fades, own]) if (e) e.style.opacity = e.style.visibility = e.style.transform = "" })
  return {
    is,
    at(z) {
      const o = 1 - smooth(z / .25), k = G.land(z / LONG)
      for (const e of fades) { e.style.opacity = o; if (!o) e.style.visibility = "hidden" }
      if (over) own.style.transform = `translate(${over[0] * k}px,${over[1] * k}px)`
      // Never at exactly nought or one before it has been both: the browser would put the page's layers together anew, in sight
      frame.style.opacity = clamp(smooth((z - LONG + SHOWS) / (SHOWS - .04)), .002, .999)
    },
    async end() { frame.style.opacity = 1; if (own) own.style.visibility = "hidden"; await G.frames(2) },
    told: { into: 1, home: is.home },
  }
}

// ---------- off the Viewfinder's wall ----------

// Every photo on the wall lifts off it, those around the one in focus first. The ones that hang on the Timeline come forward to their
// places in the cloud, and get their colors back on the way. The others stay behind and go into the haze. And those of the cloud that
// weren't in sight come out of that haze, from further away
function viewfinder(G, { cloud, stage }) {
  const { $ } = G, { S, box, canvas } = stage, { is } = cloud, P = SITE.photos, D = 60, tiles = Wall.tiles
  if (!tiles.length) return null
  const to = arrival(G, cloud, [".bar", ".reticle", ".at", ".hud", ".motion"]), W = innerWidth, H = cloud.frame.getBoundingClientRect().height, cy = Opens.viewfinder(W, innerHeight).mid
  // As tall as the cloud is drawn, so a photo is in the same place on both
  box.style.height = `${H}px`
  box.classList.add("lifting", "beneath")
  S.resize(); S.look(0, 0, 0, 0, 0, D); S.alpha.fill(0); S.dim.fill(0); S.gray.fill(0)
  // Where each photo of the wall is right now. One that's there twice goes from where it's closer to the middle
  const wall = new Map(), far = t => Math.hypot(t.at[0] - W / 2, t.at[1] - cy)
  for (const t of tiles) if (!wall.has(t.p) || far(t) < far(wall.get(t.p))) wall.set(t.p, t)
  const tracks = [], most = Math.hypot(W, H) / 2, seat = new Map(is.cast.map((i, k) => [i, is.at(k)]))
  for (const [i, t] of wall) {
    // Before the wall settles there can be two photos in color, or none. Start with exactly those tiles.
    const [X, Y, s, o] = t.at, a = [X, Y, s * t.h, t.cl ? D : D * .98, 1 - o, t.cl], wait = .16 * clamp(far(t) / most), b = seat.get(i)
    S.alpha[i] = 1
    // The one in focus has its real picture, and takes that along until the small copy under it is the same to the eye
    let top = null
    const real = !t.cl && t.th.firstChild
    if (real?.complete && real.naturalWidth) { top = Object.assign(new Image(), { alt: "", decoding: "sync", src: real.src }); top.style.cssText = `width:${t.w * s}px;height:${t.h * s}px`; top.w = t.w * s; top.h = t.h * s; box.append(top) }
    if (b) tracks.push({ i, a, b: [...b, 0, 0], wait, top })
    // It lifts a little like the others, and then it's further and further away
    else tracks.push({ i, a, b: [mix(W / 2, X, .8), mix(cy, Y, .8), s * t.h * .8, 190, 1 - o, 1], wait, gone: .3 + .2 * hash(i, 31), top })
  }
  for (const [i, b] of seat) if (!wall.has(i)) {
    const k = .42 + .2 * hash(i, 32), mx = to.is.W / 2, my = H / 2
    tracks.push({ i, a: [mix(mx, b[0], k), mix(my, b[1], k), b[2] * k, b[3] + 170, 0, 0], b: [...b, 0, 0], wait: .1 + .14 * hash(i, 33), come: .5 })
  }
  Wall.held = true
  canvas.style.opacity = 1; box.classList.add("on")
  const field = $(".field"); field.style.visibility = "hidden"
  G.undo(() => { Wall.held = false; field.style.visibility = ""; box.classList.remove("on", "lifting", "beneath"); box.style.height = ""; canvas.style.opacity = ""; for (const t of tracks) t.top?.remove() })
  const fog = is.fog, run = LONG - SHOWS * .5
  return {
    long: LONG, told: to.told,
    at(z) {
      for (const k of tracks) {
        const { i, a, b } = k, t = G.land((z - k.wait) / (run - k.wait)), lift = 1 + .06 * Math.sin(Math.PI * clamp((z - k.wait) / .5)) * (k.come ? 0 : 1)
        const h = a[2] * (b[2] / a[2]) ** t * lift, x = mix(a[0], b[0], t), y = mix(a[1], b[1], t)
        put(S, i, x, y, h, mix(a[3], b[3], t)); S.dim[i] = mix(a[4], b[4], t); S.gray[i] = mix(a[5], b[5], smooth(t * 1.6))
        if (k.gone) S.alpha[i] = 1 - smooth((z - k.wait - .12) / k.gone)
        if (k.come) S.alpha[i] = smooth((z - k.wait) / k.come)
        if (k.top) { const w = h * k.top.w / k.top.h; k.top.style.transform = `translate(${x - w / 2}px,${y - h / 2}px) scale(${w / k.top.w})`; k.top.style.opacity = .999 - smooth((z - .1) / .3) * .999 }
      }
      const k = smooth(z / (run * .75))
      S.draw({ bg: BG, fog: [mix(400, fog[0], k), mix(900, fog[1], k)], sharpOff: true })
      to.at(z)
    },
    end: to.end,
  }
}

// ---------- into the Universe ----------

// You fly into its cloud, straight ahead, from wherever you've turned it. The photos that hang on the Timeline leave their places in it
// for those in the cloud of the way in, which is around you by the time you've stopped. All the others you leave behind: they go into the
// haze as you pass
function universe(G, { cloud }) {
  const { $ } = G, { S, N, P } = Sky, { is } = cloud, on = S.on, W = S.W, H = S.H
  const to = arrival(G, cloud, [".bar", ".names", ".tip", ".motion"]), seat = new Map(is.cast.map((i, k) => [i, is.at(k)]))
  Sky.held = true
  const eye = [...S.eye], r = [...S.r], u = [...S.u], f = [...S.f], was = S.pos.slice(0, on * 3), size = S.size.slice(0, on), alpha = S.alpha.slice(0, on), dim = S.dim.slice(0, on), line = Sky.lined, near = $(".near")
  // How far away each is, and how far you go: to the middle of what's in front of you
  const deep = j => (eye[0] - was[j * 3]) * f[0] + (eye[1] - was[j * 3 + 1]) * f[1] + (eye[2] - was[j * 3 + 2]) * f[2]
  const depths = [], mine = new Map()
  for (let j = 0; j < on; j++) {
    const d = deep(j), i = j % N
    if (alpha[j] > .05 && d > 2) depths.push(d)
    // One that's there twice comes from where it's closer, if that's in front of you
    if (seat.has(i) && alpha[j] > .05 && d > 2 && (!mine.has(i) || d < deep(mine.get(i)))) mine.set(i, j)
  }
  depths.sort((a, b) => a - b)
  const go = (depths[depths.length >> 1] ?? 100) * .86, fog0 = Sky.haze, fog = is.fog, run = LONG - SHOWS * .5
  const waits = new Float32Array(on), ends = new Float32Array(on)
  for (let j = 0; j < on; j++) { waits[j] = .12 * hash(j, 34); ends[j] = clamp(deep(j) / go, .25, 1) }
  if (near) near.style.transition = "opacity .2s", near.style.opacity = 0
  G.undo(() => { Sky.held = false; S.view(eye, r, u, f); S.pos.set(was); S.size.set(size); S.alpha.set(alpha); S.dim.set(dim); if (near) near.style.transition = near.style.opacity = "" })
  return {
    long: LONG, told: to.told,
    at(z) {
      const e = G.land(z / run), ahead = go * e
      S.view([eye[0] - f[0] * ahead, eye[1] - f[1] * ahead, eye[2] - f[2] * ahead], r, u, f)
      for (let j = 0; j < on; j++) {
        const i = j % N, b = mine.get(i) === j ? seat.get(i) : null, o = j * 3
        S.pos[o] = was[o]; S.pos[o + 1] = was[o + 1]; S.pos[o + 2] = was[o + 2]; S.size[j] = size[j]
        if (!b) {
          // By the time you'd be right in front of it, it's gone
          S.alpha[j] = alpha[j] * (1 - smooth((e - ends[j] * .35) / (ends[j] * .5)))
          continue
        }
        const g = G.land((z - waits[j]) / (run - waits[j])), x = S.pos[o], y = S.pos[o + 1], d = S.pos[o + 2], s = S.size[j]
        put(S, j, b[0], b[1], b[2], b[3])
        S.pos[o] = mix(x, S.pos[o], g); S.pos[o + 1] = mix(y, S.pos[o + 1], g); S.pos[o + 2] = mix(d, S.pos[o + 2], g); S.size[j] = s * (S.size[j] / s) ** g
        S.alpha[j] = mix(alpha[j], 1, smooth(z / .3)); S.dim[j] = dim[j] * (1 - smooth(z / .3))
      }
      const k = smooth(z / (run * .8))
      S.draw({ bg: BG, fog: [mix(fog0[0], fog[0], k), mix(fog0[1], fog[1], k)], sharpOff: z > .2, among: line && z < .3 ? [[line, ACCENT, 1 - smooth(z / .25), 3]] : [] })
      to.at(z)
    },
    end: to.end,
  }
}

export const into = {
  needs: G => G.here === "viewfinder" ? ["cloud", "stage"] : ["cloud"],
  // With a second cloud coming up behind the first, the one ahead is on its way out already
  can: G => G.here !== "universe" || !!window.Sky?.whole,
  set: (G, to, got) => (G.here === "viewfinder" ? viewfinder : universe)(G, got),
}
