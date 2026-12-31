// Pull back, one of the three ways from the Timeline to the Universe or the Viewfinder (between.js). It's one move of the camera. It pulls
// back from the page: what you were reading is a sheet that hangs in front of everything else, it gets smaller, and all the photos are
// around it. The page keeps its layout all the way: it's the camera that moves, not the photos.
//
// In the Universe the sheet gets as small as the photos of the cloud are, and only then its own let go of it and take their places among
// them. In the Viewfinder it goes behind the photo you were looking at, which is the one in focus.
const at = (x, y, s) => `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${s.toFixed(5)})`
// What moves is given to the browser beforehand, with a place for every 60th of a second (of: what it looks like z seconds in). So it goes
// on evenly, also while this page is busy drawing. Gives back what sets all of it out together (begin, between.js), and what lets go of it.
// Nothing has its first place before that: a sheet that's made small while it stands still is drawn anew by the browser, which takes it a
// fifth of a second. One that's on its way isn't
function glide(G, long, ...parts) {
  const n = Math.ceil(long * 60), steps = parts.map(([e, of]) => [e, Array.from({ length: n + 1 }, (_, k) => of(long * k / n))]), all = []
  G.undo(() => { for (const a of all) a.cancel() })
  return { begin(from, rate) { for (const [e, s] of steps) { const a = e.animate(s, { duration: long * 1000, fill: "both" }); a.playbackRate = rate; a.startTime = from; all.push(a) } }, drop() { for (const a of all) a.cancel() } }
}
// The photo that's held while the sheet moves behind it. It's laid out at the larger of its two sizes, or the browser would blur it as it
// grows (space.js)
function hold(G, src, large, tall) {
  const m = Object.assign(document.createElement("img"), { className: "between-held", alt: "", decoding: "sync", src })
  m.style.cssText = `width:${large}px;height:${tall}px;visibility:hidden`
  G.root.append(m); G.undo(() => m.remove())
  return m
}
// How small the sheet gets, so that its photos are like the ones of the cloud around it, and how far in front of you it hangs then. seen: the
// page's photos. depths: how far away the cloud's are, the closest first. The sheet hangs less than half the way to the closest of them,
// so none is large and soft beside it
function fits(S, seen, depths) {
  const K = S.H / 2 * S.LENS, mid = depths[depths.length >> 1], areas = seen.map(q => q.b.width * q.b.height).sort((a, b) => a - b)
  const small = clamp(Math.sqrt(22 * (K / mid) ** 2 / (areas[areas.length >> 1] ?? S.W * S.H / 6)), .035, .14)
  return { small, hang: depths[0] * .42 / (1 - small), K }
}
// A photo of the sheet as one of the cloud: where it is and how large, when the sheet is deep away from the camera and s of its size
function card(S, q, s, deep, K, g) {
  const { eye, r, u, f, pos, size } = S, o = q.i * 3, x = (q.b.x + q.b.width / 2 - S.W / 2) * s * deep / K, y = (q.b.y + q.b.height / 2 - S.H / 2) * s * deep / K
  for (let a = 0; a < 3; a++) pos[o + a] = mix(pos[o + a], eye[a] - f[a] * deep + r[a] * x - u[a] * y, g)
  size[q.i] *= (q.b.height * s * deep / (K * S.card[q.i * 2 + 1]) / size[q.i]) ** g
}
// The photos of the page that are in the window, each where its picture is
const pictures = G => G.seats().map(q => ({ ...q, b: q.m.getBoundingClientRect() }))

// The page as one sheet, cut to what's in the window: it's the body itself, so nothing on it finds a new place, and it's still as far down
// as it was. The years and trips out of the window are left out meanwhile: the browser would look at every photo of them in each frame, and
// fetch them all once the sheet is small enough for them to be in the window
function sheet(G) {
  const { $, $$, root } = G, body = document.body, H = innerHeight, was = body.style.cssText, y = scrollY, out = r => r.bottom < -20 || r.top > H + 20
  const gone = $$("main .year").flatMap(y => out(y.getBoundingClientRect()) ? [y] : $$(".leg", y).filter(l => out(l.getBoundingClientRect()))).map(e => ({ e, was: e.style.cssText, r: e.getBoundingClientRect() }))
  const mark = $$("main .leg").find(l => !gone.some(g => g.e === l || g.e.contains(l))) ?? $("main"), before = mark.getBoundingClientRect().top
  for (const g of gone) g.e.style.cssText += `;box-sizing:border-box;height:${g.r.height}px;content-visibility:hidden`
  // Where that would move what you see, the ones above are only out of sight
  if (Math.abs(mark.getBoundingClientRect().top - before) > .2) for (const g of gone) if (g.r.bottom < 0) g.e.style.cssText = `${g.was};visibility:hidden`
  // Its place for the scroll bar stays, in the page's color
  const wide = root.clientWidth, gutter = innerWidth - wide
  Object.assign(body.style, { width: `${wide}px`, clipPath: `inset(${y}px ${-gutter}px ${Math.max(0, body.offsetHeight - y - H)}px 0)`, boxShadow: gutter ? `${gutter}px 0 var(--bg)` : "", transformOrigin: `0 ${y}px`, willChange: "transform,opacity" })
  root.classList.add("sheeted")
  G.undo(() => { body.style.cssText = was; root.classList.remove("sheeted"); for (const g of gone) g.e.style.cssText = g.was; scrollTo({ top: y, behavior: "instant" }) })
  return body
}
// What the sheet says besides its photos, in the window: its menu and line, and the names over the trips. They go first, slowly, so the sheet
// is only photos by the time it's small
function prose(G) {
  const { $, $$ } = G, H = innerHeight, all = $$(".rail,.bar,.strip", document.body).filter(e => e.getClientRects().length)
  for (const { e } of G.visible($("main"), H)) if (!e.matches("figure")) all.push(e)
  // The sheet shrinks toward its centre. A phone's fixed Menu fades in place outside that transform.
  const opener = $(".bar .menu", document.body)
  if (opener && getComputedStyle(opener).position === "fixed") {
    const copy = G.el("div", "between-menu", G.root), button = opener.cloneNode(true), was = opener.style.visibility
    copy.inert = true; copy.setAttribute("aria-hidden", "true")
    button.removeAttribute("data-menu")
    copy.style.font = getComputedStyle(document.body).font
    copy.style.color = "var(--fg)"
    copy.append(button); all.push(copy)
    opener.style.visibility = "hidden"
    G.undo(() => { copy.remove(); opener.style.visibility = was })
  }
  return all
}

const Out = {
  async universe(G, { html, stage }) {
    const { $, $$, root } = G, { box, canvas, S } = stage, U = Opens.universe, P = SITE.photos, N = P.length, BASE = hex("#121113"), seen = pictures(G)
    const words = G.borrow(html, "universe", ".bar")
    $$("[data-pull]", words).forEach((b, i) => b.setAttribute("aria-pressed", !i))
    words.classList.add("on"); words.style.opacity = 0; words.style.setProperty("--words", 1)
    const texts = prose(G), page = sheet(G)
    // The cloud, behind the page
    root.append(box)
    box.classList.add("behind", "on"); canvas.style.opacity = 1
    G.undo(() => { box.classList.remove("behind", "on"); canvas.style.opacity = "" })
    S.resize(); S.alpha.fill(1); S.dim.fill(0); S.gray.fill(0)
    // The camera ends where that page has it when it opens, and that's where it sets out from here: only closer, by as much as the sheet
    // is larger
    const cloud = U.fit(U.likeness(P)), above = $(".bar", words).offsetHeight, dist = U.far(S, above) * cloud.near
    U.look(S, cloud.mid, above, U.yaw, U.pitch, dist)
    const eye = [...S.eye], f = [...S.f], W = S.W, H = S.H, depths = cloud.pos.map(p => S.project(...p)[2]).sort((a, b) => a - b), { small, hang, K } = fits(S, seen, depths)
    const camera = s => { const near = hang * (1 - small / s); S.look(eye[0] - f[0] * near, eye[1] - f[1] * near, eye[2] - f[2] * near, U.yaw, U.pitch, 0); return near }
    const LONG = .92, LOOSE = .66, FREE = .44, END = LOOSE + FREE + .04, size = z => small ** G.land(z / LONG)
    seen.forEach(q => q.wait = hash(q.i, 3) * .05)
    const home = () => { for (let i = 0; i < N; i++) { S.pos.set(cloud.pos[i], i * 3); S.size[i] = U.own(P[i]) } }
    const draw = (near, off) => S.draw({ bg: BASE, fog: U.haze(dist - near), sharpOff: off })
    // Once behind the page, so the first frame of the move isn't the one in which the graphics card gets everything
    home(); draw(camera(1), true)
    const moves = glide(G, END,
      [page, z => ({ transform: at(W / 2 * (1 - size(z)), H / 2 * (1 - size(z)), size(z)), opacity: 1 - smooth((z - LOOSE + .06) / .1) })],
      [words, z => ({ opacity: smooth((z - .66) / .36) })],
      ...texts.map(e => [e, z => ({ opacity: 1 - smooth((z - .08) / .42) })]))
    return {
      long: END, begin: moves.begin,
      at(z) {
        const s = size(z), near = camera(s)
        home()
        // Each photo of the sheet lies under it as one of the cloud, in the very place, until the sheet lets go. Not before the sheet is
        // small: this close to the camera you'd see through them
        for (const q of seen) { card(S, q, s, hang * small / s, K, 1 - G.land((z - LOOSE - q.wait) / FREE)); S.alpha[q.i] = z < LOOSE - .12 ? 0 : 1 }
        draw(near, true)
      },
      async end() {
        page.style.visibility = "hidden"
        // The closest are sharp on that page. So here too, as far as they're there in a moment
        for (const until = performance.now() + 110; ;) { camera(small); home(); draw(0, false); await G.frames(1); if (!S.busy || performance.now() > until) break }
        words.classList.add("set")
      },
    }
  },

  async viewfinder(G, { html }) {
    const { $ } = G, P = SITE.photos, W = innerWidth, H = innerHeight, seen = pictures(G)
    // The one you were looking at: closest to the middle of the window, and whole if any is
    const clear = Math.max(0, ...[".bar", ".strip"].map(s => { const r = $(s)?.getBoundingClientRect(); return r?.height && r.top <= 0 ? r.bottom : 0 }))
    const whole = seen.filter(({ b }) => b.top >= clear - 1 && b.bottom <= H + 1 && b.left >= -1 && b.right <= W + 1), off = ({ b }) => Math.hypot(b.x + b.width / 2 - W / 2, b.y + b.height / 2 - H / 2)
    const q = (whole.length ? whole : seen).reduce((a, q) => !a || off(q) < off(a) ? q : a, null)
    if (!q) return null
    const p = P[q.i], b = q.b, wall = Opens.viewfinder(W, H), [tw, th] = wall.tile(p), full = wall.CW / 100 * wall.full(th), fw = tw * full, fh = th * full
    const src = q.m.currentSrc, large = Math.max(b.width, fw), held = hold(G, !src || src.includes("/s/") ? Opens.sharp(p) : src, large, large * b.height / b.width)
    await held.decode()
    const { field, deal } = G.wall(wall, fw, fh, q.i)
    field.style.transformOrigin = `${W / 2}px ${wall.mid}px`
    const words = G.borrow(html, "viewfinder", ".bar,.reticle,.at,.hud")
    words.classList.add("on"); words.style.opacity = 0; words.style.setProperty("--words", 1)
    Opens.tell(p, words); Opens.name(p, $(".at", words)); wall.frame($(".reticle", words), fw, fh)
    const texts = prose(G), page = sheet(G), ax = b.x + b.width / 2, ay = b.y + b.height / 2
    q.f.style.visibility = "hidden"
    G.undo(() => q.f.style.visibility = "")
    // What of it was out of the window or under the bar comes with it
    const cut = [Math.max(0, clear - b.top), Math.max(0, b.right - W), Math.max(0, b.bottom - H), Math.max(0, -b.left)].map((v, n) => v / (n % 2 ? b.width : b.height) * 100)
    // The sheet goes behind it: small enough at the end that nothing of it shows
    const small = .9 * Math.min(fw / 2 / Math.max(ax, W - ax), fh / 2 / Math.max(ay, H - ay)), LONG = 1.08
    const e = z => G.land(z / LONG), size = z => small ** e(z), x = z => mix(ax, W / 2, e(z)), y = z => mix(ay, wall.mid, e(z)), w = z => b.width * (fw / b.width) ** e(z)
    held.style.transform = at(b.x, b.y, b.width / large); held.style.visibility = ""
    const moves = glide(G, LONG,
      [page, z => ({ transform: at(x(z) - ax * size(z), y(z) - ay * size(z), size(z)) })],
      [held, z => ({ transform: at(x(z) - w(z) / 2, y(z) - w(z) * b.height / b.width / 2, w(z) / large) })],
      // The wall is further away than the sheet, so it comes to rest more slowly
      [field, z => ({ transform: `scale(${(1 + .32 * (1 - (small / size(z) - small) / (1 - small))).toFixed(5)})` })],
      [words, z => ({ opacity: smooth((z - .66) / .38) })],
      ...texts.map(e => [e, z => ({ opacity: 1 - smooth((z - .08) / .5) })]))
    return {
      long: LONG, begin: moves.begin, told: { mid: q.i, order: deal },
      at(z) { const shown = 1 - smooth(z / .45); if (cut.some(Boolean)) held.style.clipPath = shown ? `inset(${cut.map(v => `${(v * shown).toFixed(2)}%`).join(" ")})` : "" },
      end() { page.style.visibility = "hidden"; words.classList.add("set") },
    }
  },
}

export const out = {
  needs: (G, to) => to === "universe" ? ["html", "stage"] : ["html", "tiles"],
  set: (G, to, got) => Out[to](G, got),
}
