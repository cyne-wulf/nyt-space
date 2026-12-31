const shape = e => +e.style.getPropertyValue("--r")

// ---------- the row makes room ----------

// All of them side by side, each as high as the one in front, and whole. Only transforms and clips change. The other photos in this same
// line step back, and the rest of the page stays exactly where it was. Where the row is too narrow, moment.js slides them over each other
const OPEN = 620, SHUT = 340, BACK = .16 // milliseconds, and how much is left of the photos that step back
const curve = (a, b, c, d) => t => { // cubic-bezier(a,b,c,d), as in CSS
  let lo = 0, hi = 1, u; for (let i = 0; i < 18; i++) { u = (lo + hi) / 2; 3 * u * (1 - u) ** 2 * a + 3 * u * u * (1 - u) * c + u ** 3 < t ? lo = u : hi = u }
  return 3 * u * (1 - u) ** 2 * b + 3 * u * u * (1 - u) * d + u ** 3
}
const COMES = curve(.45, 0, .12, 1), GOES = curve(.3, .6, .2, 1)
// How wide each is (full), how much of that is to be seen (wide), and what all of them need, in a row that's W wide and has the one in front
// x0 from its left
function measure(box, all) {
  const row = box.parentNode, R = row.getBoundingClientRect(), B = box.firstElementChild.getBoundingClientRect(), gap = parseFloat(getComputedStyle(row).columnGap) || 0
  // Those that come out end at whole dots of the screen, so they're as sharp as anything on the page
  const dots = v => Math.round(v * devicePixelRatio) / devicePixelRatio, top = dots(B.top), high = dots(B.bottom) - top
  const full = all.map((f, i) => !i ? B.width : dots(f.matches(".odd") ? high * shape(f) : B.width)), need = full.reduce((a, b) => a + b) + gap * (all.length - 1)
  const over = Math.max(0, need - R.width) / (all.length - 1) // where they fill the row, rounding can make them that much too wide
  return { W: R.width, left: R.left, x0: B.left - R.left, gap, dots, down: top - B.top, high, full, wide: full.map((w, i) => i ? w - over : w), need }
}
// Whether they fit. Two that fill a row by themselves do, whichever way their widths are rounded
export const roomy = (box, all) => { const { W, need } = measure(box, all); return need < W + all.length / 2 }

function spread(box, all, calm) {
  const large = box.firstElementChild, row = box.parentNode
  let it = null, open = false, behind = [] // it: what was measured when the row opened

  // Where they begin, in the order of the ribbon. The one in front moves left only as far as the others need
  function places() { let x = Math.max(0, Math.min(it.x0, it.W - it.need)); return it.wide.map(w => { const at = x; x += w + it.gap; return at }) }
  // At rest the others are folded under its right edge
  const under = () => it.wide.map((w, i) => i ? it.x0 + it.full[0] - w : it.x0)

  // Everything that changes, as one list of numbers: where each of them begins, and last how much is left of the photos that step back.
  // They're drawn together, frame by frame. A browser would move them on one thread and what's behind them on another
  let v = [], moving = 0
  function draw(to) {
    v = to
    const { dots, full, wide, left, x0, down, gap, W } = it; let from = Infinity, end = -Infinity
    all.forEach((f, i) => {
      const x = v[i], a = dots(left + x), r = full[i] - (dots(left + x + wide[i]) - a)
      if (i) { from = Math.min(from, x); end = Math.max(end, x + wide[i]) }
      if (!i && !f.style.transform && Math.abs(x - x0) < .5) return // as long as it stays where it is, it's left alone
      f.style.transform = `translate(${a - left - x0}px,${down}px)`; f.style.clipPath = `inset(-1px ${r > .4 ? r : -1}px -1px -1px)`
    })
    // Behind them the page's own color goes along, and in the gaps between them. It covers the photos that have stepped back
    const x = v[0], w = full[0]; if (from - x - w < gap * 1.5) from = Math.min(from, x); if (x - end < gap * 1.5) end = Math.max(end, x + w)
    large.style.setProperty("--begin", `${from}px`); large.style.setProperty("--row-right", `${W - end}px`)
    for (const e of behind) e.style.opacity = v.at(-1)
  }
  function glide(to, ms, ease, then) {
    cancelAnimationFrame(moving)
    if (calm) { draw(to); return then?.() }
    const from = v, t0 = performance.now(), step = () => {
      const t = Math.min(1, (performance.now() - t0) / ms), k = t < 1 ? ease(t) : 1
      draw(from.map((a, i) => a + (to[i] - a) * k)); t < 1 ? moving = requestAnimationFrame(step) : then?.()
    }
    moving = requestAnimationFrame(step)
  }

  async function start() {
    const me = it = measure(box, all)
    open = true
    behind = [...row.children].filter(e => e !== box && Math.abs(e.offsetTop - box.offsetTop) < 2)
    row.classList.add("unrolled"); box.classList.add("spread")
    large.style.setProperty("--from", `${-it.x0 - it.gap}px`); large.style.setProperty("--to", `${it.x0 + it.full[0] - it.W - it.gap}px`)
    all.forEach((f, i) => { f.classList.add("compared"); if (i) { f.style.width = `${it.full[i]}px`; f.style.height = `${it.high}px` } })
    draw([...under(), 1])
    // They lie under it until they've been drawn. Then they set off gently, as nobody has asked for them
    for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame)
    if (open && me === it) glide([...places(), BACK], OPEN, COMES)
  }
  function shut() {
    if (!open) return
    open = false; box.classList.add("shutting"); glide([...under(), 1], SHUT, GOES, end)
  }
  function end() {
    if (!it) return
    cancelAnimationFrame(moving); open = false; it = null
    row.classList.remove("unrolled"); box.classList.remove("spread", "shutting"); for (const e of behind) e.style.opacity = ""
    for (const k of ["--begin", "--row-right", "--from", "--to"]) large.style.removeProperty(k)
    for (const f of all) { f.classList.remove("compared"); for (const k of ["transform", "clip-path", "width", "height"]) f.style.removeProperty(k) }
  }
  start()
  return { move() { }, stop(now) { now ? end() : shut() } }
}

// ---------- in the same place ----------

// Three by three numbers, row by row. A point is in shares of a photo's own width, from its top left
const SAME = [1, 0, 0, 0, 1, 0, 0, 0, 1], times = (a, b) => [0, 3, 6].flatMap(i => [0, 1, 2].map(j => a[i] * b[j] + a[i + 1] * b[j + 3] + a[i + 2] * b[j + 6]))
const columns = m => [0, 3, 6, 1, 4, 7, 2, 5, 8].map(i => m[i])
const turned = ([a, b, c, d, e, f, g, h, i]) => { const m = [e * i - f * h, c * h - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * h - e * g, b * g - a * h, a * e - b * d], k = m[8]; return m.map(v => v / k) }
const corners = (m, r) => [[0, 0], [1, 0], [1, 1 / r], [0, 1 / r]].map(([x, y]) => { const k = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / k, (m[3] * x + m[4] * y + m[5]) / k] })
// What puts the corners of a place there
function pinned([[x0, y0], [x1, y1], [x2, y2], [x3, y3]], r) {
  const a = x1 - x2, b = x3 - x2, c = x0 - x1 + x2 - x3, d = y1 - y2, e = y3 - y2, f = y0 - y1 + y2 - y3, k = a * e - b * d, g = (c * e - b * f) / k, h = (a * f - c * d) / k
  return [x1 - x0 + g * x1, (x3 - x0 + h * x3) * r, x0, y1 - y0 + g * y1, (y3 - y0 + h * y3) * r, y0, g, h * r, 1]
}
const between = (m, n, k, r) => { if (m === n || !k) return m; if (k === 1) return n; const a = corners(m, r), b = corners(n, r); return pinned(a.map(([x, y], i) => [x + (b[i][0] - x) * k, y + (b[i][1] - y) * k]), r) }

// ---------- what draws them ----------

// One canvas for all of them. It lies over the photo in front, and where that one is to be seen as it is, it stays clear. So there's nothing
// that could look different when it comes or goes
let screen
function makeScreen() {
  const canvas = Object.assign(document.createElement("canvas"), { className: "goes" }), had = new Map()
  let gl, u
  canvas.setAttribute("aria-hidden", "true")
  function begin() {
    if (gl !== undefined) return !!gl
    gl = canvas.getContext("webgl2", { antialias: false, depth: false })
    if (!gl) return false
    const p = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, `void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`], [gl.FRAGMENT_SHADER, `
      uniform vec2 size; uniform float t,home; uniform bvec3 own; uniform bvec2 lies; // own: the photo in front, just where it is. lies: on that one
      uniform sampler2D A,B,F; uniform mat3 a,b,f,ai,bi,fi; uniform vec4 as,bs,fs; uniform float al,bl,fl; out vec4 o;
      vec2 at(mat3 m,vec2 p){vec3 q=m*vec3(p,1.);return q.xy/q.z;}
      float in1(vec2 u,vec4 soft){vec4 k=clamp((vec4(u,1.-u)+.0006)/max(soft,1e-6),0.,1.);k=k*k*(3.-2.*k);return k.x*k.y*k.z*k.w;}
      vec2 edge(vec2 u){return clamp(u,.02,.98);}
      // A photo, c, and u is the place in it. Where it doesn't reach, what's under it goes on, in the light that the photo has there
      vec3 over(vec3 c,vec2 u,vec4 soft,vec3 light,vec3 under){float k=in1(u,soft);return k>=1.?c:mix(clamp(under+light*exp(-6.*distance(u,edge(u))),0.,1.),c,k);}
      // They're all read here. Handed to a function, they get mixed up: with one call inside another, a browser took the wrong photo
      void main(){vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size.x,u=at(a,p),v=at(b,p),w=at(f,p);
        vec3 x=textureLod(A,u,al).rgb,y=textureLod(B,v,bl).rgb,z=textureLod(F,w,fl).rgb;
        vec3 xe=textureLod(A,edge(u),5.5).rgb,ye=textureLod(B,edge(v),5.5).rgb,ze=textureLod(F,edge(w),5.5).rgb;
        vec2 xp=at(ai,edge(u)),yp=at(bi,edge(v)),zp=at(fi,edge(w));
        vec3 X,Y;
        if(lies.x){vec3 under=over(z,w,fs,ze-textureLod(B,at(b,zp),5.5).rgb,y);X=over(x,u,as,xe-textureLod(F,at(f,xp),5.5).rgb,under);}
        else X=over(x,u,as,xe-textureLod(B,at(b,xp),5.5).rgb,y);
        if(lies.y){vec3 under=over(z,w,fs,ze-textureLod(A,at(a,zp),5.5).rgb,x);Y=over(y,v,bs,ye-textureLod(F,at(f,yp),5.5).rgb,under);}
        else Y=over(y,v,bs,ye-textureLod(A,at(a,yp),5.5).rgb,x);
        o=mix(own.x?vec4(0.):vec4(X,1.),own.y?vec4(0.):vec4(Y,1.),t);
        if(home>0.)o=mix(o,own.z?vec4(0.):vec4(z,1.),home*(own.z?1.:in1(w,fs)));}`]]) {
      const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + src); gl.compileShader(s); gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return !!(gl = null)
    gl.useProgram(p); u = n => u[n] ??= gl.getUniformLocation(p, n)
    ;["A", "B", "F"].forEach((n, i) => gl.uniform1i(u(n), i))
    // The graphics card may take it all away at any time. From then on it goes without
    canvas.addEventListener("webglcontextlost", () => { gl = null; had.clear(); canvas.remove() })
    return true
  }
  return {
    begin,
    // Decoded during the hover delay. Keep textures just for this visit.
    load(img) {
      if (!gl || !img.naturalWidth || Math.max(img.naturalWidth, img.naturalHeight) > gl.getParameter(gl.MAX_TEXTURE_SIZE)) return false
      const t = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
      had.set(img, { t, w: img.naturalWidth })
      return gl.getError() === gl.NO_ERROR
    },
    place(a) {
      if (!gl) return
      const b = a.getBoundingClientRect(), d = devicePixelRatio, w = Math.round(b.right * d) - Math.round(b.left * d), h = Math.round(b.bottom * d) - Math.round(b.top * d)
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      gl.viewport(0, 0, w, h); gl.uniform2f(u("size"), w, h)
      if (canvas.parentElement !== a) a.append(canvas)
    },
    // a becomes b, and it's t of the way there. m: what part of it all you see, on the photo in front. home: how far it is back to that one
    // (f). Where a frame that lies on the one in front ends, that one goes on. Where that ends too, and beside any other, it's the other of a and b
    draw({ a, b, t, m, home = 0 }, f, r) {
      const here = m === SAME && f.f.matches(".on")
      for (const [i, [n, k]] of Object.entries({ a, b, f }).entries()) {
        const o = had.get(k.img), v = times([1, 0, 0, 0, k.r, 0, 0, 0, 1], times(k.to, m)), c = corners(v, r), [x, y] = [0, 1].map(i => c.map(p => p[i])), wide = Math.max(...x) - Math.min(...x)
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, o.t); gl.uniformMatrix3fv(u(n), false, columns(v)); gl.uniformMatrix3fv(u(n + "i"), false, columns(turned(v)))
        gl.uniform1f(u(n + "l"), Math.max(0, Math.log2(o.w * wide / canvas.width) - .75)) // as fine as the browser draws it
        gl.uniform4f(u(n + "s"), ...[-Math.min(...x), -Math.min(...y), Math.max(...x) - 1, Math.max(...y) - 1].map(v => Math.min(.05, Math.max(0, v))))
      }
      gl.uniform3i(u("own"), here && a === f, here && b === f, here); gl.uniform2i(u("lies"), !a.far && a !== f, !b.far && b !== f)
      gl.uniform1f(u("t"), t); gl.uniform1f(u("home"), home); gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    off() { for (const o of had.values()) gl?.deleteTexture(o.t); had.clear(); canvas.remove() },
  }
}

// ---------- move across it, or let it play ----------

const smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t) }
function rings(box, n) {
  const row = document.createElement("div")
  row.className = "rings"; row.setAttribute("aria-hidden", "true"); row.style.setProperty("--n", n)
  row.append(document.createElement("u"))
  for (let i = 0; i < n; i++) row.appendChild(document.createElement("i")).style.setProperty("--i", i)
  row.append(document.createElement("b")); box.append(row)
  return row
}
// In a skim the camera follows the pointer from frame to frame. When playing by itself the camera
// stays put, unless the next frame was taken from so far away that it needs to go along (data-far).
function roll(mode, box, all, mouse, calm, show, slide) {
  const auto = mode === "alive", mixed = !!slide || all.some(f => f.matches(".odd")), r = shape(box), line = all.map(f => {
    const l = f.dataset.lie?.split(" ").map(Number), m = l ? [...l, 1] : SAME, k = shape(f), far = "far" in f.dataset
    const s = Math.min(r / k, k / r)
    const whole = l ? times(m, [s, 0, (1 - s) / 2, 0, s, (1 / k - s / r) / 2, 0, 0, 1]) : SAME
    return { f, img: f.querySelector("img"), r: k, to: l ? turned(m) : SAME, home: !auto || far ? whole : SAME, far }
  })
  const front = line[0], dots = auto ? null : rings(box, all.length)
  let frame = 0, timer = 0, way = 1, seen = line.find(k => k.f.matches(".on")) ?? front, goal = seen, view = seen.home, gpu = false
  const track = dots && slide && mouse != null && slide()
  if (track) { dots.classList.add("scrub"); dots.style.left = `${track.x}px`; dots.style.width = `${track.w}px` }
  if (dots) dots.style.setProperty("--at", line.indexOf(seen))
  // The shared canvas moves between frames of the same shape. A slide runs on the photos themselves
  // (moment.js), so pass on the choice immediately, including when the pointer doubles back.
  try {
    if (!calm && !mixed) { screen ??= makeScreen(); gpu = screen.begin() && line.every(k => screen.load(k.img)) }
  } catch { gpu = false }
  const halt = () => { clearTimeout(timer); cancelAnimationFrame(frame) }
  function move(to, home = false) {
    halt()
    const from = seen, start = view, far = auto && !mixed && (from.far || to.far), duration = calm || slide ? 0 : far ? home ? 600 : 1200 : auto ? 300 : 215
    goal = to
    dots?.style.setProperty("--at", line.indexOf(to))
    const at = performance.now(), draw = now => {
      const k = duration ? Math.min(1, Math.max(0, (now - at) / duration)) : 1, t = duration ? smooth(.5 + (k - .5) * duration / (auto ? 300 : 115)) : 1
      const next = t >= .5 ? to : from
      if (next !== seen) { seen = next; show(seen.f, !gpu && !calm) }
      if (gpu && screen.begin()) {
        view = between(start, to.home, smooth(k), r)
        screen.place(seen.f.querySelector("a"))
        screen.draw({ a: from, b: to, t, m: view }, front, r)
      }
      if (k < 1) frame = requestAnimationFrame(draw)
      else if (home) clear()
      else if (auto) timer = setTimeout(nextFrame, calm ? 2500 : slide ? 2400 : 400 + 800 / (line.length - 1)) // a slide is on its way for .7 seconds of that
    }
    draw(at)
  }
  // Follow the ribbon, then back again. Two take turns calmly and eight are nearly a film.
  function nextFrame() {
    const i = line.indexOf(seen)
    if (!line[i + way]) way = -way
    move(line[i + way])
  }
  function clear() {
    halt(); screen?.off(); dots?.remove()
  }
  if (auto) nextFrame()
  return {
    move(e) {
      if (auto || mouse != null && Math.abs(e.clientX - mouse) < 14) return
      mouse = null
      const r = box.getBoundingClientRect(), w = (track ? track.w : r.width) / line.length, x = (e.clientX - r.left - (track ? track.x : 0)) / w
      const i = Math.max(0, Math.min(line.length - 1, Math.floor(x))), j = line.indexOf(goal)
      // A little leeway at each boundary keeps a resting pointer from flickering between two frames.
      if (i !== j && (Math.abs(i - j) > 1 || Math.abs(x - Math.max(i, j)) * w > Math.min(5, w * .16))) move(line[i])
    },
    freeze: halt,
    key: !auto && (f => {
      const k = line.findIndex(o => o.f === f)
      if (k < 0) return
      halt(); seen = goal = line[k]; view = goal.home; dots.style.setProperty("--at", k)
      show(f, slide && !calm); f.querySelector("a").focus({ preventScroll: true })
      if (gpu && screen.begin()) { screen.place(f.querySelector("a")); screen.draw({ a: seen, b: seen, t: 1, m: view }, front, r) }
    }),
    stop(now) {
      dots?.remove()
      if (now || seen === front) clear()
      else move(front, true)
    },
  }
}

let playing
export function perform(mode, box, all, x, calm, show, slide) {
  playing?.stop(true)
  const run = mode === "row" ? spread(box, all, calm) : roll(mode, box, all, x, calm, show, slide)
  playing = run
  return run
}
