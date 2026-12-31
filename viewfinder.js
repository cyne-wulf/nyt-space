// An endless wall of every photo in random order. Whatever is in the middle is in focus.
(() => {
  const field = $(".field"), ret = $(".reticle"), at = $(".at"), hud = $(".hud"), P = SITE.photos, N = P.length, SHEET = SITE.sheet
  const still = Motion.still, toggle = $(".motion")
  if (Motion.asked) { toggle.hidden = false; toggle.onclick = () => Motion.set("on") }

  // Straight out of the front page's cloud, the wall is there already, with one of its photos in focus (flight.js, layout.js)
  let given = cloud?.order?.length === N ? cloud : null
  // The photo the front page's frame was on when you chose this page (flight.js). Where the wall couldn't come along, it's still that one
  let first = -1
  try { const f = JSON.parse(sessionStorage.focus ?? "null"); delete sessionStorage.focus; if (Date.now() - f?.at < 2e4) first = P.findIndex(p => p.id === f.id) } catch { }
  // Back from the Timeline, or from wherever else it went, the wall is as it was
  let kept = null
  try { if (!given && performance.getEntriesByType("navigation")[0]?.type === "back_forward") kept = JSON.parse(sessionStorage.wall ?? "null") } catch { }
  if (kept?.order?.length !== N || !(kept.mid >= 0 && kept.mid < N)) kept = null
  addEventListener("pagehide", () => { try { sessionStorage.wall = JSON.stringify({ order: deal, mid: on }) } catch { } })
  // A new order on every visit
  const deal = given?.order ?? kept?.order ?? Array.from({ length: N }, (_, i) => i)
  if (!given && !kept) for (let i = N - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deal[i], deal[j]] = [deal[j], deal[i]] }
  const [ROWS, COLS] = Opens.grid(N), mod = (a, n) => ((a % n) + n) % n
  const who = (c, r) => deal[(mod(c, COLS) * ROWS + mod(r, ROWS)) % N]
  const seat = new Map(deal.map((i, k) => [i, k]))

  let W, H, CW, CH, wall = null, pool = [], cx = 0, cy = 0, tx = 0, ty = 0, vx = 0, vy = 0, idle = 0, on = -1, held = -1, lock = null, drag = null, open = given ? 1 : 0, fw = 0, fh = 0, cell = null, race = null
  let aim = { c: NaN, r: NaN, i: -1, at: 0 }, landed = given ? -1e4 : 0
  const born = given ? -1e4 : performance.now(), full = t => wall.full(t.h)

  function size() {
    W = field.clientWidth; H = field.clientHeight; wall = Opens.viewfinder(W, H); ({ CW, CH } = wall)
    const nx = Math.ceil(W / CW) + 5, ny = Math.ceil(H / CH) + 5
    field.textContent = ""; pool = []; cell = null
    for (let i = 0; i < nx * ny; i++) {
      const e = document.createElement("div"), th = document.createElement("div")
      e.className = "t"; e.append(th); field.append(e)
      pool.push({ e, th, i: i % nx, j: Math.floor(i / nx), nx, ny, p: -1 })
    }
  }
  function fill(t, i) {
    const p = P[i], [w, h] = wall.tile(p), k = 82 / SHEET.tile
    t.p = i; t.w = w; t.h = h
    t.th.textContent = ""
    t.th.look = `${p.c} url(${SHEET.src}) ${-(i % SHEET.cols) * 82}px ${-Math.floor(i / SHEET.cols) * 82}px/${SHEET.w * k}px ${SHEET.h * k}px`
    t.th.style.cssText = `width:${w}px;height:${h}px;background:${t.th.look}`
  }
  // Real pictures, fetched and decoded before they are needed so none of them pops in
  const real = new Map()
  function load(i) {
    let x = real.get(i)
    if (x) real.delete(i)
    else {
      const im = new Image()
      x = { im, ok: false }
      im.alt = ""; im.draggable = false
      im.src = Opens.sharp(P[i])
      x.done = im.decode().then(() => x.ok = true, () => { if (real.get(i) === x) real.delete(i) })
    }
    real.set(i, x)
    if (real.size > 24) real.delete(real.keys().next().value)
    return x.done
  }
  // Lays the real picture over the thumbnail. With few photos the same one is on the wall several times, and its picture moves to the one
  // in the middle
  function sharpen(t) {
    const x = real.get(t.p)
    if (t.th.firstChild || !x?.ok) return
    const im = x.im
    wall.real(im, t.w, t.h)
    if (im.parentNode) im.parentNode.style.background = im.parentNode.look
    t.th.append(im)
    // Once it's there the thumbnail goes. Enlarged like this, its soft edge would show around the picture
    im.animate([{ opacity: 0 }, { opacity: 1 }], { duration: given ? 0 : 350, easing: "ease-out" }).finished.then(() => { if (im.parentNode === t.th) t.th.style.background = "none" }, () => {})
  }
  // Once a photo has settled, the four around it are the likeliest to come next
  function around() {
    const { c, r, i } = aim
    if (!navigator.connection?.saveData) load(i).then(() => { if (lock && aim.i === i) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) load(who(c + x, r + y)) })
  }
  // Works out where the wall will come to rest, and fetches that photo while it is still on its way
  function ahead(n, dt) {
    // It glides until it's slower than 1.1 places a second, and then goes to the nearest one (frame). Counted frame by frame as that does,
    // or the guess would be off by a third of a place after a long glide, and another photo after all
    const v = Math.hypot(vx, vy), far = v > 1.1 ? (1 - 1.1 / v) * (dt ? dt / (1 - Math.exp(-dt * 3.4)) : 1 / 3.4) : 0, c = Math.round(race ? race.x1 : tx + vx * far), r = Math.round(race ? race.y1 : ty + vy * far)
    if (c !== aim.c || r !== aim.r) aim = { c, r, i: who(c, r), at: n }
    else if (aim.at && (race || n - aim.at > 60)) { aim.at = 0; load(aim.i) }
  }

  // On the way into the Timeline, into.js holds the wall still and draws the photos itself.
  const Wall = window.Wall = {
    held: false,
    // The wall can already lift into the Timeline while the opening spin is still finding its photo.
    get free() { return !drag && !Show.isOpen && pool.some(t => !t.hid && t.at) },
    get tiles() { return pool.filter(t => !t.hid && t.at) },
  }
  function frame(n) {
    const dt = Math.min(.05, (n - (frame.l || n)) / 1000)
    frame.l = n
    if (Wall.held) return requestAnimationFrame(frame)
    if (race) {
      const k = clamp((n - race.at) / race.ms), e = 1 - (1 - k) ** 4
      cx = tx = mix(race.x0, race.x1, e); cy = ty = mix(race.y0, race.y1, e)
      if (k >= 1) race = null
    } else {
      if (!drag) {
        tx += vx * dt; ty += vy * dt
        const k = Math.exp(-dt * 3.4); vx *= k; vy *= k
        if (n - idle > 120 && Math.hypot(vx, vy) < 1.1) { vx = vy = 0; tx += (Math.round(tx) - tx) * Math.min(1, dt * 7); ty += (Math.round(ty) - ty) * Math.min(1, dt * 7) }
      }
      const f = still ? 1 : 1 - Math.exp(-dt * 11)
      cx += (tx - cx) * f; cy += (ty - cy) * f
    }
    const sp = race ? Math.hypot(race.x1 - cx, race.y1 - cy) : Math.hypot(tx - cx, ty - cy) + Math.hypot(tx - Math.round(tx), ty - Math.round(ty))
    const a = still ? 1 : smooth((n - born) / 1200)
    ahead(n, dt)
    // The photo in focus shrinks back while you move fast, and on a slow connection waits a moment for its real picture before it grows
    if (sp > .5) landed = n
    const wait = !still && !real.get(aim.i)?.ok && n - landed < 800
    open += ((sp > .5 || wait ? .4 : 1) - open) * Math.min(1, dt * (still ? 60 : 6))
    for (const t of pool) {
      // A tile keeps its photo until it leaves one side of the wall, then comes back in on the other
      const c0 = Math.floor(cx) - Math.floor(t.nx / 2), r0 = Math.floor(cy) - Math.floor(t.ny / 2), c = t.c = c0 + mod(t.i - c0, t.nx), r = t.r = r0 + mod(t.j - r0, t.ny), i = who(c, r)
      if (t.p !== i) fill(t, i)
      const dx = c - cx, dy = r - cy, d = Math.hypot(dx, dy), [X, Y, s, o] = wall.at(dx, dy, full(t), fw, fh, open, a)
      if (X < -160 || X > W + 160 || Y < -160 || Y > H + 160) { if (t.hid !== 1) { t.hid = 1; t.e.style.visibility = "hidden" } continue }
      if (t.hid) { t.hid = 0; t.e.style.visibility = "" }
      t.e.style.opacity = o.toFixed(3); t.at = [X, Y, s, o]
      wall.move(t.e, X, Y, s)
      const cl = d < .62 ? 0 : 1
      if (cl !== t.cl) { t.cl = cl; t.e.className = cl ? "t far" : "t" }
      if (d < .5) { cell = t; if (i !== on) focus(i) }
      if (d < .5 || (c === aim.c && r === aim.r && i !== on)) sharpen(t)
    }
    const L = sp < .05 && !(drag && !drag.press) && !wait
    if (L !== lock) { lock = L; at.inert = !L && !drag?.link; ret.classList.toggle("lock", L); root.classList.toggle("locked", L) }
    // Also when an opened photo has moved the wall along, which never lets go of the lock
    if (L && held !== on) { held = on; label(); around() }
    years(n, dt)
    if (cell) {
      const s = CW / 100 * mix(1.1, full(cell), open), e = still || given ? 1 : Math.min(1, dt * 11)
      fw += (cell.w * s - fw) * e; fh += (cell.h * s - fh) * e
      wall.frame(ret, fw, fh)
    }
    requestAnimationFrame(frame)
  }

  // The years (Opens.scale). The year of the photo the wall will rest on comes under the mark, and pressing it leads to that year on the
  // Timeline. It only sets out once that has been the same photo for a moment, long enough for a finger to swipe again, so it stays
  // calm while photos fly past. And it has weight: it gathers speed, and comes to rest without going past. Where it's already on its way
  // and a nearer year turns out to be the one, it brakes harder for that (firm) instead of passing it and coming back
  const scale = Opens.scale(hud, P), SPRING = 7
  let ys = null, yv = 0, yt = null, shown = null, cand = -1, since = 0, firm = SPRING
  const leads = y => { scale.a.href = `timeline.html#${y}`; scale.a.setAttribute("aria-label", `${y} on the Timeline`) }
  function years(n, dt) {
    const i = lock || aim.i < 0 ? on : aim.i
    if (i < 0) return
    if (i !== cand) { cand = i; since = n }
    if (lock || race || ys === null || n - since > 220) {
      const t = scale.of(P[i])
      if (t !== yt) { yt = t; leads(scale.year(P[i])); firm = ys !== null && yv * (t - ys) > 0 ? clamp(Math.abs(yv / (t - ys)), SPRING, SPRING * 3) : SPRING }
    }
    if (ys === null || still) { ys = yt; yv = 0 }
    else if (ys !== yt) {
      const x = ys - yt, k = (yv + firm * x) * dt, e = Math.exp(-firm * dt)
      ys = yt + (x + k) * e; yv = (yv - firm * k) * e
      if (Math.abs(ys - yt) < .3 && Math.abs(yv) < 4) { ys = yt; yv = 0 }
    }
    if (ys !== shown) scale.put(shown = ys)
  }
  // A press leads to the year of the photo that's in focus right then, also if the scale is still on its way there. Another year on it
  // leads to that one
  scale.a.addEventListener("click", e => { const b = e.target.closest("b"); leads(b ? +b.textContent : scale.year(P[on])); setTimeout(() => cand >= 0 && leads(scale.year(P[cand]))) })

  // Date and exposure run live while you move; the place name settles when a photo locks
  function focus(i) {
    on = i
    Opens.tell(P[i], hud)
  }
  let said = ""
  function label() {
    const p = P[on], a = Pic.place(p), b = Pic.trip(p)
    field.setAttribute("aria-description", `${Pic.where(p)}, ${Pic.when(p)}`)
    if (said === a + b) return
    said = a + b
    Opens.name(p, at)
    if (!still && !given) at.animate([{ transform: "translateY(16%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "ease-out" })
  }
  addEventListener("words", () => { if (on >= 0) { focus(on); label() } }) // edited, in the app

  const stop = () => { race = null; vx = vy = 0 }
  // A far-off photo: the wall races past and settles on it
  function random() {
    const x0 = cx, y0 = cy, far = still ? 1 : Math.min(1, 1100 / W + .4)
    let dx, dy, tries = 0
    do { dx = Math.round((10 + Math.random() * 9) * far) * (Math.random() < .5 ? -1 : 1); dy = Math.round((Math.random() - .5) * 12) } while (who(Math.round(x0) + dx, Math.round(y0) + dy) === on && ++tries < 9)
    vx = vy = 0; drag = null
    if (still) { tx = cx = Math.round(x0) + dx; ty = cy = Math.round(y0) + dy; return }
    race = { at: performance.now(), ms: 1500, x0, y0, x1: Math.round(x0) + dx, y1: Math.round(y0) + dy }
  }

  addEventListener("wheel", e => {
    if (Show.isOpen || root.classList.contains("menu-open")) return
    if (e.ctrlKey) return
    e.preventDefault(); stop(); idle = performance.now()
    const s = e.shiftKey ? [e.deltaY || e.deltaX, 0] : [e.deltaX, e.deltaY], k = e.deltaMode ? 30 : 1
    tx += clamp(s[0] * k, -200, 200) / CW * .8; ty += clamp(s[1] * k, -200, 200) / CH * .8
  }, { passive: false })
  // A drag that begins on one of the links under the photo moves the wall like any other, and then it wasn't a press (link). Until it has
  // moved it is one (press), and the photo stays in focus, or the link would be gone from under the finger. From then on the wall has
  // the pointer, as in any drag, and the link itself stays on until it's let go (towed): Firefox tells one that's switched off nothing more
  const down = (e, link = null) => {
    if (!e.isPrimary || e.button) return
    stop(); tx = cx; ty = cy; drag = { x: e.clientX, y: e.clientY, m: 0, t: performance.now(), link, press: !!link }
    if (link) at.classList.add("towed"); else { field.setPointerCapture(e.pointerId); field.classList.add("drag") }
  }
  const move = e => {
    if (!drag || !e.isPrimary) return
    if (drag.press && drag.m + Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) try { field.setPointerCapture(e.pointerId) } catch { }
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, n = performance.now(), dt = Math.max(8, n - drag.t) / 1000
    drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY
    if (drag.press &&= drag.m <= 6) return // still a press on that link, which stays where it is under the finger
    tx -= dx / CW; ty -= dy / CH
    vx = mix(vx, -dx / CW / dt, .4); vy = mix(vy, -dy / CH / dt, .4)
    drag.x = e.clientX; drag.y = e.clientY; drag.t = n; idle = n
  }
  const up = e => {
    field.classList.remove("drag")
    const d = drag
    drag = null
    if (!d) return
    if (performance.now() - d.t > 80) vx = vy = 0
    if (d.link) { at.classList.remove("towed"); at.inert = !lock }
    dragged = d.link && d.m > 6
    if (d.m > 6 || d.link || e.type !== "pointerup") return
    // A click in a gap goes to the closest photo
    let b = null, close = null, least = 1e9
    for (const t of pool) {
      if (t.hid) continue
      const r = t.th.getBoundingClientRect(), off = Math.hypot(e.clientX - r.x - r.width / 2, e.clientY - r.y - r.height / 2)
      if (t !== cell && off < least) { least = off; close = t }
      if (e.clientX > r.x && e.clientX < r.right && e.clientY > r.y && e.clientY < r.bottom && (!b || t === cell)) b = t
    }
    b ??= close
    if (!b) return
    if (b === cell) return show()
    tx = b.c; ty = b.r; idle = 0
  }
  let dragged = false
  field.addEventListener("pointerdown", e => down(e))
  // Heard at the window as well, for a press on a link that's let go beside it. Each only once
  for (const [t, f] of [["pointermove", move], ["pointerup", up], ["pointercancel", up]]) { const once = e => { if (!e.heard) { e.heard = true; f(e) } }; field.addEventListener(t, once); addEventListener(t, once, true) }
  for (const e of [at, hud]) {
    e.addEventListener("pointerdown", ev => { const a = ev.target.closest("a"); dragged = false; if (a) down(ev, a) })
    e.addEventListener("click", ev => { if (dragged) ev.preventDefault(); dragged = false }, true)
  }
  // After a tap a phone also sends a click to whatever is there by then, which would be the open photo's Next
  field.addEventListener("touchend", e => { if (e.cancelable) e.preventDefault() })

  // The slideshow carries on in the same random order, and the wall follows it
  const jump = i => { const k = seat.get(i); stop(); tx = cx = Math.floor(k / ROWS); ty = cy = k % ROWS }
  const show = () => { stop(); tx = Math.round(tx); ty = Math.round(ty); Show.open(deal.map(i => Pic.item(P[i])), seat.get(on), { onstep: k => jump(deal[k]), seat: k => cell?.p === deal[k] ? cell.th : null }) }
  $(".random").onclick = random
  addEventListener("keydown", e => {
    if (Show.isOpen || root.classList.contains("menu-open") || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === "r" || e.key === "R") return random()
    const button = e.target.closest?.("a,button")
    if (e.key === " " && !button) { e.preventDefault(); return random() }
    const d = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[e.key]
    if (d) { e.preventDefault(); stop(); tx = Math.round(tx) + d[0]; ty = Math.round(ty) + d[1]; idle = 0 }
    if (e.key === "Enter" && !button) { e.preventDefault(); show() } // or the same press would also press Next
  })

  size(); scale.fit()
  let laid = H // a phone's address bar sliding away isn't worth laying the wall out again for
  addEventListener("resize", () => { const h = field.clientHeight; if (field.clientWidth !== W || Math.abs(h - laid) > 120) { size(); laid = H } else wall = Opens.viewfinder(W, H = h); scale.fit(); shown = null })
  const asked = P.findIndex(p => "#" + p.id === location.hash)
  if (given) {
    jump(given.mid)
    // Until its photos are here as well. From then on it's like any other visit
    const sheet = new Image(), after = n => requestAnimationFrame(n ? () => after(n - 1) : () => { there(); given = null })
    sheet.src = SHEET.src; Promise.allSettled([sheet.decode(), load(given.mid)]).then(() => after(2))
  } else if (kept) jump(kept.mid)
  else if (first >= 0) jump(first)
  else if (asked >= 0) jump(asked)
  else { cx = tx = Math.floor(Math.random() * COLS); cy = ty = Math.floor(Math.random() * ROWS); random() }
  if (!given) there()
  requestAnimationFrame(frame)
})()
