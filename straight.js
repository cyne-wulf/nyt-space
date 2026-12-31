// The way into the Timeline, "Straight on". Whoever opens the Timeline from outside, or from the menu, first sees a cloud made of the photos that hang
// on it right now, each of them once. A line draws, the photos gather on it and burst into space, as on the front page. Scrolling flies straight on
// through them, and one after another they go ahead and slide into their rows, until they hang exactly where the page has them. Then the page
// takes over, and once you've stopped there nothing of the cloud is left (over): it's the Timeline, as if you'd opened it by its address with a #.
// The page asks for this file only when it's needed (LANDING in build.mjs), never in Edit mode, with less motion or inside another page.
(() => {
  // ---------- the way ----------

  // The line leads from you through the cloud to its far end. There hangs the Timeline, and the line goes up along it to its top.
  // You fly straight to there. The deeper you look into the cloud, the more order there is: the photos make room and turn towards the line, until they
  // stand on both sides of it like trees along a road. From there they go ahead of you, one after another, and slide into their rows
  const JOIN = .92 // the stroke has reached its place, and the page can draw it while the names come up
  const straight = K => {
    const { add } = K, small = innerWidth < 801, LONG = small ? 3 : 3.7, BRAKE = .9, HANG = .13, RISE = .1, TRAIL = 130
    let FAR = 60, L = 60, places = [], sat = "", from = 132, G0 = 1, G1 = 1, named = .6, rest = [], lands = [], sides = [], left = null, bones = [], foot = 0, join = [0, 0], half = 10, NEAR = 13, wide0 = 0, tall = 1

    // How far away the page is. You come closer evenly for the eye: at first by so many units, near the page by so much of what's left
    const G = x => Math.log(x) + x / L, went = q => { const w = 1 - BRAKE, v = clamp((q - BRAKE) / w); return Math.min(q, BRAKE) + w * (v - v ** 3 + v ** 4 / 2) }
    const away = q => { const g = G0 - G1 * went(q); let x = 12; for (let n = 0; n < 9; n++) x -= (G(x) - g) / (1 / x + 1 / L); return x }
    // The top of the page hangs near the top of the window all the while, a little higher the closer you are, and at the end it leaves it exactly as fast
    // as the page scrolls. y: what's in the middle of the window then, in the page's pixels
    const top = q => HANG * (1 - Math.exp((q - 1) * (LONG - RISE) / HANG)) + RISE * (1 - q)
    const eye = q => { const x = away(q), e = 12 / x; return { x, e, y: (.5 - top(q)) * K.H / e } }
    const you = q => away(q) - FAR, up = q => K.on(0, eye(q).y)[1] // where you are then, on z, and how high
    // The last moment at which the page is still in the window, so many windows below its top
    // Every photo is tested at the same points along the same path. Solve for the camera once at each point.
    const steps = [], stops = []
    const until = y => {
      let q = 1
      for (let i = 0; q > .1; i++, q -= .005) {
        const step = steps[i] ??= { x: away(q), edge: 1 - top(q) }
        if (y * 12 / step.x <= step.edge) break
      }
      return q
    }

    const soft = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10) }
    // What doesn't hang yet is never quite still
    const drift = (i, p, t, k) => {
      if (k <= .001) return p
      const a = t * (.32 + .2 * hash(i, 51)) + hash(i, 52) * 7
      return [p[0] + Math.sin(a) * .28 * k, p[1] + Math.cos(a * .83) * .22 * k, p[2]]
    }
    const face = a => [[Math.cos(a), 0, -Math.sin(a)], [0, 1, 0]] // a photo that's turned so far to the right
    // Where the line begins, to the left of the word below: [how far to the right, how high, how far away, how much it swings to the sides, and up and down]
    const FEET = [[-.6, -2.1, 3.5, 0, 0], [-1.15, -3.5, 8, .2, .1], [-1.7, -5.9, 17, .5, .3], [-.8, -9.2, 32, 1, .4]]
    // A line without any corner along points in space, v from 0 at the first to 1 at the last. It begins and ends in the direction of the first and last two
    const bow = C => {
      const n = C.length - 3, knot = i => clamp(i - 3, 0, n)
      return v => {
        const u = clamp(v, 0, .99999) * n, j = 3 + Math.floor(u), d = [C[j - 3], C[j - 2], C[j - 1], C[j]]
        for (let r = 1; r < 4; r++) for (let i = 3; i >= r; i--) { const lo = knot(i + j - 3); d[i] = K.lerp(d[i - 1], d[i], (u - lo) / (knot(i + 1 + j - r) - lo)) }
        return d[3]
      }
    }
    // Where a photo is in the cloud when you leave. The cloud doesn't turn back on the way, everything goes straight on from there
    const spot = (i, { r, u, f }) => {
      const h = K.home, o = i * 3, x = h[o], y = h[o + 1], z = h[o + 2]
      return [x * r[0] + y * r[1] + z * r[2], x * u[0] + y * u[1] + z * u[2], x * f[0] + y * f[1] + z * f[2]]
    }
    // The loose ones go to the side they're on, just out of the way to the page, and pass you there one after another, the nearest first. Those you get
    // to at once just make way. out: where each of them is by the time it's near, over the edge of the window that's nearest to it
    const plan = R => {
      const { W, H, card } = K, all = rest.map(i => [i, ...spot(i, R)]).sort((a, b) => b[3] - a[3])
      // On the left, near the page, the line needs room too
      const room = (s, y, z) => s < 0 && y < 12 ? 5 * smooth((10 - z) / 40) : 0
      // Those that go to the page wait on the side they come from
      lands.forEach((l, i) => { if (!l) return; const x = spot(i, R)[0], s = Math.abs(x) > 10 ? Math.sign(x) : l.side; l.x = s * (l.wide + room(s, l.y, l.z)); l.a = -s * l.lean })
      const out = (i, x, y, z, near) => {
        const at = up(clamp((G0 - G(z + near + FAR)) / G1)), h = K.TAN * near, a = card[i * 2] * K.full / 2 + h * W / H, b = card[i * 2 + 1] * K.full / 2 + h, n = Math.max(Math.abs(x) / a, Math.abs(y - at) / b)
        return n >= 1 ? [x, y] : n < .12 ? [x < 0 ? -a : a, y] : [x / n, at + (y - at) / n]
      }
      all.forEach(([i, x, y, z], k) => {
        const past = .03 + .9 * k / Math.max(1, all.length - 1), near = Math.min(NEAR, (K.dist - z) * .5), wide = card[i * 2] * K.full / 2, s = x < 0 ? -1 : 1, a = (22 + 16 * hash(i, 42)) * Math.PI / 180
        if (past < .14) { sides[i] = { go: 0, near, out: out(i, x, y, z, near) }; return }
        // While the cloud turns, the photo at each depth changes but the camera's path stays put.
        const stop = stops[k] ??= { dy: up(past) * .4, z: you(past) - 12 }
        const high = y > K.plane.at[1] + 3, y1 = y + stop.dy, z1 = stop.z, x1 = high ? x : s * Math.max(Math.abs(x), half + room(s, y1, z1) + wide * Math.cos(a) + hash(i, 43) * 5)
        sides[i] = { go: 1, near, x: x1, y: y1, z: z1, a: high ? 0 : -s * a, from: Math.max(0, Math.min(past - .4, .06)), to: clamp(past * .95, .24, .36 + .1 * hash(i, 44)), out: out(i, x1, y1, z1, near) }
      })
    }

    return {
      long: LONG,
      seats(p, width) { places = p; if (width) sat = `${width < 801}` },
      measure() {
        const { W, H, N, spots, way, M, narrow, card } = K, px = 2 * 12 * K.TAN / H
        FAR = narrow ? 48 : 60; L = narrow ? 100 : 60 // on a phone the page is narrow, so it's looked at from closer
        from = K.dist + FAR; G0 = G(from); G1 = (G0 - G(12)) / went(1)
        steps.length = stops.length = 0
        K.plane = { at: [-W / 2 * px, eye(0).y * px, K.dist - from], r: [1, 0, 0], u: [0, 1, 0], d: 12 }
        half = W / 2 * px * (narrow ? 1.3 : 1.1); NEAR = narrow ? 14 : 13 * Math.max(1, 1.3 * H / W)

        // A window that only gets a little taller or lower on the way changes nothing about who goes where, and when
        if (W !== wide0 || Math.abs(H / tall - 1) > .15) { wide0 = W; tall = H }
        // Who sits where in the cloud: the first windows of the page the furthest away, each close to where it will hang
        const near = [], times = spots.map(s => Math.min(.89, until((s.y - s.h * .2) / tall) - .04)), due = i => times[i]
        rest = []
        for (let i = 0; i < N; i++) (due(i) > .28 ? near : rest).push(i)
        if (places.length && sat !== `${narrow}`) {
          sat = `${narrow}`
          const all = [...places].sort((a, b) => a[2] - b[2]), far = all.slice(0, near.length), to = near.map(i => K.on(spots[i].x, spots[i].y)), d = (p, t) => (p[0] - t[0]) ** 2 + (p[1] - t[1]) ** 2
          for (let n = 0, more = true; more && n < 40; n++) {
            more = false
            for (let i = 0; i < far.length; i++) for (let j = i + 1; j < far.length; j++) if (d(far[i], to[j]) + d(far[j], to[i]) < d(far[i], to[i]) + d(far[j], to[j]) - .01) { [far[i], far[j]] = [far[j], far[i]]; more = true }
          }
          near.forEach((i, k) => K.home.set(far[k], i * 3))
          all.slice(near.length).forEach((p, k) => K.home.set(p, rest[k] * 3))
        }

        // When each of them lands. The lower a row hangs, the sooner it has left the window again, so the lower ones come first, one after another, and
        // then those further up until just before the end. Only the very first photo comes early, so there's a page to come to
        lands = new Array(N).fill(null)
        const from1 = i => spots[i].y - spots[i].h / 2, front = near.filter(i => !spots[i].back).sort((a, b) => from1(a) - from1(b) || spots[a].x - spots[b].x), row = front.filter(i => from1(i) < spots[front[0]].y)
        // On a phone a photo fills the window in the end, so that one comes later, and the third one is there first
        const soon = front[narrow && front.length > 3 ? 2 : 0], line = front.filter(i => i !== soon).sort((a, b) => due(a) - due(b) || b - a), low = line.filter(i => due(i) <= .6), high = line.filter(i => due(i) > .6 && !row.includes(i)), when = new Map([[soon, .4]])
        high.splice(Math.floor(high.length / 2), 0, ...row.filter(i => i !== soon))
        const spread = (list, from, to) => list.forEach((i, k) => when.set(i, Math.min(due(i), mix(from, to, list.length > 1 ? k / (list.length - 1) : 1))))
        spread(low, .3, .47); spread(high, .52, .89)
        named = Math.max(...row.map(i => when.get(i)))
        const seat = (i, b, n, lift) => {
          const s = spots[i], a = Math.max(.04, b - mix(.27, .33, hash(i, 48))), own = s.x < W / 2 - 60 ? -1 : s.x > W / 2 + 60 ? 1 : 0
          // It waits beside the road, about as far away as the page is when it gets there
          const side = lift < 0 && n % 2 || !own ? (n % 2 ? 1 : -1) : own, lean = (20 + 14 * hash(i, 42)) * Math.PI / 180, wide = card[i * 2] * K.full / 2, D = away(b) / (K.big(i) / K.full) ** .45 + (away(a - .01) - away(a + .01)) * 8.5 * (b - a), z = Math.max(you(a) - D, 1.5 - FAR)
          // The endpoints and tangents of this curve stay the same for the whole flight.
          const speed = u => (away(u + .004) - away(u - .004)) / .008 * (b - a)
          lands[i] = { from: a, to: b, D: you(a) - z, end: away(b), v0: speed(a), v1: speed(b), side, lean, wide: half + wide * Math.cos(lean) + hash(i, 43) * 5, y: K.on(0, s.y)[1] + (hash(i, 47) - (s.y < tall ? 1 : .5)) * 14, z, lift }
        }
        // The others of a moment come before the one in front and keep its place until then
        front.forEach((i, n) => {
          const b = when.get(i), behind = near.filter(j => spots[j].back && spots[j].e === spots[i].e), step = Math.min(.09, (b - .28) / (behind.length + 1))
          seat(i, b, n, 0); behind.forEach((j, k) => seat(j, b - step * (behind.length - k), n + k, -.02 - .004 * (behind.length - k)))
        })
        // The page is fixed in space until the next measurement. Only the camera and loose photos move.
        spots.forEach((s, i) => { s.home = K.on(s.x, s.y, lands[i]?.lift ?? (s.back ? -.02 : 0)); s.size = K.big(i) })
        // The first window, then the others that fly into their rows, in the order they arrive.
        const arrivals = near.filter(i => lands[i]).sort((a, b) => lands[a].to - lands[b].to)
        K.warm = [...new Set([...K.first, ...arrivals])].slice(0, SHARP[1])
        // The line: from your feet through the cloud, then a swan's neck up to the page, and there straight up. It begins to climb before it's furthest to the
        // left, so from wherever you are it's one round sweep. [how far to the right of the page's line, how high, how much of the way there]
        join = narrow ? way[0] : way[M]
        const x = K.on(narrow ? -22 : join[0], 0)[0], wide = narrow ? 1 : W / H / 1.76, side = narrow ? [3.6, 2.9, -1.7, -5.6, -5, -1.4, 0, 0] : [9.4, 8, 1, -6.2, -5.4, -1.4, 0, 0]
        foot = narrow ? H * .46 : join[1] + 8
        const end = K.plane.at[1] - foot * px
        bones = [[-12.3, .424], [-14.8, .614], [-15, .78], [-9.6, .894], [1, .977], [end - 14, 1], [end - 7, 1], [end, 1]].map(([y, n], k) => [x + side[k] * wide, y, K.dist - from * n])
        // On the way everybody keeps the one they're on
        if (left) plan(K.turned(...left))
      },
      frame(q, t, drop) {
        const { W, H, N, M, spots, way, narrow } = K, at = eye(q), front = K.front(), me = at.x - FAR, R = K.turned(...K.turn)
        // Who passes when is settled as you leave, and stays that way until you're back
        if (!left || q < .002 || q < .06 && Math.abs(Math.sin((K.turn[0] - left[0]) / 2)) > .12) { left = [...K.turn]; plan(R) }
        // The scroll can already be past the flight while the camera catches up. Move it before placing both the ring and the line.
        K.view(add(K.on(W / 2, at.y - drop), front.f, at.x), front)
        for (let i = 0; i < N; i++) {
          K.S.wanted[i] = q > .15 && lands[i] ? 1 : 0
          const { home, size } = spots[i], l = lands[i]
          if (l ? q >= l.to : q >= .999) { K.put(i, home, size); continue }
          const c = spot(i, R)
          if (l) {
            // First to the side of the road, then off it: at your pace for a while, so it neither comes at you nor gets smaller, and into its row
            // One that you'd get to before that goes along ahead of you
            const T = clamp(l.from + .14, .25, .42), m = soft(q / T), k = clamp((q - l.from) / (l.to - l.from)), z = soft(k), d0 = K.dist - c[2], keep = Math.min(d0, 36), up1 = v => (v + Math.sqrt(v * v + 64)) / 2
            const w = [mix(c[0], l.x, m), mix(c[1], l.y, m), me - mix(d0 + up1(me - c[2] - keep) - up1(d0 - keep), me - l.z, m)]
            let p = w
            if (k > 0) {
              const run = l.to - l.from, k2 = k * k, k3 = k2 * k
              const D = (2 * k3 - 3 * k2 + 1) * l.D + (k3 - 2 * k2 + k) * l.v0 + (3 * k2 - 2 * k3) * l.end + (k3 - k2) * l.v1
              p = [mix(w[0], home[0], soft(k * 1.12 - .12)), mix(w[1], home[1], soft(k * 1.25)), mix(w[2], me - D, smooth((q - l.from) / Math.max(run / 5, T - l.from))) + home[2] + FAR]
            }
            const a = l.a * m * (1 - z)
            K.put(i, drift(i, p, t, m * (1 - z)), K.grow(K.full, size, smooth((q - .05) / (l.to - .05))), ...(Math.abs(a) > .001 ? face(a) : []))
          } else {
            // It begins to make way 58 units before you, or right where it is when it's closer than that from the start
            const d = sides[i], m = d.go && soft((q - d.from) / (d.to - d.from)), w = m ? [mix(c[0], d.x, m), mix(c[1], d.y, m), mix(c[2], d.z, m)] : c
            const k = 1 - smooth((me - w[2] - d.near) / Math.max(2, Math.min(58, K.dist - w[2]) - d.near)), p = drift(i, [mix(w[0], d.out[0], k), mix(w[1], d.out[1], k), w[2]], t, smooth(q / .2))
            // Once it's out of the window it goes to its place on the page, but only when nobody can see that
            if (K.inside(i, p, K.full, 60) || K.inside(i, home, size, 60)) K.put(i, p, K.full, ...(m && d.a ? face(d.a * m) : [])); else K.put(i, home, size)
          }
        }
        // The live line can already be bending to the next stop, or pinned to the top of a phone. Never draw the old path behind it.
        const scene = { fog: [mix(30, 44, smooth(q * 2.5)), mix(134, 160, smooth(q * 2.5))], ink: mix(.85, 1, q), words: smooth((q - named + .05) / .12) }
        if (q >= JOIN) return scene
        // Follow the strip up to its sticky position. On a short screen the menu itself can already be scrolling.
        const slide = narrow ? Math.max(drop, -stripTop) : 0
        const own = smooth((q - .78) / .13), hang = (x, y) => own ? K.lerp(K.on(x, y), K.at(x, y + slide, at.x), own) : K.on(x, y)
        const bend = smooth((q - .8) / .11), across = x => mix(join[0], x, bend)
        const [endX, endY] = narrow ? join : way[M]
        // Where the line begins. At the end that comes up along the page to where the page's own line begins
        const low = mix(H * .62 / at.e + at.y, H * 1.12, own) - endY, tail = q < .85 ? 0 : low * smooth((JOIN - q) / (JOIN - .85))
        // Close to you it swings slowly. Its points are where they're needed: none behind you, and the closer to you, the closer together
        const sweep = bow([...FEET.map(([x, y, d, a, b], n) => [x + a * Math.sin(t * .22 + n / 2), y + b * Math.sin(t * .17 + 1 + n / 2), K.dist - d]), ...bones])
        let past = 0; for (let n = 1; n < 13; n++) if (sweep(past + .5 ** n)[2] > me - .4) past += .5 ** n
        const line = s => {
          const j = s * M
          if (j >= TRAIL) {
            const v = (j - TRAIL) / (M - TRAIL), [x, y] = way[Math.round((narrow ? v : 1 - v) * M)] ?? [0, 0]
            return hang(narrow ? Math.min(x, W + 2) : across(x), y)
          }
          const u = j / TRAIL, y0 = endY
          // on the page: so many pixels before the page's own line begins
          const before = n => {
            if (!narrow) return hang(across(endX), y0 + n)
            if (n < join[0]) return hang(join[0] - n, y0)
            const a = (n - join[0]) / 22
            return a < Math.PI / 2 ? hang(-Math.sin(a) * 22, y0 + 22 - Math.cos(a) * 22) : hang(-22, y0 + 22 + n - join[0] - Math.PI * 11)
          }
          if (tail) return before(tail * (1 - u))
          if (u < .8) {
            // The sweep hangs straight by the time the line goes to its place
            const p = sweep(mix(past, 1, (u / .8) ** 1.5)); p[0] = mix(p[0], bones.at(-1)[0], smooth((q - .66) / .18))
            return own ? K.lerp(p, K.at((p[0] - K.plane.at[0]) / K.px, (K.plane.at[1] - p[1]) / K.px, at.x), own) : p
          }
          const all = narrow ? foot - y0 + join[0] + 22 * (Math.PI / 2 - 1) : foot - y0, v = 1 - (u - .8) / .2
          return before(narrow ? (v < .8 ? v / .8 * 64 : mix(64, all, (v - .8) / .2)) : all * v)
        }
        if (!narrow && way[0]) K.ring(hang(across(way[0][0]), way[0][1]), 6.75, ring)
        return { ...scene, line }
      },
    }
  }
  const SHARP = [28, 64] // how many photos are sharp at once, on a phone and on a computer

  // ---------- what the cloud needs on the page ----------

  const bar = $("body>.bar"), wrap = $("body>.wrap"), main = $("main", wrap), rail = $(".rail", wrap), guide = $("body>nav.strip"), opener = $(".menu", bar), names = [$(".site", bar), $(".site", rail)].filter(Boolean)
  const done = new AbortController(), signal = done.signal, on = (what, ev, f, how = {}) => what.addEventListener(ev, f, { ...how, signal })
  const make = (tag, cls, inside = "") => Object.assign(document.createElement(tag), { className: cls, innerHTML: inside })
  const space = make("div", "sky", `<canvas></canvas><div class="near"></div>`), sky = $("canvas", space), hero = make("div", "hero"), title = make("p", "title"), hint = make("button", "hint", "<span>Scroll</span>")
  space.setAttribute("aria-hidden", "true"); hero.setAttribute("aria-hidden", "true"); hint.type = "button"
  for (const w of (names[0]?.textContent ?? "").split(" ")) { const e = make("span", "word"); for (const c of w) e.append(Object.assign(document.createElement("span"), { textContent: c })); title.append(e, " ") }
  hero.append(title)
  bar.before(space, hero, hint)
  // Everything of the cloud goes, and the page is where it was hung, to the pixel. at: so far down the Timeline
  let over = false, S = null
  function leave(at) {
    if (over) return
    over = true; done.abort()
    root.style.removeProperty("--run")
    for (const { e } of heads) e.style.cssText = ""
    for (const x of [rail, guide, opener, ...names]) if (x) x.style.cssText = ""
    rail.style.removeProperty("--come")
    if (guide) guide.firstElementChild.style.opacity = ""
    for (const e of [space, hero, hint]) e.remove()
    root.classList.remove("ahead", "aloft", "familiar", "up", "lit", "named", "gone", "turning", "loose", "joined")
    scrollTo({ top: Math.max(0, at), behavior: "instant" })
    history.scrollRestoration = "auto"
    // You're on the Timeline now, and that's what the address says: loaded again, or sent to somebody, it's the Timeline itself
    try { history.replaceState({ ...history.state, landing: undefined }, "", "timeline.html" + location.hash) } catch { }
    delete window.AHEAD
  }
  const heads = []
  root.classList.add("up")

  // The photos on the Timeline, in the page's order, the newest first. In a group they're all there, and the one in front has the place.
  // Only what hangs there: the app keeps those that are off the Timeline on the page as well, out of sight, and they have no place to fly to
  const known = new Map(SITE.photos.map((p, i) => [p.id, i])), figures = $$("figure", main).filter(f => known.has(f.id) && !f.closest(".out")), N = figures.length, cast = figures.map(f => known.get(f.id))
  // Inside a page somebody is about to leave for this one, it's the cloud as it begins, drawn once (posing, into.js). And whoever has come that
  // way has seen this cloud form: it's that one, photo for photo, and the page before stays in front until it's drawn here (flown, layout.js)
  const posing = !!window.AHEAD?.pose, arriving = () => !posing && typeof cloud === "object" && cloud?.into ? cloud : null
  let flown = arriving()
  // If the phone takes the canvas away, keep the gallery that's already here. Reloading would restart
  // the flight, ask for another canvas, and lose the visitor's place.
  on(sky, "webglcontextlost", e => {
    e.stopImmediatePropagation()
    leave(scrollY - RUN)
    if (flown) there()
  })
  try { if (N) S = Space(sky, posing ? null : $(".near", space), { signal, cast, sharp: SHARP[innerWidth < 700 ? 0 : 1], past: [.8, 1.2], maxPending: 8, perFrame: 3 }) } catch (e) { console.warn(e) }
  if (!S) return leave(0) // a browser that can't draw the cloud has the Timeline

  // The sheet can be on its way while the page is measured. From inside the site there is no progress line to draw.
  const skip = !!window.AHEAD?.inside
  let loaded = 0
  const loading = S.load(skip ? undefined : p => loaded = Math.max(loaded, p), posing ? window.frameElement?.tiles : undefined)

  const P = cast.map(i => SITE.photos[i]), BG = hex("#121113"), { card, pos, size, dim, alpha } = S, TAN = Math.tan(25 * Math.PI / 180)
  const easeOut = t => 1 - (1 - clamp(t)) ** 4, pop = t => { t = clamp(t) - 1; return 1 + 2.4 * t ** 3 + 1.4 * t * t }
  const quint = t => (t = clamp(t), t < .5 ? 16 * t ** 5 : 1 - (2 - 2 * t) ** 5 / 2)

  // ---------- where everything hangs on the page is where the photos go ----------

  // All of it in the page's own pixels, from its top left corner. RUN: how far you scroll before the page goes along
  const M = 240, spots = new Array(N), decoded = new WeakSet()
  let follow = null, ring = 1, density = 1
  let W = 1, H = 1, RUN = 1, narrow = false, trips = [], years = [], way = [], seen = [], first = [], tall = 0, thick = 3, left = 0, stripTop = 0
  function measure() {
    S.resize()
    W = S.W; H = S.H; narrow = W < 801; density = devicePixelRatio
    // In whole pixels, so the page is exactly where it was once the cloud is gone
    window.AHEAD.run = RUN = Math.max(1, Math.round(W0.long * H))
    root.style.setProperty("--run", `${RUN}px`)
    for (const { e } of heads) e.style.cssText = ""
    root.classList.add("loose") // with the photos below a map where they are once it's open
    const o = document.body.getBoundingClientRect(), at = e => { const r = e.getBoundingClientRect(); return { e, x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height } }
    // A photo by its middle. One behind the front one of its group is just small enough to be hidden by it (back)
    figures.forEach((f, i) => {
      const back = f.matches(".large>:not(.on)"), r = at(back ? $(".on", f.parentElement) ?? f : f), a = P[i].w / P[i].h, h = back ? Math.min(r.h, r.w / a) * .98 : r.h
      spots[i] = { e: r.e, back, x: r.x + r.w / 2, y: r.y + r.h / 2, w: back ? h * a : r.w, h }
    })
    trips = $$(".leg", main).map(at).filter(r => r.h); years = $$(".year", main).map(at); left = trips[0]?.x ?? 0; tall = document.body.offsetHeight
    first = spots.map((r, i) => i).filter(i => !spots[i].back && spots[i].h && spots[i].y - spots[i].h / 2 < H)
    seen = first.map(i => $("img", spots[i].e))
    // Those are fetched while you're on your way, and the window after them. A browser leaves what's hidden for later, and the page would have to wait
    if (!posing) {
      for (const r of spots) if (r.y - r.h / 2 < H * 2) for (const im of $$("img", r.e)) im.loading = "eager"
      // Have the actual first window decoded before the canvas gives way to it. Never block the flight on a decode.
      for (const im of seen) if (!decoded.has(im)) { decoded.add(im); im.decode().catch(() => {}) }
    }
    heads.length = 0; heads.push(...$$(".year>h2,.leg>h3,.shoot>header,.tour", main).map(at).filter(r => r.h && r.y < H))
    // The page's line, as M steps from its top to where the menu fades out. On a phone it runs along the top, from the left to the right
    const m = $(".way", rail), box = m.firstElementChild.getBoundingClientRect(), p = $("path", m)
    follow = null
    if (!narrow && box.width && p) {
      // A short menu can scroll before the flight ends. Sample its visible part, using the same bends as its white dot (layout.js).
      const x = box.left - o.left, y = box.top + m.scrollTop - Math.max(0, o.top)
      const low = m.getBoundingClientRect().bottom - box.top - m.scrollTop - parseFloat(getComputedStyle(m.firstElementChild).paddingBottom) * .75
      let shape, bend, start, end, shift
      follow = () => {
        if (shape !== p.getAttribute("d")) {
          bend = window.line(m)[1]
          shape = p.getAttribute("d")
          start = p.getPointAtLength(0).y; end = p.getPointAtLength(p.getTotalLength()).y
        } else if (shift === m.scrollTop) return
        shift = m.scrollTop
        ring = smooth((start - shift) / 8)
        way = Array.from({ length: M + 1 }, (_, j) => {
          const h = mix(Math.max(start, shift), Math.min(end, low + shift), j / M)
          return [x + bend(h), y + h - shift]
        })
      }
      follow()
      thick = parseFloat(getComputedStyle(p).strokeWidth) || 3
    } else if (guide?.getClientRects().length) {
      stripTop = bar.offsetHeight
      const g = at($("a", guide)), y = g.y - at(guide).y + stripTop + 8.5
      way = Array.from({ length: M + 1 }, (_, j) => [mix(g.x + 8.5, W + 20, j / M), y])
    }
    root.classList.remove("loose")
    W0.measure(K)
  }

  // ---------- space ----------

  // One unit is about a quarter of a photo in the cloud. The cloud is around [0,0,0], and you begin in front of it, at [0,0,K.dist], looking along
  // -z. The page is a plane that hangs somewhere in there (plane), and at the end you're in front of it, exactly so far away that it's as large as it
  // really is. So nothing has to grow or shrink much: you come closer, and the photos find their places
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], lerp = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
  const spun = [1, 0, 0, 0, 1, 0, 0, 0, 1]
  const K = {
    S, N, P, M, BG, TAN, spots, heads, card, add, lerp, dot, cross, quint, easeOut, home: new Float32Array(N * 3), full: 1.62,
    get W() { return W }, get H() { return H }, get narrow() { return narrow }, get trips() { return trips }, get years() { return years }, get way() { return way }, get first() { return first }, get left() { return left }, get tall() { return tall }, get thick() { return thick }, get RUN() { return RUN },
    get dist() { return narrow ? 92 : 72 },
    // at: the top left corner of the page. r, u: where its right side and its top point. d: from how far away it's as large as it is
    plane: { at: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], d: 12 },
    get px() { return 2 * K.plane.d * TAN / H }, // how long one of the page's pixels is in space
    // A point of the page, in space. lift: so far in front of it
    on(x, y, lift = 0) { const { at, r, u } = K.plane, p = add(add(at, r, x * K.px), u, -y * K.px); return lift ? add(p, cross(r, u), lift) : p },
    // From where you see the first window of the page just as it is. y: so many pixels further down
    front(y = 0) { const { r, u, d } = K.plane, f = cross(r, u); return { e: add(K.on(W / 2, H / 2 + y), f, d), r, u, f } },
    // Turned from looking along -z: yaw to the left, pitch down, roll against the clock
    turned(yaw = 0, pitch = 0, roll = 0) {
      const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), r = [cy, 0, -sy], u = [-sy * sp, cp, -cy * sp], f = [sy * cp, sp, cy * cp], c = Math.cos(roll), s = Math.sin(roll)
      return { r: add([r[0] * c, r[1] * c, r[2] * c], u, s), u: add([u[0] * c, u[1] * c, u[2] * c], r, -s), f }
    },
    view(e, { r, u, f }) { S.view(e, r, u, f) },
    // Where a photo is in the cloud right now, as far as the cloud has turned by itself or been turned
    cloud(i) { const h = K.home, o = i * 3, x = h[o], y = h[o + 1], z = h[o + 2]; return [x * spun[0] + y * spun[1] + z * spun[2], x * spun[3] + y * spun[4] + z * spun[5], x * spun[6] + y * spun[7] + z * spun[8]] },
    // How large it is on the page. In the cloud it's K.full
    big: i => spots[i].h * K.px / card[i * 2 + 1],
    // Hang a photo at a point in space, so large. r, u: where its right side and its top point, if it doesn't look at you
    put(i, p, s, r, u) {
      const o = i * 3
      pos[o] = p[0]; pos[o + 1] = p[1]; pos[o + 2] = p[2]; size[i] = s; alpha[i] = 1; dim[i] = 0
      if (S.tilted[i] = r ? 1 : 0) for (let k = 0; k < 3; k++) { S.right[o + k] = r[k]; S.top[o + k] = u[k] }
    },
    grow: (a, b, t) => a * (b / a) ** t, // from one size to another, evenly for the eye
    // The page's line, in space
    page(s) { const w = way[Math.round(clamp(s) * M)] ?? [0, 0]; return K.on(w[0], w[1]) },
    // A point of the window at a distance in front of you, and the other way round: [x, y, distance]
    at(x, y, d) { const k = d * TAN * 2 / H; return add(add(add(S.eye, S.r, (x - W / 2) * k), S.u, (H / 2 - y) * k), S.f, -d) },
    // Would photo i be seen in the window, at p and so large? room: with so many pixels around the window
    inside(i, p, s, room = 0) { const [x, y, d] = S.project(...p), k = H / 2 / TAN / Math.max(.05, d), w = card[i * 2] * s * k / 2 + room, h = card[i * 2 + 1] * s * k / 2 + room; return d > .5 && x + w > 0 && x - w < W && y + h > 0 && y - h < H },
    // Rings for the line: ring(point, its radius in pixels). They look at you
    rings: [], ring(p, r = 5, ink = 1) { K.rings.push([p, r, ink]) },
  }
  const W0 = straight(K)

  // ---------- the cloud ----------

  // Most photos hang together by likeness, the rest drift all around, and none too close to another. The nearer to the top of the page, the nearer
  // to the middle of the cloud, so those that hang in the first window are in sight from the beginning, however the cloud has turned
  if (flown?.home?.length === N * 3) {
    // We already have the final seats, including the ones nearest the front. Keep them for a change of orientation too.
    K.home.set(flown.home)
    W0.seats(P.map((_, i) => flown.home.slice(i * 3, i * 3 + 3)), S.W)
  } else {
    const all = Array.from({ length: N }, (_, i) => {
      if (hash(i, 9) < .62) return P[i].pos.map((v, a) => v * [1.35, 1.15, 1.35][a])
      const up = hash(i, 10) * 2 - 1, turn = hash(i, 11) * Math.PI * 2, far = 20 + 74 * Math.cbrt(hash(i, 12)), flat = Math.sqrt(1 - up * up)
      return [Math.cos(turn) * flat * far, up * far * .7, Math.sin(turn) * flat * far]
    })
    const APART = 8.2
    const separate = (a, j) => {
      for (; j < N; j++) {
        const b = all[j], x = b[0] - a[0]
        if (Math.abs(x) >= APART) continue
        const y = (b[1] - a[1]) * 1.25, z = b[2] - a[2]
        if (x * x + y * y + z * z > APART * APART) continue
        const d = Math.hypot(x, y, z)
        if (d >= APART) continue
        const k = (APART - d) / (d || 1) * .28
        a[0] -= x * k; a[1] -= y * k * .8; a[2] -= z * k; b[0] += x * k; b[1] += y * k * .8; b[2] += z * k
      }
    }
    for (let n = 0; n < 60; n++) for (let i = 0; i < N; i++) separate(all[i], i + 1)
    const rank = all.map((p, i) => [Math.hypot(p[0], p[1] * 1.3, p[2]) * (1 + hash(i, 20) * .25), p]).sort((a, b) => a[0] - b[0])
    rank.forEach(([, p], i) => K.home.set(p, i * 3))
    W0.seats(rank.map(r => r[1])) // the way has them sit differently, in the same places
  }

  // ---------- what the visitor is doing ----------

  let q = 0, mx = 0, my = 0, ex = 0, ey = 0, auto = null, moved = 0, fingers = 0
  // Android may round an instant jump down to a physical pixel. A fraction of a CSS pixel short is still the end.
  const target = () => scrollY >= RUN - 1 ? 1 : clamp(scrollY / RUN)
  on(window, "pointermove", e => { if (e.pointerType === "mouse") { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5 } })
  // Before you scroll, drag to turn the cloud. On touch screens a sideways swipe turns it and an up or down swipe still scrolls.
  let held = null, turn = 0, tilt = 0, vt = 0, vl = 0
  on(space, "pointerdown", e => {
    if (!e.isPrimary || e.button || q > .05) return
    held = { x: e.clientX, y: e.clientY, at: performance.now() }
    vt = vl = 0
    space.setPointerCapture(e.pointerId)
    root.classList.add("turning")
  })
  on(space, "pointermove", e => {
    if (!held || !e.isPrimary) return
    const now = performance.now(), dt = Math.max(8, now - held.at) / 1000, dx = -(e.clientX - held.x) * .0045, dy = (e.clientY - held.y) * .0035
    turn += dx; tilt = clamp(tilt + dy, -1.1, 1.1)
    vt = mix(vt, dx / dt, .4); vl = mix(vl, dy / dt, .4)
    held = { x: e.clientX, y: e.clientY, at: now }
  })
  const release = () => {
    if (!held) return
    if (performance.now() - held.at > 80) vt = vl = 0
    held = null
    root.classList.remove("turning")
  }
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) on(space, ev, release)
  // By itself, all the way there, at an even pace
  const jump = top => scrollTo({ top, behavior: "instant" })
  hint.onclick = () => auto = { from: scrollY, to: RUN, at: performance.now(), ms: 7000 }
  for (const ev of ["wheel", "touchstart", "keydown", "pointerdown"]) on(window, ev, e => { if (!hint.contains(e.target)) auto = null }, { passive: true })
  on(window, "scroll", () => moved = performance.now(), { passive: true })
  for (const ev of ["touchstart", "touchend", "touchcancel"]) on(window, ev, e => { fingers = e.touches.length; moved = performance.now() }, { passive: true, capture: true })

  // ---------- where you are ----------

  // It begins at the top, in the cloud, wherever the browser thinks you were
  history.scrollRestoration = "manual"
  jump(0)
  measure()
  // Who leaves and comes back, or loads the page again, is where they were: in the cloud, or so far down the Timeline (LANDING in build.mjs).
  // That's noted as it happens. A browser doesn't keep what's noted while it leaves
  let noted = 0
  const note = () => { const v = up ? "cloud" : Math.max(0, Math.round(scrollY - RUN)); noted = performance.now(); try { if (history.state?.landing !== v) history.replaceState({ ...history.state, landing: v }, "") } catch { } }
  // A year or a trip from the menu, a photo that Find leads to: that's on the Timeline, so the cloud is over
  const aim = () => { try { const e = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); return e && main.contains(e) ? e : null } catch { return null } }
  // A keyboard visitor can tab straight into the gallery under the sky. Show what they reached.
  on(main, "focusin", e => { if (up) { leave(0); e.target.scrollIntoView({ block: "nearest", behavior: "instant" }) } })
  on(window, "hashchange", () => { const e = aim(); leave(up ? 0 : scrollY - RUN); if (e) { settled(); e.scrollIntoView({ behavior: "instant" }) } })
  // In Edit mode the Timeline is for arranging, so there's none of this (app/ui/photos.js)
  const editing = new MutationObserver(() => { if (root.classList.contains("tools")) leave(up ? 0 : scrollY - RUN) })
  editing.observe(root, { attributes: true, attributeFilter: ["class"] })
  signal.addEventListener("abort", () => editing.disconnect(), { once: true })
  // In a window of another height, or a phone that's been turned, the way through the photos is longer or shorter. You stay where you are on it
  let part = 0, long = RUN
  on(window, "scroll", () => { if (RUN === long) part = scrollY / RUN }, { passive: true })
  // Chrome's address bar can resize the window throughout a swipe. If the canvas and page stayed put, so can all
  // the measurements of the photos, the menu and the flight. A resize sent by the app still means it rearranged photos.
  const stable = window.AHEAD.stable = () => sky.clientWidth === W && sky.clientHeight === H && density === devicePixelRatio && Math.abs(document.body.offsetHeight - tall) <= 1
  on(window, "resize", e => {
    if (e.isTrusted && stable()) return
    const p = part, y = scrollY - long
    relay()
    if (RUN !== long) jump(p < 1 ? p * RUN : RUN + y)
    long = RUN
  })

  // ---------- each frame ----------

  // A tall narrow window sees less of the burst before it leaves the sides, so everything runs slower there
  const pace = clamp(mix(1.7, 1, (innerWidth / innerHeight - .5) / .8), 1, 1.7)
  let ready = 0, shown = 0, begun = 0, last = 0, spin = .35, up = true, rested = 0, said = false

  function frame(now) {
    if (over) return
    if (posing && begun) return pose()
    requestAnimationFrame(frame)
    if (posing && !ready) return // the waiting page only needs a single picture once the sheet arrives
    const dt = Math.min(.05, (now - (last || now)) / 1000)
    last = now
    // The line draws as the thumbnails arrive
    shown += (loaded - shown) * (1 - Math.exp(-dt * 7 / pace))
    if (!begun && ready && (skip || shown > .985)) { begun = now; shown = 1; root.classList.add("lit") }
    const t2 = skip ? (begun ? 99 : 0) : begun ? (now - begun) / 1000 / pace : 0
    if (t2 > (skip ? 0 : 1.15) && !root.classList.contains("named")) root.classList.add("named")

    if (auto) { const k = clamp((now - auto.at) / auto.ms); jump(mix(auto.from, auto.to, k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)); if (k >= 1) auto = null }
    const to = target()
    q += (to - q) * (1 - Math.exp(-dt * 7)); if (Math.abs(to - q) < .0004) q = to
    // Once everything hangs still, the page itself takes over from the cloud, just as it is. When you go back up right away, the cloud does again.
    // And once you've stopped there, with no finger on the screen, the cloud is gone for good
    if (q === 1 && !up) { if (now - noted > 400) note(); if (!fingers && !auto && now - Math.max(moved, rested) > 300) leave(scrollY - RUN); return }
    if (!up) rise()
    draw(dt, (now - (flown ? begun || now : 0)) / 1000, t2)
    // The first frame is on the canvas. Reveal it as soon as the browser has had a chance to paint it.
    if (flown && begun && !said) { said = true; requestAnimationFrame(there) }
    if (q < 1) rested = now
    // The gallery takes over as soon as its own photos are ready. A sharp copy for the departing cloud must never hold it up.
    else if (now - rested > 4000 || seen.every(im => im.complete && !im.dataset.soft)) land(now)
  }
  const worded = [rail, guide, opener].filter(Boolean)
  function land(now) {
    up = false; rested = now; note()
    root.classList.remove("aloft")
    for (const { e } of heads) e.style.cssText = ""
    for (const x of worded) x.style.transform = x.style.opacity = ""
    if (guide) guide.firstElementChild.style.opacity = ""
    for (const n of names) n.style.cssText = ""
    hero.style.visibility = hint.style.visibility = "hidden"
  }
  function rise() { up = true; root.classList.add("aloft"); note() }
  // The cloud as it begins, before it has turned or anybody has done anything: where each photo is in that picture, as its middle in the
  // window, how high it is there and how far away, and where it sits in the cloud. It stands still from then on
  function pose() {
    const again = () => draw(0, 0, 99), at = k => { const r = S.rect(k); return [r.x + r.w / 2, r.y + r.h / 2, r.h, r.d] }, home = Array.from(K.home, v => Math.round(v * 1e3) / 1e3)
    K.home.set(home); again()
    window.AHEAD.is = { cast, W, H, fog: hazy, at, again, home }
  }

  const line = new Float32Array((M + 1) * 3), pairs = new Float32Array(M * 6)
  let hazy = [30, 134]
  function draw(dt, t, t2) {
    const free = 1 - smooth(q / .3), drawn = begun || skip ? 1 : shown
    ex += (mx - ex) * (1 - Math.exp(-dt * 3)); ey += (my - ey) * (1 - Math.exp(-dt * 3))
    if (!held) {
      // It keeps gliding after you let go, then drifts on by itself
      turn += vt * dt; tilt = clamp(tilt + vl * dt, -1.1, 1.1)
      vt *= Math.exp(-dt * 2.6); vl *= Math.exp(-dt * 4)
      if (begun && !posing && t > 0) spin += dt * .045 * (1 - smooth(q / .1))
    }
    // The cloud turns, and you stay where you are
    K.turn = [(a => a - Math.PI * 2 * Math.round(a / Math.PI / 2))(spin + turn - ex * .22), .08 + tilt + ey * .14]
    const b = K.turned(...K.turn.map(a => a * free))
    b.r.forEach((v, k) => spun[k] = v); b.u.forEach((v, k) => spun[3 + k] = v); b.f.forEach((v, k) => spun[6 + k] = v)
    K.rings.length = 0
    if (q > .78 && q < JOIN) follow?.()
    const drop = Math.min(0, RUN - scrollY), o = W0.frame(q, t, drop)
    // Until the burst is over you're closer
    const pull = t2 < 4 ? 1 - easeOut((t2 - 1) / 2.6) : 0
    if (pull > 0) S.view(add(S.eye, S.f, -40 * pull), S.r, S.u, S.f)
    // On the line, before the burst
    if (t2 < 3.4) for (let i = 0; i < N; i++) {
      const j = i * 3, h1 = hash(i, 1), along = (i + .5) / N, burst = easeOut((t2 - 1.05 - h1 * .35) / 1.9), k = 60 * TAN * W / H
      const l = add(add(add(S.eye, S.r, mix(-1, 1, along) * k), S.u, (hash(i, 2) - .5) * (3 + 9 * hash(i, 3))), S.f, (h1 - .5) * 6 - 60)
      for (let a = 0; a < 3; a++) pos[j + a] = mix(l[a], pos[j + a], burst)
      size[i] = mix(.8 * pop((t2 - along * .55) / .4) * (t2 > along * .55), size[i], burst)
    }
    S.draw({
      bg: BG, fog: hazy = o.fog.map(v => Math.max(12, v + pull * 30)), split: 44,
      warm: ready && !posing && !document.prerendering && q < .7 ? K.warm : null,
      under: () => {
        if (!o.line) return
        // The line starts flat, runs through the cloud and meets the page's stroke at its full width.
        const road = smooth((t2 - 1.1) / 1.6), k = 60 * TAN * W / H, wide = narrow ? 2 + smooth((q - .85) / (JOIN - .85)) : thick
        let n = 0
        for (let j = 0; j <= M; j++) {
          const s = j / M, p = o.line(s)
          if (road < 1) { const l = add(add(S.eye, S.r, mix(-1.05, 1.05, s) * k), S.f, -60); line.set(lerp(l, p, road), j * 3) } else line.set(p, j * 3)
          if (j && (j - 1) / M < drawn) { pairs.set(line.subarray(j * 3 - 3, j * 3 + 3), n); n += 6 }
        }
        S.lines(pairs.subarray(0, n), ACCENT, mix(1, o.ink, road) * (begun || !skip ? 1 : 0), wide)
        for (const [p, r, ink] of K.rings) {
          const [x, y, d] = S.project(...p)
          if (d < 1 || ink <= 0) continue
          const disc = [], rim = []
          for (const v of [r - wide * .5, wide * .5 - r]) disc.push(...K.at(x, y + v, d))
          for (let j = 0; j < 24; j++) for (const h of [j - .3, j + 1.3]) rim.push(...K.at(x + Math.cos(h / 12 * Math.PI) * r, y + Math.sin(h / 12 * Math.PI) * r, d))
          S.lines(disc, BG, ink, r * 2 - wide); S.lines(rim, ACCENT, ink, wide)
        }
      },
    })

    // The name comes at you and is gone
    const away = smooth(q / .13)
    hero.style.transform = `scale(${1 + away * 2.2}) translate3d(${-ex * 14}px,${-ey * 10}px,0)`
    hero.style.opacity = 1 - smooth((q - .02) / .09)
    hero.style.visibility = q > .13 ? "hidden" : ""
    hint.style.opacity = root.classList.contains("named") ? 1 - smooth(q / .05) : 0
    hint.style.visibility = q > .06 || !root.classList.contains("named") ? "hidden" : ""
    root.classList.toggle("gone", q > .02)
    for (const n of names) { n.style.opacity = smooth((q - .1) / .06); n.style.visibility = q > .1 ? "" : "hidden" }
    const rest = smooth((q - JOIN) / (1 - JOIN))
    root.classList.toggle("joined", !o.line)
    // A single fade for the strip over its solid stroke. Recoloring every stop on every frame can stall the reveal on a phone.
    if (narrow && guide) guide.firstElementChild.style.opacity = rest
    else rail.style.setProperty("--come", rest)
    if (!narrow) opener.style.opacity = 1 - rest
    // What's written in the first window hangs on the plane with the photos, and gets readable as you come closer and face it
    const face = dot(cross(K.plane.r, K.plane.u), S.f)
    for (const h of heads) {
      const c = [[h.x, h.y], [h.x + h.w, h.y], [h.x + h.w, h.y + h.h], [h.x, h.y + h.h]].map(([x, y]) => S.project(...K.on(x, y)))
      const e = Math.hypot(c[1][0] - c[0][0], c[1][1] - c[0][1]) / h.w, lit = Math.min(...c.map(p => p[2])) > 1 ? smooth((e - .25) / .5) * smooth((face - .75) / .2) * o.words : 0
      h.e.style.opacity = lit
      if (lit > 0) {
        if (!h.e.style.zIndex) {
          if (h.e.matches("h3,header")) h.e.style.position = "relative"
          h.e.style.zIndex = 5; h.e.style.pointerEvents = "none"; h.e.style.transformOrigin = "0 0"
        }
        h.e.style.transform = S.laid(c, h.w, h.h, h.x, h.y + drop)
      }
    }
  }

  function relay() { if (!over) { measure(); if (posing && begun) pose() } }
  // The first measurement already includes cached fonts and photos with space reserved for them.
  // A late font or a changed page height can still move the places the photos fly to.
  if (document.fonts?.status === "loading") document.fonts.ready.then(relay)
  on(window, "load", () => { if (!stable()) relay() })
  loading.then(() => { ready = 1 })
  if (document.prerendering) document.addEventListener("prerenderingchange", () => {
    flown = arriving()
    if (flown?.home?.length === N * 3) K.home.set(flown.home)
  }, { once: true })
  note()
  requestAnimationFrame(frame)
})()
