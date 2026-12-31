const root = document.documentElement
const $ = (s, el = document) => el.querySelector(s)
const $$ = (s, el = document) => [...el.querySelectorAll(s)]
const store = { get(k) { try { return localStorage[k] } catch { } }, set(k, v) { try { localStorage[k] = v } catch { } } }
// "?v=…" on the website (build.mjs). What a page loads later has to be of the same version
const BUILD = new URL(document.currentScript.src).search

// On a phone the Timeline's rows don't all hang in the order they're written in (--o, build.mjs)
const hung = f => +f.style.getPropertyValue("--o"), figures = matchMedia("(max-width:800px)").matches && $(".hang") ? $$(".hang .row").flatMap(r => [...r.children].sort((a, b) => hung(a) - hung(b))).flatMap(e => e.matches("figure") ? e : $$("figure", e)) : $$("figure")
// iPhones only show what's being pressed once a page listens for touches
document.addEventListener("touchstart", () => { }, { passive: true })
// Lets the front page know you came from inside the site, so it doesn't replay its intro
if (!root.classList.contains("splash")) try { sessionStorage.inside = 1 } catch { }

// Below the map of a trip, photos wait at the bottom of the screen until it's open (tour.js). A jump to one of them has to go by where
// it is after that, and no browser does this by itself yet
// timeline.html#2024-10-12,<photo>,<its trip's page>,<its stop> is that day on the Timeline, as well as it can be found: what hangs there
// takes turns from day to day. So it's that photo if it hangs, else the first of its shoot, else of its trip, else whatever is nearest to
// that day in its year, or at all. hung: what hangs, in the page's order, each with its id, which begins with its day, the address of its
// shoot, that of its trip, and its year. It says which one, and as what it was found
const dated = (hash, hung) => {
  const m = /^#(\d{4})(?:-(\d\d))?(?:-(\d\d))?(?:,([\w-]+))?(?:,([\w-]+))?(?:,([\w-]+))?$/.exec(hash)
  if (!m || !hung.length) return null
  const [, y, mo, d, id, page, stop] = m, shoot = page && `${page}.html${stop ? "#" + stop : ""}`, first = (f, as) => { const k = hung.findIndex(f); return k < 0 ? null : [k, as] }
  const days = (y, m, d) => Date.UTC(y, m - 1, d) / 864e5, day = days(y, mo ?? 7, d ?? (mo ? 15 : 1)), off = h => Math.abs(days(h.id.slice(0, 4), h.id.slice(4, 6), h.id.slice(6, 8)) - day) || 0
  const inYear = hung.some(h => h.year === y), near = hung.reduce((k, h, i) => (!inYear || h.year === y) && (k < 0 || off(h) < off(hung[k])) ? i : k, -1)
  return id && first(h => h.id === id, "photo") || shoot && (first(h => h.shoot === shoot, "shoot") ?? first(h => h.trip === shoot || h.trip === `${page}.html`, "trip")) || [near, "near"]
}
const settled = () => { root.classList.add("loose"); setTimeout(() => root.classList.remove("loose"), 120) }

// ---------- turn the phone, or make the window narrower, and you're still at the same photo ----------

// The rows are laid anew then (layout.js), so what's above you gets a lot taller or shorter, and a browser only knows how far down you were.
// What you're at is the photo or the map in the middle of the window, or the closest to it. note() keeps where they all are, once the maps
// are open. All has a way of its own (wall.js)
let note = () => { }
// Measure the Timeline in its own coordinates, even while the user scrolls through the cloud in front of it.
const pageDown = () => window.AHEAD?.run ? Math.max(0, scrollY - window.AHEAD.run) : scrollY
if ($(".even,.hang")) {
  const spots = [...$$(".tour"), ...figures]
  // down: how far down you were. at: what you were at, how far through it (on), and how far from it (off)
  let all = [], wide = 0, high = 0, down = 0, at = null
  note = () => {
    root.classList.add("loose")
    const y = pageDown()
    all = spots.map(e => { const r = e.getBoundingClientRect(); return { e, y: r.top + y, h: r.height } }).filter(p => p.h)
    root.classList.remove("loose")
    wide = root.clientWidth; high = innerHeight; down = pageDown()
  }
  const place = () => all.find(p => p.e === at?.e)
  // The browser may move the page before it says that the window has another size
  addEventListener("scroll", () => { if (root.clientWidth === wide) down = pageDown() }, { passive: true })
  addEventListener("resize", e => {
    if (e?.isTrusted && window.AHEAD?.stable?.()) { high = innerHeight; return }
    if (root.clientWidth === wide && innerHeight === high) { at = null; return note() } // the app says that something on the page has moved
    // If you haven't scrolled since the last time it's the same one still, and not the one beside it
    if (at?.down !== down) {
      const mid = down + high / 2, far = p => Math.max(p.y - mid, 0, mid - p.y - p.h), p = down > 40 && all.length && all.reduce((a, b) => far(b) < far(a) ? b : a), on = p && Math.min(1, Math.max(0, (mid - p.y) / p.h))
      at = p && { e: p.e, on, off: mid - p.y - on * p.h }
    }
    const was = place()
    note()
    const now = place()
    if (!was || !now) return at = null
    if (Math.abs(now.y - was.y) + Math.abs(now.h - was.h) > 2) scrollTo({ top: now.y + at.on * now.h + at.off - high / 2 + (window.AHEAD?.run ?? 0), behavior: "instant" }) // not when only a phone's address bar has come or gone
    at.down = down = pageDown()
  })
  note()
  if (document.fonts.status === "loading") document.fonts.ready.then(note)
}

// ---------- the menu (phones, and the All page) ----------

// A page you've been sent has no menu (links.mjs)
const rail = $("#rail") ?? document.createElement("nav"), opener = $("[data-menu]") ?? document.createElement("button")
const closer = Object.assign(document.createElement("button"), { type: "button", className: "close", textContent: "Close" })
rail.append(closer)
function menu(open) {
  if (open === root.classList.contains("menu-open")) return
  root.classList.toggle("menu-open", open)
  opener.setAttribute("aria-expanded", open)
  dispatchEvent(new Event(open ? "menu" : "menuclose"))
  ;(open ? closer : opener).focus({ preventScroll: true })
}
opener.onclick = () => menu(true)
closer.onclick = () => menu(false)
rail.addEventListener("click", e => { if (e.target.closest("a")) root.classList.remove("menu-open") })
// Pressing the dimmed page beside the open menu closes it and does nothing else
let beside = false
addEventListener("pointerdown", e => {
  beside = false
  if (!root.classList.contains("menu-open") || rail.contains(e.target)) return
  beside = !!e.target.closest("main,.bar")
  e.preventDefault()
  if (beside) e.stopPropagation()
  menu(false)
}, true)
addEventListener("click", e => { if (beside && e.detail) { e.preventDefault(); e.stopPropagation() } beside = false }, true)
addEventListener("keydown", e => { if (e.key === "Escape" && !$(".show[open]")) menu(false) })

// ---------- the line: mark the stop you're at ----------

// Years open and close by hand too, one at a time (not on the Timeline of a computer, where they do as you scroll). Of the
// Timeline's trips, the one you're at is open
const way = $(".way") ?? rail, years = $$(".y", way), timeline = root.classList.contains("timeline"), side = () => timeline && way.getClientRects().length && !root.classList.contains("menu-open")
let look = () => line()
function unfold(y) {
  for (const e of years) { const on = e === y; e.classList.toggle("open", on); $(".more", e).setAttribute("aria-expanded", on) }
  if (timeline) for (const e of $$(".trip:has(ol)", way)) e.classList.toggle("open", e.classList.contains("on"))
  for (const e of $$("ol ol", way)) e.style.removeProperty("--k")
  look()
}
for (const y of years) $(".more", y).onclick = e => { side() ? $("a", y).click() : unfold(y); if (e.detail) e.target.blur() }
// Over the page, it opens at the year you're at
addEventListener("menu", () => timeline ? unfold(years.find(y => y.classList.contains("on")) ?? years[0]) : look())

// A white dot goes along the line as you scroll. It rests on the trip or stop you're at, and moves on to the next one while the
// space between the two crosses the screen
const guide = $(".strip"), keyed = el => new Map($$("[data-k]", el).map(e => [e.dataset.k, e]))
if (guide) {
  const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }, mix = (a, b, t) => a + (b - a) * t, calm = root.classList.contains("still")
  const inMenu = keyed(way), inStrip = keyed(guide), parts = () => $$(timeline ? ".year:is(.folded,:not(:has(.leg))),.year:not(.folded) :is(.leg,.shoot)" : "main[data-k],main > section").filter(e => inStrip.has(e.dataset.k))
  // Lists that open and close as you go: each trip's stops, and in the menu each year's trips
  const lists = (el, of) => $$(of, el).filter(e => $("ol", e)).map(e => ({ el: e, key: e.dataset.k, ol: $("ol", e), k: null }))
  const inYears = lists(way, ".y"), inTrips = lists(way, ".trip"), onStrip = lists(guide, ".trip")
  const open = (list, k, much = k) => { if (list.k === much) return; list.k = much; list.el.classList.toggle("open", k > .02); much === 1 ? list.ol.style.removeProperty("--k") : list.ol.style.setProperty("--k", much) }
  // Each year is large where it begins, and small by the time the first photo is up there beside it
  const sections = $$(".year").map(e => ({ e, title: $("h2 button", e), first: $(".tour,.hang", e) })), SMALL = .38
  // glide: a year has just been folded up or opened, so the line goes there by itself. { since, from: where the white dot was, k: how open each list was }
  // pulled: how far the page has been pulled past its top or its end, on the way to the Timeline. From 0 to 1. yonder: what's there.
  // end: how far down the page goes
  let marks = [], across = null, last = null, soon = 0, glide = null, pulled = 0, yonder = null, end = 0
  function measure() {
    root.classList.add("loose")
    const H = innerHeight, those = parts(), y = pageDown()
    end = Math.max(0, root.scrollHeight - H - (window.AHEAD?.run ?? 0))
    for (const e of those) e.style.scrollMarginTop = ""
    const edge = parseFloat(getComputedStyle(those.at(-1)).scrollMarginTop)
    marks = those.map(e => { const li = inStrip.get(e.dataset.k); return { el: e, key: e.dataset.k, y: li.closest(".y").dataset.k, trip: li.closest(".trip")?.dataset.k, deep: li.matches(".stop"), top: e.getBoundingClientRect().top + y } })
    // stop: how far down the page is when you're at it, which is with its top at the top of the window. The last ones can't get
    // that far up, so they share the last bit of the page, and a tap on one goes to its share. So do two that hang side by side.
    // The first is the very top
    for (let i = marks.length - 1, room = end; i >= 0; i--) {
      const m = marks[i]
      m.stop = i ? Math.max(0, Math.min(m.top - edge, room)) : 0
      if (m.top - edge > m.stop + 1) m.el.style.scrollMarginTop = `${m.top - m.stop}px`
      room = m.stop - Math.min(marks[i - 1]?.top > m.top - 40 ? 40 : 80, end / marks.length)
    }
    // The dot sets out (go) and gets there (come) while the new one comes up to not quite the middle, but never before you've
    // been at the last one
    marks.forEach((m, i) => {
      if (!i) return
      // On a phone you're at the first one until its name has got to the line
      const from = i > 1 ? marks[i - 1].stop : Math.max(0, Math.min(marks[0].top - edge, m.stop - 40))
      m.come = Math.min(m.stop, Math.max(m.top - H * .42, from + Math.min(m.stop - from, H * .35)))
      m.go = Math.max(from, m.come - H * .55)
    })
    for (const s of sections) { const { top } = s.e.getBoundingClientRect(); s.shut = s.e.classList.contains("folded"); s.top = top + y - parseFloat(getComputedStyle(s.title.parentNode).top || 0); s.way = Math.max(80, (s.first ?? s.e).getBoundingClientRect().top - top - s.title.offsetHeight * .5); s.s = null }
    // How tall each line of the menu is when all of it is open
    if (side()) {
      for (const l of [...inYears, ...inTrips]) { l.k = null; open(l, 1) }
      const rows = $$("ol ol a", way), high = rows.map(a => a.offsetHeight)
      rows.forEach((a, i) => a.style.setProperty("--h", `${high[i]}px`))
    }
    // Where everything is on the strip, from its left end, while no trip shows its stops. o: how far a stop is from the first of
    // its trip. What you're at comes right after its year, and after its trip if it's a stop. Those two stay
    across = null
    if (guide.getClientRects().length) {
      guide.scrollLeft = 0
      for (const l of onStrip) { l.k = null; open(l, 1); for (const e of $$(".stop", l.ol)) e.style.setProperty("--w", "auto") }
      const from = $(".y", guide).getBoundingClientRect().left, wide = e => e.getBoundingClientRect().width, held = wide($(".y>a", guide)), left = e => e.getBoundingClientRect().left - from
      guide.style.setProperty("--held", `${held}px`)
      for (const l of onStrip) { l.wide = wide(l.ol); l.at = left(l.ol); l.held = wide($("a", l.el)); l.widths = $$(".stop", l.ol).map(wide) }
      const padding = parseFloat(getComputedStyle(guide.firstElementChild).paddingLeft)
      across = new Map([...inStrip].map(([k, e]) => {
        const deep = e.matches(".stop"), trip = e.closest(".trip"), own = onStrip.find(l => l.el === trip), x = left(e), before = onStrip.filter(l => l.at < x && l !== (deep && own))
        return [k, { base: (deep ? own.at : x) - before.reduce((n, l) => n + l.wide, 0), o: deep ? x - own.at : 0, own: deep && own, before, held: e.matches(".y") ? 0 : held + (deep ? own.held : 0), dot: $(".dot", e).offsetLeft + $(".dot", e).offsetWidth / 2 + padding }]
      }))
      for (const l of onStrip) $$(".stop", l.ol).forEach((e, i) => e.style.setProperty("--w", `${l.widths[i]}px`))
    }
    root.classList.remove("loose")
    last = null
    look()
  }
  const where = p => p.base + p.before.reduce((n, l) => n + l.k * l.wide, 0) + p.o * (p.own ? p.own.k : 0)
  let down = 0
  look = () => {
    soon = 0
    down = pageDown()
    const g = glide ? ease((performance.now() - glide.since) / FOLD) : 1
    let i = marks.length - 1
    while (i && (marks[i].stop > down + 1 || marks[i].stop <= marks[i - 1].stop)) i--
    // While you pull the page past one of its ends, the dot goes up to the year, or down to the next trip
    const a = marks[i], b = pulled ? yonder ?? a : marks[i + 1] ?? a, far = pulled ? smooth(pulled) : a === b ? 0 : smooth((down - b.go) / Math.max(1, b.come - b.go)), t = calm ? Math.round(far) : far, now = t > .5 && !pulled ? b : a
    if (now !== last) {
      last = now
      for (const list of [inMenu, inStrip]) for (const [k, e] of list) e.classList.toggle("on", k === now.key || k === now.y || k === now.trip)
    }
    // On a computer's Timeline a year and a trip close while the next one opens
    if (side()) {
      const much = (l, is) => { const k = mix(+is(a), +is(b), t); return g < 1 ? mix(glide.k.get(l) ?? 0, k, g) : k }, ky = new Map(inYears.map(l => [l.key, much(l, m => !!m.trip && m.y === l.key)]))
      for (const l of inYears) open(l, ky.get(l.key))
      for (const l of inTrips) { const k = l.open = much(l, m => m.trip === l.key); open(l, k, k * (k ? ky.get(l.el.closest(".y").dataset.k) : 0)) }
    }
    for (const s of sections) { const size = s.shut ? 1 : mix(1, SMALL, smooth((down - s.top) / s.way)); if (size !== s.s) s.title.style.setProperty("--s", s.s = size) }
    const menu = way.getClientRects().length && line()
    if (menu) {
      const [spot, x] = menu
      // What's in a list that's closed is at the year or trip it's in
      const seen = m => { const e = inMenu.get(m.key); return [e, e.closest(".trip"), e.closest(".y")].find(e => e?.getClientRects().length) }, high = e => spot($(".dot", e))[1], big = e => 1 + .55 * e.matches(".y")
      const p = seen(a), q = seen(b), o = g < 1 && seen(glide.from), y = mix(o ? high(o) : 0, mix(high(p), high(q), t), g)
      $(".bead", way).style.transform = `translate(${x(y)}px,${y}px) scale(${mix(o ? big(o) : 0, mix(big(p), big(q), t), g)})`
      // In a long menu it stays in view
      const room = way.clientHeight, top = way.scrollTop
      if (way.scrollHeight > room) way.scrollTop = Math.max(y - room * .72, Math.min(y - 40, top))
    }
    // On a phone you see the trips of the year at first. A trip's stops come out while you go on to the first of them
    if (across) {
      for (const l of onStrip) open(l, timeline ? mix(+(a.trip === l.key && a.deep), +(b.trip === l.key && b.deep), t) : 1)
      const p = across.get(a.key), q = across.get(b.key) ?? p, x = where(p), z = where(q)
      guide.scrollLeft = mix(x - p.held, z - q.held, t)
      $(".bead", guide).style.transform = `translateX(${mix(x + p.dot, z + q.dot, t)}px) scale(${1 + .55 * mix(+!a.trip, +!b.trip, t)})`
    }
    if (g < 1) soon ||= requestAnimationFrame(look)
    else glide = null
  }
  addEventListener("scroll", () => {
    if (window.AHEAD && !down && !pageDown()) return // the gallery and its marker are still at the top
    soon ||= requestAnimationFrame(look)
  }, { passive: true })
  addEventListener("resize", e => { if (!e.isTrusted || !window.AHEAD?.stable?.()) measure() })
  if (document.fonts.status === "loading") document.fonts.ready.then(measure)

  // ---------- a year folds up when you press it, and opens when you press it again ----------

  // Everything is in its new place at once, and then comes there from where it was. So only what's in the window has to move
  const FOLD = 480, EASE = "cubic-bezier(.2,.75,.2,1)", ease = t => 1 - (1 - Math.min(1, t)) ** 3
  const within = (v, a, b) => Math.min(b, Math.max(a, v))
  let moving = []
  function show(y, shut) {
    y.classList.toggle("folded", shut)
    $("h2 button", y).setAttribute("aria-expanded", !shut)
    for (const list of [inMenu, inStrip]) list.get(y.dataset.k).classList.toggle("shut", shut)
    try { sessionStorage.folded = $$(".year.folded").map(e => e.id).join(" ") } catch { }
  }
  // to: what you're on your way to in it. Without that its number stays where you pressed it
  function fold(y, shut, to) {
    const H = innerHeight, title = $("h2 button", y), legs = $(".legs", y), all = $$(".year"), n = all.indexOf(y), old = legs.getBoundingClientRect(), from = title.getBoundingClientRect(), were = all.map(e => e.getBoundingClientRect()), clear = +getComputedStyle(legs).opacity, { backgroundColor } = getComputedStyle(document.body)
    glide = calm ? null : { since: performance.now(), from: last ?? marks[0], k: new Map([...inYears, ...inTrips].map(l => [l, l.open ?? l.k ?? 0])) }
    for (const a of moving.splice(0)) a.cancel()
    for (const e of $$(".opening", legs)) e.pace() // tour.js
    show(y, shut)
    if (shut && location.hash) { const e = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (e && y.contains(e)) history.replaceState(history.state, "", location.pathname + location.search) }
    if (to) { settled(); to.scrollIntoView({ behavior: "instant" }) }
    else scrollBy({ top: title.getBoundingClientRect().top - from.top, behavior: "instant" })
    measure(); note()
    if (calm) return
    const go = (e, frames, ms = FOLD, more) => { const a = e.animate(frames, { duration: ms, easing: EASE, ...more }); moving.push(a); return a }
    const now = title.getBoundingClientRect()
    if (!to && from.width) go(title, [{ transform: `translate(${from.right - now.right}px,${from.top - now.top}px) scale(${title.offsetWidth ? from.width / title.offsetWidth : 1})` }, {}])
    // The years below come up over its photos, or go down off them. The ones above only move if the page has got too short
    all.forEach((e, i) => {
      if (i === n) return
      const r = e.getBoundingClientRect(), w = were[i], [a, b] = i > n ? [within(w.top, -H, H), within(r.top, -H, H)] : [within(w.bottom, 0, 2 * H), within(r.bottom, 0, 2 * H)], at = i > n ? r.top : r.bottom
      if (Math.abs(a - b) < 1 || Math.min(w.top, r.top) > H || Math.max(w.bottom, r.bottom) < 0) return
      go(e, [{ transform: `translateY(${a - at}px)`, backgroundColor }, { transform: `translateY(${b - at}px)`, backgroundColor }])
    })
    if (shut) {
      legs.classList.add("leaving")
      legs.style.cssText = `top:${old.top}px;left:${old.left}px;width:${old.width}px`
      const end = () => { legs.classList.remove("leaving"); legs.style.cssText = "" }, a = go(legs, [{ opacity: clear }, { opacity: 0 }], 260, { fill: "forwards" })
      a.onfinish = a.oncancel = () => { end(); if (a.playState === "finished") a.cancel() }
      go($(".within", y), [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }])
    } else go(legs, [{ opacity: 0 }, { opacity: 1 }], 380)
    go(guide.firstElementChild, [{ opacity: 0 }, { opacity: 1 }], 380)
  }
  if (timeline) {
    for (const y of $$(".year")) {
      const title = $("h2 button", y)
      show(y, y.classList.contains("folded"))
      title.onclick = e => { if (e.detail < 2) fold(y, !y.classList.contains("folded")) }
      // What you'll see next is on its way before you let go
      title.addEventListener("pointerdown", () => { for (const i of $$("img", y.classList.contains("folded") ? y : y.nextElementSibling ?? y).slice(0, 4)) i.loading = "eager" })
    }
    // A link to something in a year that's folded up opens it. So does its + in the menu. The year on the line takes you to where
    // it begins, and when you're there already it folds it up: on a phone its number is only there
    const target = hash => hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)))
    const there = y => { const { top } = y.getBoundingClientRect(); return top > -4 && top < innerHeight * .3 }
    document.addEventListener("click", e => {
      const a = e.target.closest("a[href*='#']"), to = a && a.pathname === location.pathname && target(a.hash), y = to && to.closest(".year")
      if (!y || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (y.classList.contains("folded")) { e.preventDefault(); history.pushState(null, "", a.hash); fold(y, false, to) }
      else if (y === to && (guide.contains(a) || side()) && there(y)) { e.preventDefault(); if (e.detail < 2) fold(y, true) }
      else settled()
    })
    const reveal = e => {
      const to = target(location.hash), y = to && to.closest(".folded")
      if (y) show(y, false)
      if (y || to && !e && to.closest(".holds")) { measure(); note(); settled(); to.scrollIntoView({ behavior: "instant" }) }
    }
    addEventListener("popstate", reveal)
    reveal()
    // A day in the address (dated) leads to a photo, which comes to the middle of the window and to the front of its moment (moment.js), or to
    // where its shoot or its trip begins. Photos that are on the page without hanging there (.out) don't count
    const day = () => {
      const all = $$("main .year figure[id]").filter(f => !f.closest(".out")), got = dated(location.hash, all.map(f => ({ id: f.id, shoot: $(".where", f)?.dataset.href, trip: $("h3 a", f.closest(".leg"))?.getAttribute("href"), year: f.closest(".year").id })))
      if (!got) return
      const f = all[got[0]], to = (got[1] === "trip" ? f.closest(".leg") : got[1] === "shoot" ? f.closest(".shoot") : f.closest(".moment")) ?? f, y = to.closest(".folded")
      const go = () => { if (got[1] === "photo" && to !== f) to.front?.(f); settled(); to.scrollIntoView({ behavior: "instant", block: to.matches("figure,.moment") ? "center" : "start" }) }
      if (y) show(y, false)
      measure(); note(); go()
      if (to !== f && !to.front) addEventListener("DOMContentLoaded", go, { once: true })
    }
    // Only for whoever arrives: back here, or after loading it again, you're where you were. In the app each trip is hung again once the page
    // is there (photos.js), so what hangs is only known then, and it waits for that unless you've gone on meanwhile
    if (/^#\d{4}[-,]/.test(location.hash) && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
      if (!window.HUNG_LATER) day() // set by the app (server.mjs)
      else { let on = true; for (const e of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(e, () => on = false, { once: true, passive: true }); addEventListener("hung", () => on && day(), { once: true }) }
    }
  }
  measure()
  if (timeline) rose?.land() // layout.js. By now it's all there
  else if ($("main").dataset.up) onward($("main"))

  // ---------- past the ends of a trip's page is the Timeline: where the trip begins there, or where the next one does ----------

  // Keep scrolling when you're at the top or at the end, or pull the page along with a finger. At the top its year comes into view
  // above it, at the end the next trip's name grows as large as it is on the Timeline, and the white dot goes there. When it has got
  // there, so have you. Let go before that, and everything goes back
  function onward(main) {
    // How hard it is. FAR: how far to scroll, in pixels, or in steps of a mouse wheel. LEAST: how long it takes at the least, in
    // milliseconds. PULL: how far to pull with a finger
    const FAR = 1400, STEPS = 7, LEAST = 260, PULL = 170
    const own = $(".strip .y", document).dataset.k, { up, down, then } = main.dataset, title = $("h1", main), more = $(".next", main), name = $(`a[href="${then}.html"] b`, more), entry = inMenu.get(then)
    const year = main.insertAdjacentElement("afterbegin", Object.assign(document.createElement("p"), { className: "beyond", textContent: own }))
    year.setAttribute("aria-hidden", "true")
    root.style.overflowAnchor = "none" // or Safari would scroll back by as much as the page is pulled along
    // way: which end you're going past, -1 the top and 1 the other. far: how far you've got, from 0 to 1. there: the Timeline, as text
    let way = -1, far = 0, goal = 0, held = false, gone = false, frame = 0, was = 0, felt = 0, there = null, seen = []
    const box = e => e.getBoundingClientRect(), beyond = w => w < 0 ? { key: own, y: own } : entry && { key: then, y: entry.closest(".y").dataset.k, trip: then }
    const edge = w => w < 0 ? scrollY <= 0 : scrollY > end - 2
    const free = e => !gone && !Show.isOpen && !root.classList.contains("menu-open") && !e.target.closest?.(".rail,.dock,dialog") && (window.visualViewport?.scale ?? 1) < 1.02 && dispatchEvent(new Event("onward", { cancelable: true }))
    function draw(now) {
      const dt = Math.min(50, Math.max(1, now - was)), p = Math.min(1.2, goal)
      was = now
      if (!held && !gone && now - felt > 180) goal = Math.max(0, goal - (goal + .12) * dt / 230)
      far += (p - far) * (1 - Math.exp(-dt / (held ? 25 : 55)))
      if (far < .003 && !goal) far = 0
      main.style.translate = far && !calm ? `0 ${(-way * 110 * (1 - Math.exp(-1.2 * far))).toFixed(2)}px` : ""
      pulled = far
      if (way < 0) year.style.opacity = Math.min(1, far) ** 1.5
      else if (name) more.style.setProperty("--p", Math.min(1, far).toFixed(3))
      look()
      if (goal >= 1 && !held && far > .97) return go()
      frame = far || goal ? requestAnimationFrame(draw) : 0
    }
    const move = () => { if (!frame) { was = performance.now(); frame = requestAnimationFrame(draw) } }
    // The Timeline is on its way before you're there. A page that's no taller than the window is at both ends: what had come into view
    // at the other one goes
    const turn = w => {
      there ??= fetch("timeline.html").then(r => r.text()).then(t => there = t, () => there = "")
      if (w !== way) { cancelAnimationFrame(frame); goal = far = 0; draw(performance.now()); way = w }
      yonder = beyond(w)
      // How much larger the name is there. One that's too long for that gets as large as fits, and has two lines there
      if (w > 0 && name && !far) { const size = e => parseFloat(getComputedStyle(e).fontSize), wide = name.offsetWidth - ($("i", name)?.offsetWidth ?? 0); more.style.setProperty("--large", Math.min(size(title) / size(name), more.clientWidth / wide).toFixed(4)) }
    }
    function go() {
      if (gone) return
      gone = true; frame = 0
      const top = way < 0, from = top ? title : name
      if (!top) more.classList.add("there")
      // What's in view here and has a place there too. Of the frames of one moment that's only the one in front (moment.js)
      seen = $$("figure:not(.large>:not(.on))", main).filter(f => box(f).bottom > 0 && box(f).top < innerHeight && there?.includes?.(` id="${f.id}"`))
      let to = "timeline.html"
      try { sessionStorage.rise = JSON.stringify({ to: top ? up : down, down: !top, year: yonder?.y ?? own, y: from ? box(from).top : null, seen: seen.map(f => f.id) }) } catch { to += `#${top ? up : down ?? up}` } // with an address in it, the browser puts the page where it wants to
      location.href = to
    }
    // The name goes along to the Timeline, and so do the year and those photos (layout.js)
    const along = on => {
      const top = way < 0
      travels(title, on && top ? "place" : ""); travels(name, on && !top ? "place" : ""); travels(year, on && top ? "year" : "")
      for (const f of seen) travels(f, on ? `p${f.id}` : "", "seen")
      root.classList.toggle("rose", on)
      if (!on) more.classList.remove("there")
    }
    addEventListener("pageswap", e => { if (gone && e.viewTransition) along(true) })
    // Back again, the page is as it was
    addEventListener("pageshow", e => { if (!e.persisted) return; along(false); gone = held = false; goal = far = 0; draw(performance.now()) })

    // With a wheel or a trackpad only a push that starts at the end counts, not what's left of the one that brought you there. After
    // a push a trackpad keeps sending ever smaller steps for a while. So a new one begins after a pause, or when they get larger
    // again, and it's over when they're down to less than half of its strongest
    let fresh = false, most = 0, least = 0, at = 0, last = 0
    addEventListener("wheel", e => {
      const d = Math.abs(e.deltaY) * (e.deltaMode ? 33 : 1), w = Math.sign(e.deltaY), dt = e.timeStamp - at
      at = e.timeStamp
      if (!w || e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > d) return // or it moved something else (moment.js)
      if (w !== last) { last = w; goal = 0; fresh = false; least = 0 }
      if (!edge(w) || !free(e)) { fresh = false; least = d; return }
      if (!fresh && (dt > 160 || d > least * 1.5 + 12)) { fresh = true; most = 0 }
      most = Math.max(most, d)
      if (fresh && d < most * .45) { fresh = false; least = d }
      if (!fresh) return void (least = Math.min(least, d))
      const turned = Math.abs(e.wheelDeltaY), steps = e.deltaMode ? d / 99 : turned && turned % 120 === 0 && turned < d * 2.8 ? turned / 120 : 0
      turn(w)
      goal = Math.min(1, goal + (steps ? steps / STEPS : Math.min(d / FAR, Math.min(dt, 50) / LEAST)))
      felt = performance.now()
      move()
    }, { passive: true })

    // With a finger, the page follows it. The browser has to ask here before it scrolls, so only while you're at one of the ends
    let from = null
    addEventListener("touchstart", e => { const t = e.touches[0]; if (held) drop(e); from = e.touches.length === 1 && (edge(-1) || edge(1)) && free(e) ? [t.clientX, t.clientY] : null }, { passive: true })
    const pull = e => {
      if (!from) return
      const { clientX, clientY } = e.touches[0], dx = clientX - from[0], dy = clientY - from[1]
      if (!held) {
        if (Math.hypot(dx, dy) < 4) return
        if (Math.abs(dy) < Math.abs(dx) * 1.3 || !edge(-dy) || !e.cancelable) return void (from = null)
        held = true; from[1] = clientY; turn(-Math.sign(dy))
      }
      e.preventDefault()
      goal = Math.max(0, way * (from[1] - clientY) / PULL)
      move()
    }
    const drop = e => { if (!held) return; held = false; from = null; felt = 0; if (goal >= 1 && e.type === "touchend") go(); else { goal = Math.min(goal, .99); move() } }
    for (const k of ["touchend", "touchcancel"]) addEventListener(k, drop)
    const ask = () => window[held || edge(-1) || edge(1) ? "addEventListener" : "removeEventListener"]("touchmove", pull, { passive: false })
    addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask)
    ask()
  }
}

// ---------- slideshow ----------

// Runs on the photos of the page, or on any list handed to Show.open
window.Show = (() => {
  const arrow = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
  const box = document.body.appendChild(document.createElement("dialog"))
  box.className = "show"
  box.tabIndex = -1
  box.setAttribute("aria-label", "Slideshow")
  box.innerHTML = `<div class="stage"><button type="button" class="go prev" aria-label="Previous photo">${arrow("M15 4 7 12l8 8")}</button><button type="button" class="go nxt" aria-label="Next photo">${arrow("m9 4 8 8-8 8")}</button></div><div class="flank"><div class="takes" role="group" aria-label="Photos of the same moment" hidden></div></div>
<div class="info"><div class="txt" aria-live="polite"></div>${window.ORIGINALS ? `<a class="save" download>Save original</a>` : ""}<span class="num"></span></div>
<button type="button" class="wide" aria-label="Full screen" title="Full screen (F)">${arrow("M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5")}</button><button type="button" class="x" aria-label="Close slideshow" title="Close (Esc)">${arrow("M5 5l14 14M19 5 5 19")}</button>`
  const stage = $(".stage", box), info = $(".info", box), txt = $(".txt", box), flank = $(".flank", box), takes = $(".takes", box), num = $(".num", box), prev = $(".prev", box), nxt = $(".nxt", box)
  const url = () => location.pathname + location.search
  const item = f => ({
    id: f.id, el: f, get full() { return $("a", f).href }, get thumb() { const t = $("img", f); return t.currentSrc || t.src }, get alt() { return $("img", f).alt },
    get ratio() { return +f.style.getPropertyValue("--r") }, get where() { return $(".where", f).innerHTML }, get href() { return $(".where", f).dataset.href }, get rest() { return $$("figcaption span:not(.where,.five)", f).map(s => s.outerHTML).join("") }, // .five: the app's stars, there while a mouse is on it
  })
  const onPage = () => figures.filter(f => !f.closest(".folded,.out")).map(item) // years that are folded up don't take part, nor what doesn't fit (Find)
  let list = onPage(), i = -1, pushed = false, from = null, opt = {}, zoom = null, now = null, lone = null
  let app = null // what the app adds to an opened moment (app/ui/through.js). On the site there's nothing of it

  // The small copy shows until the photo itself has come
  function photo(p, later) {
    if (kept.has(p.id)) return kept.get(p.id)
    const img = new Image()
    if (later) img.fetchPriority = "low"
    img.alt = p.alt; img.of = p.id
    img.draggable = false
    img.style.background = `center/contain no-repeat url("${p.thumb}")`
    // One that has been taken off the website since this page came (layout.js) stays as small as it was here, or if that's gone too, there's nothing
    img.onerror = () => { img.onerror = () => img.style.opacity = 0; img.src = p.thumb }
    img.src = p.full
    return img
  }
  // img: the photo, if it's on the stage already because you swiped it there
  function draw(img) {
    const p = list[i], old = now
    if (old && moment(p) !== those) hold(old, those ? room(shapes) : NONE)
    const same = gather(p) && old
    settle()
    if (same && !img) take(p)
    else {
      now = img ?? photo(p); hold(now)
      stage.prepend(now)
      if (old && !img) { old.style.animation = ""; old.className = "past"; calm() ? old.remove() : setTimeout(() => old.remove(), 220) }
      zoom?.put({ s: 1, x: 0, y: 0 })
      drawn(p)
    }
    num.textContent = `${i + 1} / ${list.length}`; num.dataset.most = `${list.length} / ${list.length}`
    prev.disabled = i === 0
    nxt.disabled = i === list.length - 1
    for (const k of [i + 1, i - 1]) if (list[k] && !kept.has(list[k].id)) new Image().src = list[k].full
    dispatchEvent(new CustomEvent("showing", { detail: p.id }))
  }
  // It's on the stage: its words come with it, and its original if there's more to see
  function drawn(p) {
    if (window.ORIGINALS) { const it = now; $("a.save", box).href = `${ORIGINALS}${p.id}.jpg?save`; it.complete ? sharpen(it, p) : it.onload = () => sharpen(it, p) }
    words(p)
  }

  // ---------- frames of one moment ----------

  // All of them are small beside the photo, or below it (style.css). Whichever you go to is there at once, exactly where the last one was,
  // so all that moves is what's different. those: the moment they are of. kept: each of them as it goes on the stage, ready to be seen
  const moment = p => p?.el?.closest?.(".moment") ?? null, frames = p => { const m = moment(p); return m ? list.filter(o => moment(o) === m) : [] }
  let those = null, kept = new Map(), shapes = [], mouse = null
  function gather(p) {
    const m = moment(p), same = m === those
    if (!same) {
      those = m
      const l = frames(p)
      for (const id of kept.keys()) if (!l.some(o => o.id === id)) kept.delete(id)
      // A long group can be put together by hand. Keep its small photos, and fetch large ones nearby.
      if (l.length <= 10) for (const o of l) if (!kept.has(o.id)) {
        const img = photo(o, o !== p)
        img.decode().then(() => img.there = true, () => {}); kept.set(o.id, img)
      }
      // The captions share one grid cell. Reserve the tallest folded one so switching frames
      // can't move the thumbnails out from under a resting mouse.
      txt.replaceChildren(...l.map(caption))
      shapes = l.map(o => o.ratio); takes.replaceChildren(...l.map(small)); takes.hidden = !l.length
    }
    if (m) { const at = i - first(i); [...takes.children].forEach((b, k) => k === at ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current")) }
    if (!same) lay()
    return !!m && same
  }
  function small(p, k, l) {
    const b = document.createElement("button"), img = new Image(), own = $("img", p.el)
    b.type = "button"
    b.setAttribute("aria-label", `Frame ${k + 1} of ${l.length}`)
    b.style.cssText = `--q:${p.ratio};--c:${p.el.style.getPropertyValue("--c")};--k:${k}`
    img.alt = ""; img.draggable = false; img.src = own.src
    b.append(img)
    return b
  }
  // A wide screen is black beside the photo anyway, and that's where they are. On a phone the photo may be as large as the screen, so there it
  // makes room for them: below it or beside it, wherever more of it is left, and it moves over no further than they need. l: their shapes.
  // beneath, aside: what it gives up. high: how tall a row of them is. said: where the row is right above the words, how far up the app has to go
  // to say something without covering it. spare: what the app needs at the end of a row
  const NONE = { beneath: 0, aside: 0, said: 0 }, size = () => parseFloat(getComputedStyle(root).fontSize), spare = () => app?.spare() ?? 0
  function room(l) {
    const W = flank.clientWidth, H = flank.clientHeight
    if (!l.length || !W) return null
    const rem = size(), near = parseFloat(getComputedStyle(takes).rowGap), foot = parseFloat(getComputedStyle(flank).marginBottom) || -.5 * rem, wide = Math.max(...l), tall = Math.min(...l)
    const over = c => Math.max(0, 2 * c - W + Math.min(W - c, H * wide))
    if (stage.clientWidth !== W) return spare() ? { ...NONE, aside: over(spare() - .6 * rem) } : null // only the app needs more than there is
    const high = Math.max((wide < 1 ? 4.125 : 3.5) * rem, Math.min(4.125 * rem, (W - 2 * rem - spare() - (l.length - 1) * near) / l.reduce((a, b) => a + b)))
    const row = near + high + 3 - foot, column = near + 2.75 * rem * Math.max(1, Math.min(1.5, wide))
    const left = (w, h) => Math.min(...l.map(r => Math.min(w, h * r) / Math.min(W, H * r)))
    if (left(W, H - row) < left(W - column, H)) return { ...NONE, below: false, high, aside: over(column) }
    const h = Math.min(H - row, W / tall), beneath = Math.max(0, 2 * row - H + h), edge = (H + beneath - h) / 2
    return { ...NONE, below: true, high, beneath, said: edge - row < 3.2 * rem ? edge + foot : 0 }
  }
  const hold = (e, at) => { for (const k in NONE) at ? e.style.setProperty(`--${k}`, `${at[k]}px`) : e.style.removeProperty(`--${k}`) }
  function lay() {
    if (!those || !flank.clientWidth) return hold(box) // nothing to make room for
    const at = room(shapes), phone = !!at?.high, wide = Math.max(...shapes), n = shapes.length, below = !!at?.below, css = getComputedStyle(takes)
    hold(box, at)
    takes.style.setProperty("--shape", below ? Math.min(...shapes) : wide)
    for (const [k, on] of Object.entries({ phone, below, high: wide < 1 })) takes.classList.toggle(k, on)
    if (phone) { takes.classList.remove("long"); takes.style.setProperty("--frame", `${at.high}px`) }
    // Let a long set scroll before its frames shrink to slivers. Leave about 32px plus the gap for each, and 44px for a finger
    const fit = parseFloat(css[below ? "maxWidth" : "maxHeight"]), near = parseFloat(css.rowGap), rem = size(), long = phone ? fit + near < (2.75 * rem + near) * n : fit < 38 * n
    takes.classList.toggle("long", long)
    // As many as fit, and half of one more: that's how you see that it goes on
    if (phone && long) {
      const all = below ? flank.clientWidth - spare() : fit, short = below === wide < 1, c = (short ? 2.75 : 3.9) * rem, k = Math.max(1, Math.floor((all + near - 2 * c) / 2 / (c + near) + (short ? 0 : .5)))
      takes.style.setProperty("--cell", `${(all - (2 * k - 1) * near) / (2 * k + 2)}px`)
    }
    takes.style.scrollBehavior = "auto"; follow(); takes.style.scrollBehavior = "" // it starts where you are, and only glides as you go on
  }
  new ResizeObserver(lay).observe(flank)
  // Bring a linked or stepped-to frame into view without scrolling the page or moving the strip under a hovering mouse.
  function follow() {
    if (!takes.classList.contains("long")) return
    const b = $("[aria-current]", takes)
    if (!b) return
    if (takes.classList.contains("phone")) takes.classList.contains("below") ? takes.scrollLeft = b.offsetLeft - (takes.clientWidth - b.offsetWidth) / 2 : takes.scrollTop = b.offsetTop - (takes.clientHeight - b.offsetHeight) / 2
    else if (takes.classList.contains("below")) takes.scrollLeft = Math.min(b.offsetLeft, Math.max(takes.scrollLeft, b.offsetLeft + b.offsetWidth - takes.clientWidth))
    else takes.scrollTop = Math.min(b.offsetTop, Math.max(takes.scrollTop, b.offsetTop + b.offsetHeight - takes.clientHeight))
  }
  // It waits until all of it is there. By then you may be at yet another
  function take(p) {
    const it = photo(p), put = () => {
      if (!box.open || list[i] !== p || now === it) return
      it.style.animation = "none"
      now.replaceWith(it); now = it
      zoom?.put(zoom.view) // as close as you were
      drawn(p)
    }
    it.there || it.complete ? put() : it.decode().then(put, put)
  }
  // Where the moment begins that photo k is of. Most are a photo by itself
  const first = k => { const m = moment(list[k]); return m ? list.findIndex(p => moment(p) === m) : k }
  // From place to place, as on the page: past the other frames, to the one that's in front there. How many that is in the list
  const past = d => { let k = i + 1; if (d < 0) return first(first(i) - 1) - i; while (those && moment(list[k]) === those) k++; return k - i }
  // Go along them with the mouse, or with a finger. When it opens right under the mouse, that isn't a choice yet
  function choose(e) {
    const across = takes.classList.contains("below"), at = i - first(i)
    const distances = [...takes.children].map(b => {
      const r = b.getBoundingClientRect()
      return across ? Math.max(r.left - e.clientX, 0, e.clientX - r.right) : Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)
    })
    // Between two frames the mouse must pass the midpoint by two pixels to change direction.
    const nearest = Math.min(...distances)
    if (e.pointerType === "mouse" && distances[at] <= nearest + 4) return
    step(distances.indexOf(nearest) - at, undefined, true)
  }
  // On a long strip a finger scrolls, and a tap selects. A mouse wheel also works over a horizontal strip.
  takes.addEventListener("wheel", e => {
    if (!takes.matches(".long.below") || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
    e.preventDefault()
    takes.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? takes.clientWidth : 1)
  }, { passive: false })
  takes.addEventListener("pointerdown", e => { if (e.pointerType === "mouse" || takes.classList.contains("long")) return; takes.setPointerCapture(e.pointerId); choose(e) })
  takes.addEventListener("pointermove", e => {
    // Scrolling to a frame with the keys can fire a move at the exact same mouse position in WebKit.
    const moved = mouse && (e.clientX !== mouse.x || e.clientY !== mouse.y)
    if (!hand && (e.pointerType === "mouse" ? moved : takes.hasPointerCapture(e.pointerId))) choose(e)
  })
  takes.addEventListener("focusin", e => { if (e.target.matches(":focus-visible")) step(first(i) + [...takes.children].indexOf(e.target) - i) })
  takes.addEventListener("click", e => {
    if (e.detail) mouse = { x: e.clientX, y: e.clientY } // a tap may also move the mouse
    const k = [...takes.children].indexOf(e.target.closest("button"))
    if (k >= 0) step(first(i) + k - i)
  })
  box.addEventListener("pointermove", e => { if (e.pointerType === "mouse") mouse = { x: e.clientX, y: e.clientY } })
  function caption(p) {
    const c = document.createElement("div")
    const here = p.href.split("#")[0] === location.pathname.split("/").pop()
    c.className = p.ratio < 1 ? "caption upright" : "caption"
    c.innerHTML = (here ? `<span class="where">${p.where}</span>` : `<a class="where" href="${p.href}">${p.where}</a>`) + p.rest
    return c
  }
  function words(p) {
    if (!those) txt.replaceChildren(caption(p))
    else {
      const at = i - first(i)
      ;[...txt.children].forEach((c, k) => c.inert = k !== at)
    }
    info.classList.remove("unfolded"); requestAnimationFrame(fold)
  }
  // So many words about a photo that it would get small are folded (style.css). A press opens them, and closes them again
  function fold() {
    const s = $(".caption:not([inert]) .saying", txt), cut = s && s.scrollHeight > s.clientHeight + 2
    if (s && !info.matches(".unfolded")) for (const [k, v] of [["role", "button"], ["tabindex", 0], ["aria-expanded", false]]) cut ? s.setAttribute(k, v) : s.removeAttribute(k)
  }
  const unfold = e => {
    const s = e.target.closest(".saying[role]"); if (!s || e.key && !/^(Enter| )$/.test(e.key)) return
    e.preventDefault(); Show.aside(() => s.setAttribute("aria-expanded", info.classList.toggle("unfolded")))
  }
  for (const k of ["click", "keydown"]) txt.addEventListener(k, unfold)
  addEventListener("resize", fold)
  // The family gallery has the originals. Fetch one when the screen, or a pinch, can show more than the web copy has.
  async function sharpen(img, p) {
    if (!img.naturalWidth) return // still loading; it comes back here by itself
    img.onload = null
    const r = Math.min(img.clientWidth / img.naturalWidth, img.clientHeight / img.naturalHeight) * devicePixelRatio * (window.visualViewport?.scale ?? 1) * (zoom?.view.s ?? 1)
    if (r <= 1.02 || img.dataset.full || !img.isConnected) return
    img.dataset.full = 1
    const big = new Image()
    big.src = `${ORIGINALS}${p.id}.jpg`
    try { await big.decode(); if (img.isConnected) { img.style.animation = "none"; img.src = big.src } } catch { }
  }
  window.visualViewport?.addEventListener("resize", () => { if (window.ORIGINALS && box.open && now?.complete) sharpen(now, list[i]) })
  // An iPhone would put the original among its files. From its share menu it goes with your photos
  if (window.ORIGINALS) import(`./give.js${BUILD}`).then(({ apple, inside, giver }) => {
    if (!apple && !inside) return
    const save = giver($("a.save", box), () => [{ url: `${ORIGINALS}${list[i].id}.jpg`, name: `${list[i].id}.jpg` }], "Save now", ([w]) => dispatchEvent(new CustomEvent("saved", { detail: w.name.slice(0, -4) })))
    $("a.save", box).addEventListener("click", e => { e.preventDefault(); save().catch(() => {}) })
    addEventListener("showing", save.reset)
  }, () => {})
  // grow: it comes out of its thumbnail, rather than just being there
  function start(k, push, grow = push) {
    const first = !box.open
    // Where the scroll bar was, the page itself would show as a lighter strip beside the photo
    if (first) { from = document.activeElement; root.style.overflow = "hidden"; root.style.scrollbarGutter = "stable"; root.style.background = getComputedStyle(box).backgroundColor; mouse = null }
    i = k
    // The comparison row closes when the slideshow takes over. Start the flight from the actual
    // frame pressed, before it takes the stand-out's place behind the dialog.
    const source = first && grow && list[i].el?.matches?.(".compared") ? seat() : null
    draw()
    if (first) { box.showModal(); lay(); box.focus(); if (grow) rise(source) }
    // If a link to a photo brought you to the Universe or the Viewfinder, that's still in the address. Closing goes back to it, and would open that photo
    if (push) { keep(false); if (/^#\d{8}-/.test(location.hash)) history.replaceState(history.state, "", url()); history.pushState({ show: 1 }, "", url() + "#" + list[i].id); pushed = true }
  }
  // Going back, the browser would put the page where it was when you opened the first photo, not at the one you got to
  function keep(on) { try { history.scrollRestoration = on ? "auto" : "manual" } catch { } }
  function step(d, img, pointing = false) {
    if (!d || !list[i + d]) return
    i += d
    draw(img)
    if (!pointing) follow()
    opt.onstep?.(i)
    history.replaceState(history.state, "", url() + "#" + list[i].id)
  }
  function shut() {
    if (!box.open) return
    const f = list[i].el, img = now, at = seen(), shade = box.style.backgroundColor
    root.style.overflow = root.style.scrollbarGutter = root.style.background = ""
    keep(false); setTimeout(keep, 60, true)
    bring()
    settle(); box.close(); now = null
    box.classList.remove("free", "pulled"); box.style.backgroundColor = ""; lone?.set(false)
    fall(img, at, shade)
    for (const e of $$("img", stage)) e.remove()
    those = null; kept.clear(); takes.replaceChildren(); takes.hidden = true; takes.className = "takes"; hold(box)
    ;(opt.back?.() ?? (from?.closest?.("figure") && f ? $("a", f) : from))?.focus?.({ preventScroll: true })
  }

  // ---------- out of its thumbnail, and back into it ----------

  const calm = () => root.classList.contains("still"), EASE = "cubic-bezier(.2,.8,.2,1)"
  // With a finger, some of a moment have no place of their own on the page. The one you see there stands for them (moment.js)
  const stands = f => f && !f.getClientRects().length && f.closest(".moment")?.querySelector(".on") || f
  // The page behind it moves along to the photo you're at, unless you can see most of it already
  function bring() {
    const f = stands(list[i].el), r = f?.getBoundingClientRect(), y = r && r.y + r.height / 2
    if (r && (y < 60 || y > innerHeight - 60 - parseFloat(getComputedStyle(document.body).paddingBottom))) { settled(); f.scrollIntoView({ block: "center", behavior: "instant" }) }
  }
  // Where that photo is on the page, if you can see it: its thumbnail, or its spot in a view where photos float. low: how much of it at
  // the bottom has made room for the small ones of its moment (style.css)
  function seat() {
    const t = list[i].el ? $("img", stands(list[i].el)) : opt.seat?.(i)
    let r = t?.getBoundingClientRect?.() ?? t, low = 0
    if (list[i].el?.matches(".odd")) { const a = list[i].ratio, w = Math.min(r.width, r.height * a), h = w / a; r = new DOMRect(r.x + (r.width - w) / 2, r.y + (r.height - h) / 2, w, h) } // it doesn't fill its place (style.css)
    else if (t?.closest?.(".shows")) { const h = r.width / list[i].ratio; low = Math.max(0, h - r.height); r = new DOMRect(r.x, r.y, r.width, h) }
    return !calm() && r?.width && r.y + r.height > 0 && r.y < innerHeight ? { t: t.style && t, r, low } : null
  }
  let away = null // the thumbnail of a photo that's on its way. Its place is empty meanwhile
  function lift(t = null) { if (away) away.style.visibility = ""; if (t) t.style.visibility = "hidden"; away = t }
  // Where the photo itself is on the screen, from its middle
  function seen() { const r = now.getBoundingClientRect(), a = shape(now, r.width / r.height); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: Math.min(r.width, r.height * a) } }
  const shape = (e, or) => e.naturalWidth ? e.naturalWidth / e.naturalHeight : list[i].ratio || or
  let moving = [] // what's still on its way. Whatever you do next doesn't wait for it
  function settle() { for (const [a, end] of moving.splice(0)) { a.cancel(); end?.() } }
  function move(e, frames, ms, end) {
    const a = e.animate(frames, { duration: ms, easing: EASE }), it = [a, end]
    moving.push(it)
    a.onfinish = () => { const k = moving.indexOf(it); if (k >= 0) { moving.splice(k, 1); end?.() } }
  }
  function rise(source) {
    const s = source ?? seat()
    now.style.animation = "none"
    if (calm()) return
    move(box, [{ backgroundColor: "rgb(11 10 12/0)" }, { backgroundColor: "rgb(11 10 12)" }], 220)
    if (!s) return move(now, [{ opacity: 0, transform: "scale(.96)" }, { opacity: 1, transform: "none" }], 220)
    const at = seen(), { r } = s
    box.classList.add("free"); lift(s.t)
    move(now, [{ transform: `translate(${r.x + r.width / 2 - at.x}px,${r.y + r.height / 2 - at.y}px) scale(${r.width / at.w})` }, { transform: "none" }], 280, seated)
  }
  function seated() { box.classList.remove("free"); lift() }
  // The page is yours again at once. The photo flies back over it.
  function fall(img, at, shade) {
    const s = seat()
    lift()
    if (calm()) return
    const over = document.createElement("div"), end = () => { over.remove(); if (s?.t && away === s.t) lift() }
    over.className = "flown"
    over.animate([{ backgroundColor: shade || "rgb(11 10 12)" }, { backgroundColor: "rgb(11 10 12/0)" }], { duration: 220, fill: "forwards" })
    document.body.append(over)
    if (!s) return setTimeout(end, 220)
    const { t, r, low } = s, cut = y => `inset(0 0 ${y}px)`
    img.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.width}px;height:${r.height}px;background:${img.style.background}`
    over.append(img); lift(t)
    img.animate([{ transform: `translate(${at.x - r.x - r.width / 2}px,${at.y - r.y - r.height / 2}px) scale(${at.w / r.width})`, clipPath: cut(0) }, { transform: "none", clipPath: cut(low) }], { duration: 260, easing: EASE }).onfinish = end
  }
  const leave = () => { if (pushed) { pushed = false; history.back() } else { history.replaceState(null, "", url()); shut() } }

  document.addEventListener("click", e => {
    const a = e.target.closest("figure > a")
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return
    e.preventDefault()
    list = onPage()
    start(list.findIndex(p => p.el === a.parentElement), true)
  })
  prev.onclick = () => { if (!swiped) step(-1) }
  nxt.onclick = () => { if (!swiped) step(1) }
  $(".x", box).onclick = leave
  const whole = () => lone?.set(!lone.on)
  $(".wide", box).onclick = e => { if (e.detail) e.target.closest("button").blur(); whole() }
  box.addEventListener("cancel", e => { e.preventDefault(); lone?.on ? lone.set(false) : leave() })
  addEventListener("keydown", e => {
    if (!box.open) return
    if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) { e.preventDefault(); whole() }
    // Arrows follow the frames. Page Up and Page Down go from moment to moment.
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key] ?? ({ PageDown: 1, PageUp: -1 }[e.key] && past(e.key === "PageDown" ? 1 : -1))
    if (d) { e.preventDefault(); step(d) }
    if (e.key === "Home" || e.key === "End") { e.preventDefault(); step(e.key === "Home" ? -i : list.length - 1 - i) }
  })
  // Pinch, or turn the wheel, to look closer. While the whole photo shows, a swipe goes to the next one. One tap, or F, and
  // there's nothing but the photo.
  function spot() { // where the photo is on the stage, from the middle
    const w = now.offsetWidth, h = now.offsetHeight, a = shape(now, w / h), k = Math.min(w, h * a)
    return { w: k, h: k / a, x: now.offsetLeft + (w - stage.clientWidth) / 2, y: now.offsetTop + (h - stage.clientHeight) / 2 }
  }
  // The browser sends a click after this, which would land on the next photo's button
  let swiped = false
  const still = () => { swiped = true; setTimeout(() => swiped = false, 350) }

  // The photo follows your finger, with the next one beside it. Pulled down, it goes back to where it came from.
  let hand = null
  const GAP = 24, slide = (e, x) => e.style.transform = `translateX(${x}px)`
  // Another frame of the same moment doesn't come from beside it. It's uncovered where it is, as far as you've pulled
  function cover(e, d, x) {
    const { w } = spot(), W = e.offsetWidth, l = (W - w) / 2, far = Math.min(w, Math.abs(x))
    e.style.clipPath = d > 0 ? `inset(0 0 0 ${l + w - far}px)` : `inset(0 ${W - l - far}px 0 0)`
    app?.cover(e, d, x)
  }
  function pull(dx, dy, mouse) {
    if (!hand) { settle(); hand = { down: !mouse && dy > Math.abs(dx) * 1.2, d: 0, side: null, was: [] }; if (hand.down) { bring(); lift(seat()?.t); box.classList.add("free", "pulled") } }
    hand.was.push([performance.now(), dx, dy])
    if (hand.was.length > 6) hand.was.shift()
    if (hand.down) {
      const far = clamp01(dy / innerHeight)
      now.style.transform = `translate(${dx}px,${Math.max(dy, dy / 4)}px) scale(${1 - far * .5})`
      return void (box.style.backgroundColor = `rgb(11 10 12/${1 - far * 1.6})`)
    }
    const d = dx < 0 ? 1 : -1
    if (d !== hand.d) {
      const p = list[i + d]
      if (hand.over) hand.side.style.clipPath = ""
      hand.side?.remove(); hand.d = d; hand.side = null; hand.over = !!those && moment(p) === those
      if (p) { hand.side = photo(p); hand.side.style.animation = "none"; if (!hand.over) hold(hand.side, room(frames(p).map(o => o.ratio)) ?? NONE); stage.append(hand.side) }
      takes.classList.toggle("away", !hand.over)
    }
    // Past the first or the last photo there's nothing, so it only gives a little
    hand.x = hand.side ? dx : dx / 4
    if (hand.over) { now.style.transform = ""; return cover(hand.side, d, dx) }
    slide(now, hand.x)
    if (hand.side) slide(hand.side, hand.x + d * (stage.clientWidth + GAP))
  }
  function letGo(off) {
    if (!hand) return
    const { down, d, side, over, x, was } = hand, [t, dx, dy] = was.at(-1), a = was[0], ms = Math.max(16, t - a[0]), quick = performance.now() - t < 90, vx = quick ? (dx - a[1]) / ms : 0, vy = quick ? (dy - a[2]) / ms : 0
    hand = null; takes.classList.remove("away")
    if (down) {
      if (!off && vy > -.1 && (dy > 120 || vy > .5)) return leave()
      const back = now.style.transform, was = box.style.backgroundColor
      now.style.transform = box.style.backgroundColor = ""; box.classList.remove("pulled")
      if (calm()) return seated()
      move(box, [{ backgroundColor: was }, { backgroundColor: "rgb(11 10 12)" }], 200)
      return move(now, [{ transform: back }, { transform: "none" }], 200, seated)
    }
    const W = stage.clientWidth + GAP, go = !off && side && vx * d < .1 && (Math.abs(dx) > Math.min(90, W * .2) || vx * d < -.35), old = now, time = go ? clamp01(1 - Math.abs(x) / W) * 160 + 90 : 200, from = side?.style.clipPath
    if (go) step(d, side)
    old.style.transform = ""
    if (over) {
      const end = () => { side.style.clipPath = ""; (go ? old : side).remove(); zoom?.put(zoom.view) }
      if (go) stage.prepend(old) // it's there until it's covered
      if (calm() || off) return end()
      cover(side, d, go ? Infinity : 0)
      return move(side, [{ clipPath: from }, { clipPath: side.style.clipPath }], time, end)
    }
    const rest = go ? -d * W : 0, gone = go ? old : side, end = go ? rest : d * W
    if (calm() || off) return gone?.remove()
    move(now, [{ transform: `translateX(${go ? x + d * W : x}px)` }, { transform: "none" }], time)
    if (gone) { slide(gone, end); move(gone, [{ transform: `translateX(${go ? x : x + d * W}px)` }, { transform: `translateX(${end}px)` }], time, () => gone.remove()) }
  }
  const clamp01 = v => Math.max(0, Math.min(1, v))
  if (!window.AHEAD?.pose) Promise.all(["pinch", "full"].map(f => import(`./${f}.js${BUILD}`))).then(([{ closer }, { alone }]) => {
    lone = alone(on => {
      const go = () => { box.classList.toggle("alone", on); lay(); if (box.open) root.style.scrollbarGutter = on ? "" : "stable" } // up to the very edge
      now ? (settle(), zoom.stay(go)) : go()
    })
    zoom = closer(stage, {
      loose: true, area: box, skip: "a,button:not(.go),.takes,.unfolded", open: () => box.open, box: spot, room: () => app?.room(), most: () => window.ORIGINALS ? 6 : 3,
      draw({ s, x, y }, smooth) {
        const e = now, b = spot()
        stage.classList.toggle("in-close", s > 1.01)
        e.style.transition = smooth ? "transform .2s" : ""
        e.style.transform = s === 1 && !x && !y ? "" : `translate(${x + (s - 1) * b.x}px,${y + (s - 1) * b.y}px) scale(${s})`
        app?.draw({ s, x: x + (s - 1) * b.x, y: y + (s - 1) * b.y }, smooth)
      },
      still() { if (window.ORIGINALS && now) sharpen(now, list[i]) },
      // With a mouse, each half of the photo is a button. A finger swipes, so a tap is free for this
      tap({ x, y, touch, again, target }) {
        if (!touch) { if (zoom.near) { still(); zoom.to(1) } return }
        if (!target.closest(".stage")) return
        still()
        if (!again) return true
        zoom.near ? zoom.to(1) : zoom.to(2.5, x, y)
      },
      once() { if (box.open) whole() },
      swipe({ dx, dy, end, off }) { end || off ? letGo(off) : pull(dx, dy) },
    })
    box.classList.add("pinch")
    addEventListener("resize", () => { if (box.open) zoom.again() })
  }, () => {}) // opened straight from a folder: the browser's own pinch still works
  let x0 = null, y0 = 0
  stage.addEventListener("pointerdown", e => { swiped = false; x0 = e.isPrimary && !e.button && !(zoom && (zoom.near || e.pointerType !== "mouse")) ? e.clientX : null; y0 = e.clientY })
  addEventListener("pointermove", e => {
    if (x0 === null || !e.isPrimary || !box.open) return
    const dx = e.clientX - x0, dy = e.clientY - y0
    if (hand || Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) * 1.3) pull(dx, dy, true)
  })
  for (const ev of ["pointerup", "pointercancel"]) addEventListener(ev, e => { if (x0 === null || !e.isPrimary) return; if (Math.hypot(e.clientX - x0, e.clientY - y0) > 10) still(); x0 = null; if (hand) letGo(e.type !== "pointerup") })

  const sync = e => {
    if (figures.length && !box.open) list = onPage()
    const k = list.findIndex(p => "#" + p.id === location.hash)
    if (k >= 0) { pushed = !!history.state?.show; if (pushed) keep(false); start(k, false, !!e) }
    else { pushed = false; shut() }
  }
  addEventListener("popstate", sync)
  if (figures.length && /^#\d{8}-/.test(location.hash)) sync()
  return {
    get isOpen() { return box.open }, open(photos, k, options = {}) { list = photos; opt = options; start(k, true) },
    // The words of a photo have changed (the app's Edit photo). One of the page itself has its new ones there
    again(p) {
      const k = list.findIndex(x => x.id === p.id); if (k < 0) return
      if (!list[k].el) list[k] = p
      if (box.open && those && moment(list[k]) === those) {
        const c = caption(list[k]); c.inert = k !== i
        txt.children[k - first(i)].replaceWith(c)
      }
      if (box.open && k === i) { words(list[k]); now.alt = list[k].alt }
    },
    // For what the app adds to an opened moment
    get inside() { return { list, i, those, now, zoom, hand, lay } }, with(what) { app = what },
    // The app has hung the photos of this page differently, maybe also those of this moment. You stay at the one you're looking at
    anew() {
      const l = onPage(), k = box.open && list[i].el ? l.findIndex(p => p.id === list[i].id) : -1, view = zoom?.view
      if (k < 0) return
      list = l; i = k; those = undefined
      now.style.animation = "none"; draw(now); zoom?.put(view)
    },
    // Something beside the photo needs room, or gives it back: change does that to the page. The photo glides to where it is then
    aside(change) {
      if (!box.open) return change()
      settle(); lone?.set(false); zoom?.put({ s: 1, x: 0, y: 0 })
      const a = seen()
      change(); lay()
      const b = seen()
      if (calm()) return
      now.style.animation = "none"; box.classList.add("free")
      move(now, [{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(${a.w / b.w})` }, { transform: "none" }], 240, seated)
    },
  }
})()

// ---------- between the Timeline, the Universe and the Viewfinder ----------

// From the Timeline to the other two the photos move, one of three ways, and from those two they become the cloud the Timeline begins as
// (between.js). That's asked for when somebody is about to go. Never in Edit mode, where the Timeline is for arranging, nor inside
// another page
if (self === top && $("#rail") && root.matches(".timeline,.universe,.viewfinder")) {
  let asked = false
  const ask = () => { if (asked || root.classList.contains("tools")) return; asked = true; import(`./between.js${BUILD}`).then(m => m.between(), e => console.warn(e)) }
  for (const on of ["pointerover", "focusin", "touchstart"]) addEventListener(on, e => {
    if (e.target.closest?.('a[href="fly.html"],a[href="universe.html"],a[href="viewfinder.html"]')) ask()
    // A phone can use the time it takes to open its drawer, even on the Timeline.
    else if (!root.classList.contains("ahead") && e.target.closest?.("[data-menu]")) ask()
  }, { passive: true })
  addEventListener("menu", ask)
}

// ---------- a photo that isn't on this page any more ----------

// A link to it goes on to where it is now, if it's still on the site. A page you've been sent has nowhere else to go, and in the
// app it's you who has just moved it
if (/^#\d{8}-/.test(location.hash) && !Show.isOpen && !window.SITE && !window.VIEW && $("#rail")) document.head.append(Object.assign(document.createElement("script"), { src: `photos.js${BUILD}`, onload() {
  const p = SITE.photos.find(p => "#" + p.id === location.hash), to = p && SITE.trips[p.t].slug
  if (to && to !== location.pathname.split("/").pop().replace(".html", "")) location.replace(`${to}.html#${p.id}`)
} }))
