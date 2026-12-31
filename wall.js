// All: every photo on one wall, the starred ones large. Above it is the band: every photo once more, squeezed to one thin line, in the
// same order. It's also the way through them. wall() runs right behind the photos (build.mjs), so nothing moves once you see it
document.documentElement.classList.add("hanging") // they stay out of sight until then
// What Find needs (find.js) comes when it's opened, and has to be of this version. An address that already says what to find has it first
const LATER = new URL(document.currentScript.src).search
if (new URLSearchParams(location.search).get("find")?.trim()) document.write(["find", "finds"].map(f => `<script src="${f}.js${LATER}"></script>`).join(""))
// The picture frame on the front page sends you to one photo (easel.js). That's only for this one visit
let fromFrame = null
try { fromFrame = JSON.parse(sessionStorage.fromFrame ?? "null"); delete sessionStorage.fromFrame } catch { }

function wall() {
  const { Mosaic } = window
  const root = document.documentElement, $ = (s, el = document) => el.querySelector(s), every = $(".every"), bar = $(".bar")
  const store = { get(k) { try { return localStorage[k] } catch { } }, set(k, v) { try { localStorage[k] = v } catch { } } }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), el = html => { const t = document.createElement("template"); t.innerHTML = html; return t.content.firstElementChild }
  const all = [...every.children]

  // ---------- one camera, lens or year (all.html?with=canon-sl3) ----------

  const query = new URLSearchParams(location.search), key = query.get("with"), only = window.KIT?.[key], lot = only ? all.filter(f => f.dataset.kit.split(" ").includes(key)) : all, N = lot.length, some = n => `${n.toLocaleString("en")} of ${all.length.toLocaleString("en")} photos`
  if (only) {
    const h = $("main h1")
    every.replaceChildren(...lot)
    document.title = `${only}, ${document.title.split(", ").pop()}`
    h.className = "picked"
    h.textContent = only
    h.insertAdjacentHTML("afterend", `<p class="sum">${N} ${N === 1 ? "photo" : "photos"}. <a href="all.html">Show all ${all.length}</a></p>`)
    $(".count").textContent = some(N)
  }

  // ---------- the wall ----------

  // What hangs: all of them, or those that fit what's in the field (Find, at the end)
  const nth = new Map(lot.map((f, i) => [f, i])), asked = window.finder && window.FINDS ? query.get("find")?.trim().slice(0, 100) : ""
  let figs, n, photos, imgs, twins, led, ask = asked ? finder(all) : null
  const fitting = text => ask(text)?.filter(f => nth.has(f)) ?? lot
  function take(l) {
    if (l !== lot || n < N) { const on = new Set(l); for (const f of lot) f.classList.toggle("out", !on.has(f)) }
    figs = l; n = l.length; imgs = l.map(f => $("img", f))
    photos = l.map(f => ({ r: +f.style.getPropertyValue("--r"), top: "top" in f.dataset, t: Date.parse(f.dataset.at.replace(" ", "T") + "Z") / 1000 }))
    twins = Mosaic.twins(photos); led = photos.some(p => p.top)
  }
  take(asked ? fitting(asked) : lot)
  const dense = () => root.dataset.view === "dense"
  const mouse = matchMedia("(hover:hover) and (pointer:fine)"), dock = () => parseFloat(getComputedStyle(document.body).paddingBottom) || 0 // the app's strip
  let at = [], blocks = [], width = 0, high = 0, strip = 0
  const top = () => every.getBoundingClientRect().top + scrollY
  const room = () => Mosaic.look(dense(), root.clientWidth, innerHeight - dock(), led) // how large they may be in this window
  function hang() {
    const tight = dense(), o = room(), { W, side, above, below } = o, px = v => Math.round(v * devicePixelRatio) / devicePixelRatio
    const l = Mosaic.layout(photos, W, { ...o, twins })
    at = l.at; blocks = l.blocks; width = root.clientWidth; high = o.high; strip = dock()
    every.style.margin = `${above}px ${side}px ${below}px`
    every.style.height = `${l.height}px`
    figs.forEach((f, i) => {
      const { x, y, w, h } = at[i], X = px(x), Y = px(y), s = f.style, img = imgs[i], need = `${Math.ceil(w)}px`
      s.left = `${X}px`; s.top = `${Y}px`; s.width = `${px(x + w) - X}px`; s.height = `${px(y + h) - Y}px`
      f.classList.toggle("little", tight || w < 300 || h < 210) // too small to write on
      // Which copy it needs. One that has come already isn't fetched again smaller. A larger one takes its place in one go: else Chrome
      // shows the plain color for a moment in between
      if (img.complete && img.naturalWidth && parseFloat(img.sizes) >= w) return
      if (img.naturalWidth) { img.decoding = "sync"; img.addEventListener("load", () => setTimeout(() => img.decoding = "async", 2000), { once: true }) }
      if (img.sizes !== need) img.sizes = need
    })
    every.classList.add("hung")
  }
  hang()
  root.classList.remove("hanging")
  for (let i = 0; !fromFrame && i < n && at[i].y < innerHeight; i++) imgs[i].loading = "eager" // the first ones don't wait to be seen

  // Which photo the window is at, and the way back: how far down the page is when it's at some photo. Both go by where each block is,
  // so it moves on evenly through a block. What counts is the middle of the window. At the top and at the end of the page that spot
  // moves out to the edge, so the first and the last photo have their turn as well.
  const along = (from, to, v) => { let k = 1; while (k < from.length - 1 && from[k] < v) k++; const d = from[k] - from[k - 1]; return to[k - 1] + (to[k] - to[k - 1]) * (d > 0 ? clamp((v - from[k - 1]) / d, 0, 1) : 0) }
  function lines() {
    const up = top(), end = up + every.offsetHeight, far = Math.max(0, root.scrollHeight - innerHeight), high = innerHeight - dock(), mid = (bar.offsetHeight + high) / 2, a = Math.min(mid, far / 2), b = Math.min(high - mid, far / 2)
    return { down: [0, a, far - b, far], spot: [up, a + mid, far - b + mid, end], y: [...blocks.map(b => b.y + up), end], photo: [...blocks.map(b => b.from), n] }
  }
  const photoAt = down => { const l = lines(); return along(l.y, l.photo, along(l.down, l.spot, down)) }
  const downTo = photo => { const l = lines(); return photo <= 0 ? 0 : along(l.spot, l.down, along(l.photo, l.y, photo)) }
  let here = 0, sent = 0 // the photo you're at, and how far through it. And how far down the band has sent the page
  const send = y => { scrollTo({ top: y, behavior: "instant" }); sent = scrollY }, go = photo => send(n ? downTo(photo) : 0)

  // ---------- spaced out, or dense ----------

  // The address says how the wall is, so a link to it, a reload and the way back have it too
  const address = (key, value) => { const q = new URLSearchParams(location.search); value ? q.set(key, value) : q.delete(key); history.replaceState(history.state, "", location.pathname + (`${q}` && `?${q}`)) }
  const toggle = $("[data-dense]"), press = () => toggle.setAttribute("aria-pressed", dense())
  press()
  // You stay at the photo you were looking at
  const again = () => { const p = scrollY > 40 && here; release(); hang(); band?.draw(); p ? go(p) : scrollTo({ top: 0, behavior: "instant" }); look() }
  toggle.onclick = () => {
    const on = !dense()
    root.dataset.view = on ? "dense" : "scroll"
    store.set("dense", on ? "1" : "")
    address("view", on && "dense")
    press(); hide(); again()
  }
  // A phone's address bar slides in and out as you scroll. Only a window that's really another size is worth hanging it all again, or one
  // the app's strip has left or come back to: without Edit mode it hangs as on the site
  let soon = 0
  addEventListener("resize", () => { if (root.clientWidth !== width || (mouse.matches || !dock() !== !strip) && Math.abs(room().high - high) > 40) soon ||= setTimeout(() => { soon = 0; again() }, 60) })

  // ---------- pointing at a small one ----------

  // A dense tile grows. At an edge it moves in as it does, so all of it stays in view
  const GROW = 1.35
  function grow(f) {
    f.style.transition = "none"; f.style.transform = "none" // where it is at rest
    const r = f.getBoundingClientRect(), box = every.getBoundingClientRect(), k = dense() ? (GROW - 1) / 2 : 0, x = r.width * k, y = r.height * k
    const from = Math.max(box.top, (band?.under() || bar).getBoundingClientRect().bottom), end = Math.min(box.bottom, innerHeight - dock())
    const dx = Math.max(box.left - (r.left - x), Math.min(0, box.right - (r.right + x))), dy = Math.max(from - (r.top - y), Math.min(0, end - (r.bottom + y)))
    f.style.transform = ""; void f.offsetWidth; f.style.transition = ""
    if (!k) return r
    f.style.setProperty("--dx", `${dx}px`); f.style.setProperty("--dy", `${dy}px`)
    return { left: r.left - x + dx, top: r.top - y + dy, bottom: r.bottom + y + dy, width: r.width + 2 * x }
  }
  // It's too small to write on, so its shot data opens beside it
  const tip = document.body.appendChild(el(`<div class="tip"></div>`)), hide = () => tip.classList.remove("on")
  const show = f => {
    const r = grow(f)
    tip.innerHTML = $("figcaption", f).innerHTML
    const t = tip.getBoundingClientRect(), above = r.top - t.height - 6 > 60
    tip.style.transform = `translate(${Math.round(clamp(r.left + r.width / 2 - t.width / 2, 8, innerWidth - t.width - 8))}px,${Math.round(above ? r.top - t.height - 6 : r.bottom + 6)}px)`
    tip.classList.add("on")
  }
  const little = f => f?.classList.contains("little")
  let over = null
  every.addEventListener("pointerover", e => {
    const f = e.target.closest("figure")
    if (e.pointerType !== "mouse" || f === over) return
    over = f
    little(f) ? show(f) : hide()
  })
  every.addEventListener("pointerleave", () => { over = null; hide() })
  every.addEventListener("focusin", e => { const f = e.target.closest("figure"); if (little(f) && e.target.matches(":focus-visible")) show(f) })
  every.addEventListener("focusout", hide)

  // ---------- the band ----------

  const words = f => ({ where: $(".where", f).innerHTML, when: $(".when", f).textContent.replace(/, \d\d:\d\d$/, "") })
  const band = N < 60 ? null : (() => {
    const strip = (more = "") => `<div class="lines"${more}><canvas></canvas><i></i></div>`, slim = el(`<div class="slim" aria-hidden="true">${strip()}</div>`), said = el(`<div class="passing" aria-hidden="true"></div>`)
    const large = el(`<div class="colors">${strip(` role="slider" tabindex="0" aria-label="Through all of them, the newest first" aria-valuemin="1" aria-valuemax="${N}" aria-valuenow="1"`)}<ol></ol></div>`)
    const slider = $(".lines", large), marks = $("ol", large), dots = [large, slim].map(b => $("i", b))
    $("main").prepend(large); document.body.append(slim, said); root.classList.add("banded")

    // Its picture has a line for every photo of the page (build.mjs). Until that's there, each has the color its photo is on average.
    // With a mouse there's only the large one, which gets slim and large itself (style.css), so it's drawn as tall as that picture is
    const sheet = new Image(), line = new Map(all.map((f, i) => [f, i])), color = lot.map(f => f.style.getPropertyValue("--c"))
    sheet.onload = () => draw()
    sheet.src = $("link[as=image]").href
    const lit = new Float32Array(N).fill(1) // how much each stands out: 1, or 0 for what doesn't fit (Find)
    function paint() {
      const whole = lit.every(v => v === 1), wide = sheet.naturalWidth / all.length, ready = sheet.complete && wide >= 1 && wide % 1 === 0, in1 = wide > 2 ? 1 : 0
      // Read both heights before writing either canvas. During a search only the picture changes, not the canvas size.
      const W = Math.round(root.clientWidth * devicePixelRatio), canvases = [large, slim].map(b => $("canvas", b))
      const heights = canvases.map((c, i) => !i && mouse.matches ? sheet.naturalHeight || 1 : Math.round(c.clientHeight * devicePixelRatio))
      for (const [i, c] of canvases.entries()) {
        const H = heights[i], g = c.getContext("2d")
        if (c.width !== W) c.width = W
        if (c.height !== H) c.height = H
        g.clearRect(0, 0, W, H)
        g.imageSmoothingQuality = "high"
        for (let i = 0; i < N; i++) {
          const x = Math.round(i * W / N), v = lit[i], room = Math.round((i + 1) * W / N) - x
          // What doesn't fit sinks to the ground. What does is wide enough to see, even all by itself
          const w = whole ? room : Math.max(room, Math.round(2.5 * devicePixelRatio * v)), h = Math.round(H * (.1 + .9 * v))
          if (!w) continue // with more photos than the screen has dots, some have none
          g.globalAlpha = .3 + .7 * v
          if (ready) g.drawImage(sheet, line.get(lot[i]) * wide + in1, 0, wide - 2 * in1, sheet.naturalHeight, x, H - h, w, h)
          else { g.fillStyle = color[i]; g.fillRect(x, H - h, w, h) }
        }
      }
    }
    const draw = () => { paint(); fit() }
    // The band keeps every photo where it is, whichever hang. Between two that do, the mark passes over the others: spot is where they are
    // on the band, step on the wall
    let spot = null, step = null, dimming = 0
    const onWall = v => spot ? along(spot, step, v) : v, onBand = v => spot ? along(step, spot, v) : v
    function dim(time) {
      const on = figs.map(f => nth.get(f)), from = lit.slice(), to = new Float32Array(N), t0 = performance.now()
      for (const i of on) to[i] = 1
      spot = n && n < N ? [on[0], ...on.map(i => i + .5), on.at(-1) + 1] : null
      step = spot && [0, ...on.map((_, i) => i + .5), n]
      starts.forEach((s, i) => s.li?.classList.toggle("no", !on.some(k => k >= s.i && k < (starts[i + 1]?.i ?? N))))
      slider.setAttribute("aria-valuemax", n || 1)
      cancelAnimationFrame(dimming)
      const next = t => { const k = time ? clamp((t - t0) / time, 0, 1) : 1, e = k * k * (3 - 2 * k); to.forEach((v, i) => lit[i] = from[i] + (v - from[i]) * e); paint(); if (k < 1) dimming = requestAnimationFrame(next) }
      next(t0)
    }

    // Under it, where each year begins. All of one year has its months instead
    const MONTHS = "January February March April May June July August September October November December".split(" "), year = f => f.dataset.at.slice(0, 4), one = lot.every(f => year(f) === year(lot[0]))
    const named = f => one ? MONTHS[f.dataset.at.slice(5, 7) - 1] : year(f), starts = []
    lot.forEach((f, i) => { if (named(f) !== starts.at(-1)?.name) starts.push({ name: named(f), i }) })
    if (starts.length > 1) for (const s of starts) {
      s.li = marks.appendChild(el(`<li style="left:${(s.i / N * 100).toFixed(3)}%"><button type="button">${s.name}</button></li>`))
      // Its first photos come right under the bar. The block they're in can begin with the year before
      s.li.firstChild.onclick = e => {
        const i = figs.findIndex(f => nth.get(f) >= s.i)
        if (i < 0) return
        const b = blocks.findLast(b => b.from <= i), y = Math.min(...at.slice(i, b.from + b.n).map(p => p.y))
        send(i ? top() + y - slim.getBoundingClientRect().bottom - 12 : 0)
        if (e.detail && mouse.matches) e.target.blur()
      }
    } else root.style.setProperty("--years", ".3rem") // no years to come out under it
    // One without room for its name only has its mark
    function fit() {
      if (!starts[0]?.li) return
      for (const { li } of starts) li.classList.remove("bare")
      const bare = starts.map(({ li }, i) => li.firstChild.getBoundingClientRect().right > (starts[i + 1]?.li.getBoundingClientRect().left ?? root.clientWidth - 2) - 5)
      starts.forEach(({ li }, i) => li.classList.toggle("bare", bare[i]))
    }
    document.fonts?.ready.then(fit)

    // What you're pointing at: beside a mouse. A finger would cover that, so for one it's in the top bar
    function tell(e) {
      if (!n) return hush()
      const { where, when } = words(figs[clamp(Math.floor(onWall(far(e) * N)), 0, n - 1)]), touch = e.pointerType !== "mouse"
      said.innerHTML = `<b>${where.replace(/, [^,]*$/, "")}</b>${when}`
      said.classList.toggle("up", touch)
      said.classList.add("on")
      said.style.transform = touch ? "" : `translate(${Math.round(clamp(e.clientX - said.offsetWidth / 2, 8, root.clientWidth - 8 - said.offsetWidth))}px,${mouse.matches ? 0 : Math.round((held() || !slim.contains(e.target) ? large : slim).getBoundingClientRect().bottom)}px)`
    }
    const hush = () => said.classList.remove("on")

    // Pull along it, or press a spot. The large one, with the years, stays in view for as long as you hold it
    const far = e => clamp(e.clientX / root.clientWidth, 0, 1), pull = e => { go(onWall(far(e) * N)); tell(e) }, held = () => large.classList.contains("held")
    let down = null, going = 0, wake = 0
    function hold(on) {
      clearTimeout(going); clearTimeout(wake); wake = 0; large.classList.remove("going")
      if (on) { large.classList.add("held"); sign.classList.remove("on"); return }
      hush()
      if (mouse.matches || !slim.classList.contains("on")) return large.classList.remove("held")
      large.classList.add("going")
      going = setTimeout(() => large.classList.remove("held", "going"), 260)
    }
    // With a mouse, pointing at it opens it, or getting to it with the keyboard. When the page is scrolled it closes. Then it takes a real
    // move on it, not a hand that shakes on the wheel. aim: the pointer is on it. rest: where that was when the page was scrolled
    let aim = null, rest = null
    const settle = () => hold(!!(down?.on || aim || $(":focus-visible", large))), leave = () => { aim = rest = null; hush(); settle() }
    // On its way to the menu the pointer only crosses it. So it opens once that no longer goes up or down, and the wheel stands still
    const linger = (y, ms = 50) => wake = setTimeout(() => { if (Math.abs(aim.clientY - y) > 5) return linger(aim.clientY); settle(); tell(aim) }, ms)
    function point(e) {
      if (large.hasPointerCapture(e.pointerId)) return large.releasePointerCapture(e.pointerId) // let go out of sight, and it still gets every move
      if (e.buttons || rest && Math.hypot(e.clientX - rest.clientX, e.clientY - rest.clientY) < 4) return
      if (!held()) wake || linger(e.clientY, rest ? 150 : 50)
      else e.target.closest("button") ? hush() : tell(e)
      aim = e; rest = null
    }
    function pass() {
      if (!mouse.matches || down?.on || !aim && !held()) return
      rest = aim ?? rest; aim = null
      $(":focus", large)?.blur()
      settle()
    }
    // Let go, it stays open if the mouse is still on it
    function done(e) {
      down = null
      if (!mouse.matches) return hold(false)
      if (e.pointerType !== "mouse" || !large.contains(document.elementFromPoint(e.clientX, e.clientY))) return leave()
      aim = e; rest = null; settle()
    }
    // By now the pointer could be anywhere, and the button let go
    const away = () => { down = null; leave() }, gone = () => { if (mouse.matches) away() }
    for (const k of ["blur", "pagehide", "resize"]) addEventListener(k, gone)
    document.addEventListener("visibilitychange", gone)
    mouse.addEventListener("change", () => { away(); again() }) // a tablet can lose its keyboard, or get one
    for (const k of ["focusin", "focusout"]) large.addEventListener(k, () => { if (mouse.matches) settle() })
    for (const b of [large, slim]) {
      const take = e => { down.on = true; b.setPointerCapture(e.pointerId); hold(true); pull(e) }
      b.addEventListener("mousedown", e => { if (!e.target.closest("button")) e.preventDefault() }) // the arrow keys still scroll the page
      b.addEventListener("pointerdown", e => {
        if (e.button || !e.isPrimary || e.target.closest("button")) return
        down = { x: e.clientX, y: e.clientY }
        if (e.pointerType === "mouse") take(e)
      })
      b.addEventListener("pointermove", e => {
        if (down?.on) return e.buttons || e.pointerType !== "mouse" ? pull(e) : done(e)
        // A finger can also start here to scroll. Only a move sideways pulls
        if (down) { const x = Math.abs(e.clientX - down.x); if (x > 7 && x > Math.abs(e.clientY - down.y)) take(e) }
        else if (e.pointerType === "mouse") mouse.matches ? point(e) : e.target.closest("button") ? hush() : tell(e)
      })
      for (const k of ["pointerup", "pointercancel"]) b.addEventListener(k, e => {
        const was = down
        if (was?.on) return done(e)
        down = null
        if (!was || k === "pointercancel") return
        // Under the slim one there's a little more room for a finger to pull. A tap there is meant for the photo
        const under = b === slim && e.clientY > $("canvas", b).getBoundingClientRect().bottom + 4 && document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest(".every a")).find(Boolean)
        under ? under.click() : go(onWall(far(e) * N))
      })
      // That was all of the tap. The click a browser sends after it would meet whatever is there by now
      b.addEventListener("touchend", e => { if (e.cancelable && !e.target.closest("button")) e.preventDefault() })
      b.addEventListener("pointerleave", () => { if (!down?.on) mouse.matches ? leave() : hush() })
      // Let go out of sight, all Chrome says is that the band no longer has the mouse. What a finger touched says that too, as the band takes over
      b.addEventListener("lostpointercapture", e => { if (down?.on && e.target === b && mouse.matches) away() })
    }
    // And by the keys: a photo further, a year further, or all the way
    slider.addEventListener("focus", () => mark())
    slider.addEventListener("keydown", e => {
      const i = Math.floor(here), by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], first = s => { const k = s ? figs.findIndex(f => nth.get(f) >= s.i) : n; return k < 0 ? n : k }
      const to = by ? i + by : { Home: 0, End: n, PageDown: first(starts.find(s => first(s) > i)), PageUp: first(starts.findLast(s => first(s) < i) ?? starts[0]) }[e.key]
      if (to === undefined || e.ctrlKey || e.metaKey || e.altKey) return
      e.preventDefault()
      go(clamp(to + .5, 0, n)); mark()
    })

    function mark() {
      const i = Math.min(n - 1, Math.floor(here)), x = onBand(here), now = n && starts.findLast(s => s.i <= nth.get(figs[i]))
      for (const d of dots) { d.style.left = `${(x / N * 100).toFixed(3)}%`; d.hidden = !n }
      for (const s of starts) s.li?.classList.toggle("on", s === now)
      slim.classList.toggle("on", scrollY > large.offsetHeight - slim.offsetHeight)
      if (n && document.activeElement === slider) { slider.setAttribute("aria-valuenow", i + 1); slider.setAttribute("aria-valuetext", [$(".where", figs[i]).textContent, words(figs[i]).when].filter(Boolean).join(", ")) }
    }
    return { draw, dim, mark, pass, tells: () => mouse.matches ? said.classList.contains("on") : held(), under: () => slim.classList.contains("on") && slim }
  })()

  // ---------- as you scroll ----------

  // A sign says where in all of them you are
  const sign = document.body.appendChild(el(`<div class="sign" aria-hidden="true"></div>`))
  let off = 0
  function say() {
    if (!n || scrollY < 150 || band?.tells()) return sign.classList.remove("on")
    const f = figs[Math.min(n - 1, Math.floor(here))], text = `<b>${/\S+ \d{4}/.exec($(".when", f).textContent)?.[0] ?? ""}</b>${$(".where", f).innerHTML}`
    if (sign.innerHTML !== text) sign.innerHTML = text
    sign.classList.add("on")
    clearTimeout(off); off = setTimeout(() => sign.classList.remove("on"), 1100)
  }
  // Pulled along quickly, hundreds of photos pass by. With many still on their way no more are asked for, so those you stop at come first
  let was = { t: 0, y: 0 }, calm = 0, kept = null
  const near = b => { const y = b.y + top() - scrollY; return y < innerHeight * 3 && y + b.h > -innerHeight * 2 }
  const coming = () => { let k = 0; for (const b of blocks) if (b.asked && !b.here) { const left = imgs.slice(b.from, b.from + b.n).filter(m => !m.complete).length; if (left) k += left; else b.here = true } return k }
  const release = () => { for (const m of kept ?? []) m.hidden = false; kept = null }
  function pace() {
    const t = performance.now(), quick = Math.abs(scrollY - was.y) / innerHeight / Math.max(50, t - was.t) * 1000 > 8 // windows in a second
    if (t - was.t > 100) was = { t, y: scrollY }
    if (quick && !kept && coming() > 24) kept = blocks.filter(b => !b.asked && !near(b)).flatMap(b => imgs.slice(b.from, b.from + b.n)).filter(m => m.hidden = !m.complete)
    else if (kept && coming() < 9) release()
    if (!kept) for (const b of blocks) if (!b.asked && near(b)) b.asked = true
    clearTimeout(calm); calm = setTimeout(() => { release(); for (const b of blocks) if (near(b)) b.asked = true }, 140)
  }
  function look() { here = n ? photoAt(scrollY) : 0; band?.mark() }
  let frame = 0
  addEventListener("scroll", () => { over = null; hide(); if (Math.abs(scrollY - sent) > 1) { sent = -9; band?.pass() } pace(); frame ||= requestAnimationFrame(() => { frame = 0; look(); if (performance.now() > 700) say() }) }, { passive: true })
  if (n < N) band?.dim(0)
  // From the picture frame you come to one photo. It's where it hangs, in the middle of the window, with the others around it. If the browser
  // can, it flies there, and so does the one that was beside it (style.css has how, for trips and the Timeline)
  const one = figs.findIndex(f => f.id === fromFrame?.id)
  if (one >= 0) {
    const seen = f => { const r = f.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight }
    send(top() + at[one].y + at[one].h / 2 - (bar.offsetHeight + innerHeight - dock()) / 2)
    was = { t: performance.now(), y: scrollY }
    // It comes before the others, and in the same file as in the frame. The browser still has that one, so it's there when it lands
    fromFrame.all.forEach((id, k) => { const m = imgs[figs.findIndex(f => f.id === id)]; if (m) { m.sizes = `${Math.floor(fromFrame.wide[k] / devicePixelRatio)}px`; m.loading = "eager" } })
    figs.forEach((f, i) => { if (seen(f)) imgs[i].loading = "eager" })
    if (fromFrame.keys) $("a", figs[one]).focus({ preventScroll: true })
    addEventListener("pagereveal", ({ viewTransition: t }) => {
      const all = figs.filter(f => fromFrame.all.includes(f.id) && seen(f)), more = figs.filter(f => fromFrame.more?.includes(f.id) && seen(f)), above = [".bar", ".slim", ".colors"].map(s => $(s)), rest = [".menu", ".dock"].map(s => $(s)), end = () => { for (const e of [...all, ...more, ...above, ...rest]) travels(e, ""); root.classList.remove("rose") }
      if (!t) return
      above.forEach((e, i) => travels(e, `above${i}`, "above")) // some of them hang below the bar and the band, and they fly there below them too
      for (const f of more) travels(f, `p${f.id}`, fromFrame.how) // what was around it in the frame comes along
      for (const f of all) travels(f, `p${f.id}`, fromFrame.kind)
      for (const e of rest) travels(e, "none") // there was no menu there and none of the app's strip, so both come with the page
      root.classList.add("rose"); t.finished.then(end, end)
      // On its way there the browser changes how wide and how tall it is, and goes through this whole page for each step. If it only gets
      // smaller, that's smooth, whatever else there is to do
      t.ready.then(() => { for (const { effect: e } of document.getAnimations()) if (e.pseudoElement?.startsWith("::view-transition-group")) {
        const [a, b] = e.getKeyframes(), k = s => parseFloat(a[s]) / parseFloat(b?.[s])
        if (k("width")) e.setKeyframes([{ easing: a.easing, transform: `${a.transform ?? ""} scale(${k("width")},${k("height")})` }, { transform: `${b.transform ?? ""} scale(1)` }])
      } }).catch(() => { })
    }, { once: true })
  }
  band?.draw(); look(); pace()

  // ---------- find ----------

  // What you type stands where the word Find was, with the line under it that Dense has while it's on. The wall closes up around what
  // fits, and the band dims the rest. What each word finds is in find.js, which only comes once you're here
  const seek = $(".seek"), field = $("input", seek), count = $(".count"), full = count.textContent, nothing = every.parentNode.appendChild(el(`<p class="nothing"></p>`)), still = () => root.classList.contains("still")
  let back = 0, moving = [], typed = 0, loading = window.finder && window.FINDS && Promise.resolve()

  function gather(l) {
    const going = [...every.querySelectorAll(".going")], was = new Map(), whole = l.length === N, p = whole && scrollY > 40 && figs[Math.floor(here)]
    for (const f of [...figs, ...going]) { const r = f.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) was.set(f, { x: r.left, y: r.top, w: r.width, o: getComputedStyle(f).opacity }) }
    if (n === N) back = scrollY > 40 && here
    for (const a of moving) { a.oncancel = null; a.cancel() }
    for (const f of going) f.classList.remove("going")
    every.classList.remove("moving"); moving = []; over = null; hide(); release()
    take(l); hang()
    // With all of them back you're at the photo you were looking at, or else where you were before
    p ? go(nth.get(p) + .5) : whole && back ? go(back) : send(0)
    tally(); band?.dim(still() ? 0 : 480); look(); pace()
    dispatchEvent(new Event("found")) // for the app: what's out of sight isn't selected any more
    if (still()) return
    // Those that stay go to their new place. The others fade where they were, and new ones come up
    const gone = [...was.keys()].filter(f => f.classList.contains("out"))
    for (const f of gone) f.classList.add("going")
    const now = [...figs, ...gone].map(f => [f, was.get(f), f.getBoundingClientRect()])
    for (const [f, o, r] of now) {
      const on = r.bottom > 0 && r.top < innerHeight && !f.classList.contains("going"), from = o && `translate(${o.x - r.left}px,${o.y - r.top}px) scale(${o.w / r.width})`
      if (!o && !on) continue
      const [frames, more] = !o ? [[{ opacity: 0, transform: "translateY(36px)" }, { opacity: 1, transform: "none" }], { duration: 460, delay: 90 + 90 * clamp(r.top / innerHeight, 0, 1) }]
        : on ? [[{ opacity: o.o, transform: from }, { opacity: 1, transform: "none" }], { duration: 520 }]
        : [[{ opacity: o.o, transform: from, zIndex: -1 }, { opacity: 0, transform: from, zIndex: -1 }], { duration: 240, easing: "ease-out", fill: "both" }]
      const a = f.animate(frames.map(k => ({ transformOrigin: "0 0", ...k })), { easing: "cubic-bezier(.2,.75,.2,1)", fill: "backwards", ...more })
      if (f.classList.contains("going")) a.onfinish = a.oncancel = () => f.classList.remove("going")
      moving.push(a)
    }
    every.classList.add("moving")
    const mine = moving
    Promise.allSettled(mine.map(a => a.finished)).then(() => { if (mine === moving) every.classList.remove("moving") })
  }
  // On a phone there's no room for the count, so if there's nothing it says so where the photos would be
  function tally() {
    const text = n ? some(n) : "Nothing found"
    count.textContent = n < N ? text : count.full ?? full; nothing.textContent = n ? "" : text
  }

  function write(quiet) {
    const x = seek.getBoundingClientRect().left
    $("span", seek).textContent = field.value || field.placeholder
    root.classList.toggle("finding", !!field.value)
    const by = x - seek.getBoundingClientRect().left // in a narrow window Dense makes room for it
    if (!by || quiet || still()) return
    seek.animate([{ transform: `translateX(${by}px)` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.2,.75,.2,1)" })
    if (by < 0) toggle.animate([{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], 260) // and comes back once it's out of the way
  }
  const load = () => loading ||= Promise.all(["find", "finds"].map(f => new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: `${f}.js${LATER}`, onload: ok, onerror: no }))))).then(() => { ask = finder(all) }, () => { loading = null })
  async function search() {
    seek.classList.add("waiting")
    await load()
    seek.classList.remove("waiting")
    if (!loading) return // it couldn't be reached. The next letter tries again
    ask ??= finder(all)
    const l = fitting(field.value)
    if (l.length !== n || l.some((f, i) => f !== figs[i])) gather(l)
    address("find", field.value.trim().replace(/\s+/g, " "))
  }
  field.onfocus = load
  field.oninput = () => { write(); clearTimeout(typed); typed = setTimeout(search, field.value ? 150 : 0) }
  const empty = () => { field.value = ""; field.oninput() }
  field.onkeydown = e => {
    e.stopPropagation() // letters are for the field, and not for the page
    if (e.key === "Enter" && !e.isComposing) field.blur() // which puts a phone's keyboard away
    if (e.key === "Escape") field.value ? empty() : field.blur()
  }
  $("button", seek).onclick = e => { empty(); e.detail ? field.blur() : field.focus() }
  addEventListener("keydown", e => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || root.classList.contains("menu-open") || $("dialog[open]") || e.target.closest?.("input,textarea,select,[contenteditable]")) return
    e.preventDefault(); field.focus({ preventScroll: true }); field.select()
  })
  // The keyboard also goes once you're at the photos
  for (const k of ["touchmove", "click"]) every.addEventListener(k, () => field.blur(), { passive: true, capture: true })
  addEventListener("words", () => ask = null) // edited, in the app
  if (asked) { field.value = asked; write(true); tally() }
}
