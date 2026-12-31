// Draws every photo as a small card floating in space. Used by the front page and the Universe.
// Far photos come from one small sheet of thumbnails; the few closest to you are swapped for sharp ones.

// Windows' "Animation effects" setting turns motion off here too, unless the visitor asks for it
window.Motion = (() => {
  let pick = null
  try { pick = localStorage.getItem("motion") } catch { }
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
  return {
    still: calm && pick !== "on",
    asked: calm && !pick,
    set(v) { try { localStorage.setItem("motion", v) } catch { } location.reload() },
  }
})()

// How a photo is named and fetched, wherever it appears
window.Pic = (() => {
  const M = "January February March April May June July August September October November December".split(" ")
  const trip = p => SITE.trips[p.t], src = (p, k) => `photos/${k}/${p.id}.webp`
  // A stop that goes by its day has no name to give. The date is always there as well. now: where it is since you've edited it
  const DAY = /^(No date$|[A-Z][a-z]{2} \d{4}$|\d{1,2} [A-Z][a-z]{2} \d{4}\b)/, title = p => p.now?.trip ?? trip(p).title
  const place = p => p.now?.place ?? (p.p >= 0 && !DAY.test(trip(p).stops[p.p][0]) ? trip(p).stops[p.p][0] : title(p)), own = p => place(p) !== title(p)
  const where = p => own(p) ? `${place(p)}, ${title(p)}` : title(p)
  const href = p => p.now?.href ?? `${trip(p).slug}.html${trip(p).at ? "#" + trip(p).at : p.p < 0 ? "" : "#" + trip(p).stops[p.p][1]}`
  const when = p => p.guess ? "" : p.about ? `${M[p.at.slice(5, 7) - 1]} ${p.at.slice(0, 4)}` : `${+p.at.slice(8, 10)} ${M[p.at.slice(5, 7) - 1]} ${p.at.slice(0, 4)}${p.noon ? "" : `, ${p.at.slice(11, 16)}`}`
  // Names are plain text. Wherever they go into a page as HTML, they go through this.
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c])
  // Its trip's page from the top, its year, and its day on the Timeline (dated() in site.js), which a photo without a date hasn't got
  const whole = p => trip(p).at ? href(p) : href(p).split("#")[0], year = p => p.guess ? "" : p.at.slice(0, 4)
  const day = p => p.guess ? "" : `timeline.html#${p.at.slice(0, p.about ? 7 : 10)},${p.id},${href(p).replace(".html", "").replace("#", ",")}`
  const size = p => p.px ? `<span class="px">${p.px.join("&nbsp;×&nbsp;")}${p.best ? "   <b class=\"best\">Original quality</b>" : ""}</span>` : "" // the family gallery has the sizes, and only the app the badge
  return {
    copy: (edge, small = true) => small && edge <= 720 ? "s" : edge <= 1620 ? "m" : "l",
    esc, src, place, where, href, when, size, whole, year, day, of: p => own(p) ? title(p) : "", trip: p => p.guess ? own(p) ? title(p) : "" : own(p) ? `${title(p)} ${p.at.slice(0, 4)}` : p.at.slice(0, 4),
    item: p => ({ id: p.id, ratio: p.w / p.h, full: src(p, "l"), thumb: src(p, "s"), alt: (p.words ? `${p.words.replace(/\s*\n\s*/g, " ")}${/\p{P}$/u.test(p.words) ? "" : "."} ` : "") + [where(p), when(p)].filter(Boolean).join(", "), where: esc(where(p)), href: href(p), rest: `${p.words ? `<span class="saying">${esc(p.words)}</span>` : ""}<span class="when">${when(p)}</span><span class="cam">${esc(p.cam)}</span><span class="exp">${p.exp}</span>${Pic.size(p)}` }),
  }
})()

// cast: the photos to draw, by number, when that isn't simply each of them once
window.Space = (canvas, nearBox, { sharp = innerWidth < 700 ? 16 : 28, cast = SITE.photos.map((_, i) => i), past = [1.5, 5], maxPending = Infinity, perFrame = 0, signal } = {}) => {
  const P = cast.map(i => SITE.photos[i]), N = P.length, SHEET = SITE.sheet
  const gl = canvas.getContext("webgl2", { antialias: true, alpha: false, stencil: true, powerPreference: "high-performance" })
  if (!gl) return null

  // ---------- programs ----------

  const program = (vs, fs) => {
    const p = gl.createProgram()
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + src)
      gl.compileShader(s)
      gl.attachShader(p, s)
      gl.deleteShader(s) // the program keeps it until it too is released
    }
    gl.linkProgram(p)
    // Let the two shaders compile together. Only wait for the finished program.
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const u = {}
    for (let i = 0, count = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < count; i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n) }
    return { p, u }
  }
  const cards = program(`
    layout(location=0) in vec2 q; layout(location=1) in vec4 iP; layout(location=2) in vec4 iU; layout(location=3) in vec4 iA; layout(location=4) in float iG; layout(location=5) in vec3 iR; layout(location=6) in vec3 iT;
    uniform mat4 V; uniform vec3 lens; out vec2 U; out float D; out vec3 F;
    void main(){ vec2 e=q*iA.xy*iP.w; vec3 m=(V*vec4(iP.xyz+iR*e.x+iT*e.y,1.)).xyz; D=-m.z; F=vec3(iA.zw,iG); U=iU.xy+vec2(q.x+.5,.5-q.y)*iU.zw;
      gl_Position=vec4(m.x*lens.x,m.y*lens.y,(D-lens.z)*.5,D); }`, `
    in vec2 U; in float D; in vec3 F; uniform sampler2D t; uniform vec3 bg; uniform vec2 fog; out vec4 o;
    void main(){ float f=smoothstep(fog.x,fog.y,D)*.92; f=1.-(1.-f)*(1.-F.x); vec3 c=texture(t,U).rgb; c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),F.z); o=vec4(mix(c,bg,f),F.y); }`)
  const strokes = program(`
    layout(location=0) in vec2 q; layout(location=1) in vec3 a; layout(location=2) in vec3 b;
    uniform mat4 V; uniform vec3 lens; uniform vec3 px; uniform vec3 at;
    vec4 c(vec3 p){ vec3 m=(V*vec4(p+at,1.)).xyz; return vec4(m.xy*lens.xy,(-m.z-lens.z)*.5,-m.z); }
    void main(){ vec4 A=c(a),B=c(b),p=mix(A,B,q.x+.5); vec2 d=cross(vec3(A.xy*px.xy,A.w),vec3(B.xy*px.xy,B.w)).xy; p.xy+=normalize(d+vec2(0.,1e-6))*q.y*px.z/px.xy*2.*p.w; gl_Position=p; }`, `
    uniform vec4 color; out vec4 o; void main(){ o=color; }`)

  const quad = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, quad)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW)
  const layout = (sizes) => {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(), stride = sizes.reduce((a, b) => a + b) * 4
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    sizes.reduce((off, n, i) => { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, stride, off); gl.vertexAttribDivisor(i + 1, 1); return off + n * 4 }, 0)
    return { vao, buf }
  }
  const cardData = new Float32Array(N * 19), cardLayout = layout([4, 4, 4, 1, 3, 3]), strokeLayout = layout([3, 3])
  gl.bindBuffer(gl.ARRAY_BUFFER, cardLayout.buf)
  gl.bufferData(gl.ARRAY_BUFFER, cardData.byteLength, gl.DYNAMIC_DRAW)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

  // ---------- the photos ----------

  // Every card has the same area, whatever its shape
  const card = new Float32Array(N * 2), uv = new Float32Array(N * 4)
  P.forEach((p, i) => {
    const a = p.w / p.h, h = 4.1 / Math.sqrt(a), t = SHEET.tile, k = cast[i]
    card.set([h * a, h], i * 2)
    const tw = Math.round(t * Math.min(1, a)), th = Math.round(t * Math.min(1, 1 / a))
    uv.set([(k % SHEET.cols * t + .5) / SHEET.w, (Math.floor(k / SHEET.cols) * t + .5) / SHEET.h, (tw - 1) / SHEET.w, (th - 1) / SHEET.h], i * 4)
  })
  const tex = gl.createTexture()
  function print(im, near, far) {
    gl.bindTexture(gl.TEXTURE_2D, tex)
    // Keep the browser's four-channel pixel layout. Dropping the unused alpha would repack every pixel on the main thread.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, far)
    gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 2.4)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    coming = true // the Map only draws when there's something new
  }
  async function sheet(progress, cache) {
    if (signal?.aborted) return
    let url = SHEET.src
    if (location.protocol === "file:") {
      // Browsers don't let a page opened as a file read an image into 3D, so the sheet also exists as a script
      await new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: SHEET.src.replace(".webp", ".js"), onload: ok, onerror: no })))
      url = window.SHEET_DATA
    } else {
      // A connection that has gone quiet counts as lost
      const parts = [], stop = new AbortController(), quiet = () => { clearTimeout(quiet.t); quiet.t = setTimeout(() => stop.abort(), cache ? 3e4 : 15e3) }
      const cancel = () => stop.abort()
      signal?.addEventListener("abort", cancel, { once: true })
      quiet()
      try {
        const r = await fetch(url, { cache, signal: stop.signal })
        if (!r.ok) throw r.status
        const total = +r.headers.get("content-length"), reader = r.body.getReader()
        for (let got = 0; ;) { const { done, value } = await reader.read(); if (done) break; quiet(); parts.push(value); got += value.length; if (total) progress(Math.min(1, got / total)) }
      } finally { clearTimeout(quiet.t); signal?.removeEventListener("abort", cancel) }
      // Decode off the main thread, even when the page is being prepared out of sight. An image element's decode()
      // can wait for the page to become visible. Keep that path for browsers without bitmap support for WebP.
      const blob = new Blob(parts, { type: "image/webp" })
      if (window.createImageBitmap) {
        const bitmap = await createImageBitmap(blob).catch(() => null)
        if (bitmap) {
          try { print(bitmap, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR); return }
          finally { bitmap.close() }
        }
      }
      url = URL.createObjectURL(blob)
    }
    const im = new Image()
    try {
      im.src = url
      await im.decode()
      print(im, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR)
    } finally {
      if (url.startsWith("blob:")) URL.revokeObjectURL(url)
    }
  }
  // Until the sheet is there every photo has its own color, and without it the page goes on. It keeps asking for it, less and less often.
  // The sharp ones come after it (first)
  let first = true
  async function load(progress = () => { }, tiles) {
    // Share the drawer's in-flight decode too. A newly published page may already have a different sheet.
    if (tiles) {
      const { src, pixels } = await tiles.catch(() => ({}))
      if (src === SHEET.src && pixels.width === SHEET.w && pixels.height === SHEET.h) {
        print(pixels, gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR)
        first = false
        progress(1)
        return
      }
    }
    const c = document.createElement("canvas"), g = c.getContext("2d")
    c.width = SHEET.cols; c.height = SHEET.h / SHEET.tile
    P.forEach((p, i) => { g.fillStyle = p.c; g.fillRect(cast[i] % SHEET.cols, Math.floor(cast[i] / SHEET.cols), 1, 1) })
    print(c, gl.NEAREST, gl.NEAREST)
    try { await sheet(progress) } catch {
      const again = s => setTimeout(() => sheet(() => { }, "reload").catch(() => again(Math.min(300, s * 2.5))), s * 1e3)
      if (!signal?.aborted && location.protocol !== "file:") again(1)
    }
    first = false
    progress(1)
  }

  // ---------- camera ----------

  const LENS = 1 / Math.tan(25 * Math.PI / 180), V = new Float32Array(16), eye = [0, 0, 0], r = [1, 0, 0], u = [0, 1, 0], f = [0, 0, 1]
  let W = 1, H = 1
  const S = {
    N, card, eye, r, u, f,
    on: N, // how many of the cast there are to draw, from the first one on
    pos: new Float32Array(N * 3), size: new Float32Array(N).fill(1), dim: new Float32Array(N), alpha: new Float32Array(N).fill(1), gray: new Float32Array(N), // gray: 1 for one without its colors
    // Which way a photo's right side and its top point, for one that's tilted (1 in tilted). All others look at you
    right: new Float32Array(N * 3), top: new Float32Array(N * 3), tilted: new Uint8Array(N),
    // Those that get a sharp copy before all others (1), although they're further away: the ones you're looking at
    wanted: new Uint8Array(N),
    depth: new Float32Array(N),
    get W() { return W }, get H() { return H },
    get busy() { return coming }, // sharp photos are still on their way
    load, resize, look, view, corners, laid, project, draw, lines, rect, pick, swap, layer, gl, program, quad, V, LENS,
  }
  function resize() {
    const r = Math.min(devicePixelRatio || 1, 2)
    W = canvas.clientWidth; H = canvas.clientHeight
    const w = Math.round(W * r), h = Math.round(H * r)
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    gl.viewport(0, 0, canvas.width, canvas.height)
  }
  // Look at a point from a distance, turned by yaw and pitch
  function look(tx, ty, tz, yaw, pitch, dist) {
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch)
    f[0] = sy * cp; f[1] = sp; f[2] = cy * cp; r[0] = cy; r[1] = 0; r[2] = -sy; u[0] = -sy * sp; u[1] = cp; u[2] = -cy * sp
    eye[0] = tx + f[0] * dist; eye[1] = ty + f[1] * dist; eye[2] = tz + f[2] * dist
    const d = a => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2])
    V.set([r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, d(r), d(u), d(f), 1])
  }
  // Look from anywhere in any direction: where your eye is, and where your right, your top and your back point
  function view(e, a, b, c) {
    for (let k = 0; k < 3; k++) { eye[k] = e[k]; r[k] = a[k]; u[k] = b[k]; f[k] = c[k] }
    const d = a => -(a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2])
    V.set([r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, d(r), d(u), d(f), 1])
  }
  const scale = () => H / 2 * LENS
  // The four corners of a photo on the screen, from its top left one on, clockwise
  function corners(i) {
    const w = card[i * 2] * S.size[i] / 2, h = card[i * 2 + 1] * S.size[i] / 2, o = i * 3, R = S.tilted[i] ? S.right : null, T = S.top
    return [[-w, h], [w, h], [w, -h], [-w, -h]].map(([x, y]) => project(...[0, 1, 2].map(k => S.pos[o + k] + (R ? R[o + k] : r[k]) * x + (R ? T[o + k] : u[k]) * y)))
  }
  // What the browser needs to lay a box of 1 by 1 exactly into four such corners
  function into([a, b, c, d]) {
    const x1 = b[0] - c[0], x2 = d[0] - c[0], x3 = a[0] - b[0] + c[0] - d[0], y1 = b[1] - c[1], y2 = d[1] - c[1], y3 = a[1] - b[1] + c[1] - d[1], n = x1 * y2 - x2 * y1 || 1e-9
    const g = (x3 * y2 - x2 * y3) / n, h = (x1 * y3 - x3 * y1) / n
    return [b[0] - a[0] + g * b[0], b[1] - a[1] + g * b[1], g, d[0] - a[0] + h * d[0], d[1] - a[1] + h * d[1], h, a[0], a[1]]
  }
  function project(x, y, z) {
    const mx = V[0] * x + V[4] * y + V[8] * z + V[12], my = V[1] * x + V[5] * y + V[9] * z + V[13], D = -(V[2] * x + V[6] * y + V[10] * z + V[14])
    const k = scale() / Math.max(.05, D)
    return [W / 2 + mx * k, H / 2 - my * k, D]
  }
  // The style for a box of w by h that stands at ox, oy, so it's seen in those four corners instead
  function laid(at, w, t, ox = 0, oy = 0) {
    const [a, b, g, c, d, h, x, y] = into(at)
    return `matrix3d(${[(a - ox * g) / w, (b - oy * g) / w, 0, g / w, (c - ox * h) / t, (d - oy * h) / t, 0, h / t, 0, 0, 1, 0, x - ox, y - oy, 0, 1].map(v => +v.toPrecision(9)).join()})`
  }
  function rect(i) {
    if (S.tilted[i]) {
      const c = corners(i), x = Math.min(...c.map(p => p[0])), y = Math.min(...c.map(p => p[1])), d = project(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2])[2]
      return { x, y, w: Math.max(...c.map(p => p[0])) - x, h: Math.max(...c.map(p => p[1])) - y, d, c, near: Math.min(...c.map(p => p[2])) }
    }
    const [x, y, D] = project(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]), k = scale() / Math.max(.05, D) * S.size[i], w = card[i * 2] * k, h = card[i * 2 + 1] * k
    return { x: x - w / 2, y: y - h / 2, w, h, d: D }
  }
  function pick(px, py) {
    let best = -1, d = 1e9
    for (let i = 0; i < S.on; i++) { const r = rect(i); if (r.d > 1.5 && r.d < d && S.alpha[i] > .3 && px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h) { d = r.d; best = i } }
    return best
  }

  // ---------- sharp copies of the closest photos ----------

  const free = [], spare = [], used = new Map(), soon = new Map(), was = new Float32Array(N), FRONT = 1e4
  let clock = 0, put = 0, coming = false, active = 0
  // The Timeline brings decoded photos straight onto the page, a few per frame. Other scenes keep a fixed pool of layers.
  const direct = perFrame > 0
  for (let i = 0; i < sharp && nearBox && !direct; i++) { const im = new Image(); im.alt = ""; im.draggable = false; im.decoding = "sync"; im.strips = []; nearBox.append(im); free.push(im) }
  // Fetches a copy and decodes it, all out of sight, so that showing it takes no time
  function get(p, n) {
    const image = new Image(), c = { image, n }, end = how => () => { active--; c.end = how }
    active++
    if (!n && maxPending < Infinity) image.fetchPriority = "low"
    image.src = `photos/${"sml"[n]}/${p.id}.webp`
    image.decode().then(end("ok"), end("failed"))
    return c
  }
  // Its box has exactly one pixel of the file for each pixel of the screen. In any other box the browser first fits the photo to it, which blurs it
  function dress(old, { image, n }) {
    // Copying the URL to a second element can make Chrome fetch and decode the same photo twice.
    const im = direct ? image : old ?? free.pop(), dots = devicePixelRatio || 1
    if (direct) {
      im.alt = ""; im.draggable = false; im.decoding = "sync"; im.strips = old?.strips ?? []
      if (old) old.replaceWith(im); else nearBox.append(im)
    }
    if (im !== old) {
      im.ready = old?.ready ?? 0; im.z = old?.z ?? 0; im.old = im.o = 0; im.was = ""
      im.style.cssText = "opacity:0"
    }
    im.n = n; im.up = null
    im.box = image.naturalWidth / dots; im.high = image.naturalHeight / dots; im.long = Math.max(image.naturalWidth, image.naturalHeight)
    im.style.width = `${im.box}px`; im.style.height = `${im.high}px`
    if (!direct) im.src = image.src
    return im
  }
  // Where each goes in the pile, the closest first and all of them under top. One keeps its place for as long as that's right,
  // since a new place makes the browser put all its layers together again
  function pile(list, top) {
    const low = top - FRONT
    for (let k = 0; k < list.length; k++) {
      const im = list[k]
      if (im.z > low && im.z < top) { top = im.z; continue }
      let z = low
      for (let j = k + 1; j < list.length && z === low; j++) if (list[j].z > low && list[j].z < top - 1) z = list[j].z
      z = z === low ? top - 4 : (top + z) >> 1
      if (z <= low + 8) { for (const x of list) x.z = 0; return pile(list, low + FRONT) }
      top = im.z = z
    }
  }
  // The place in that pile for something this far away: on the closest photo behind it. 3 is above the canvas
  function layer(d) { let z = 3; for (const [i, im] of used) if (S.depth[i] > d) z = Math.max(z, im.z); return z }
  // The first half of the cast and the second trade places, and each keeps the sharp copies it's shown with
  function swap() {
    const h = N / 2
    for (const m of [used, soon]) { const l = [...m]; m.clear(); for (const [i, x] of l) m.set((i + h) % N, x) }
    for (const a of [S.depth, S.size, S.dim, S.alpha, S.gray]) { const b = a.slice(0, h); a.copyWithin(0, h); a.set(b, h) }
  }
  // They lie above everything on the canvas. Where a line runs in front of one, that stretch of it lies on the photo once more, as a thin strip
  function lay(lines, want) {
    const ways = [], deep = (l, j, at) => -(V[2] * (l[j] + at[0]) + V[6] * (l[j + 1] + at[1]) + V[10] * (l[j + 2] + at[2]) + V[14]), short = v => Math.round(v * 100) / 100
    let far = 0, from, to
    for (const i of used.keys()) far = Math.max(far, S.depth[i])
    for (const [l, , alpha, width, at = HERE] of lines) for (let j = 0; j < l.length; j += 6) {
      const a = deep(l, j, at), b = deep(l, j + 3, at)
      if (Math.min(a, b) > far || Math.max(a, b) < NEAR) continue
      // Without what's behind your eye
      const cut = (NEAR - a) / (b - a), spot = s => project(mix(l[j], l[j + 3], s) + at[0], mix(l[j + 1], l[j + 4], s) + at[1], mix(l[j + 2], l[j + 5], s) + at[2])
      const [x0, y0, d0] = spot(a < NEAR ? cut : 0), [x1, y1, d1] = spot(b < NEAR ? cut : 1)
      if (Math.max(x0, x1) > 0 && Math.min(x0, x1) < W && Math.max(y0, y1) > 0 && Math.min(y0, y1) < H) ways.push({ x0, y0, d0, x1, y1, d1, alpha, width })
    }
    // Keeps the stretch where something is above zero that's a at one end and b at the other
    const keep = (a, b) => { if (a < 0 && b < 0) return false; if (a < 0) from = Math.max(from, a / (a - b)); else if (b < 0) to = Math.min(to, a / (a - b)); return from < to }
    // The stretch of a line that runs across what's to be seen of a photo, m past its edges, and in front of it (1) or behind it (-1)
    const across = (i, { x0, y0, d0, x1, y1, d1 }, side, m) => {
      const r = want.get(i), D = S.depth[i], left = Math.max(0, r.x) - m, top = Math.max(0, r.y) - m, right = Math.min(W, r.x + r.w) + m, low = Math.min(H, r.y + r.h) + m
      from = 0; to = 1
      return keep(x0 - left, x1 - left) && keep(right - x0, right - x1) && keep(y0 - top, y1 - top) && keep(low - y0, low - y1) && keep(side / d0 - side / D, side / d1 - side / D)
    }
    const rest = (im, n) => { while (im.strips.length > n) { const e = im.strips.pop(); e.style.visibility = "hidden"; spare.push(e) } }
    for (const im of free) rest(im, 0)
    for (const [i, im] of used) {
      let n = 0
      for (const l of ways) {
        const { x0, y0, x1, y1, alpha, width } = l
        if (!across(i, l, 1, width / 2)) continue
        // In the haze a photo lets a little through. So one in front of the line takes its stretch out of the strip
        let parts = [[from, to]]
        for (const j of used.keys()) if (S.depth[j] < S.depth[i] && across(j, l, -1, -width / 2)) parts = parts.flatMap(([a, b]) => [[a, Math.min(b, from)], [Math.max(a, to), b]].filter(([a, b]) => a < b))
        for (const [a, b] of parts) {
          const e = im.strips[n++] ??= spare.pop() ?? nearBox.appendChild(document.createElement("i")), X = (x1 - x0) * (b - a), Y = (y1 - y0) * (b - a), k = width / (Math.hypot(X, Y) || 1)
          e.style.transform = `matrix(${[X, Y, -Y * k, X * k, mix(x0, x1, a) + Y * k / 2, mix(y0, y1, a) - X * k / 2].map(short)})`
          e.style.visibility = ""
          // Through a photo that's only partly there you already see the line on the canvas
          const o = short(alpha * im.o / (1 - alpha * (1 - im.o) || 1))
          if (e.o !== o) e.style.opacity = e.o = o
          if (e.z !== im.z) e.style.zIndex = e.z = im.z
        }
      }
      rest(im, n)
    }
  }
  // On the way into the Timeline the landing photos are known in advance. Give two of them a head start, within the same
  // limit as the photos already in view. Keep the decoded image through the flight even if it briefly leaves the window.
  const prepared = new Map()
  function prepare(list) {
    let slots = 2
    for (const i of list) {
      if (used.has(i)) continue
      let c = prepared.get(i)
      if (!c) {
        if (!soon.has(i) && active >= maxPending) break
        c = soon.get(i) ?? get(P[i], 0)
        prepared.set(i, c)
      }
      if (!c.end && --slots === 0) break
    }
  }
  function sharpen(order, fog, off, split, lines, focus, warm) {
    let want = new Map()
    const dots = devicePixelRatio || 1, least = 128 / Math.min(1.5, dots), t = performance.now(), dt = clamp((t - clock) / 1000, .004, .1), front = [], back = []
    clock = t; coming = false
    if (!off && warm) prepare(warm)
    // The front page's Viewfinder knows its destination before it gets there. Give that
    // photo a place and the medium copy even when small, or shaded by another choice.
    if (!off && sharp && focus >= 0 && S.depth[focus] > 1.5) {
      want.set(focus, { ...rect(focus), v: 0 })
      if (!used.has(focus)) {
        if (!soon.get(focus)?.n) soon.set(focus, get(P[focus], 1))
        soon.get(focus).at = t
      }
    }
    // The closest are shown. The dozen after those are fetched, to be there when it's their turn
    const some = S.wanted.some(v => v), line = some ? [...order.filter(i => !S.wanted[i]), ...order.filter(i => S.wanted[i])] : order
    if (!off) for (let j = line.length - 1, next = 12; j >= 0 && (next || want.size < sharp); j--) {
      const i = line[j], D = S.depth[i]
      if (i === focus || D < 1.5 || S.alpha[i] < .05 || S.dim[i] > .5 || S.gray[i] > .9) continue
      const long = Math.max(card[i * 2], card[i * 2 + 1]) * S.size[i] * scale() / D
      if (long < least * .55) continue
      const r = rect(i), go = (was[i] - D) / dt, v = Math.max(0, go) // how fast it's coming at you
      if (r.x > W || r.x + r.w < 0 || r.y > H || r.y + r.h < 0 || r.near < 1.5) continue
      if (long * D >= least * (D - v * .1) && want.size < sharp) { want.set(i, r); r.v = v; r.still = Math.abs(go) < 1; r.off = go < -6 } else if (next) next--; else continue
      if (used.has(i)) continue
      // Reconsider on the next frame. A queue of photos already flown past can hold up the page for seconds.
      if (!soon.has(i)) {
        const c = prepared.get(i)?.end === "failed" ? null : prepared.get(i)
        if (!c && active >= maxPending) continue
        soon.set(i, c ?? get(P[i], 0))
      }
      soon.get(i).at = t
    }
    if (some) want = new Map([...want].sort((a, b) => S.depth[a[0]] - S.depth[b[0]])) // the pile goes by who's closest
    for (const [i, im] of used) if (!want.has(i)) {
      im.style.opacity = im.o = 0; im.up = null; used.delete(i)
      if (direct) im.remove(); else free.push(im)
    }
    for (const [i, c] of soon) if (c.at !== t) soon.delete(i)
    // Spread both first appearances and upgrades over frames during the flight. Otherwise keep the usual interval.
    let room = perFrame || (t - put > 60 ? sharp : 0)
    for (const [i, r] of want) {
      let im = used.get(i)
      const p = P[i], D = S.depth[i]
      if (!im) {
        const c = soon.get(i)
        if (!c) { coming = true; continue }
        coming ||= c.end !== "failed"
        if (c.end !== "ok" || !room) continue
        im = dress(null, c); used.set(i, im); soon.delete(i); put = t; room--
      } else if (im.up) {
        if (im.up.end && room) {
          if (im.up.end === "ok") { im = dress(im, im.up); used.set(i, im); put = t; room-- }
          im.up = null
        }
      }
      // The next larger copy comes when this one has too few pixels for the screen, or will soon. Not for one that's gone or a lot smaller by then, and the largest only when you linger.
      // When you stop, it also comes for small ones shown at almost half their size, which the browser blurs
      else if (i === focus && !im.n) im.up = get(p, ++im.n)
      else if (active < maxPending && im.n < 2 && !r.off && D - r.v * .6 > 2) {
        const px = Math.max(r.w, r.h) * dots
        if (px * D > im.long * 1.1 * (D - r.v * .2) && (!im.n || r.v < 4) || !im.n && r.still && px > im.long * .36 && px <= im.long * .5) im.up = get(p, ++im.n)
      }
      im.ready = Math.min(1, im.ready + dt * 11)
      coming ||= im.ready < 1 || !!im.up
      const f = clamp((D - fog[0]) / (fog[1] - fog[0])), fade = f * f * (3 - 2 * f) * .92, o = Math.round(im.ready * S.alpha[i] * (1 - fade) * (1 - S.dim[i]) * (1 - S.gray[i]) * 1000) / 1000, move = r.c ? laid(r.c, im.box, im.high) : `translate3d(${r.x}px,${r.y}px,0) scale(${r.w / im.box})`
      if (o !== im.o) im.style.opacity = im.o = o
      if (move !== im.was) im.style.transform = im.was = move
      if (D < split) front.push(im); else back.push(im)
    }
    pile(front, FRONT * 2); pile(back, FRONT)
    for (const im of used.values()) if (im.z !== im.old) im.style.zIndex = im.old = im.z
    lay(lines, want)
  }

  // ---------- drawing ----------

  const order = Array.from({ length: N }, (_, i) => i), HERE = [0, 0, 0], NEAR = 1 / 3 // this close to your eye, the graphics card cuts a line off
  // split: photos closer than this go in front of the page's own words. under, over: lines behind and in front of all photos.
  // among: lines that run between them, each as what lines() takes. Only photos closer than such a line cover it
  function draw({ bg, fog, sharpOff, split = 0, under, over, among = [], focus = -1, warm }) {
    const { pos, depth, size, dim } = S
    was.set(depth)
    if (order.length !== S.on) { order.length = 0; for (let i = 0; i < S.on; i++) order.push(i) }
    for (let i = 0; i < S.on; i++) depth[i] = -(V[2] * pos[i * 3] + V[6] * pos[i * 3 + 1] + V[10] * pos[i * 3 + 2] + V[14])
    order.sort((a, b) => depth[b] - depth[a])
    among = among.filter(l => l[0].length && l[2] >= .004)
    if (nearBox) sharpen(order, fog, first || sharpOff, split, among, focus, warm)
    let n = 0
    for (const i of order) {
      // Fade cards out as they pass the lens. On the way into the Timeline (straight.js) you pass right by them, so there it's only what's at your eye (past)
      const a = S.alpha[i] * Math.max(0, Math.min(1, (depth[i] - past[0]) / past[1]))
      if (a < .004 || size[i] < .004) continue
      const o = n++ * 19, R = S.tilted[i] ? S.right : null
      for (let k = 0; k < 3; k++) { cardData[o + 13 + k] = R ? R[i * 3 + k] : r[k]; cardData[o + 16 + k] = R ? S.top[i * 3 + k] : u[k] }
      for (let k = 0; k < 3; k++) cardData[o + k] = pos[i * 3 + k]
      for (let k = 0; k < 4; k++) cardData[o + 4 + k] = uv[i * 4 + k]
      cardData[o + 3] = size[i]; cardData[o + 8] = card[i * 2]; cardData[o + 9] = card[i * 2 + 1]; cardData[o + 10] = dim[i]; cardData[o + 11] = a; cardData[o + 12] = S.gray[i]
      // Keep exactly the requested shade through the crossfade. The sharp copy covers
      // part of the card, so the remaining background carries all of the dimming.
      if (i === focus && dim[i]) {
        const opacity = used.get(i)?.o || 0
        cardData[o + 10] = Math.min(1, dim[i] / (1 - opacity))
      }
    }
    gl.clearColor(bg[0], bg[1], bg[2], 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT) // all at once, which costs a phone nothing
    under?.()
    gl.bindBuffer(gl.ARRAY_BUFFER, cardLayout.buf)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cardData, 0, n * 19)
    const photos = () => {
      gl.useProgram(cards.p)
      gl.uniformMatrix4fv(cards.u.V, false, V)
      gl.uniform3f(cards.u.lens, LENS * H / W, LENS, 3 * NEAR)
      gl.uniform3f(cards.u.bg, bg[0], bg[1], bg[2])
      gl.uniform2f(cards.u.fog, fog[0], fog[1])
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.bindVertexArray(cardLayout.vao)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n)
    }
    if (among.length) {
      // The lines come first and leave how far away they are, so the photos behind them stay behind them
      const drawn = () => among.forEach(l => lines(...l))
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
      // Through one that's fading you see what's behind it. So that's drawn before it, only where the line is
      if (among.some(l => l[2] < .996)) {
        gl.colorMask(false, false, false, false); drawn(); gl.colorMask(true, true, true, true)
        gl.depthMask(false); gl.depthFunc(gl.GREATER); photos(); gl.depthFunc(gl.LEQUAL)
      }
      drawn()
      gl.depthMask(false); gl.depthFunc(gl.LESS)
    }
    photos()
    gl.depthMask(true); gl.disable(gl.DEPTH_TEST)
    over?.()
  }
  // points: [x,y,z, x,y,z, …] in pairs. at: how far all of them have moved
  function lines(points, [r, g, b], alpha, width, at = HERE) {
    if (!points.length || alpha < .004) return
    gl.useProgram(strokes.p)
    gl.uniformMatrix4fv(strokes.u.V, false, V)
    gl.uniform3f(strokes.u.at, at[0], at[1], at[2])
    gl.uniform3f(strokes.u.lens, LENS * H / W, LENS, 3 * NEAR)
    gl.uniform3f(strokes.u.px, W, H, width)
    gl.uniform4f(strokes.u.color, r, g, b, alpha)
    gl.bindVertexArray(strokeLayout.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, strokeLayout.buf)
    gl.bufferData(gl.ARRAY_BUFFER, points instanceof Float32Array ? points : new Float32Array(points), gl.DYNAMIC_DRAW)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, points.length / 6)
  }
  // A finished intro can give the phone its graphics memory back before the next page needs a canvas.
  canvas.addEventListener("webglcontextlost", () => location.reload(), { signal })
  signal?.addEventListener("abort", () => { if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext() }, { once: true })
  resize()
  return S
}

window.hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
// The accent color from the stylesheet, as numbers for drawing. In the app it can change while you look (Settings)
window.ACCENT = [0, 0, 0]
{
  const read = () => ACCENT.splice(0, 3, ...hex(getComputedStyle(document.documentElement).getPropertyValue("--line").trim()))
  addEventListener("accent", read); read()
}
window.clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
window.mix = (a, b, t) => a + (b - a) * t
window.smooth = t => (t = clamp(t), t * t * (3 - 2 * t))
window.hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }

// ---------- how the Universe and the Viewfinder look when they open ----------

// Both pages go by this, and so do the front page's photos on their way there (flight.js). So these land exactly where the page has them
// Where a link leads, and what it says to somebody who can't see where it is. One that has nowhere to go isn't there
const leads = (a, href, says) => { a.hidden = !href; if (href) a.href = href; else a.removeAttribute("href"); if (says && href) a.setAttribute("aria-label", says); else a.removeAttribute("aria-label") }
window.Opens = {
  universe: {
    yaw: .5, pitch: .2,
    // The Timeline's line ends in exactly the opening view of the trips in the Universe.
    sphere: n => Array.from({ length: n }, (_, i) => { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y * .72, Math.sin(a) * r] }),
    ball: (list, c, r, pos) => { const sp = Opens.universe.sphere(list.length); list.forEach((index, i) => { const d = r * Math.cbrt((i + .6) / list.length); pos[index] = sp[(i * 7) % list.length].map((v, a) => c[a] + v * d * (a === 1 ? 1.35 : 1)) }) },
    trip(P) {
      const pos = [], labels = [], line = [], T = SITE.trips, n = T.length
      const trips = T.map(() => [])
      P.forEach((p, i) => trips[p.t].push(i))
      T.forEach((t, k) => {
        const l = trips[k], a = k * 1.9, c = [Math.cos(a) * 34, 52 - k / Math.max(1, n - 1) * 104, Math.sin(a) * 34], r = 3 + Math.cbrt(l.length) * 2.7
        Opens.universe.ball(l, c, r, pos)
        labels.push([`${t.short} ${t.year}`, [c[0], c[1] + r * 1.05 + 3.5, c[2]]])
        if (k) for (let j = 0; j < 14; j++) for (const e of [j, j + 1]) { const s = k - 1 + e / 14, b = s * 1.9; line.push(Math.cos(b) * 34, 52 - s / (n - 1) * 104, Math.sin(b) * 34) }
      })
      return { pos, labels, line: new Float32Array(line) }
    },
    labels(names, goal) {
      const spans = goal.labels.map(([textContent]) => Object.assign(document.createElement("span"), { textContent }))
      names.replaceChildren(...spans)
      return spans.map(e => ({ e, w: 0, on: 1 }))
    },
    place(S, goal, labels, above, from, fade, speed, offset) {
      // Just past an edge they stay in sight. One that would lie over another in front of it steps back.
      const front = []
      for (const [x0, y0, d, l] of goal.labels.map(([, p], j) => [...S.project(...offset ? p.map((v, a) => v + offset[a]) : p), labels[j]]).sort((a, b) => a[2] - b[2])) {
        const m = l.w / 2 + 8, x = clamp(x0, m, S.W - m), y = Math.max(y0, above + 14)
        const free = d > 2 && Math.abs(x - x0) + y - y0 < 60 && front.every(([X, Y, w]) => Math.abs(X - x) > (w + l.w) / 2 + 4 || Math.abs(Y - y) > 13)
        if (free) front.push([x, y, l.w])
        l.on += (free - l.on) * speed
        const o = d > 2 ? Math.round(fade * l.on * clamp(1.7 - d / from * .85, .35, 1) * 100) / 100 : 0
        if (l.o !== o) l.e.style.opacity = l.o = o
        if (!o) continue // out of sight, it can stay where it is
        l.e.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`
        const z = S.layer(d)
        if (l.z !== z) l.e.style.zIndex = l.z = z
      }
    },
    own: p => p.top ? 1.7 : 1, // what's in the showcase is larger, like the brighter stars
    likeness: P => ({ pos: P.map(p => p.pos.map(v => v * 1.08)), labels: [] }),
    // With only a few photos, centre on them and start closer, so they fill the view. mid: the middle of a larger cloud
    fit(g, fixed) {
      const at = a => g.pos.map(p => p[a]), mid = [0, 1, 2].map(a => (Math.min(...at(a)) + Math.max(...at(a))) / 2)
      g.near = fixed ? 1 : clamp((Math.max(...g.pos.map(p => Math.hypot(...p.map((v, a) => v - mid[a])))) + 4) / 50, .1, 1)
      g.mid = fixed || g.near < 1 ? [0, 0, 0] : mid
      if (g.near === 1) return g
      for (const p of [...g.pos, ...g.labels.map(l => l[1])]) mid.forEach((v, a) => p[a] -= v)
      g.line = g.line?.map((v, i) => v - mid[i % 3])
      return g
    },
    // From how far away all of it fits: across a tall window, and in the height the bar at the top leaves free (above) in a wide one
    far: (S, above, pull = "Likeness") => ({ Trip: 172, Time: 146, Likeness: 134 }[pull] ?? 138) * (S.W < S.H ? 1.5 : S.H / Math.max(S.H - above, S.H / 2)),
    haze: dist => [dist * .55, dist + 74],
    // The cloud hangs in the middle of what the bar leaves free. As you come closer, you head for where most of it is
    look(S, mid, above, yaw, pitch, dist) {
      const lift = above / (S.H * S.LENS), up = lift * dist, back = Math.sin(pitch) * up, whole = smooth((dist - 40) / 80)
      S.look(mid[0] * whole - Math.sin(yaw) * back, mid[1] * whole + Math.cos(pitch) * up, mid[2] * whole - Math.cos(yaw) * back, yaw, pitch, dist)
      return lift
    },
  },
  // The Viewfinder's wall: how many rows and columns there are for n photos
  grid: n => { const rows = Math.max(5, Math.floor(Math.sqrt(n * .75))); return [rows, Math.ceil(n / rows)] },
  // Match the sharp copy to the final size in focus, on the way in as well as on the wall.
  sharp(p) {
    const wall = Opens.viewfinder(innerWidth, innerHeight), [w, h] = wall.tile(p)
    const edge = Math.max(w, h) * wall.CW / 100 * wall.full(h) * devicePixelRatio
    return Pic.src(p, Pic.copy(edge, false))
  },
  // What it says about that one: when and how it was taken, and where
  // Its day leads to that day on the Timeline
  tell(p, hud) { const a = $(".when", hud), [day, time] = Pic.when(p).split(", "); a.innerHTML = time ? `${day}<i>, ${time}</i>` : day; leads(a, Pic.day(p), `${day} on the Timeline`); $(".exp", hud).innerHTML = (p.exp ? p.exp.split("  ") : ["No settings recorded"]).map(x => `<b>${x}</b>`).join("") },
  // Three links, each by itself: its name leads to its shoot, the trip's name under it to the trip, and the year to that year on the Timeline
  name(p, at) {
    const [name, trip, year] = at.querySelectorAll("a"), y = Pic.year(p)
    $("b", at).textContent = Pic.place(p); leads(name, Pic.href(p))
    trip.textContent = Pic.of(p); leads(trip, Pic.of(p) && Pic.whole(p)); year.textContent = y; leads(year, y && `timeline.html#${y}`, `${y} on the Timeline`)
  },
  // Its years, like the distance scale on a lens: a tick for every month, each year's number in the middle of its own, and one mark that
  // stays where it is, right below the photo in focus. It lies on top of the line under the photo. The ticks go on before the first year
  // and after the last, as on a ruler, so neither half is ever bare. of(p): how far along that photo's day is, in whole pixels, so the
  // ticks are sharp wherever it rests. put(x): that far along is under the mark
  scale(hud, P) {
    $(".years", hud)?.remove()
    const year = p => p.guess ? SITE.trips[p.t].year : +p.at.slice(0, 4), all = P.map(year), first = Math.min(...all), n = Math.max(...all) - first + 1, m = innerWidth < 700 ? 8 : 10, MORE = 30
    const band = document.createElement("div"), ticks = on => Array.from({ length: n * 12 + 2 * MORE + 1 }, (_, i) => { const j = i - MORE; return !((j + 120) % 12) === on ? `M${i * m + .5} 0v${on ? 13 : (j + 120) % 6 ? 6 : 9}` : "" }).join("")
    band.className = "years"
    band.innerHTML = `<a class="scale" draggable="false"><span><span><svg aria-hidden="true" width="${(n * 12 + 2 * MORE) * m + 1}" height="13"><path d="${ticks(false)}"/><path d="${ticks(true)}"/></svg>${Array.from({ length: n }, (_, k) => `<b style="left:${(k * 12 + 6 + MORE) * m}px">${first + k}</b>`).join("")}</span></span><i></i></a>`
    hud.insertBefore(band, $(".random", hud)) // so Tab comes to it before Random, as the eye does
    const a = $(".scale", band), run = $(".scale>span>span", band), mark = $(".scale>i", band), names = [...run.querySelectorAll("b")]
    let mid = 0, lit = -1
    return {
      a, year,
      of: p => Math.round(((year(p) - first) * 12 + MORE + (p.guess ? 6 : p.at.slice(5, 7) - 1 + (p.at.slice(8, 10) - 1) / 31)) * m),
      // The mark is three pixels wide and a tick is one, so its middle has to be on a whole pixel of the screen
      fit() { const r = a.getBoundingClientRect(); mid = Math.round(r.left + r.width / 2) - r.left; mark.style.left = mid - 1 + "px" },
      put(x) {
        const k = clamp(Math.floor((x / m - MORE) / 12), 0, n - 1)
        run.style.transform = `translate3d(${(mid - x).toFixed(2)}px,0,0)`
        if (k !== lit) { names[lit]?.classList.remove("on"); names[lit = k]?.classList.add("on") }
      },
    }
  },
  // The wall in a window of W by H. A place on it is CW wide and CH high, and the one in focus is mid from the top
  viewfinder(W, H) {
    const CW = W < 700 ? 118 : clamp(W / 9.5, 120, 190), CH = CW * .86, mid = H / 2 - (W < 700 ? 40 : 34), big = W < 700 ? 2.5 : clamp(H * .5 / CH, 2.4, 4)
    return {
      CW, CH, mid,
      tile: p => { const a = p.w / p.h, w = a >= 1 ? 82 : 82 * a; return [w, w / a] }, // how large a photo is in its place, of a hundred
      // How much larger one gets in focus. On a phone held sideways there has to be room for the brackets around a tall one
      full: h => Math.min(big, (mid - 20) * 200 / (h * CW)),
      move(e, x, y, s) { e.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(3)})` },
      // The real picture over the thumbnail of w by h. It is laid out at the size it has in focus and scaled down from there, because the
      // browser draws a moving layer at its layout size and would blur a small one as it grows
      real(im, w, h) { const k = CW / 100 * this.full(h); im.className = "real"; im.style.cssText = `width:${w * k}px;height:${h * k}px;transform:scale(${1 / k})` },
      frame(ring, w, h) { ring.style.width = w + 34 + "px"; ring.style.height = h + 34 + "px"; ring.style.top = mid + "px" }, // the brackets around one of that size
      // One that's dx and dy places from the middle: where it is, how large, and how much there is of it. fw, fh: the photo in focus,
      // which the rows and columns either side make room for. open: how far they have. a: how far the wall has come up
      at(dx, dy, full, fw, fh, open = 1, a = 1) {
        const d = Math.hypot(dx, dy) || 1e-4, g = Math.exp(-d * d * 3)
        return [W / 2 + (dx * CW + Math.tanh(dx * 1.6) * Math.max(0, fw / 2 - CW * .16)) * mix(1.9, 1, a), mid + (dy * CH + Math.tanh(dy * 1.6) * Math.max(0, fh / 2 - CH * .2)) * mix(1.9, 1, a),
          CW / 100 * mix(clamp(1.12 - d * .085, .34, 1.1), full, g * open) * mix(.6, 1, a), clamp(d < .6 ? 1 : .62 - d * .055, .12, 1) * a]
      },
    }
  },
}
