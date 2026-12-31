// The ground under the photos in the Map: the sea, the land, its coastlines and the route between places.
// Coastlines come from Natural Earth. The land isn't stored as a surface: its outline alone is enough to fill it.
window.Globe = S => {
  const { gl, program, quad, V, LENS } = S, EARTH = 6371, RAD = Math.PI / 180
  const unit = (lat, lon) => { const c = Math.cos(lat * RAD); return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)] }
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

  // ---------- programs ----------

  // Places on the ground are points on a ball of size 1. M and f0 turn them into the space the photos are in, with the place you look at in the middle.
  // Points beyond the horizon are pushed outwards past the edge, so a coastline that runs around the back still closes there.
  // part: detail that's only there around a place fades out before it ends
  const part = `uniform vec4 part; float share(float c){ return clamp(part.x+part.y*(1.-smoothstep(part.z,part.w,acos(clamp(c,-1.,1.)))),0.,1.); }`
  const place = `
    uniform mat3 M; uniform vec3 f0; uniform float R; uniform mat4 V; uniform vec3 lens; uniform vec4 eye;
    vec3 seen(vec3 p){ return (V*vec4(M*(p-f0)*R,1.)).xyz; }`
  const fill = program(`layout(location=0) in vec3 p;${place}
    void main(){ float c=dot(p,eye.xyz); vec3 P=p;
      if(c<eye.w){ vec3 q=normalize(p-c*eye.xyz+vec3(1e-7)); P=q*(sqrt(1.-eye.w*eye.w)+(acos(clamp(c,-1.,1.))-acos(eye.w))*1.5)+eye.xyz*eye.w; }
      vec3 m=seen(P); gl_Position=vec4(m.x*lens.x,m.y*lens.y,0.,-m.z); }`, `out vec4 o; void main(){ o=vec4(1.); }`)
  const ball = program(`layout(location=0) in vec2 q; out vec2 s; void main(){ s=q*2.; gl_Position=vec4(s,0.,1.); }`, `
    in vec2 s; uniform vec3 e,r,u,f,f0,color,edge; uniform vec4 lens; uniform float R,alpha,sea; uniform mat3 M; uniform vec4 grid; uniform vec2 far; out vec4 o; ${part}
    float net(vec2 g,float n){ vec2 w=max(min(fwidth(g/n),fwidth(vec2(mod(g.x,360.),g.y)/n)),1e-6),d=abs(fract(g/n-.5)-.5)/w; vec2 l=(1.-smoothstep(.4,1.4,d))*step(w,vec2(.35)); return max(l.x,l.y); }
    void main(){
      vec3 d=normalize(-f+r*s.x*lens.x+u*s.y*lens.y); float b=dot(e,d)+R*d.y,c=dot(e,e)+2.*R*e.y,k=b*b-c,h=k/(2.*R),w=max(fwidth(h),1e-5);
      float on=b<0.?smoothstep(-w*.7,w*.7,h):0.;
      if(sea<.5&&on<=0.) discard;
      float t=c/(-b+sqrt(max(k,0.))); vec3 x=e+d*t,n=normalize(x+vec3(0.,R,0.));
      vec3 p=normalize(f0+(x*M)/R); vec2 g=vec2(atan(p.y,p.x),asin(clamp(p.z,-1.,1.)))*57.29578;
      float facing=clamp(-dot(n,d),0.,1.),haze=1.-smoothstep(far.x,far.y,t);
      if(sea>.5){
        float l=max(net(g,grid.x)*grid.y,net(g,grid.z)*grid.w)*haze*smoothstep(.06,.4,facing);
        vec3 a=mix(edge,color,pow(facing,.45))+l;
        float glow=b<0.?exp(-max(-h,0.)/(R*.045))*.55:0.;
        o=vec4(mix(edge,a,on),mix(glow,1.,on)*alpha);
      } else o=vec4(color,alpha*on*share(dot(p,f0))*mix(.35,1.,haze)*smoothstep(0.,.25,facing));
    }`)
  const strokes = program(`layout(location=0) in vec2 q; layout(location=1) in vec4 a; layout(location=2) in vec4 b;${place}${part}
    uniform vec3 px; uniform float lift; out float v; out float D; out float s;
    void main(){
      float ca=dot(normalize(a.xyz),eye.xyz)-eye.w,cb=dot(normalize(b.xyz),eye.xyz)-eye.w; vec3 A=seen(a.xyz*(1.+(a.w-1.)*lift/6371.)),B=seen(b.xyz*(1.+(b.w-1.)*lift/6371.));
      if(a.w<.5||max(ca,cb)<0.||min(A.z,B.z)>-.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
      if(A.z>-.5) A=mix(B,A,(-.5-B.z)/(A.z-B.z)); if(B.z>-.5) B=mix(A,B,(-.5-A.z)/(B.z-A.z));
      vec4 ka=vec4(A.xy*lens.xy,0.,-A.z),kb=vec4(B.xy*lens.xy,0.,-B.z); vec2 d=(kb.xy/kb.w-ka.xy/ka.w)*px.xy; d=normalize(d+vec2(1e-6,0.));
      vec4 p=mix(ka,kb,q.x+.5); p.xy+=vec2(-d.y,d.x)*q.y*px.z/px.xy*2.*p.w; v=mix(ca,cb,q.x+.5)/(1.-eye.w); D=p.w; s=share(dot(normalize(mix(a.xyz,b.xyz,q.x+.5)),f0)); gl_Position=p; }`, `
    in float v; in float D; in float s; uniform vec4 color; uniform vec2 far; uniform float limb; out vec4 o;
    void main(){ if(v<0.) discard; o=vec4(color.rgb,color.a*s*smoothstep(0.,limb,v)*(1.-smoothstep(far.x,far.y,D))); }`)

  // Hills are a net of points, lifted by a picture of the heights around: 256 steps of 4 m in one colour, those times 256 in another.
  // Its squares have two samples to spare on each side, so they join. The curve through 16 of them is smooth, and so are its contour lines.
  // A second picture says where there's land and where there are lakes.
  const pictures = `uniform sampler2D high,wet; uniform vec4 at; uniform vec3 atlas,sheet;
    float raw(ivec2 p){ return dot(texelFetch(high,p,0).rg,vec2(261120.,1020.)); }
    vec4 near(float f){ float g=1.-f; return vec4(g*g*g/6.,2./3.-.5*f*f*(2.-f),2./3.-.5*g*g*(1.+f),f*f*f/6.); }
    vec4 slope(float f){ return vec4(-.5*(1.-f)*(1.-f),1.5*f*f-2.*f,-1.5*f*f+f+.5,.5*f*f); }
    vec3 ground(vec2 g){ vec2 p=at.xy+1.5+vec2(g.x,1.-g.y)*(atlas.z-4.),f=fract(p); ivec2 i=ivec2(floor(p))-1; vec4 X=near(f.x),Y=near(f.y),U=slope(f.x),W=slope(f.y); vec3 o=vec3(0.);
      for(int y=0;y<4;y++){ vec4 r=vec4(raw(i+ivec2(0,y)),raw(i+ivec2(1,y)),raw(i+ivec2(2,y)),raw(i+ivec2(3,y))); float h=dot(r,X); o+=vec3(h*Y[y],dot(r,U)*Y[y],-h*W[y]); } return o; } // height, and how it climbs to the east and north
    vec2 shores(vec2 g){ vec2 p=at.zw+1.5+vec2(g.x,1.-g.y)*(sheet.z-4.),i=floor(p),f=p-i,k=1.-f,a=k*k*k/6.,d=f*f*f/6.,b=2./3.-.5*f*f*(2.-f),c=1.-a-b-d,x=a+b,y=c+d,l=(i-.5+b/x)/sheet.xy,h=(i+1.5+d/y)/sheet.xy;
      return x.y*(x.x*texture(wet,l).rg+y.x*texture(wet,vec2(h.x,l.y)).rg)+y.y*(x.x*texture(wet,vec2(l.x,h.y)).rg+y.x*texture(wet,h).rg); }`
  const hills = program(`layout(location=0) in vec2 g; uniform vec3 square; uniform float lift;${place}${part}${pictures} out vec2 G; out float D; out float v; out float shade; out float s;
    void main(){ G=g; float lon=radians(square.x+g.x*square.z),lat=radians(square.y+g.y*square.z); vec3 h=ground(g),p=vec3(cos(lat)*cos(lon),cos(lat)*sin(lon),sin(lat));
      shade=dot(normalize(vec3(-h.yz,1430.)),normalize(vec3(-.6,.55,.62)))-.62; // lit from the north-west, as on paper maps
      s=share(dot(p,f0)); v=dot(p,eye.xyz)-eye.w; vec3 m=seen(p*(1.+h.x*lift/6371000.)); D=-m.z; gl_Position=vec4(m.x*lens.x,m.y*lens.y,D-D/(1.+D*.002)-1.,D); }`, `
    in vec2 G; in float D; in float v; in float shade; in float s; uniform vec3 color,line,water; uniform float alpha; uniform vec2 far; ${pictures} out vec4 o;
    float net(float h,float n){ float w=max(fwidth(h/n),1e-6),d=abs(fract(h/n-.5)-.5)/w; return (1.-smoothstep(.35,1.35,d))*(1.-smoothstep(.12,.34,w)); }
    void main(){ float h=ground(G).x; vec2 w=shores(G),e=max(fwidth(w),.02); float l=max(net(h,100.)*.16,net(h,500.)*.34);
      float land=smoothstep(.5-e.x,.5+e.x,w.x),lake=smoothstep(.5-e.y,.5+e.y,w.y),shore=(1.-smoothstep(.5,1.6,abs(w.y-.5)/e.y))*(1.-smoothstep(.1,.35,e.y)),haze=1.-smoothstep(far.x,far.y,D),a=land*smoothstep(25.,100.,h)*s*alpha;
      if(v<0.||a<.004) discard;
      vec3 c=mix(mix(color*(1.+shade*.9+h*.00009),line,l*haze),water,lake);
      o=vec4(mix(c,line,shore*.5*haze),a*mix(.2,1.,haze)); }`)
  // The same outlines again, flat on a map, for the picture of land and lakes. Each one flips what's inside it.
  const flat = program(`layout(location=0) in vec3 p; uniform vec4 box; void main(){ vec2 g=vec2(atan(p.y,p.x),asin(clamp(p.z,-1.,1.)))*57.29578-box.xy; g.x=mod(g.x+180.,360.)-180.; gl_Position=vec4(g.x*box.z,-g.y*box.z,0.,1.); }`, `out vec4 o; void main(){ o=vec4(1.); }`)

  // ---------- outlines ----------

  // Numbers are stored as steps from the point before, in as few bytes as they need
  function unpack(text) {
    const s = atob(text), out = []
    let i = 0, x = 0, y = 0
    const next = () => { let v = 0, m = 1, b; do { b = s.charCodeAt(i++); v += (b & 127) * m; m *= 128 } while (b > 127); return v }, step = () => { const v = next(); return v & 1 ? -(v + 1) / 2 : v / 2 }
    for (let n = next(); n > 0; n--) { const r = new Int32Array(next() * 2); for (let k = 0; k < r.length; k += 2) { r[k] = x += step(); r[k + 1] = y += step() } out.push(r) }
    return out
  }
  // Rounds the corners off a coarse coastline, twice. Where a square cut it, the ends stay put, so it still meets its other half
  function round(r, cut) {
    const m = r.length / 2, seam = i => { const e = (i + 1) % m; return r[i * 2] === r[e * 2] && r[i * 2] % cut === 0 || r[i * 2 + 1] === r[e * 2 + 1] && r[i * 2 + 1] % cut === 0 }
    let pts = [], fixed = []
    for (let i = 0; i < m; i++) { pts.push([r[i * 2], r[i * 2 + 1]]); fixed.push(seam(i) || seam((i + m - 1) % m)) }
    for (let k = 0; k < 2; k++) {
      const o = [], g = [], n = pts.length
      for (let i = 0; i < n; i++) {
        const a = pts[(i + n - 1) % n], p = pts[i], b = pts[(i + 1) % n]
        if (fixed[i]) { o.push(p); g.push(true); continue }
        o.push([p[0] + (a[0] - p[0]) * .25, p[1] + (a[1] - p[1]) * .25], [p[0] + (b[0] - p[0]) * .25, p[1] + (b[1] - p[1]) * .25]); g.push(false, false)
      }
      pts = o; fixed = g
    }
    // Along a cut it goes in small steps. The middle of a long one lies under the ground, and beside a neighbor with more points there you'd see a gap
    const step = cut / 20
    return Float64Array.from(pts.flatMap((p, i) => {
      const q = pts[(i + 1) % pts.length], a = [0, 1].find(a => p[1 - a] === q[1 - a] && p[1 - a] % cut === 0), o = [p]
      if (a !== undefined) for (let d = Math.sign(q[a] - p[a]), v = (Math.floor(p[a] * d / step) + 1) * step; v < q[a] * d; v += step) o.push(a ? [p[0], v * d] : [v * d, p[1]])
      return o
    }).flat())
  }
  // Long outlines are kept in stretches of about this many points, so those outside the window can be left out
  const STRETCH = 64
  // Fills an outline: a triangle from both ends of a stretch to its middle, then the same for each half. Any triangles along an outline fill it,
  // since every point is flipped once for each one over it. These soon get small, where a fan from one corner covers the window thousands of times
  function halve(a, b, at, idx) { if (b - a < 2) return; const m = (a + b) >> 1; idx.push(at(a), at(m), at(b)); halve(a, m, at, idx); halve(m, b, at, idx) }
  // cut: outlines that were cut along a square's edge aren't coastline there
  function layer(rings, q, closed, cut) {
    if (closed && cut) rings = rings.map(r => round(r, cut))
    let n = 0
    for (const r of rings) n += r.length / 2 + 1
    const pts = new Float32Array(n * 4), idx = [], list = []
    // The middle of some points and how far they reach from there: as an angle, and its cosine and sine
    const bowl = (a, b) => {
      const mid = [0, 0, 0]
      for (let j = a; j < b; j++) for (let x = 0; x < 3; x++) mid[x] += pts[j * 4 + x]
      const l = Math.hypot(...mid) || 1, c = mid.map(v => v / l)
      let cos = 1
      for (let j = a; j <= b; j++) cos = Math.min(cos, pts[j * 4] * c[0] + pts[j * 4 + 1] * c[1] + pts[j * 4 + 2] * c[2])
      const reach = Math.acos(Math.max(-1, cos)) + 1e-6
      return { c, reach, cos: Math.cos(reach), sin: Math.sin(reach) }
    }
    let k = 0
    // Neighbors on the map are kept together, so whatever is in the window is in a few pieces
    const spot = r => { const x = Math.floor((r[0] / q + 180) / 6), y = Math.floor((r[1] / q + 90) / 6); let o = 0; for (let i = 0; i < 6; i++) o |= (x >> i & 1) << i * 2 | (y >> i & 1) << i * 2 + 1; return o }
    for (const [, r] of rings.map(r => [spot(r), r]).sort((a, b) => a[0] - b[0])) {
      const m = r.length / 2, first = k, from = idx.length
      for (let j = 0; j <= m; j++) {
        const i = j % m, x = r[i * 2], y = r[i * 2 + 1], e = (i + 1) % m, X = r[e * 2], Y = r[e * 2 + 1], p = unit(y / q, x / q)
        const seam = x === X && Math.abs(x) === 180 * q || y === Y && y === -90 * q || cut && (x === X && x % cut === 0 || y === Y && y % cut === 0)
        pts.set([...p, j < m && (closed || j < m - 1) && !seam ? 1 : 0], k++ * 4)
      }
      // First what lies between the ends of its stretches, then each stretch
      const parts = Math.ceil(m / STRETCH), end = i => first + Math.round(i / parts * m)
      if (closed) halve(0, parts, end, idx)
      const ring = { ...bowl(first, first + m), from, n: idx.length - from, r, parts: [] }
      for (let i = 0; i < parts; i++) {
        const a = end(i), b = end(i + 1), at = idx.length
        if (closed) halve(a, b, j => j, idx)
        ring.parts.push({ ...parts > 1 ? bowl(a, b) : ring, a, b, from: at, n: idx.length - at })
      }
      list.push(ring)
    }
    const buf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW)
    const lines = gl.createVertexArray()
    gl.bindVertexArray(lines)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
    for (const [at, off] of [[1, 0], [2, 16]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 16, off); gl.vertexAttribDivisor(at, 1) }
    const out = { q, lines, n: k - 1, rings: list, buf, count: idx.length }
    if (closed) {
      out.area = gl.createVertexArray()
      gl.bindVertexArray(out.area)
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 16, 0)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW)
    }
    gl.bindVertexArray(null)
    return out
  }

  // ---------- where you are ----------

  // One set of numbers for each frame: the place in the middle, how large the world is there, and where the eye is
  const G = { M: new Float32Array(9), f0: [1, 0, 0], R: 1, eye: [0, 0, 0, 0], e: [0, 1, 0] }
  function stand(f0, R) {
    const [x, y, z] = f0, l = Math.hypot(x, y) || 1, E = [-y / l, x / l, 0], N = [-z * x / l, -z * y / l, l]
    G.f0 = f0; G.R = R; G.E = E; G.N = N
    G.M.set([E[0], x, -N[0], E[1], y, -N[1], E[2], z, -N[2]])
  }
  // A point above the ground, up in km, as a place among the photos
  const at = (p, up = 0) => { const k = 1 + up / EARTH, d = [p[0] * k - G.f0[0], p[1] * k - G.f0[1], p[2] * k - G.f0[2]]; return [dot(d, G.E) * G.R, dot(d, G.f0) * G.R, -dot(d, G.N) * G.R] }
  const turn = v => [dot(v, G.E), dot(v, G.f0), -dot(v, G.N)]
  function watch() {
    // The eye as seen from the middle of the earth
    const e = S.eye, k = [e[0], e[1] + G.R, e[2]], d = Math.hypot(...k), a = [0, 1, 2].map(i => (G.E[i] * k[0] + G.f0[i] * k[1] - G.N[i] * k[2]) / d)
    G.eye = [...a, G.R / d]; G.e = e; G.high = d - G.R
    // The sides of the window, as planes through the eye. They and the way you look are kept as seen from the middle of the earth, in earth's radii
    const X = LENS * S.H / S.W, mine = v => [0, 1, 2].map(i => G.E[i] * v[0] + G.f0[i] * v[1] - G.N[i] * v[2]), plane = v => { const n = mine(v); return [...n, -dot(n, G.f0) - dot(v, e) / G.R] }
    G.sides = [[X, 0], [-X, 0], [0, LENS], [0, -LENS]].map(([x, y]) => { const l = Math.hypot(x, y, 1); return plane([0, 1, 2].map(i => (S.r[i] * x + S.u[i] * y + S.f[i]) / l)) })
    G.ahead = plane(S.f).map(v => -v)
    // How far from the middle the ground in the window goes, as an angle. Its corners are the furthest. Up to the horizon, count all of it
    G.sight = Math.max(...[-1, 0, 1].flatMap(x => [-1, 0, 1].map(y => {
      const v = [0, 1, 2].map(i => -S.f[i] + S.r[i] * x / X + S.u[i] * y / LENS), l = dot(v, v), b = (dot(e, v) + G.R * v[1]) / l, c = (dot(e, e) + 2 * G.R * e[1]) / l, q = b * b - c
      if (b > 0 || q < 0) return Math.PI
      const t = -b - Math.sqrt(q), p = [e[0] + v[0] * t, e[1] + v[1] * t + G.R, e[2] + v[2] * t]
      return Math.acos(Math.min(1, p[1] / Math.hypot(...p))) * 1.02
    })))
  }
  // Is a ball outside the window? Its middle is k times this direction, and it's r large
  const beside = (c, k, r) => { for (const s of G.sides) if ((s[0] * c[0] + s[1] * c[1] + s[2] * c[2]) * k + s[3] > r) return true; return false }
  // Anything drawn with this part shows between these two angles from the middle
  const shows = ([x, y, a, b], from, to) => { const at = t => { const k = Math.max(0, Math.min(1, (t - a) / (b - a || 1e-9))); return x + y * (1 - k * k * (3 - 2 * k)) }; return Math.max(at(from), at(to)) > .002 }

  // ---------- drawing ----------

  const WHOLE = [1, 0, 0, 1]
  const common = (p, part = WHOLE) => {
    gl.useProgram(p.p)
    gl.uniformMatrix3fv(p.u.M, false, G.M)
    gl.uniform3f(p.u.f0, ...G.f0)
    gl.uniform1f(p.u.R, G.R)
    if (p.u.part) gl.uniform4f(p.u.part, ...part)
  }
  const view = (p, part) => { common(p, part); gl.uniformMatrix4fv(p.u.V, false, V); gl.uniform3f(p.u.lens, LENS * S.H / S.W, LENS, 0); gl.uniform4f(p.u.eye, ...G.eye) }
  function surface(sea, color, alpha, { edge = color, grid = [15, 0, 5, 0], far = [1e8, 1e9], part } = {}) {
    common(ball, part)
    const { u } = ball
    gl.uniform3f(u.e, ...S.eye); gl.uniform3f(u.r, ...S.r); gl.uniform3f(u.u, ...S.u); gl.uniform3f(u.f, ...S.f)
    gl.uniform4f(u.lens, S.W / S.H / LENS, 1 / LENS, 0, 0)
    gl.uniform3f(u.color, ...color); gl.uniform3f(u.edge, ...edge)
    gl.uniform1f(u.alpha, alpha); gl.uniform1f(u.sea, sea ? 1 : 0); gl.uniform4f(u.grid, ...grid); gl.uniform2f(u.far, ...far)
    gl.bindVertexArray(plain)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  const plain = gl.createVertexArray()
  gl.bindVertexArray(plain)
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  gl.bindVertexArray(null)

  // Is this point inside the outline? Counted on the flat map, where every outline is cut at the date line.
  function inside({ r }, q, x, y) {
    let on = false
    x *= q; y *= q
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) on = !on
    return on
  }
  // Each outline flips what's inside it, so land turns on and the lakes in it turn off again.
  // Every layer has a bit of its own to flip, so they only need wiping once, at the start of a frame
  let bit = 1
  function land(layers, color, { far, part = WHOLE } = {}) {
    if (!shows(part, 0, G.sight)) return
    const [x, y, z, h] = G.eye, w = Math.sqrt(1 - h * h), back = [Math.atan2(-y, -x) / RAD, Math.asin(-z) / RAD], up = g => g.c[0] * x + g.c[1] * y + g.c[2] * z
    // On this side of the horizon, with all of it outside the window. What's further round is drawn out past the edge, so it could be anywhere
    const out = (g, u = up(g)) => g.cos > h && u > h * g.cos + w * g.sin && beside(g.c, g.cos, g.sin)
    let flip = false
    bit = bit > 64 ? 1 : bit * 2
    gl.enable(gl.STENCIL_TEST)
    gl.colorMask(false, false, false, false)
    gl.stencilFunc(gl.ALWAYS, 0, bit); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INVERT); gl.stencilMask(bit)
    view(fill)
    for (const l of layers) {
      gl.bindVertexArray(l.area)
      let from = 0, to = -1e9
      // A few that don't show may be drawn along with the rest, as long as they aren't behind the earth
      const flush = () => { if (to > from) gl.drawElements(gl.TRIANGLES, to - from, gl.UNSIGNED_INT, from * 4) }, add = g => { if (g.from > to + 600) { flush(); from = g.from } to = g.from + g.n }
      for (const g of l.rings) {
        const u = up(g), behind = u < -g.cos
        if (g.reach < 1.5 && u < h * g.cos - w * g.sin) { if (behind) { flush(); to = -1e9 } continue }
        if (out(g, u)) continue
        // An outline that holds the point right behind the earth comes out inside out
        if (behind && inside(g, l.q, ...back)) flip = !flip
        add(g)
        for (const p of g.parts) if (g.parts.length < 2 || !out(p)) add(p)
      }
      flush()
    }
    gl.colorMask(true, true, true, true)
    gl.stencilFunc(gl.EQUAL, flip ? 0 : bit, bit); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.stencilMask(255)
    surface(false, color, 1, { far, part })
    gl.disable(gl.STENCIL_TEST)
  }
  // The hills around a place. They rise from the flat map as you come down to it.
  const NET = S.W < 700 ? 60 : 120, grid = gl.createVertexArray()
  let count = 0
  {
    const pts = new Float32Array((NET + 1) ** 2 * 2), idx = []
    for (let y = 0, k = 0; y <= NET; y++) for (let x = 0; x <= NET; x++) { pts[k++] = x / NET; pts[k++] = y / NET }
    for (let y = 0; y < NET; y++) for (let x = 0; x < NET; x++) { const a = y * (NET + 1) + x, b = a + NET + 1; idx.push(a, a + 1, b, a + 1, b + 1, b) }
    count = idx.length
    gl.bindVertexArray(grid)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW)
    gl.bindVertexArray(null)
  }
  const texture = (filter, ...as) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ...as); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t }
  async function relief({ m, cols, W, H, list, src }, land, lakes) {
    const im = new Image()
    im.src = src
    await im.decode()
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE) // these colours are numbers
    const high = texture(gl.NEAREST, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im)
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL)
    const rows = Math.ceil(list.length / cols), n = Math.min(364, Math.floor(Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)) / cols)), wet = texture(gl.LINEAR, gl.RG8, cols * n, rows * n, 0, gl.RG, gl.UNSIGNED_BYTE, null)
    const box = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, box)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, wet, 0)
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.useProgram(flat.p); gl.blendFunc(gl.ONE_MINUS_DST_COLOR, gl.ZERO)
    list.forEach(([x, y], i) => {
      gl.viewport(i % cols * n, Math.floor(i / cols) * n, n, n)
      gl.uniform4f(flat.u.box, x * 2 + 1, y * 2 + 1, (n - 4) / n, 0)
      for (const [l, ...on] of [[land, true, false], [lakes, false, true]]) { gl.colorMask(...on, false, false); gl.bindVertexArray(l.area); gl.drawElements(gl.TRIANGLES, l.count, gl.UNSIGNED_INT, 0) }
    })
    gl.colorMask(true, true, true, true); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height)
    gl.deleteFramebuffer(box)
    return { high, wet, size: [W, H, m], sheet: [cols * n, rows * n, n], list: list.map(([x, y], i) => ({ x, y, mid: unit(y * 2 + 1, x * 2 + 1), at: [i % cols * m, Math.floor(i / cols) * m, i % cols * n, Math.floor(i / cols) * n] })) }
  }
  function mountains(r, { color, line, water, alpha, lift, far, part }) {
    if (!r || alpha < .004) return
    view(hills, part)
    const { u } = hills
    gl.uniform3f(u.color, ...color); gl.uniform3f(u.line, ...line); gl.uniform3f(u.water, ...water); gl.uniform1f(u.alpha, alpha); gl.uniform1f(u.lift, lift); gl.uniform2f(u.far, ...far); gl.uniform3f(u.atlas, ...r.size); gl.uniform3f(u.sheet, ...r.sheet)
    gl.uniform1i(u.wet, 1)
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, r.wet)
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, r.high)
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL)
    gl.bindVertexArray(grid)
    // Those in the window, the closest first: what they hide needn't be drawn
    const near = Math.cos(Math.min(3, part[3] + 1.45 * RAD)), high = 9 * Math.max(1, lift) / EARTH, list = r.list.filter(s => dot(s.mid, G.f0) >= near && !beside(s.mid, 1, 1.45 * RAD + high))
    for (const s of list.sort((a, b) => dot(b.mid, G.eye) - dot(a.mid, G.eye))) {
      gl.uniform3f(u.square, s.x * 2, s.y * 2, 2); gl.uniform4f(u.at, ...s.at)
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0)
    }
    gl.disable(gl.DEPTH_TEST)
  }
  function lines(l, [r, g, b], alpha, width, { far = [1e8, 1e9], limb = .3, lift = 0, part } = {}) {
    if (alpha < .004 || !l.n) return
    view(strokes, part)
    gl.uniform1f(strokes.u.lift, lift)
    gl.uniform3f(strokes.u.px, S.W, S.H, width); gl.uniform4f(strokes.u.color, r, g, b, alpha); gl.uniform2f(strokes.u.far, ...far); gl.uniform1f(strokes.u.limb, limb)
    gl.bindVertexArray(l.lines)
    if (!l.rings) return gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, l.n)
    // Only the stretches that show: this side of the horizon, in the window, not too far off and not where this part has faded out
    const [x, y, z, h] = G.eye, w = Math.sqrt(1 - h * h), rim = (width + 2) / S.H, A = G.ahead, F = far[1] / G.R, f0 = G.f0
    const out = g => {
      const { c, cos, sin } = g, t = c[0] * f0[0] + c[1] * f0[1] + c[2] * f0[2]
      if (g.reach < 1.5 && h * cos - w * sin > c[0] * x + c[1] * y + c[2] * z) return true
      const D = (A[0] * c[0] + A[1] * c[1] + A[2] * c[2]) * cos + A[3]
      if (D - sin > F || g.reach < 1.5 && beside(c, cos, sin + Math.max(0, D + sin) * rim)) return true
      const a = Math.acos(Math.max(-1, Math.min(1, t)))
      return part && !shows(part, Math.max(0, a - g.reach), a + g.reach)
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, l.buf)
    let from = -1, to = -1e9
    const flush = () => { if (to > from) { gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, from * 16); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 16, from * 16 + 16); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, to - from) } }
    for (const g of l.rings) if (!out(g)) for (const p of g.parts) if (g.parts.length < 2 || !out(p)) { if (p.a > to + 400) { flush(); from = p.a } to = p.b }
    flush()
  }
  // A sheet of one colour over everything so far
  const sheet = program(`layout(location=0) in vec2 q; void main(){ gl_Position=vec4(q*2.,0.,1.); }`, `uniform vec4 color; out vec4 o; void main(){ o=color; }`)
  function veil([r, g, b], alpha) {
    gl.useProgram(sheet.p); gl.uniform4f(sheet.u.color, r, g, b, alpha)
    gl.bindVertexArray(plain); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }
  // A line through points above the ground: each with its height over the hills, and the height of the hills there, in km
  function path(points) {
    const pts = new Float32Array(points.length * 4)
    points.forEach(([p, up, hill], i) => pts.set([...p.map(v => v * (1 + up / EARTH)), i < points.length - 1 ? 1 + hill : 0], i * 4))
    const buf = gl.createBuffer(), vao = gl.createVertexArray()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, pts, gl.STATIC_DRAW)
    for (const [at, off] of [[1, 0], [2, 16]]) { gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 16, off); gl.vertexAttribDivisor(at, 1) }
    gl.bindVertexArray(null)
    return { lines: vao, n: points.length - 1 }
  }

  return { EARTH, RAD, G, unit, dot, unpack, layer, stand, at, turn, watch, beside, surface, land, lines, path, relief, mountains, veil }
}
