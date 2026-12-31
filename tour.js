// The map of a trip (app/tour.mjs, style.css): where each place's name goes, how it opens while you scroll to it, and which point you mean.
// A page calls tour() once it has all of one

function tour(box = document.currentScript.closest(".charted")) {
  const map = box.querySelector(".tour"), land = map.querySelector(".land"), way = land.querySelector("path"), holds = box.querySelector(".holds"), within = (v, a, b) => Math.min(b, Math.max(a, v))
  const spots = [...land.querySelectorAll("a")].map(a => ({ a, name: a.firstElementChild })), y = e => e.getBoundingClientRect().top

  // Each name goes beside its ring, where it's clear of the other names and rings, and doesn't lie on the line if there's a better place
  let size = ""
  function names() {
    const W = map.clientWidth, H = map.clientHeight, k = land.offsetWidth / 1000, left = land.offsetLeft, top = land.offsetTop
    if (!W || size === (size = `${W} ${H} ${document.fonts.status}`)) return
    // A point every 5 pixels along the line. The browser could say where they are, but it goes there from the start each time, and that took
    // a slow phone 0.2 s
    const d = way.getAttribute("d").match(/[\d.-]+/g).map((n, i) => n * k + (i % 2 ? top : left)), line = [d.slice(0, 2)], bend = (a, m, b, t) => (1 - t) ** 2 * a + 2 * t * (1 - t) * m + t * t * b
    let [x, y] = d, gone = 0
    for (let i = 0; i + 5 < d.length; i += 4) for (let j = 1, n = Math.ceil(Math.hypot(d[i + 4] - d[i], d[i + 5] - d[i + 1])); j <= n; j++) {
      const X = bend(d[i], d[i + 2], d[i + 4], j / n), Y = bend(d[i + 1], d[i + 3], d[i + 5], j / n), step = Math.hypot(X - x, Y - y)
      if ((gone += step) >= 5) { gone -= 5; line.push([X - (X - x) * gone / step, Y - (Y - y) * gone / step]) }
      x = X; y = Y
    }
    line.push([x, y])
    for (const s of spots) { s.x = left + s.a.offsetLeft; s.y = top + s.a.offsetTop; s.w = s.name.offsetWidth; s.h = s.name.offsetHeight }
    for (const s of spots) {
      const { w, h } = s, R = 9, D = 8 // how far from the middle of the ring, beside it and over or under it
      s.all = [[R, -h / 2, 0], [-R - w, -h / 2, .4], [R - 2, -h / 2 - 7, 1.4], [R - 2, -h / 2 + 7, 1.4], [-R + 2 - w, -h / 2 - 7, 1.8], [-R + 2 - w, -h / 2 + 7, 1.8]]
      for (const x of [0, .2, -.2, .38, -.38]) for (const y of [-D - h, D]) s.all.push([w * (x - .5), y, .9 + Math.abs(x) * 3 + (y > 0 ? .1 : 0)])
      s.all = s.all.map(([dx, dy, cost]) => {
        const l = s.x + dx, t = s.y + dy, r = l + w, b = t + h, out = Math.max(0, 6 - l, 6 - t, r - W + 6, b - H + 6)
        for (const o of spots) if (o !== s) { const x = within(o.x, l, r) - o.x, y = within(o.y, t, b) - o.y; if (Math.hypot(x, y) < 8) cost += 50 }
        for (const [x, y] of line) if (x > l && x < r && y > t + 2 && y < b - 2) cost += 1
        return { dx, dy, l, t, r, b, cost: cost + out * 40 }
      })
    }
    const clash = (a, b) => a.l < b.r + 3 && b.l < a.r + 3 && a.t < b.b && b.t < a.b ? 100 : 0, cost = (s, c) => spots.reduce((n, o) => n + (o === s ? 0 : clash(c, o.at)), c.cost)
    for (const s of spots) s.at = s.all.reduce((a, b) => b.cost < a.cost ? b : a)
    // They make room for each other until nothing gets better
    for (let n = 0, better = true; better && n < 30; n++) { better = false; for (const s of spots) { const best = s.all.reduce((a, b) => cost(s, b) < cost(s, a) - .01 ? b : a, s.at); if (best !== s.at) { s.at = best; better = true } } }
    for (const s of spots) { s.name.style.left = `${s.at.dx.toFixed(1)}px`; s.name.style.top = `${s.at.dy.toFixed(1)}px` }
  }
  new ResizeObserver(names).observe(map)
  document.fonts.ready.then(names)

  // The browser opens it by itself as you scroll. All it has to know is how high the photos below it are
  if (holds && !document.documentElement.classList.contains("still")) {
    const opens = holds.parentNode
    new ResizeObserver(([entry]) => {
      // The observer already measured the whole box, padding included. Avoid laying the page out again for each map.
      const height = entry.borderBoxSize?.[0]?.blockSize ?? holds.offsetHeight
      box.style.setProperty("--tall", `${Math.round(height)}px`)
      box.classList.add("opening")
    }).observe(holds, { box: "border-box" })
    // How far it's open. Browsers that don't know are told every time you scroll
    box.pace = () => box.style.setProperty("--p", within((y(holds) - y(opens)) / (map.offsetHeight - y(opens) + y(map)), 0, 1).toFixed(4))
    if (!CSS.supports("animation-timeline:view()")) {
      let soon = 0
      const pace = () => soon ||= requestAnimationFrame(() => { soon = 0; box.pace() })
      box.classList.add("paced")
      addEventListener("scroll", pace, { passive: true })
      new ResizeObserver(pace).observe(box)
    }
    // With the keyboard you can get to a place that's still under the photos
    map.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) scrollBy({ top: map.offsetHeight - y(holds) + y(map), behavior: "instant" }) })
  }

  // Every point leads to that place's photos. You needn't hit it exactly: the one closest to a mouse or a finger counts, if it's close
  let hot = null, soon = 0
  const point = a => { clearTimeout(soon); if (a !== hot) { hot?.classList.remove("on"); hot = a; a?.classList.add("on") } }
  const near = e => {
    let best = null, far = e.pointerType === "mouse" ? 15 : 24
    for (const { a } of spots) { const { x, y } = a.getBoundingClientRect(), d = Math.hypot(e.clientX - x, e.clientY - y); if (d < far) { far = d; best = a } }
    return e.target.closest("b")?.parentNode ?? best
  }
  map.addEventListener("pointermove", e => { if (e.pointerType === "mouse") point(near(e)) })
  // A finger that's about to scroll shouldn't light up anything
  map.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") { point(null); soon = setTimeout(point, 90, near(e)) } })
  for (const k of ["pointerleave", "pointercancel"]) map.addEventListener(k, () => point(null))
  map.addEventListener("click", e => {
    const on = e.target.closest("a"), a = on ?? near(e)
    if (!a) return
    if (!on) a.click()
    point(a)
    soon = setTimeout(point, 600, null)
  })
}
