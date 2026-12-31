// Puts things in their place while the page is still coming in, so that nothing moves once you can see it. The pages call these
// themselves, right after what each is about.

// Which photos this browser has fetched before, on whichever page, each as a short number. They're most likely still in its cache, so
// soft.js waits for them a moment longer. null: it doesn't let a page keep anything
const had = (() => {
  const number = s => { let n = 7; for (let i = s.lastIndexOf("photos/"); i < s.length; i++) n = Math.imul(n, 31) + s.charCodeAt(i) | 0; return (n >>> 0).toString(36) }
  const kept = () => localStorage.had?.split(" ") ?? []
  let all, later = 0
  try { all = new Set(kept()) } catch { return null }
  const keep = () => { clearTimeout(later); later = 0; try { localStorage.had = [...new Set([...kept(), ...all])].slice(-4000).join(" ") } catch { } }
  addEventListener("pagehide", () => later && keep())
  const note = s => {
    if (!s.includes("photos/")) return
    const id = number(s)
    // A photo can be reported by both the image and the resource observer and used again in the cloud.
    if (all.has(id)) return
    all.add(id)
    later ||= setTimeout(keep, window.AHEAD ? 1500 : 200)
  }
  // One on the page says itself that it has come. For the others there's the browser's list, but Safari also puts those there that have only
  // been asked for. Nothing of them has begun to come
  document.addEventListener("load", e => e.target.tagName === "IMG" && note(e.target.currentSrc), true)
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.responseStart) note(e.name) }).observe({ type: "resource", buffered: true })
  return s => all.has(number(s))
})()

// A photo can be taken off the website while this page is still open. Then its place just has its color, not the sign for a broken picture and a text
document.addEventListener("error", ({ target: img }) => {
  if (!img.matches?.("figure img") || img.style.opacity === "0") return
  img.style.opacity = "0"
  // It might just be the connection. A different size can still come in on the same element.
  img.addEventListener("load", () => { img.style.opacity = "" }, { once: true })
}, true)

// A link to a particular frame can arrive after this page opened. Only reload
// for a photo known to be in a different turn, never for a missing photo.
const offToday = new Set()
addEventListener("hashchange", () => {
  const id = location.hash.slice(1)
  if (offToday.has(id) && !document.getElementById(id)) location.reload()
})

// Keep today's arrangement unless a link names a photo in a different one.
// This also finds a companion behind a cover. Other trips keep their turns.
function turn(n, preview) {
  const me = document.currentScript, all = [], day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5)
  while (all.length < n) all.unshift((all[0] ?? me).previousElementSibling)
  const today = all[preview?.(me.closest(".leg"), n, day) ?? day % n], id = location.hash.slice(1)
  const chosen = /^\d{8}-/.test(id) && !today.content.getElementById(id) && all.find(t => t.content.getElementById(id)) || today
  for (const t of all) if (t !== chosen) for (const f of t.content.querySelectorAll("figure[id]")) offToday.add(f.id)
  me.before(chosen.content)
  // The line along the top of a phone only has what's here today
  const leg = me.closest(".leg"), here = new Set([...leg.querySelectorAll("[data-k]")].map(e => e.dataset.k))
  for (const e of document.querySelectorAll(`.strip [data-k^="${leg.dataset.k}/"]`)) if (!here.has(e.dataset.k)) e.remove()
  for (const e of [...all, me]) e.remove()
}

// A year you've folded up stays that way while you look around, and when you come back to the page (site.js)
function folded() {
  const me = document.currentScript, y = me.parentNode
  try { if (y.id !== rose?.year && sessionStorage.folded?.split(" ").includes(y.id)) y.classList.add("folded") } catch { }
  me.remove()
}

// You've come back here from a trip's own page, by going on past its top or its end (site.js). Past the top you're where that trip
// begins, past the end (down) where the next one does. That's further down the window than a link would put it, so that what's above
// it is in view. The name comes there from where it was on that page, and so do the photos that are here as well (seen)
let rose = null
try { rose = JSON.parse(sessionStorage.rise ?? "null"); delete sessionStorage.rise } catch { }
if (!document.documentElement.classList.contains("timeline")) rose = null
// name: "" takes it away again
const travels = (e, name, kind = "") => { if (e) { e.style.viewTransitionName = name; e.style.viewTransitionClass = kind } }
if (rose) {
  rose.land = () => {
    const name = document.getElementById(rose.to)?.querySelector("h2,h3")
    if (name) scrollBy({ top: name.getBoundingClientRect().top - innerHeight * (rose.down ? .62 : .3), behavior: "instant" })
    else if (rose.down) scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })
    return name
  }
  addEventListener("pagereveal", e => {
    const name = rose.land(), t = e.viewTransition, root = document.documentElement, top = e => e.getBoundingClientRect().top, all = []
    if (!t) return
    const go = (e, ...what) => { if (e) { travels(e, ...what); all.push(e) } }
    if (rose.y !== null) go(name, "place")
    if (!rose.down) go(document.getElementById(rose.year)?.querySelector("h2 button"), "year")
    for (const id of rose.seen ?? []) { const f = document.getElementById(id), r = f?.getBoundingClientRect(); if (r?.width && r.bottom > 0 && r.top < innerHeight && !f.matches(".large>:not(.on)")) go(f, `p${id}`, "seen") }
    root.style.setProperty("--fall", `${name && rose.y !== null ? top(name) - rose.y : rose.down ? -60 : 60}px`)
    root.classList.add("rose")
    const end = () => { for (const e of all) travels(e, ""); root.classList.remove("rose") }
    t.finished.then(end, end)
  }, { once: true })
  spend(rose.down ? 1 : -1)
}

// What's left of the push that brought you here has done its work, and only the next one scrolls this page. A trackpad sends ever
// smaller steps for a while, a wheel the same ones for as long as you turn it. While the page is still busy, several can come as one.
// way: -1 if it was up, 1 if it was down
function spend(way) {
  let last = 0, at = 0, ready = Infinity
  addEventListener("load", () => setTimeout(() => ready = performance.now(), 250))
  const spent = e => {
    const d = way * e.deltaY, t = e.timeStamp, over = t > ready && (t - at > 180 || d > last * 2.2 + 8 || d === last && d > 60)
    if (d > 0 && !over && t < 3500) { e.preventDefault(); last = d; at = t } else removeEventListener("wheel", spent, { capture: true })
  }
  addEventListener("wheel", spent, { capture: true, passive: false })
}

// You've come straight out of the front page's cloud (flight.js), and this page looks just like the last you saw of that one. So that
// picture of it stays in front until everything here is there as well: the photos in the window, or what the Universe and the Viewfinder
// draw. They call there() then. In a window that has another size by now, as when a phone brings back its address bar, one fades into
// the other
let cloud = null, there = () => { }
// A prerender gets the departing page's final session storage only when it takes over.
function takeCloud() {
  try { const c = JSON.parse(sessionStorage.cloud ?? "null"); delete sessionStorage.cloud; if (Date.now() - c?.at < 2e4 && document.documentElement.classList.contains(c.to)) cloud = c } catch { }
}
if (document.prerendering) document.addEventListener("prerenderingchange", takeCloud, { once: true })
else takeCloud()
// Back on the Timeline by the browser's own button, should it not know how far down the page was any more: one of the ways to the Universe
// or the Viewfinder makes a sheet of the page, and the browser forgets it over that (between.js)
if (!cloud && typeof history === "object" && history.state?.between != null && document.documentElement.classList.contains("timeline") && performance.getEntriesByType("navigation")[0]?.type === "back_forward") {
  const y = history.state.between, down = () => { if (Math.abs(scrollY - y) > 2) { document.documentElement.classList.add("loose"); scrollTo({ top: y, behavior: "instant" }); document.documentElement.classList.remove("loose") } }
  addEventListener("onpagereveal" in window ? "pagereveal" : "DOMContentLoaded", down, { once: true })
  addEventListener("load", () => requestAnimationFrame(down), { once: true })
}
if (cloud || document.prerendering) {
  const root = document.documentElement, drawn = new Promise(ok => there = ok)
  addEventListener("pagereveal", async e => {
    if (!cloud) return
    const t = e.viewTransition
    // The flight into the Timeline still needs its starting positions if a view transition was skipped.
    if (!t) { if (!cloud.home) cloud = null; return }
    const seen = m => { const r = m.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight }, photos = cloud.to === "timeline" && !cloud.into && [...document.querySelectorAll("figure img")].filter(seen)
    root.classList.add("landed")
    root.classList.toggle("moved", cloud.wide !== innerWidth || cloud.high !== innerHeight)
    // Whatever you do from now on is for this page, so it's what you should see
    const go = () => t.skipTransition(), ways = ["wheel", "pointerdown", "keydown", "touchmove"], end = () => { cloud = null; root.classList.remove("landed", "moved", "settled"); for (const w of ways) removeEventListener(w, go, true) }
    t.finished.then(end, end)
    const listen = () => { for (const w of ways) addEventListener(w, go, { capture: true, passive: true }) }
    if (photos) listen()
    await Promise.race([photos ? Promise.allSettled(photos.map(m => { m.decoding = "sync"; return m.decode() })) : drawn, new Promise(ok => setTimeout(ok, photos ? 400 : 3000))])
    if (!cloud) return // it's over already
    listen()
    if (cloud.into) root.classList.add("settled") // straight.js has already waited for the first paint
    else requestAnimationFrame(() => { if (cloud) root.classList.add("settled") })
  }, { once: true })
}

// Rows that all fill the width. It goes through every way to break them, and keeps the most even one. Without this they'd still
// fill it, but for the last row (style.css)
let wide = 0
const HIGHEST = "min(44rem, var(--high) - 6rem)" // one or two tall photos by themselves would be taller than the window
const shaped = e => +e.style.getPropertyValue("--r"), fingers = () => !matchMedia("(hover:hover) and (pointer:fine)").matches
function even(row = document.currentScript.previousElementSibling) {
  wide ||= row.clientWidth
  const all = [...row.children], r = all.map(shaped), gap = parseFloat(getComputedStyle(row).columnGap) || 0, want = Math.max(250, Math.min(420, wide * .31))
  const sum = (i, j, of = k => r[k]) => { let s = 0; for (let k = i; k < j; k++) s += of(k); return s }, best = [{ cost: 0 }]
  // The small ones of a moment can be below its photo (under). low: how much of its height that takes. The photos in a row like that may be a
  // little larger than elsewhere, but not smaller
  const low = all.map(f => under(f, gap)), some = low.some(Boolean)
  const highest = some ? `max(14rem, ${HIGHEST})` : HIGHEST // in Edit mode a phone held sideways has hardly any room, and there's more to fit in here
  let most = Infinity
  if (some) { row.style.minHeight = highest; most = parseFloat(getComputedStyle(row).minHeight); row.style.minHeight = "" }
  const flat = most < want // a phone held sideways. No row can fill the width there, so they run on into each other, and all have to be as high
  const more = (i, j) => some ? sum(i, j, k => r[k] * low[k]) : 0, tall = (i, j) => (wide - gap * (j - i - 1) + more(i, j)) / sum(i, j)
  function off(i, j) {
    const t = tall(i, j)
    let worst = 0
    if (!some) return Math.log(t / want) ** 2
    for (let k = i; k < j; k++) { const h = Math.max(1, t - low[k]), d = Math.log(h / want); worst = Math.max(worst, d * d * (d < 0 ? 2 : 1) + (low[k] > 0 && h < 200)) }
    return worst + .1 * t / want + (flat && t < most)
  }
  for (let j = 1; j <= all.length; j++) for (let i = Math.max(0, j - 9); i < j; i++) {
    const cost = best[i].cost + off(i, j)
    if (!best[j] || cost < best[j].cost) best[j] = { cost, from: i }
  }
  for (let j = all.length; j; j = best[j].from) {
    const i = best[j].from, s = sum(i, j), alone = j - i < 2 && !flat
    const full = `100% - ${j - i - 1} * var(--gap) + ${more(i, j).toFixed(2)}px`
    for (let k = i; k < j; k++) all[k].style.width = `min((${full}) * ${(r[k] / s).toFixed(5)} - ${(r[k] * low[k] + .02).toFixed(2)}px, ${r[k]} * (${highest} - ${(alone ? 0 : low[k]).toFixed(2)}px))`
  }
}
// Only Edit mode needs a line for the ribbon under a moment. In the gallery it hangs like any other photo.
const STRIP = 66
function under(f, gap) {
  const small = f.matches(".moment") && f.children[1], edits = document.documentElement.classList.contains("tools")
  return small && edits ? STRIP + Math.min(5, gap) : 0
}
addEventListener("resize", () => { const row = document.querySelector(".even"), w = row?.clientWidth; if (w && Math.abs(w - wide) > 1) { wide = w; document.querySelectorAll(".even").forEach(e => even(e)) } })

// The line in the menu: through every dot, and over to the side where a trip's stops are. The white dot waits where you are.
// Gives back two things to ask: where a dot is, and where the line is at some height
function line(way = document.querySelector(".way")) {
  const box = way?.firstElementChild, o = box?.getBoundingClientRect()
  if (!o?.width) return null
  // How much more there is of it than fits
  const over = `${Math.max(0, Math.ceil(box.querySelector("ol").offsetHeight + parseFloat(getComputedStyle(way).paddingTop) - way.clientHeight))}px`
  if (way.style.getPropertyValue("--over") !== over) way.style.setProperty("--over", over)
  // Where a dot is, from the top left of the list. The mark of what isn't on the Timeline starts on the line
  const at = d => { const r = d.getBoundingClientRect(); return [(d.parentNode.parentNode.classList.contains("aside") ? r.left : r.left + r.width / 2) - o.left, r.top + r.height / 2 - o.top] }
  const dots = [...way.querySelectorAll(".dot")].filter(d => d.getClientRects().length).map(at)
  let d = `M${dots[0]}`
  for (let i = 1; i < dots.length; i++) { const [a, b] = dots[i - 1], [x, y] = dots[i], m = (b + y) / 2; d += Math.abs(a - x) < 1 ? ` L${[x, y]}` : ` C${[a, m]} ${[x, m]} ${[x, y]}` }
  way.querySelector("path").setAttribute("d", d)
  const now = way.querySelector(".trip.on>a>.dot"), bead = way.querySelector(".bead")
  if (now && !bead.style.transform) { const [x, y] = at(now); bead.style.transform = `translate(${x}px,${y}px)` }
  return [at, y => {
    const i = Math.max(1, dots.findIndex(d => d[1] > y - .1)), [a, b] = dots[i - 1], [c, d] = dots[i] ?? dots[i - 1]
    if (Math.abs(a - c) < 1) return c
    // Somewhere on the bend. How far along (u) it's found by trying
    let u = .5
    for (let step = .25; step > 1e-4; step /= 2) u += Math.sign((y - b) / (d - b) - 1.5 * u * (1 - u) - u ** 3) * step
    return a + (c - a) * (3 * u * u - 2 * u ** 3)
  }]
}
