// Glass. Every solid is a closed mesh, so the light's path through it is the distance at which the ray leaves minus the
// distance at which it enters. Pass 1 adds those up per colour channel, in any order. Pass 2 keeps the front surface.
// Pass 3 applies Beer-Lambert to the page's own light and writes with alpha, so the page behind stays ordinary HTML.
const SOLID = `
layout(location=0) in vec3 p;
layout(location=1) in vec3 n;
layout(location=2) in vec4 e;    // distance to the edges of the facet
layout(location=3) in float kind; // -1 a box, 0 an outer facet of the core, 1 a face where the core is cut
layout(location=4) in vec4 a;    // centre, density
layout(location=5) in vec4 b;    // half size, material
layout(location=6) in float c;   // turned about its own axis
uniform mat4 vp;
out vec3 at; out vec4 rim; flat out vec3 nn; flat out vec3 sig; flat out vec2 how;
const vec3 SIG[5]=vec3[5](vec3(2.35,1.24,.1),vec3(.42,2.5,2.3),vec3(.2,1.12,3.1),vec3(2.9,.62,1.02),vec3(2.2,1.5,.36));
void main(){
  vec2 r=vec2(cos(c),sin(c)); vec3 q=p*b.xyz*step(.004,a.w);
  at=a.xyz+vec3(q.x*r.x+q.z*r.y,q.y,q.z*r.x-q.x*r.y); nn=vec3(n.x*r.x+n.z*r.y,n.y,n.z*r.x-n.x*r.y);
  if(kind<0.){ vec3 u=abs(n.yzx), v=abs(n.zxy); float hu=dot(b.xyz,u), hv=dot(b.xyz,v), pu=dot(p,u), pv=dot(p,v); rim=vec4(hu*(1.-pu),hu*(1.+pu),hv*(1.-pv),hv*(1.+pv)); }
  else rim=e*b.x;
  sig=SIG[int(b.w)]; how=vec2(a.w,kind); gl_Position=vp*vec4(at,1.);
}`
const IN = `in vec3 at; in vec4 rim; flat in vec3 nn; flat in vec3 sig; flat in vec2 how;`
const ROOM = `
float box(vec2 p,vec2 c,vec2 h,float e){ vec2 d=smoothstep(h+e,h-e,abs(p-c)); return d.x*d.y; }
float studio(vec3 r){
  float l=.03+.10*smoothstep(-.2,1.,r.y);
  if(r.y>.02){ vec2 p=r.xz/r.y; l+=2.6*box(p,vec2(-.5,.42),vec2(1.1,.1),.06)+1.1*box(p,vec2(-.6,.95),vec2(.9,.2),.08)+.5*box(p,vec2(1.5,.4),vec2(.16,1.1),.08); }
  if(r.x<-.02){ vec2 p=r.yz/-r.x; l+=.7*box(p,vec2(.3,.5),vec2(.9,.14),.06); }
  if(r.x>.02){ vec2 p=r.yz/r.x; l+=.55*box(p,vec2(.2,.7),vec2(1.2,.22),.09); }
  return l;
}`
const DEPTH = IN + `
uniform vec3 eye; uniform float open, unit; uniform mat3 view;
out vec4 o;
void main(){
  vec3 v=at-eye; float d=length(v), back=step(0.,dot(v,nn)); v/=d;
  float cut=how.y>.5?open:1., gem=step(-.5,how.y);
  // Light runs along the edges, and the far facets throw some of it back: that is what makes cut glass look cut.
  float w=1.6/unit+mix(.004,.012,gem), m=min(min(rim.x,rim.y),min(rim.z,rim.w)), edge=1.-smoothstep(0.,w,m);
  vec3 r=view*reflect(v,-nn); float spark=back*gem*(.16+.84*smoothstep(-.35,.95,dot(r,normalize(vec3(-.45,.75,.5)))));
  // Every surface also carries a thin coat, so an outline stays sharp where the path through it runs out.
  o=vec4(sig*how.x*((d-9.4)*(back*2.-1.)+(1.-back)*(mix(.07,.05,gem)+edge*mix(.09,.05,gem))*cut),(edge*mix(.5,.8,gem)*mix(1.,.45,back)+spark*.95)*cut*min(how.x,1.));
}`
const FRONT = IN + `
uniform mat3 view; uniform float unit;
out vec4 o;
// Close to an edge the surface is bevelled, towards the lamp.
void main(){ vec3 n=normalize(view*nn); if(n.z<0.) n=-n; float m=min(min(rim.x,rim.y),min(rim.z,rim.w)), gem=step(-.5,how.y), wd=mix(.012,.02,gem)+1./unit;
  n=normalize(n+vec3(-.5,.75,.3)*(1.-smoothstep(wd*.5,wd,m))*mix(.6,1.,gem)); o=vec4(n.xy*.5+.5,min(how.x,1.)*(how.y<0.?.5:1.),1.); }`
const QUAD = `out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`
const SHADE = `
in vec2 uv; out vec4 o;
uniform sampler2D wide; uniform float unit, lod; uniform vec2 size;
vec3 soft(vec2 u,float l){ vec2 s=3.2*exp2(l)/size;
  return (textureLod(wide,u,l).rgb*2.+textureLod(wide,u+vec2(s.x,0),l).rgb+textureLod(wide,u-vec2(s.x,0),l).rgb+textureLod(wide,u+vec2(0,s.y),l).rgb+textureLod(wide,u-vec2(0,s.y),l).rgb)/6.; }
void main(){ vec2 drop=unit/size; o=vec4(max(soft(uv+vec2(.09,.18)*drop,lod)*.6+soft(uv+vec2(.16,.32)*drop,lod+1.)*.4,0.),1.); }`
const MIX = ROOM + `
in vec2 uv; out vec4 o;
uniform sampler2D depth, front, words, shadow; uniform float unit, dark; uniform vec2 size, mid, core; uniform vec4 title;
const vec3 PAPER=vec3(.93011,.88792,.83880), NIGHT=vec3(.00335,.00478,.00857);
vec3 srgb(vec3 c){ return mix(12.92*c,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c)); }
float ink(vec2 px){ vec2 t=(px-title.xy)/title.zw; return title.z>0.&&t.x>0.&&t.x<1.&&t.y>0.&&t.y<1.?texture(words,vec2(t.x,1.-t.y)).r:0.; }
vec3 tint(vec3 a){ return exp(-a/(max(a.r,max(a.g,a.b))+1e-3)*2.6)*1.1; }
void main(){
  vec2 px=uv*size, at=(px-core)/(size-2.*core); bool in_=at==clamp(at,0.,1.);
  vec4 f=in_?textureLod(front,at,0.):vec4(0.); float cov=f.a; vec3 shade=textureLod(shadow,uv,0.).rgb;
  // The page gets coloured light: what passed through the glass by day, a glow by night. Alpha takes away, colour adds.
  float ms=max(shade.r,max(shade.g,shade.b));
  vec3 page=mix(PAPER,NIGHT,dark), lit=dark>.5?NIGHT+tint(shade)*.055*(1.-exp(-ms*.4)):PAPER*exp(-shade*.16)*(1.-.10*(1.-exp(-ms*.5)));
  vec3 base=srgb(page), q=srgb(lit)/base;
  float al=clamp(1.-min(q.r,min(q.g,q.b)),0.,1.), grain=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5)-.5)/255.;
  vec4 bg=vec4(max(srgb(lit)-base*(1.-al)+grain*step(.0005,ms),0.),al);
  if(cov<.004){ o=bg; return; }
  vec3 g=f.xyz/cov; vec3 n=vec3(g.xy*2.-1.,0.); n.z=sqrt(max(0.,1.-dot(n.xy,n.xy))); float str=g.z, deep=max(0.,str-.5)*2.;
  // Each facet looks at the inside from its own angle.
  vec2 bend=-n.xy*unit*(.02+.17*deep)*str;
  vec4 dg=textureLod(depth,clamp(at+bend/(size-2.*core),0.,1.),0.); vec3 A=max(dg.rgb,0.);
  // Facets turned to the lamp look clear, those turned away look deep.
  float lamp=smoothstep(-.15,1.,dot(n,normalize(vec3(-.5,.72,.48)))); A*=mix(1.5,.5,lamp); float m=max(A.r,max(A.g,A.b)), glow=max(dg.a,0.);
  float w=title.z>0.?ink(px+bend*.22):0.;
  vec3 through=exp(-A), hue=tint(A), c, print;
  if(dark<.5){ c=lit*through+hue*hue*.05*(1.-exp(-m))+mix(hue,vec3(1.),.12)*(1.-exp(-glow*.5))*(1.-exp(-m*1.6))*.34; print=vec3(.0103,.0056,.0052); }
  else { float l=1.-exp(-m*.5); c=lit*through+hue*l*l*.5+mix(hue,vec3(1.),.06)*(1.-exp(-glow*.6))*(.1+.9*l)*.62; print=vec3(.904,.838,.775)*exp(-A*.03); c*=mix(.5,1.35,lamp); c+=tint(A+vec3(.02,.01,.001)*step(max(A.r,max(A.g,A.b)),.02))*.2*smoothstep(.86,1.,lamp)*str; }
  c=mix(c,print,w);
  vec3 v=normalize(vec3((px-mid)/unit*.11,-1.));
  float fr=.04+.96*pow(1.-max(n.z,0.),5.);
  c+=studio(reflect(v,n))*min(fr,.42)*smoothstep(.0,.3,str)*(1.-w)*smoothstep(.5,1.,cov)*mix(.6,.35,dark);
  o=mix(bg,vec4(srgb(c)+grain,1.),cov);
}`

const BOTH = [0x8CE0, 0x8D00]
export function renderer(canvas, count, mesh, pieces) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false })
  if (!gl) return null
  // Paths through glass are sums of signed distances: without float targets the page shows its stills instead.
  if (!gl.getExtension('EXT_color_buffer_half_float') && !gl.getExtension('EXT_color_buffer_float')) return null
  const K = gl
  const jobs = [[SOLID, DEPTH, 'vp eye view open unit'], [SOLID, FRONT, 'vp view unit'], [QUAD, MIX, 'depth front words shadow unit dark size mid title core'], [QUAD, SHADE, 'wide unit lod size']].map(([v, f, names]) => {
    const p = gl.createProgram()
    for (const [t, s] of [[K.VERTEX_SHADER, v], [K.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;' + s); gl.compileShader(h); gl.attachShader(p, h) }
    gl.linkProgram(p); return { p, names, u: {} }
  })
  const boxes = gl.createVertexArray(), gem = gl.createVertexArray(), empty = gl.createVertexArray(), cube = []
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const q = [0, 0, 0], n = [0, 0, 0]; q[ax] = n[ax] = s; q[(ax + 1) % 3] = u; q[(ax + 2) % 3] = v; cube.push(...q, ...n) }
  const fill = (d, use) => { const b = gl.createBuffer(); gl.bindBuffer(K.ARRAY_BUFFER, b); gl.bufferData(K.ARRAY_BUFFER, d, use); return b }
  const attr = (list, stride, div) => { for (const [i, n, at] of list) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, K.FLOAT, false, stride, at); if (div) gl.vertexAttribDivisor(i, 1) } }
  gl.bindVertexArray(boxes); fill(new Float32Array(cube), K.STATIC_DRAW); attr([[0, 3, 0], [1, 3, 12]], 24)
  const data = new Float32Array(count * 9), buf = fill(data.byteLength, K.DYNAMIC_DRAW); attr([[4, 4, 0], [5, 4, 16], [6, 1, 32]], 36, true)
  gl.bindVertexArray(gem); fill(mesh, K.STATIC_DRAW); attr([[0, 3, 0], [1, 3, 12], [2, 4, 24], [3, 1, 40]], 44)

  const tex = min => { const t = gl.createTexture(); gl.bindTexture(K.TEXTURE_2D, t); for (const [k, v] of [[K.TEXTURE_MIN_FILTER, min], [K.TEXTURE_MAG_FILTER, K.LINEAR], [K.TEXTURE_WRAP_S, K.CLAMP_TO_EDGE], [K.TEXTURE_WRAP_T, K.CLAMP_TO_EDGE]]) gl.texParameteri(K.TEXTURE_2D, k, v); return t }
  const T = [tex(K.LINEAR), tex(K.LINEAR), tex(K.LINEAR), tex(K.LINEAR), tex(K.LINEAR_MIPMAP_LINEAR)], fb = [0, 0, 0, 0, 0].map(() => gl.createFramebuffer()), rb = [0, 0].map(() => gl.createRenderbuffer())
  const F = [K.RGBA16F, K.RGBA, K.HALF_FLOAT]
  let w = 0, h = 0, m = 0, ready = false
  const store = (i, x, y, f, to) => { gl.bindTexture(K.TEXTURE_2D, T[i]); gl.texImage2D(K.TEXTURE_2D, 0, f[0], x, y, 0, f[1], f[2], null); gl.bindFramebuffer(K.FRAMEBUFFER, fb[to]); gl.framebufferTexture2D(K.FRAMEBUFFER, K.COLOR_ATTACHMENT0, K.TEXTURE_2D, T[i], 0) }
  const on = (unit, i) => { gl.activeTexture(K.TEXTURE0 + unit); gl.bindTexture(K.TEXTURE_2D, T[i]) }
  // The core's three pieces: position, density, size, one draw each. pieces[i] = [first vertex, count].
  function solids(shards) {
    gl.bindVertexArray(boxes); gl.vertexAttrib1f(3, -1); gl.drawArraysInstanced(K.TRIANGLES, 0, 36, count)
    gl.bindVertexArray(gem); gl.vertexAttrib1f(6, 0)
    shards.forEach((s, i) => { if (s[3] < .004) return; gl.vertexAttrib4f(4, s[0], s[1], s[2], s[3]); gl.vertexAttrib4f(5, s[4], s[4], s[4], 0); gl.drawArrays(K.TRIANGLES, pieces[i][0], pieces[i][1]) })
  }
  return {
    data, gl,
    // The buffers are cut to the glass (w, h); only the shadow, at a quarter of the resolution, reaches m further out.
    size(W, H, tw, th, margin) {
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H }
      if (tw === w && th === h && margin === m) return
      w = tw; h = th; m = margin
      gl.activeTexture(K.TEXTURE0)
      store(0, w, h, F, 0); store(1, w, h, [K.RGBA8, K.RGBA, K.UNSIGNED_BYTE], 1); store(4, (w + 2 * m) >> 2, (h + 2 * m) >> 2, F, 2); store(3, (w + 2 * m) >> 2, (h + 2 * m) >> 2, F, 4)
      gl.bindFramebuffer(K.FRAMEBUFFER, fb[3])
      for (const [i, f, at] of [[0, K.RGBA8, K.COLOR_ATTACHMENT0], [1, K.DEPTH_COMPONENT16, K.DEPTH_ATTACHMENT]]) { gl.bindRenderbuffer(K.RENDERBUFFER, rb[i]); gl.renderbufferStorageMultisample(K.RENDERBUFFER, 4, f, w, h); gl.framebufferRenderbuffer(K.FRAMEBUFFER, at, K.RENDERBUFFER, rb[i]) }
    },
    words(source) { on(2, 2); gl.texImage2D(K.TEXTURE_2D, 0, K.R8, K.RED, K.UNSIGNED_BYTE, source); gl.activeTexture(K.TEXTURE0) },
    draw(s) {
      const [A, B, C, E] = jobs
      if (!ready) { for (const j of jobs) { if (!gl.getProgramParameter(j.p, K.LINK_STATUS)) throw Error(gl.getProgramInfoLog(j.p) || 'link'); for (const n of j.names.split(' ')) j.u[n] = gl.getUniformLocation(j.p, n) }
        gl.useProgram(C.p); ['depth', 'front', 'words', 'shadow'].forEach((n, i) => gl.uniform1i(C.u[n], i)); ready = true }
      const W = canvas.width, H = canvas.height, { x, y } = s, bw = w + 2 * m, bh = h + 2 * m
      gl.viewport(-x, -y, W, H)
      gl.bindBuffer(K.ARRAY_BUFFER, buf); gl.bufferSubData(K.ARRAY_BUFFER, 0, data); gl.clearColor(0, 0, 0, 0)
      // 1. How much glass, per channel.
      gl.bindFramebuffer(K.FRAMEBUFFER, fb[0]); gl.clear(K.COLOR_BUFFER_BIT)
      gl.useProgram(A.p); gl.uniformMatrix4fv(A.u.vp, false, s.vp); gl.uniform3fv(A.u.eye, s.eye); gl.uniformMatrix3fv(A.u.view, false, s.view); gl.uniform1f(A.u.open, s.open); gl.uniform1f(A.u.unit, s.unit)
      gl.enable(K.BLEND); gl.blendFunc(K.ONE, K.ONE); solids(s.shards); gl.disable(K.BLEND)
      // 2. The front surface; four samples a pixel give the outlines.
      gl.bindFramebuffer(K.FRAMEBUFFER, fb[3]); gl.enable(K.DEPTH_TEST); gl.clear(K.COLOR_BUFFER_BIT | K.DEPTH_BUFFER_BIT)
      gl.useProgram(B.p); gl.uniformMatrix4fv(B.u.vp, false, s.vp); gl.uniformMatrix3fv(B.u.view, false, s.view); gl.uniform1f(B.u.unit, s.unit); solids(s.shards); gl.disable(K.DEPTH_TEST)
      gl.bindFramebuffer(K.READ_FRAMEBUFFER, fb[3]); gl.bindFramebuffer(K.DRAW_FRAMEBUFFER, fb[1]); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, K.COLOR_BUFFER_BIT, K.NEAREST); gl.invalidateFramebuffer(K.READ_FRAMEBUFFER, BOTH)
      // 3. The coloured shadow.
      gl.bindFramebuffer(K.FRAMEBUFFER, fb[2]); gl.clear(K.COLOR_BUFFER_BIT); gl.bindFramebuffer(K.READ_FRAMEBUFFER, fb[0])
      gl.blitFramebuffer(0, 0, w, h, m >> 2, m >> 2, (m + w) >> 2, (m + h) >> 2, K.COLOR_BUFFER_BIT, K.LINEAR)
      on(0, 4); gl.generateMipmap(K.TEXTURE_2D); gl.bindVertexArray(empty); gl.bindFramebuffer(K.FRAMEBUFFER, fb[4]); gl.viewport(0, 0, bw >> 2, bh >> 2)
      gl.useProgram(E.p); gl.uniform1f(E.u.unit, s.unit); gl.uniform2f(E.u.size, bw, bh); gl.uniform1f(E.u.lod, Math.max(0, Math.log2(s.unit * .23) - 2)); gl.drawArrays(K.TRIANGLES, 0, 3)
      // 4. Light through all of it, onto the page.
      gl.bindFramebuffer(K.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clear(K.COLOR_BUFFER_BIT); gl.viewport(x - m, y - m, bw, bh); gl.useProgram(C.p); for (let i = 0; i < 4; i++) on(i, i)
      gl.activeTexture(K.TEXTURE0)
      gl.uniform1f(C.u.dark, s.dark); gl.uniform1f(C.u.unit, s.unit); gl.uniform2f(C.u.size, bw, bh); gl.uniform2f(C.u.core, m, m); gl.uniform2f(C.u.mid, s.midx - x + m, s.midy - y + m)
      gl.uniform4f(C.u.title, s.tx - x + m, s.ty - y + m, s.tw, s.th)
      gl.drawArrays(K.TRIANGLES, 0, 3)
    },
  }
}
