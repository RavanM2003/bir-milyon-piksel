// 3D görünüş: gün batanda Xəzər sahilində piksel şəhəri.
// Hər loqo 2D xəritədəki yerində bina olur. Sahəsi böyük olan bina daha hündürdür. 1 vahid = 10 piksel.
import * as T from "./three.js";

T.ColorManagement.enabled = false;
const U = 10, FW = 125, FD = 80, FOV = 40, CAP = 26;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (t) => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const X = (x) => x / U - FW / 2, Z = (y) => y / U - FD / 2;
const boy = (w, h) => Math.min(CAP, 3 + .125 * Math.sqrt(w * h));
const rnd = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/* ── Ümumi şeyder hissələri ── */
const COMMON = /* glsl */`
  uniform float uTime, uNight, uRise;
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  // Mərkəzdən kənara dalğa kimi qalxır
  float rise(vec2 c){ float d = clamp(length(c) / 74.0, 0.0, 1.0); float t = clamp(uRise * 1.7 - d * .7, 0.0, 1.0); return 1.0 - pow(1.0 - t, 3.0); }
  vec3 sky(vec3 d){
    float west = .5 - .5 * normalize(d.xz + vec2(1e-4)).y;           // Günəş -z tərəfdə batır
    float h = max(d.y, 0.0);
    vec3 zen = vec3(.045, .075, .175), mid = vec3(.17, .16, .30), hor = mix(vec3(.30, .20, .30), vec3(.93, .42, .24), west * west);
    vec3 c = mix(hor, mid, smoothstep(0.0, .20 + .14 * west, h));
    c = mix(c, zen, smoothstep(.14, .62, h));
    c += vec3(1.0, .62, .30) * west * west * exp(-h * 16.0) * .38;
    return c;
  }
  vec3 fogged(vec3 c, vec3 w){
    vec3 d = w - cameraPosition; float l = length(d);
    float f = 1.0 - exp(-pow(max(l - 70.0, 0.0) / 270.0, 1.5));
    return mix(c, sky(vec3(d.x, 0.0, d.z)), f * uNight);
  }`;

const mat = (uniforms, v, f, more = {}) => new T.ShaderMaterial({ uniforms, vertexShader: COMMON + v, fragmentShader: COMMON + f, ...more });

/* ── Binalar: hamısı bir çəkiliş ── növ 0: boş torpaqdakı evlər, 1: loqo binası, 2: Alov Qüllələri, 3: saxlanılan yer, 4: sadə */
const BOX_V = /* glsl */`
  attribute vec4 iBox; attribute vec4 iInfo;   // x, z, en, dərinlik | hündürlük, növ, toxum, alt
  varying vec3 vW, vN; varying vec4 vI; varying vec2 vUv2; varying float vTop;
  void main(){
    float r = iInfo.y > 1.5 && iInfo.y < 2.5 || iInfo.y > 3.5 ? uNight : rise(iBox.xy);
    vec3 p = position;
    float y = iInfo.w + p.y * iInfo.x * r;
    vW = vec3(iBox.x + p.x * iBox.z, y, iBox.y + p.z * iBox.w);
    vN = normal; vI = iInfo; vTop = iInfo.w + iInfo.x;
    vUv2 = abs(normal.x) > .5 ? vec2((p.z + .5) * iBox.w, y) : vec2((p.x + .5) * iBox.z, y);
    gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0);
    if (r < .002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }`;
const BOX_F = /* glsl */`
  varying vec3 vW, vN; varying vec4 vI; varying vec2 vUv2; varying float vTop;
  void main(){
    float kind = floor(vI.y + .5), seed = vI.z;
    float west = max(-vN.z, 0.0), up = max(vN.y, 0.0), side = abs(vN.x);
    vec3 base = kind == 1.0 ? vec3(.075, .105, .20) : mix(vec3(.085, .115, .215), vec3(.135, .125, .20), seed);
    vec3 c = base * (.75 + side * .35 + up * .75) + vec3(.62, .25, .16) * west * .5;
    c += vec3(.20, .13, .16) * smoothstep(0.0, 14.0, vW.y) * .5;
    if (kind < 1.5 && up < .5) {
      vec2 cell = kind == 1.0 ? vec2(.52, .62) : vec2(.44, .5);
      vec2 g = vUv2 / cell, id = floor(g), f = fract(g);
      float h = hash(id + seed * 91.0 + vN.xz * 17.0);
      float tw = step(.985, hash(id * 1.7 + floor(uTime * .35 + h * 9.0)));
      float on = step(kind == 1.0 ? .46 : .90, h);
      on = abs(on - tw);
      float w = fwidth(g.x) + fwidth(g.y);
      float win = step(.24, f.x) * step(f.x, .78) * step(.28, f.y) * step(f.y, .76);
      float far = smoothstep(.5, 1.4, w);
      vec3 warm = mix(vec3(1.0, .70, .34), vec3(1.0, .88, .66), hash(id.yx + seed));
      float avg = kind == 1.0 ? .15 : .025;
      c += warm * mix(win * on * (.55 + .45 * h), avg, far);
      c *= .72 + .28 * smoothstep(0.0, 2.5, vW.y);
    }
    if (kind == 2.0) {   // Alov Qüllələri: LED alov piksel-piksel yuxarı axır
      float hgt = vW.y / 34.0;
      vec2 q = floor(vec2((vUv2.x + vW.x * .3) / .9, vW.y / .9));
      float n = hash(vec2(q.x, floor(q.y * .5 - uTime * 5.0)) + seed) * .6 + hash(vec2(q.x * 3.1, q.y - floor(uTime * 8.0))) * .4;
      float flame = smoothstep(.20, .85, n + .52 - hgt * .62);
      vec3 fire = mix(vec3(.70, .07, .06), mix(vec3(1.0, .36, .08), vec3(1.0, .83, .40), n), clamp(n * 1.5 - hgt * .35, 0.0, 1.0));
      c = mix(vec3(.12, .11, .20), fire, flame * .95);
    }
    if (kind == 3.0) c = mix(vec3(.16, .20, .33), vec3(.72, .74, .80), step(.5, fract((vUv2.x + vUv2.y) * .7))) * (.6 + up * .4);
    if (kind == 5.0) c = mix(vec3(.10, .10, .17), vec3(1.0, .22, .14), step(vTop - 1.2, vW.y) * step(1.5, seed) * (.55 + .45 * sin(uTime * 2.0)));
    vec3 day = vec3(.80, .83, .88) * (.8 + up * .2);
    c = mix(day, c, uNight);
    gl_FragColor = vec4(fogged(c, vW), kind == 2.0 || kind >= 4.0 ? uNight : 1.0);
  }`;

const PANEL_V = /* glsl */`
  attribute vec2 aC; attribute float aRoof;
  varying vec2 vUv, vL; varying vec3 vW; varying float vRoof, vD;
  attribute vec2 aL;
  void main(){
    float r = rise(aC); vec3 p = position; p.y = p.y * r + .02;
    vUv = uv; vL = aL; vRoof = aRoof; vD = length(aC) / 74.0; vW = p;
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const PANEL_F = /* glsl */`
  uniform sampler2D uAtlas; uniform float uShow;
  varying vec2 vUv, vL; varying vec3 vW; varying float vRoof, vD;
  void main(){
    if (vRoof < .5) {   // loqo fasadda piksel-piksel yığılır
      float t = clamp(uShow * 1.8 - vD * .8, 0.0, 1.0);
      if (hash(floor(vL * 22.0) + .5) >= t) discard;
    }
    vec3 c = texture2D(uAtlas, vUv).rgb;
    c *= mix(1.0, vRoof > .5 ? .82 : 1.04, uNight);
    gl_FragColor = vec4(mix(c, fogged(c, vW), .55), 1.0);
  }`;

const GROUND_F = /* glsl */`
  varying vec3 vW;
  float line(float v, float s, float w){ float a = abs(fract(v / s + .5) - .5) * s; float f = fwidth(v); return (1.0 - smoothstep(w, w + f * 1.4, a)) * min(1.0, (w * 2.0 + f) / (f * 2.0 + 1e-4)); }
  void main(){
    vec2 p = vW.xz + vec2(62.5, 40.0);
    bool in_ = p.x >= 0.0 && p.y >= 0.0 && p.x <= 125.0 && p.y <= 80.0;
    vec3 day = vec3(1.0);
    if (in_) { day = mix(day, vec3(.89, .905, .933), max(line(p.x, 1.0, .02), line(p.y, 1.0, .02))); day = mix(day, vec3(.773, .796, .859), max(line(p.x, 10.0, .04), line(p.y, 10.0, .04))); }
    vec3 n = vec3(.070, .095, .180);
    if (in_) {
      vec2 q = mod(p, 5.0); float road = max(step(q.x, 1.0), step(q.y, 1.0));
      n = mix(vec3(.085, .125, .200), vec3(.050, .062, .120), road);
      float dash = max(step(abs(q.x - .5), .035) * step(.5, fract(p.y * .8)) * step(1.0, q.y), step(abs(q.y - .5), .035) * step(.5, fract(p.x * .8)) * step(1.0, q.x));
      n += vec3(.45, .40, .34) * dash * (1.0 - smoothstep(.05, .22, fwidth(p.x) + fwidth(p.y)));
      vec2 lamp = abs(q - 1.05); n += vec3(1.0, .62, .28) * exp(-dot(lamp, lamp) * 3.5) * .30;
    } else { float e = max(max(-p.x, p.x - 125.0), max(-p.y, p.y - 80.0)); n = vec3(.16, .15, .20) + vec3(1.0, .7, .38) * exp(-pow(e - 1.2, 2.0) * 6.0) * .5 * step(.6, fract((p.x + p.y) * .25)); }
    gl_FragColor = vec4(fogged(mix(day, n, uNight), vW), 1.0);
  }`;
const PLAIN_V = /* glsl */`varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SEA_F = /* glsl */`
  varying vec3 vW;
  void main(){
    vec3 v = normalize(vW - cameraPosition), rf = vec3(v.x, max(-v.y, .02), v.z);
    float dist = length(vW - cameraPosition);
    float s = dist < 160.0 ? 1.1 : 2.2; vec2 id = floor(vW.xz / vec2(s * 2.6, s));   // dalğalar da pikseldir
    float w = hash(id + floor(uTime * 1.2 + hash(id) * 7.0));
    vec3 c = sky(normalize(rf + vec3(0.0, (w - .5) * .16, 0.0))) * vec3(.50, .54, .66) + vec3(.005, .015, .04);
    float sun = exp(-abs(vW.x + 28.0) / (10.0 + dist * .10)) * step(vW.z, -38.0);
    c += vec3(1.0, .52, .24) * sun * step(.66, w) * .55;
    c += vec3(.9, .85, .8) * step(.988, w) * .16;
    gl_FragColor = vec4(mix(vec3(1.0), fogged(c, vW), uNight), 1.0);
  }`;
const SKY_F = /* glsl */`
  varying vec3 vW;
  void main(){
    vec3 d = normalize(vW - cameraPosition), c = sky(d);
    vec2 g = floor(vec2(atan(d.x, d.z) * 90.0, d.y * 110.0));
    float st = step(.994, hash(g)) * smoothstep(.12, .5, d.y);
    c += st * (.35 + .35 * sin(uTime * 1.5 + hash(g.yx) * 40.0));
    gl_FragColor = vec4(mix(vec3(1.0), c, uNight), 1.0);
  }`;
const GLOW_V = /* glsl */`
  attribute vec4 iBox; attribute vec3 iCol; varying vec2 vP, vS; varying vec3 vC;
  void main(){ vS = iBox.zw * .5; vec2 h = vS + 5.0; vP = position.xz * 2.0 * h; vC = iCol * rise(iBox.xy);
    gl_Position = projectionMatrix * viewMatrix * vec4(iBox.x + vP.x, .06, iBox.y + vP.y, 1.0); }`;
const GLOW_F = /* glsl */`varying vec2 vP, vS; varying vec3 vC;
  void main(){ float d = length(max(abs(vP) - vS, 0.0)); float a = pow(max(0.0, 1.0 - d / 5.0), 2.2); gl_FragColor = vec4(vC * a * .50 * uNight, 1.0); }`;
const CAR_V = /* glsl */`
  attribute vec4 aCar; uniform float uPx; varying vec3 vC; varying float vA;
  void main(){
    float len = aCar.x > .5 ? 125.0 : 80.0, u = mod(aCar.z + uTime * aCar.w, len) - len * .5, lane = aCar.y + (aCar.w > 0.0 ? .27 : -.27);
    vec3 p = aCar.x > .5 ? vec3(u, .14, lane) : vec3(lane, .14, u);
    vec4 m = viewMatrix * vec4(p, 1.0);
    vec3 dir = (aCar.x > .5 ? vec3(1, 0, 0) : vec3(0, 0, 1)) * sign(aCar.w);
    vC = dot(cameraPosition - p, dir) > 0.0 ? vec3(1.0, .90, .70) : vec3(1.0, .16, .10);
    vA = uNight * uRise; gl_Position = projectionMatrix * m; gl_PointSize = clamp(uPx * .26 / -m.z, 1.5, 14.0);
  }`;
const CAR_F = /* glsl */`varying vec3 vC; varying float vA; void main(){ gl_FragColor = vec4(vC * vA, 1.0); }`;

/* ── Loqoların hamısı bir teksturada ── */
async function atlas(spots, max) {
  const n = Math.max(1, spots.length), k = Math.max(2, Math.ceil(Math.sqrt(n))), cell = Math.floor(max / k), pad = Math.min(4, cell >> 4);
  const c = document.createElement("canvas"); c.width = c.height = max;
  const g = c.getContext("2d", { willReadFrequently: true });
  const rects = [], colors = [];
  await Promise.all(spots.map(async (s, i) => {
    const m = Math.max(s.w, s.h), side = cell - pad * 2, w = Math.max(2, side * s.w / m), h = Math.max(2, side * s.h / m);
    const x = (i % k) * cell + pad, y = Math.floor(i / k) * cell + pad;
    g.fillStyle = "#fff"; g.fillRect(x - pad, y - pad, w + pad * 2, h + pad * 2);
    const img = new Image(); img.src = s.loqo;
    try {
      await img.decode();
      const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1, q = Math.min(w / iw, h / ih);
      g.imageSmoothingQuality = "high";
      g.drawImage(img, x + (w - iw * q) / 2, y + (h - ih * q) / 2, iw * q, ih * q);
    } catch { /* açılmayan loqo ağ lövhə qalır */ }
    rects[i] = [x / max, 1 - (y + h) / max, (x + w) / max, 1 - y / max];
    // Yerə düşən işığın rəngi loqodan gəlir
    const d = g.getImageData(x, y, Math.max(1, w | 0), Math.max(1, h | 0)).data; let r = 0, gg = 0, b = 0, t = 0;
    for (let j = 0; j < d.length; j += 4 * 23) { const sat = Math.max(d[j], d[j + 1], d[j + 2]) - Math.min(d[j], d[j + 1], d[j + 2]) + 6; r += d[j] * sat; gg += d[j + 1] * sat; b += d[j + 2] * sat; t += sat; }
    const mx = Math.max(r, gg, b, 1); colors[i] = [r / mx, gg / mx, b / mx].map((v) => .15 + v * .85);
  }));
  const t = new T.CanvasTexture(c); t.colorSpace = T.NoColorSpace; t.anisotropy = 8; t.minFilter = T.LinearMipmapLinearFilter;
  return { t, rects, colors };
}

/* ── Səhnə ── */
export function sehirQur({ yer, basildi, uzerinde, calm }) {
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.tabIndex = 0; canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "Loqolardan qurulmuş 3D piksel şəhəri. Ox düymələri ilə hərəkət etdir.");
  yer.prepend(canvas);
  const kicik = matchMedia("(pointer: coarse)").matches;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 1, 1600);
  const u = { uTime: { value: 0 }, uNight: { value: 0 }, uRise: { value: 0 }, uShow: { value: 0 }, uPx: { value: 800 }, uAtlas: { value: null } };
  const add = (geo, m, order = 0) => { const o = new T.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };

  const skyM = add(new T.SphereGeometry(900, 24, 16), mat(u, PLAIN_V, SKY_F, { side: T.BackSide, depthWrite: false }), -3);
  const flat = (w, d) => new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  add(flat(1700, 1700), mat(u, PLAIN_V, SEA_F), -2).position.y = -1.6;
  add(flat(FW + 5, FD + 5), mat(u, PLAIN_V, GROUND_F), -1);

  const unitBox = () => new T.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  function boxes(list, transparent) {
    const src = unitBox(), g = new T.InstancedBufferGeometry();
    g.index = src.index; g.attributes.position = src.attributes.position; g.attributes.normal = src.attributes.normal;
    g.instanceCount = list.length;
    g.setAttribute("iBox", new T.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => [b.x, b.z, b.w, b.d])), 4));
    g.setAttribute("iInfo", new T.InstancedBufferAttribute(new Float32Array(list.flatMap((b) => [b.h, b.k, b.s ?? 0, b.y ?? 0])), 4));
    return add(g, mat(u, BOX_V, BOX_F, { transparent }));
  }

  /* Üfüq: təpə, Alov Qüllələri, teleqüllə, sahil evləri */
  const far = [];
  far.push({ x: 0, z: 0, w: FW + 5, d: FD + 5, h: 1.55, k: 4, y: -1.6 });
  for (let i = 0; i < 9; i++) far.push({ x: -30 + i * 2, z: -142 - i * 2.2, w: 330 - i * 32, d: 70 - i * 5, h: 1.5, k: 4, y: -1.6 + i * 1.5 });
  [[-52, -138, 30, 1], [-35, -146, 34, -1], [-19, -137, 27, 1]].forEach(([x, z, H, dir], t) => {
    const n = 26;
    for (let i = 0; i < n; i++) {
      const q = i / n, r = 5.4 * Math.pow(Math.sin(Math.PI * (.24 + q * .76)), .75) * (1 - q * .28) + .25;
      far.push({ x: x + dir * 3.4 * q ** 2.2, z, w: r * 2, d: r * 1.5, h: H / n + .02, k: 2, s: t * 7.3, y: 9 + i * H / n });
    }
  });
  [[2.6, 16], [1.7, 14], [1, 12]].reduce((y, [w, h], i) => { far.push({ x: 34, z: -150, w, d: w, h, k: 5, s: i === 2 ? 2 : 0, y }); return y + h; }, 9);
  far.push({ x: 34, z: -150, w: 6, d: 6, h: 2.4, k: 5, y: 24 });
  for (let i = 0; i < 230; i++) {
    const x = -185 + rnd(i, 1) * 330, z = -110 - rnd(i, 2) * 26, c = 1 - Math.abs(x + 30) / 210;
    far.push({ x, z, w: 3 + rnd(i, 3) * 4, d: 3 + rnd(i, 4) * 3, h: 2 + rnd(i, 5) * 9 * c, k: 0, s: rnd(i, 6) });
  }
  const farM = boxes(far, true);

  /* Maşınlar */
  const N = kicik ? 160 : 340, cars = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    const a = rnd(i, 9) > .5, k = Math.floor(rnd(i, 10) * (a ? 16 : 25));
    cars.set([a ? 1 : 0, k * 5 + .5 - (a ? FD : FW) / 2, rnd(i, 11) * 125, (2 + rnd(i, 12) * 3.5) * (rnd(i, 13) > .5 ? 1 : -1)], i * 4);
  }
  const cg = new T.BufferGeometry(); cg.setAttribute("position", new T.BufferAttribute(new Float32Array(N * 3), 3)); cg.setAttribute("aCar", new T.BufferAttribute(cars, 4));
  const carM = new T.Points(cg, mat(u, CAR_V, CAR_F, { blending: T.AdditiveBlending, transparent: true, depthWrite: false }));
  carM.frustumCulled = false; carM.renderOrder = 2; scene.add(carM);

  /* Boş yer seçiləndə qırmızı layihə binası */
  const plan = add(unitBox(), new T.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, uniforms: { ...u, uSize: { value: new T.Vector3(1, 1, 1) } },
    vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uTime; uniform vec3 uSize; varying vec3 vP;
      void main(){ vec3 e = (.5 - abs(vP - vec3(0., .5, 0.))) * uSize; float a = min(max(e.x, min(e.y, e.z)), max(e.y, min(e.x, e.z))); a = min(a, max(e.z, min(e.x, e.y)));
        float edge = 1.0 - smoothstep(.06, .16, a), scan = step(.5, fract(vP.y * uSize.y * 1.2 - uTime * .6)); gl_FragColor = vec4(mix(vec3(.80,.16,.25), vec3(1.,.75,.72), edge), max(edge, .22 + scan * .16)); }`,
  }), 3);
  plan.visible = false;

  /* Loqolar və boş torpaqdakı evlər: yerlər dəyişəndə yenidən qurulur */
  let spots = [], dyn = [], build = 0;
  async function yenile(list) {
    const no = ++build, sold = list.filter((s) => s.loqo);
    const a = sold.length ? await atlas(sold, kicik || renderer.capabilities.maxTextureSize < 4096 ? 2048 : 4096) : null;
    if (no !== build) { a?.t.dispose(); return; }
    dyn.forEach((o) => { scene.remove(o); o.geometry.dispose(); o.material.dispose(); }); dyn = [];
    u.uAtlas.value?.dispose(); u.uAtlas.value = a?.t ?? null;
    spots = list.map((s) => ({ ...s, cx: X(s.x + s.w / 2), cz: Z(s.y + s.h / 2), W: s.w / U, D: s.h / U, H: s.loqo ? boy(s.w, s.h) : 1.4 }));

    const tut = new Uint8Array(FW * FD);
    for (const s of list) for (let y = Math.floor(s.y / U); y < Math.ceil((s.y + s.h) / U); y++) for (let x = Math.floor(s.x / U); x < Math.ceil((s.x + s.w) / U); x++) tut[y * FW + x] = 1;
    const b = spots.map((s, i) => ({ x: s.cx, z: s.cz, w: s.W, d: s.D, h: s.H, k: s.loqo ? 1 : 3, s: rnd(i, 3) }));
    // Hər məhəllə 5 × 5 xanadır: 1 xana yol, 4 × 4 xana evlər
    const split = (x, y, w, h, q) => {
      if ((w > 2 || h > 2) || (w * h > 1 && rnd(x * 3 + q, y * 7) > .62)) {
        if (w >= h) { const m = w >> 1; split(x, y, m, h, q + 1); split(x + m, y, w - m, h, q + 1); }
        else { const m = h >> 1; split(x, y, w, m, q + 1); split(x, y + m, w, h - m, q + 1); }
        return;
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (tut[(y + j) * FW + x + i]) return;
      const r = rnd(x, y * 1.3); if (r < .10) return;   // həyət
      const c = 1 - Math.hypot(x - FW / 2, (y - FD / 2) * 1.3) / 80;
      b.push({ x: x + w / 2 - FW / 2, z: y + h / 2 - FD / 2, w: w - .24, d: h - .24, h: .5 + r * r * 2.2 + Math.max(0, c) * r * 1.5, k: 0, s: rnd(x, y) });
    };
    for (let y = 0; y < FD; y += 5) for (let x = 0; x < FW; x += 5) split(x + 1, y + 1, 4, 4, 0);
    dyn.push(boxes(b, false));

    if (a) {
      const pos = [], uv = [], cen = [], loc = [], roof = [], idx = [];
      const quad = (p, r, c, up) => {
        const o = pos.length / 3; pos.push(...p.flat());
        uv.push(r[0], r[1], r[2], r[1], r[2], r[3], r[0], r[3]); loc.push(0, 0, 1, 0, 1, 1, 0, 1);
        for (let i = 0; i < 4; i++) { cen.push(...c); roof.push(up); }
        idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      };
      spots.filter((s) => s.loqo).forEach((s, i) => {
        const r = a.rects[i], c = [s.cx, s.cz], w = s.W / 2, d = s.D / 2, H = s.H, e = .05;
        quad([[s.cx - w, H, s.cz + d], [s.cx + w, H, s.cz + d], [s.cx + w, H, s.cz - d], [s.cx - w, H, s.cz - d]], r, c, 1);
        if (Math.min(s.W, s.D) < .3) return;
        const asp = s.W / s.D, m = Math.min(.35, s.W * .06);
        const face = (len) => { let pw = len * .94, ph = pw / asp; if (ph > H * .72) { ph = H * .72; pw = ph * asp; } return [pw / 2, H - m - ph, H - m]; };
        let [q, y0, y1] = face(s.W);
        quad([[s.cx - q, y0, s.cz + d + e], [s.cx + q, y0, s.cz + d + e], [s.cx + q, y1, s.cz + d + e], [s.cx - q, y1, s.cz + d + e]], r, c, 0);
        quad([[s.cx + q, y0, s.cz - d - e], [s.cx - q, y0, s.cz - d - e], [s.cx - q, y1, s.cz - d - e], [s.cx + q, y1, s.cz - d - e]], r, c, 0);
        [q, y0, y1] = face(s.D);
        quad([[s.cx + w + e, y0, s.cz + q], [s.cx + w + e, y0, s.cz - q], [s.cx + w + e, y1, s.cz - q], [s.cx + w + e, y1, s.cz + q]], r, c, 0);
        quad([[s.cx - w - e, y0, s.cz - q], [s.cx - w - e, y0, s.cz + q], [s.cx - w - e, y1, s.cz + q], [s.cx - w - e, y1, s.cz - q]], r, c, 0);
      });
      const g = new T.BufferGeometry(), at = (n, v, k) => g.setAttribute(n, new T.BufferAttribute(new Float32Array(v), k));
      at("position", pos, 3); at("uv", uv, 2); at("aC", cen, 2); at("aL", loc, 2); at("aRoof", roof, 1); g.setIndex(idx);
      dyn.push(add(g, mat(u, PANEL_V, PANEL_F, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 1));

      const pl = flat(1, 1), gg = new T.InstancedBufferGeometry(); gg.index = pl.index; gg.attributes.position = pl.attributes.position;
      const S = spots.filter((s) => s.loqo); gg.instanceCount = S.length;
      gg.setAttribute("iBox", new T.InstancedBufferAttribute(new Float32Array(S.flatMap((s) => [s.cx, s.cz, s.W, s.D])), 4));
      gg.setAttribute("iCol", new T.InstancedBufferAttribute(new Float32Array(a.colors.flat()), 3));
      dyn.push(add(gg, mat(u, GLOW_V, GLOW_F, { blending: T.AdditiveBlending, transparent: true, depthWrite: false }), 1));
    }
    kadr();
  }

  /* ── Kamera ── */
  const ctl = new T.OrbitControls(camera, canvas);
  Object.assign(ctl, { enableDamping: !calm, dampingFactor: .07, minDistance: 9, maxDistance: 185, maxPolarAngle: 1.47, zoomSpeed: .8, keyPanSpeed: 24, autoRotateSpeed: .28, enabled: false });
  ctl.listenToKeyEvents(canvas);
  const son = { target: new T.Vector3(-6, 11, -9), theta: -.24, phi: 1.24, r: 112 };
  const ust = () => {   // 2D xəritənin tam üstündən baxış
    const a = camera.aspect, t = Math.tan(FOV * Math.PI / 360), hy = FD / 2 / t, hx = FW / 2 / (t * a);
    return { target: new T.Vector3(0, 0, 0), theta: 0, phi: .0005, r: a < 1 ? Math.min(hy, hx) : Math.max(hy, hx) };
  };
  const indi = () => { const s = new T.Spherical().setFromVector3(camera.position.clone().sub(ctl.target)); return { target: ctl.target.clone(), theta: s.theta, phi: s.phi, r: s.radius }; };
  const qoy = (p) => { ctl.target.copy(p.target); camera.position.setFromSphericalCoords(p.r, p.phi, p.theta).add(p.target); camera.lookAt(p.target); };
  let tween = null, tweenEnd = 0;
  function uc(from, to, ms, each, done) {
    let dt = (to.theta - from.theta) % (Math.PI * 2); if (dt > Math.PI) dt -= Math.PI * 2; if (dt < -Math.PI) dt += Math.PI * 2;
    ctl.enabled = false;
    const at = (t) => { const e = ease(t); qoy({ target: from.target.clone().lerp(to.target, e), theta: from.theta + dt * e, phi: from.phi + (to.phi - from.phi) * e, r: from.r + (to.r - from.r) * e }); each?.(t, e); };
    clearTimeout(tweenEnd);
    const end = () => { clearTimeout(tweenEnd); tween = null; at(1); done?.(); };
    if (calm || !ms || document.hidden) return end();
    tweenEnd = setTimeout(end, ms + 700);   // zəif cihazda kadrlar gecikərsə, keçid yarımçıq qalmasın
    const t0 = performance.now();
    tween = (now) => { const t = clamp((now - t0) / ms, 0, 1); if (t === 1) end(); else at(t); };
  }

  let isleyir = false, son_ = 0;
  function kadr() { renderer.render(scene, camera); }
  function loop(now) {
    const dt = Math.min(.05, (now - son_) / 1000); son_ = now;
    if (!calm) u.uTime.value += dt;
    if (tween) tween(now); else if (ctl.enabled) {
      ctl.update(dt);
      const x = clamp(ctl.target.x, -FW / 2, FW / 2), z = clamp(ctl.target.z, -FD / 2, FD / 2), y = clamp(ctl.target.y, 0, CAP);
      camera.position.x += x - ctl.target.x; camera.position.y += y - ctl.target.y; camera.position.z += z - ctl.target.z; ctl.target.set(x, y, z);
    }
    skyM.position.copy(camera.position);
    farM.visible = u.uNight.value > .01;
    kadr();
  }
  const run = (on) => { son_ = performance.now(); renderer.setAnimationLoop(on ? loop : null); };
  function olcu() {
    const w = yer.clientWidth, h = yer.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, kicik ? 1.5 : 2));
    renderer.setSize(w, h); camera.aspect = w / h;
    camera.updateProjectionMatrix(); u.uPx.value = h * renderer.getPixelRatio() / Math.tan(FOV * Math.PI / 360) / 2;
    if (isleyir) kadr();
  }
  new ResizeObserver(olcu).observe(yer);
  document.addEventListener("visibilitychange", () => { if (isleyir) run(!document.hidden); });

  /* ── Göstərici ── */
  const ray = new T.Raycaster(), v2 = new T.Vector2();
  function tap(e) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(v2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
    const { origin: o, direction: d } = ray.ray; let best = Infinity, spot = null;
    for (const s of spots) {
      const m = Math.max(0, .4 - Math.min(s.W, s.D) / 2);   // çox kiçik loqonu tutmaq asan olsun
      let a = 0, b = Infinity;
      for (const [p, q, lo, hi] of [[o.x, d.x, s.cx - s.W / 2 - m, s.cx + s.W / 2 + m], [o.y, d.y, 0, s.H], [o.z, d.z, s.cz - s.D / 2 - m, s.cz + s.D / 2 + m]]) {
        const t1 = (lo - p) / q, t2 = (hi - p) / q; a = Math.max(a, Math.min(t1, t2)); b = Math.min(b, Math.max(t1, t2));
      }
      if (a <= b && a < best) { best = a; spot = s; }
    }
    if (spot) return { spot };
    const t = -o.y / d.y; if (!(t > 0)) return null;
    const x = Math.floor((o.x + d.x * t + FW / 2) * U), y = Math.floor((o.z + d.z * t + FD / 2) * U);
    return x >= 0 && y >= 0 && x < FW * U && y < FD * U ? { x, y } : null;
  }
  let down = null;
  canvas.addEventListener("pointerdown", (e) => { ctl.autoRotate = false; down = e.isPrimary ? { x: e.clientX, y: e.clientY } : null; });
  canvas.addEventListener("wheel", () => { ctl.autoRotate = false; }, { passive: true });
  canvas.addEventListener("keydown", () => { ctl.autoRotate = false; });
  canvas.addEventListener("pointerup", (e) => {
    if (!down || !ctl.enabled || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) return;
    down = null; uzerinde(null); basildi(tap(e));
  });
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || e.buttons || !ctl.enabled) return;
    const t = tap(e); canvas.style.cursor = t ? "pointer" : "grab"; uzerinde(t?.spot ?? null, e.clientX, e.clientY);
  });
  canvas.addEventListener("pointerleave", () => uzerinde(null));

  const gecid = (t, e) => { u.uNight.value = clamp(e * 1.5, 0, 1); u.uRise.value = clamp((t - .18) / .72, 0, 1); u.uShow.value = clamp((t - .62) / .38, 0, 1); };
  const yaxin = (cx, cz, H, size, phi) => {
    const now = indi(); ctl.autoRotate = false;
    uc(now, { target: new T.Vector3(cx, H * .55, cz), theta: clamp(now.theta, -.75, .75), phi, r: clamp(size * 2.7 + 9, 14, 80) * (camera.aspect < 1 ? 1.45 : 1) }, 1000, null, () => { ctl.enabled = true; });
  };
  return {
    yenile,
    ac(then) {
      isleyir = true; olcu(); run(true); plan.visible = false;
      const dik = camera.aspect < 1, to = { ...son, theta: dik ? .13 : son.theta, r: dik ? 145 : son.r, target: son.target.clone() };
      qoy(ust()); gecid(0, 0);
      uc(ust(), to, 3000, gecid, () => { gecid(1, 1); ctl.enabled = true; ctl.autoRotate = !calm; then?.(); });
    },
    bagla: (done) => { ctl.autoRotate = false; plan.visible = false; uc(indi(), ust(), 1000, (t, e) => gecid(1 - t, 1 - e), () => { isleyir = false; run(false); done(); }); },
    loqoyaUc: (id) => { const s = spots.find((q) => q.id === id); plan.visible = false; if (s) yaxin(s.cx, s.cz, s.H, Math.max(s.W, s.D, s.H), 1.08); },
    yerGoster(p) {
      plan.visible = Boolean(p); if (!p) return;
      const w = p.w / U, d = p.h / U, H = boy(p.w, p.h);
      plan.position.set(X(p.x + p.w / 2), .05, Z(p.y + p.h / 2)); plan.scale.set(w, H, d); plan.material.uniforms.uSize.value.set(w, H, d);
      yaxin(plan.position.x, plan.position.z, H, Math.max(w, d, H), .8);
    },
    boyut(k) { ctl.autoRotate = false; if (!ctl.enabled) return; const n = indi(); uc(n, { ...n, r: clamp(n.r / k, 9, 185) }, 350, null, () => { ctl.enabled = true; }); },
    saxla: () => { ctl.autoRotate = false; },
    canvas,
  };
}
