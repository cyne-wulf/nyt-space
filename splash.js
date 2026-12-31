// The front page. A line draws, the photos gather on it, burst into space, and scrolling flies
// through them until they sort themselves into the three ways in. The one you choose comes out of the cloud (flight.js).
(() => {
  const sky = $(".sky canvas"), title = $(".title"), hero = $(".hero"), hint = $(".hint"), roads = $$(".roads a"), nav = $(".roads"), name = $(".bar .site")
  const still = Motion.still, toggle = $(".motion")
  let calm = false
  try { calm = matchMedia("(prefers-reduced-motion: reduce)").matches } catch { }
  if (calm) { toggle.hidden = false; toggle.textContent = still ? "Play motion" : "Stop motion"; toggle.onclick = () => Motion.set(still ? "on" : "off") }

  // With only a few photos, each one is there more than once, so there is always something to fly past
  const own = SITE.photos.length, N = own * Math.ceil(Math.max(own, 260) / own), cast = Array.from({ length: N }, (_, i) => i % own), lap = i => Math.floor(i / own)

  let S = null
  // Leave room for the chosen page even on browsers with just six connections to the site.
  try { S = Space(sky, $(".near"), { cast, maxPending: 4 }) } catch (e) { console.warn(e) }
  if (!S) { root.classList.add("flat"); return }

  const P = cast.map(i => SITE.photos[i]), BG = hex("#121113"), LOCK = hex("#6dff8b"), WHITE = hex("#ece9ec"), { card, pos, size, dim, alpha } = S
  const D = 100, HALF = D * Math.tan(25 * Math.PI / 180) // the three ways in are laid out on a plane this far away
  const easeOut = t => 1 - (1 - clamp(t)) ** 4, pop = t => { t = clamp(t) - 1; return 1 + 2.4 * t ** 3 + 1.4 * t * t }
  const quint = t => (t = clamp(t), t < .5 ? 16 * t ** 5 : 1 - (2 - 2 * t) ** 5 / 2)

  // Newest first. The first of the three is a small Timeline, so it has the photos of the real one, and the others are dealt out between the
  // two beside it, in no order for the Viewfinder. Without enough of either, all are dealt out between the three. A photo that comes round
  // again goes to the next one.
  const group = new Uint8Array(N), G = [[], [], []], best = SITE.photos.filter(p => p.top).length, apart = best > 40 && own - best > 80
  for (let i = N - 1, k = 0; i >= 0; i--) { group[i] = ((apart ? P[i].top ? 0 : 1 + k++ % 2 : k++ % own) + lap(i)) % 3; G[group[i]].push(i) }
  for (let l = G[2], i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] }
  G[0].sort((a, b) => lap(a) - lap(b) || P[a].t - P[b].t || b - a)
  const fit = (i, w, h) => Math.min(w / card[i * 2], h / card[i * 2 + 1])

  // ---------- where the words are decides where the photos go ----------

  let W, H, unit, R = [], rows = [], tall = 0, rings = [], cell = 80, narrow = false, roof = 66, soft = 60, top = 0
  function measure() {
    S.resize()
    W = S.W; H = S.H; unit = HALF * 2 / H
    const at = roads.map(a => a.getBoundingClientRect()), low = H < 480
    narrow = at[1].top > at[0].top // one above the other, as on a phone
    R = roads.map((a, k) => {
      const r = at[k], b = $("b", a).getBoundingClientRect(), top = r.top + (narrow ? 14 : H * .1), bottom = b.top - (narrow ? 6 : 26)
      return { left: b.left, right: r.right - (narrow ? 16 : 28), top, bottom, x: (b.left + r.right - (narrow ? 16 : 28)) / 2, y: (top + bottom) / 2, w: r.right - (narrow ? 16 : 28) - b.left, h: bottom - top }
    })
    // With very little height, as on a phone that also has the app's strip, the rows get smaller and closer, so there's always one to see
    const t = R[0], tight = Math.min(1, t.h / 86)
    // Where the line starts, and how far a photo goes before it's all there. A phone held sideways has little height for either
    roof = narrow ? t.top : low ? 52 : 66; soft = (narrow || low ? 22 : 60) * tight ** 2
    // Timeline: rows of photos hanging off the line, a ring where each trip starts
    const x0 = 30, max = t.w - x0, high = clamp(t.h / 8.5, 38, 84) * tight, gap = 5
    rows = []; rings = []; tall = 0
    let row = [], wide = 0, trip = -1, stop = null
    const flush = full => {
      if (!row.length) return
      const f = full ? (max - gap * (row.length - 1)) / wide : 1, h = high * f
      let x = x0
      for (const [i, a] of row) { rows.push([i, x + h * a / 2, tall + h / 2, h]); x += h * a + gap }
      tall += h + gap; row = []; wide = 0
    }
    for (const i of G[0]) {
      const a = P[i].w / P[i].h
      if (P[i].t !== trip) { flush(); trip = P[i].t; tall += 26 * tight ** 2 }
      if (P[i].t + "/" + P[i].p !== stop) { stop = P[i].t + "/" + P[i].p; if (rings.at(-1) !== tall + 9) rings.push(tall + 9) }
      row.push([i, a]); wide += a * high
      if (wide + gap * (row.length - 1) > max) flush(true)
    }
    flush()
    // The newest are at the top when you get there
    if (rows.length) top = rows[0][2] + (narrow ? t.top - 90 - (t.top + t.bottom - rows[0][3] * .4) / 2 : -124 - roof - soft)
    cell = (narrow ? R[2].h / 2.6 : R[2].w / 5.2)
  }

  // A point on the screen, as a place in front of the camera
  const V = [0, 0, 0]
  const put = (o, k, x, y, d) => { const { eye, r, u, f } = S; for (let a = 0; a < 3; a++) o[k + a] = eye[a] + r[a] * x + u[a] * y - f[a] * d }
  const sx = x => (x - W / 2) * unit, sy = y => (H / 2 - y) * unit

  // ---------- what the visitor is doing ----------

  let q = 0, mx = 0, my = 0, ex = 0, ey = 0, over = -1, go = -1, auto = null
  const lift = [0, 0, 0], shade = [0, 0, 0]
  const target = () => clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight))
  addEventListener("pointermove", e => { if (e.pointerType === "mouse") { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5 } })
  // Before you scroll, drag to turn the cloud. On touch screens a sideways swipe turns it and an up or down swipe still scrolls.
  const run = $(".run")
  let held = null, turn = 0, tilt = 0, vt = 0, vl = 0
  run.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button || q > .05) return
    held = { x: e.clientX, y: e.clientY, at: performance.now() }
    vt = vl = 0
    run.setPointerCapture(e.pointerId)
    root.classList.add("turning")
  })
  run.addEventListener("pointermove", e => {
    if (!held || !e.isPrimary) return
    const now = performance.now(), dt = Math.max(8, now - held.at) / 1000, dx = -(e.clientX - held.x) * .0045, dy = (e.clientY - held.y) * .0035
    turn += dx; tilt = clamp(tilt + dy, -1.1, 1.1)
    vt = mix(vt, dx / dt, .4); vl = mix(vl, dy / dt, .4)
    held = { x: e.clientX, y: e.clientY, at: now }
  })
  const release = () => {
    if (!held) return
    if (still || performance.now() - held.at > 80) vt = vl = 0
    held = null
    root.classList.remove("turning")
  }
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) run.addEventListener(ev, release)
  const end = () => root.scrollHeight - innerHeight
  roads.forEach((a, k) => {
    a.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") over = k })
    a.addEventListener("pointerleave", () => { over = -1 })
    a.addEventListener("focus", () => { if (a.matches(":focus-visible")) { over = k; auto = null; scrollTo({ top: end(), behavior: "instant" }) } })
    a.addEventListener("blur", () => { over = -1 })
    // A fast scroll can get here before the first sheet has finished loading.
    a.addEventListener("click", e => { if (!still && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); F.choose(k) } })
  })
  addEventListener("pageshow", e => { if (e.persisted) over = -1 })
  hint.onclick = () => { if (still) scrollTo(0, end()); else auto = { from: scrollY, at: performance.now(), ms: 6500 } }
  for (const ev of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(ev, e => { if (e.target !== hint) auto = null }, { passive: true })
  addEventListener("resize", measure)
  // In a window of another height, or a phone that's been turned, the way through the photos is longer or shorter. You stay where you are
  // on it. A phone's address bar that comes and goes doesn't change it
  let part = target(), long = root.scrollHeight
  addEventListener("scroll", () => { if (root.scrollHeight === long) part = target() }, { passive: true })
  addEventListener("resize", () => { if (root.scrollHeight !== long) { long = root.scrollHeight; scrollTo({ top: part * end(), behavior: "instant" }) } })

  // ---------- the viewfinder in the third column hunts for a photo ----------

  const side = Math.ceil(Math.sqrt(G[2].length)), wrap = (a, n) => a - n * Math.round(a / n)
  const mod = (a, n) => ((a % n) + n) % n, framed = (x, y) => { const i = G[2][mod(Math.round(y), side) * side + mod(Math.round(x), side)]; return i === undefined ? null : [i] }
  let gx = 3, gy = 3, tx = 3, ty = 3, hop = 0, fw = 0, fh = 0, locked = false

  // ---------- one line, three endings ----------

  // It starts flat, becomes the road ahead, then splits into the line, an orbit and a frame
  const M = 96, strands = [0, 1, 2].map(() => new Float32Array((M + 1) * 3))
  function strand(k, t, born, road, last, spin, ball) {
    const o = strands[k]
    for (let j = 0; j <= M; j++) {
      const s = j / M
      let x = mix(-1.05, 1.05, s) * 60 * HALF / D * W / H, y = 0, d = 60
      if (road > 0) {
        const far = 3.5 + s * s * 150, bend = Math.sin(s * 4.2 + t * .22 + q * 9) * s * s * 22 + mix(-1, 0, clamp(s * 3)) * .6
        x = mix(x, bend, road); y = mix(y, -2.1 - s * 5 + Math.sin(s * 5 + t * .17) * s * 6, road); d = mix(d, far, road)
      }
      if (last > 0) {
        const r = R[k], e = smooth(clamp(last * 1.5 - s * .5))
        let X, Y, Z = D
        if (k === 0) { X = r.left + 1.5; Y = mix(roof, r.bottom + (narrow ? 0 : 6), s) }
        else if (k === 1) { const a = s * Math.PI * 2 + spin, c = Math.cos(a) * ball * 1.2, n = Math.sin(a) * ball * 1.2; X = r.x + c * .97 - n * .06; Y = r.y + n * .3 + c * .24; Z = D - n * unit }
        else {
          const w = fw / 2 + 13, h = fh / 2 + 13, arm = Math.min(24, w, h), c = Math.min(3, Math.floor(s * 4)), v = (s * 4 - c) * 2 - 1, qx = c === 0 || c === 3 ? -1 : 1, qy = c < 2 ? -1 : 1
          X = r.x + qx * (w - (v > 0 ? v : 0) * arm); Y = r.y + qy * (h - (v < 0 ? -v : 0) * arm)
        }
        if (k === go && F.flies) [X, Y] = F.line(X, Y, j)
        x = mix(x, sx(X), e); y = mix(y, sy(Y), e); d = mix(d, Z, e)
      }
      put(o, j * 3, x, y, d)
    }
    const out = []
    for (let j = 0; j < M; j++) {
      if (j / M >= born || (k === 2 && last > .02 && (j + 1) % (M / 4) === 0)) continue
      out.push(...o.subarray(j * 3, j * 3 + 6))
    }
    return out
  }
  // How far the small Timeline has rolled. When you get there it waits a moment
  let hung = 0, rolled = 0
  const drift = () => still ? 700 : top + rolled

  // F: the photos of the way you choose fly to their places on that page
  const F = Flight(S, { P, own, D, M, roads, put, sx, sy, drawn: () => ({ roof, line: R[0].bottom + (narrow ? 0 : 6) }), hunted: () => ({ at: (x, y) => framed(x, y)?.[0], x: tx, y: ty, side }) })

  // ---------- each frame ----------

  // The intro plays whenever the site is opened or reloaded. Coming back from another page here skips it.
  const reload = performance.getEntriesByType("navigation")[0]?.type === "reload"
  let inside = false
  try { inside = !!sessionStorage.inside; sessionStorage.removeItem("inside") } catch { }
  if (reload) {
    // Start from the top, not from wherever the page was scrolled to
    history.scrollRestoration = "manual"
    scrollTo(0, 0)
    addEventListener("load", () => setTimeout(() => history.scrollRestoration = "auto", 100))
  }
  const skip = still || (inside && !reload) || scrollY > 60
  // A tall narrow window sees less of the burst before it leaves the sides, so everything runs slower there
  const pace = clamp(mix(1.7, 1, (innerWidth / innerHeight - .5) / .8), 1, 1.7)
  let ready = 0, loaded = 0, bar = 0, first = 0, last = 0, spin = .6, ball = 1
  if (scrollY > 60 || still) q = target()

  function place(i, t, t2, form, spun) {
    const o = i * 3, h1 = hash(i, 1), h2 = hash(i, 2), g = group[i]
    // In space
    let x = home[o], y = home[o + 1], z = home[o + 2], s = 1.15, a = 1
    // On the line, before the burst
    if (t2 < 3.4) {
      const along = i / N, burst = easeOut((t2 - 1.05 - h1 * .35) / 1.9)
      put(V, 0, mix(-1, 1, along) * 60 * HALF / D * W / H, (h2 - .5) * (3 + 9 * hash(i, 3)), 60 + (h1 - .5) * 6)
      x = mix(V[0], x, burst); y = mix(V[1], y, burst); z = mix(V[2], z, burst)
      s = mix(.62 * pop((t2 - along * .55) / .4) * (t2 > along * .55), s, burst)
    }
    // At the crossroads
    const m = quint(clamp(form * 1.5 - h1 * .5))
    if (m > 0) {
      const r = R[g]
      let X, Y, Z = D, k = 1, b = 1, dark = 0
      if (g === 0) {
        const c = spots.get(i), run = Math.max(tall, r.h + 400)
        Y = ((c[2] - drift()) % run + run) % run + (narrow ? r.top - 90 : -110); X = r.left + c[1]; k = c[3]
        b = clamp((r.bottom - Y - k * .4) / soft) * clamp((Y - roof - (narrow ? 0 : 14)) / soft); k = k * unit / card[i * 2 + 1]
        if (over === 0 || lift[0] > .01) { X = r.left + (X - r.left) * (1 + lift[0] * .05); k *= 1 + lift[0] * .05 }
      } else if (g === 1) {
        const c = Math.cos(spun), n = Math.sin(spun), v = globe.get(i), f = ball * (1 + lift[1] * .12)
        X = r.x + (v[0] * c + v[2] * n) * f; Y = r.y - v[1] * f; Z = D - (v[2] * c - v[0] * n) * f * unit; k = ball * .0056 * (narrow ? 1.3 : Math.max(1, 700 / H)) * (1 + lift[1] * .12)
      } else {
        const j = slot[i], dx = wrap(j % side - gx, side), dy = wrap(Math.floor(j / side) - gy, side), d = Math.hypot(dx, dy), near = Math.exp(-d * d * 3)
        X = r.x + dx * cell + Math.tanh(dx * 1.6) * Math.max(0, fw / 2 - cell * .2); Y = r.y + dy * cell * .8 + Math.tanh(dy * 1.6) * Math.max(0, fh / 2 - cell * .2)
        k = mix(fit(i, cell * .8 * unit, cell * .62 * unit), fit(i, r.w * .62 * unit, r.h * .46 * unit), near) * (1 + lift[2] * .08)
        dark = (1 - near) * .5
        b = clamp((r.right + 10 - X) / 40) * clamp((X - r.left + 10) / 40) * clamp((r.bottom + 10 - Y) / 50) * (narrow ? clamp((Y - r.top) / 20) : 1)
      }
      put(V, 0, sx(X), sy(Y), Z)
      x = mix(x, V[0], m); y = mix(y, V[1], m); z = mix(z, V[2], m); s = mix(s, k, m); a = mix(a, b, m)
      dim[i] = mix(0, Math.max(dark, shade[g] * .7), m)
    } else dim[i] = 0
    pos[o] = x; pos[o + 1] = y; pos[o + 2] = z; size[i] = s; alpha[i] = a
  }

  // Most photos hang together by likeness; the rest drift all around, so there is always something to fly past
  const home = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    if (!lap(i) && hash(i, 9) < .56) { P[i].pos.forEach((v, a) => home[i * 3 + a] = v * [1.35, 1.15, 1.35][a]); continue }
    const up = hash(i, 10) * 2 - 1, turn = hash(i, 11) * Math.PI * 2, far = 22 + 100 * Math.cbrt(hash(i, 12)), flat = Math.sqrt(1 - up * up)
    home[i * 3] = Math.cos(turn) * flat * far; home[i * 3 + 1] = up * far * .7; home[i * 3 + 2] = Math.sin(turn) * flat * far
  }
  const globe = new Map(G[1].map((i, j, l) => { const y = 1 - (2 * j + 1) / l.length, w = Math.sqrt(1 - y * y), a = j * 2.39996, d = .72 + .28 * hash(i, 13); return [i, [Math.cos(a) * w * d, y * d, Math.sin(a) * w * d]] }))

  const spots = new Map(), slot = new Int32Array(N)
  G[2].forEach((i, j) => slot[i] = j)

  function frame(now) {
    const gone = now - (last || now), dt = Math.min(.05, gone / 1000)
    last = now; go = F.tick(dt, ready && q >= .92)
    const flies = F.flies
    // While they fly everything else stands still, so they can go back to where they were
    if (flies) slept += gone
    const t = still ? 0 : (now - slept) / 1000
    if (F.rests) return void (raf = requestAnimationFrame(frame))
    if (auto) { const k = (now - auto.at) / auto.ms; scrollTo(0, mix(auto.from, end(), k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)); if (k >= 1) auto = null }
    if (go < 0 || F.waiting) q = still ? (target() < .5 ? 0 : 1) : q + ((F.waiting ? 1 : target()) - q) * (1 - Math.exp(-dt * 7))

    // The line draws as the thumbnails arrive
    bar += (loaded - bar) * (1 - Math.exp(-dt * 7 / pace))
    if (!first && ready && (skip || bar > .985)) { first = now; bar = 1; root.classList.add("lit") }
    const t2 = skip ? (first ? 99 : 0) : first ? (now - first) / 1000 / pace : 0
    if (t2 > (skip ? 0 : 1.15)) root.classList.add("named")

    const fly = smooth(q / .62), form = clamp((q - .4) / .52), arrive = smooth((q - .8) / .16)
    for (let k = 0; k < 3; k++) { const f = 1 - Math.exp(-dt * 8), on = go < 0 ? over : F.lifts ? go : -1; lift[k] += ((on === k) - lift[k]) * f; shade[k] += ((on >= 0 && on !== k) - shade[k]) * f }
    ex += (mx - ex) * (1 - Math.exp(-dt * 3)); ey += (my - ey) * (1 - Math.exp(-dt * 3))

    if (!held) {
      // It keeps gliding after you let go, then drifts on by itself
      turn += vt * dt; tilt = clamp(tilt + vl * dt, -1.1, 1.1)
      vt *= Math.exp(-dt * 2.6); vl *= Math.exp(-dt * 4)
      if (!still) spin += dt * .045 * (1 - form)
    }
    const pull = t2 < 4 ? 1 - easeOut((t2 - 1) / 2.6) : 0, free = still ? 0 : 1 - arrive * .85
    const dist = mix(narrow ? 92 : 72, -34, fly) - pull * 40
    if (!F.look()) S.look(0, 0, 0, spin + turn + fly * 1.7 - ex * .22 * free, .08 + tilt * (1 - smooth(q / .3)) + Math.sin(fly * Math.PI) * .16 + ey * .14 * free, dist)

    if (form < .3) hung = rolled = 0
    else if (form >= 1 && !flies) { hung += dt; rolled += dt * 16 * smooth((hung - 2.5) / 2) }
    if (!still && q > .02) F.ready(q > .4)

    // The frame hops to another photo every couple of seconds
    ball = Math.min(R[1].w, R[1].h * 1.02) * .43
    if (form > .3) {
      if (!still && go < 0 && now > hop) { hop = now + 1900; const x = Math.round(tx), y = Math.round(ty); do { const a = Math.random() * 6.28; tx = x + Math.round(Math.cos(a) * 2.6); ty = y + Math.round(Math.sin(a) * 2.2) } while (!framed(tx, ty)) }
      const f = flies ? 0 : 1 - Math.exp(-dt * 6.5)
      gx += (tx - gx) * f; gy += (ty - gy) * f
      const c = framed(gx, gy)?.[0] ?? G[2][0], off = Math.hypot(tx - gx, ty - gy)
      const k = fit(c, R[2].w * .62, R[2].h * .46) * (1 + lift[2] * .08) * mix(1, .6, clamp(off))
      fw += (card[c * 2] * k - fw) * f * 1.4; fh += (card[c * 2 + 1] * k - fh) * f * 1.4
      locked = flies && go === 2 ? F.sure : off < .06
    }

    const spun = still ? .6 : t * .16
    for (let i = 0; i < N; i++) place(i, t, t2, form, spun)
    F.move()

    const ends = quint(clamp((form - .25) / .75)), road = smooth((t2 - 1.1) / 1.6), wide = (narrow ? 2 : 3), out = flies ? 1 - smooth(F.gone / .3) : 1, thick = k => k === go ? F.thick(wide) : wide
    const shown = first || skip ? 1 : bar
    const draws = [0, 1, 2].map(k => strand(k, t, shown, road, ends, still ? 0 : t * .1, ball))
    const ink = k => mix(1, .35, shade[k]) * (go < 0 || k === go && F.lined ? 1 : out) * mix(mix(1, .85, road), 1, ends) * (first || !skip ? 1 : 0)
    S.draw({
      focus: form > .5 && (go < 0 || go === 2) ? framed(tx, ty)?.[0] : -1,
      bg: BG, fog: F.fog([mix(dist * .5, 60, fly) + form * 150 + pull * 50, mix(dist + 62, 120, fly) + form * 220 + pull * 70].map(v => Math.max(12, v))), split: 44, sharpOff: F.covered,
      under: () => {
        draws.forEach((l, k) => { if ((k < 2 || ends < .5) && (ends > 0 || k === 0)) S.lines(l, ACCENT, ink(k), thick(k)) })
        if (ends > .95 && out > 0) {
          const run = Math.max(tall, R[0].h + 400), a = []
          for (const y of rings) {
            const Y = ((y - drift()) % run + run) % run + (narrow ? R[0].top - 90 : -110)
            if (Y < roof + (narrow ? 10 : 6) || Y > R[0].bottom - 20) continue
            for (let j = 0; j < 16; j++) for (const e of [j, j + 1]) { const n = e / 16 * Math.PI * 2; put(V, 0, sx(R[0].left + 1.5 + Math.cos(n) * 6.5), sy(Y + Math.sin(n) * 6.5), D); a.push(...V) }
          }
          S.lines(a, ACCENT, ink(0) * out * smooth((ends - .95) / .05), wide)
        }
      },
      over: () => {
        if (ends >= .5) S.lines(draws[2], locked ? LOCK : WHITE, ink(2), thick(2))
        // The near half of the orbit passes in front of the photos
        if (ends > .9) { const l = draws[1], front = []; for (let j = 0; j < l.length; j += 6) { const m = j / 6 / M * Math.PI * 2 + (still ? 0 : t * .1); if (Math.sin(m) > 0) front.push(...l.slice(j, j + 6)) } S.lines(front, ACCENT, ink(1) * smooth((ends - .9) / .1), wide) }
      },
    })

    // Words
    const away = smooth(q / .13)
    hero.style.transform = still ? "" : `scale(${1 + away * 2.2}) translate3d(${-ex * 14}px,${-ey * 10}px,0)`
    hero.style.opacity = 1 - smooth((q - .02) / .09)
    hero.style.visibility = q > .13 ? "hidden" : ""
    hint.style.opacity = root.classList.contains("named") ? 1 - smooth(q / .05) : 0
    hint.style.visibility = q > .06 || !root.classList.contains("named") ? "hidden" : ""
    root.classList.toggle("gone", q > .02)
    name.style.opacity = smooth((q - .1) / .06)
    name.style.visibility = q > .1 ? "" : "hidden"
    nav.style.opacity = arrive * out
    nav.classList.toggle("there", arrive > .4)
    roads.forEach((a, k) => a.style.opacity = 1 - shade[k] * .6)
    next(now, t2)
  }

  // ---------- left alone, it becomes a picture frame ----------

  // After five seconds without any input, and with nothing under way, easel.js takes over, and this page rests until someone's back. A mouse
  // that only trembles on its table doesn't count as input. Once the browser has taken over, with a menu of its own for instance, nothing
  // tells when that's closed again, so then it waits for whatever comes next
  let since = 0, down = 0, at = null, hear = null, up = false, raf = 0, slept = 0
  const moved = e => { const far = at ? Math.hypot(e.clientX - at.x, e.clientY - at.y) : 0; if (!at || far > 3 || e.timeStamp - at.t > 1000) at = { x: e.clientX, y: e.clientY, t: e.timeStamp }; return far > 3 }
  for (const ev of "pointermove pointerdown pointerup pointercancel touchstart touchmove touchend touchcancel wheel keydown scroll resize focusin dragover contextmenu visibilitychange pageshow".split(" ")) addEventListener(ev, e => {
    down = e.touches?.length ?? e.buttons ?? down
    if (ev === "resize") at = null // it's the window that has moved
    if (ev !== "pointermove" || moved(e)) { since = /menu|cancel/.test(ev) ? Infinity : performance.now(); hear?.(e) }
    // An iPad only keeps its screen on for a page from the Home Screen that has asked for that during a touch
    if (ev === "touchend" && navigator.standalone) navigator.wakeLock?.request("screen").then(l => l.release(), () => { })
  }, { capture: true, passive: true })
  const busy = () => down || auto || held || go >= 0 || window.leaving || Math.abs(vt) + Math.abs(vl) > .01 || !still && Math.abs(target() - q) > .002 || root.classList.contains("menu-open") || $("dialog[open],.said.fresh,.risen") || window.visualViewport?.scale > 1.01 || navigator.connection?.saveData
  const rest = () => { cancelAnimationFrame(raf); raf = 0 }
  const wake = () => { if (raf) return; const gone = performance.now() - last; last += gone; slept += gone; hop += gone; raf = requestAnimationFrame(frame) }
  // Whoever is at the three ways in for the first time has something to read there, so they get twice as long. In the app you know them
  const reads = () => nav.classList.contains("there") && !window.VIEW && !store.get("ways")
  function next(now, t2) {
    raf = requestAnimationFrame(frame)
    if (t2 < 4) since = now // the opening
    const quiet = now - since
    if (up || quiet < 5e3 || quiet < 1e4 && reads()) return
    if (busy()) return void (since += 1e3)
    if (reads()) store.set("ways", 1)
    const was = since; up = true
    // Photos that can't be loaded now aren't asked for again before a minute has passed
    import(`./easel.js${BUILD}`).then(m => m.easel({ alone: () => since === was && !busy(), hear: f => hear = f, rest, wake })).then(() => 0, e => { console.warn(e); return 6e4 }).then(ms => { up = false; since = performance.now() + ms })
  }

  const relay = () => { measure(); spots.clear(); for (const r of rows) spots.set(r[0], r) }
  addEventListener("resize", relay)
  relay()
  document.fonts?.ready.then(relay)
  if (still) { tx = gx = 4; ty = gy = 3 }
  S.load(p => loaded = Math.max(loaded, p)).then(() => { ready = 1 })
  requestAnimationFrame(frame)
})()
