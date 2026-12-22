"use strict";
const $ = (id) => document.getElementById(id);
const W = 1250, H = 800;  // sahə 1250 × 800 = 1 000 000 pikseldir, ən kiçik yer 1 × 1
const CLOSE = 8;          // bir piksel ekranda bu qədər olanda xanalar görünür
const WORK = 20, MAX = 28;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
const azn = (n) => {
  if (n < .995) return Math.round(n * 100) + "\u00a0qəpik";
  const [a, b] = n.toFixed(2).split(".");
  return fmt(a) + (b === "00" ? "" : "," + b) + "\u00a0AZN";
};
const place = (el, x, y, w, h) => {
  el.style.left = x / W * 100 + "%"; el.style.width = w / W * 100 + "%";
  el.style.top = y / H * 100 + "%"; el.style.height = h / H * 100 + "%";
};

/* ── Satılmış və saxlanılan yerlər serverdən gəlir ── */
let cfg = { qepik: 10, minimum: 500, saat: 24, faiz: 20, whatsapp: "" }, spots = [], lastSpots = "";
const small = (px) => px * cfg.qepik < cfg.minimum;
const cost = (px) => azn(Math.max(cfg.minimum, px * cfg.qepik) / 100);
const hits = (a, s) => a.x < s.x + s.w && s.x < a.x + a.w && a.y < s.y + s.h && s.y < a.y + a.h;
async function api(url, body) {
  // Serversiz ilkin baxış: heç nə göndərilmir
  if (!body) return {"W":1250,"H":800,"qepik":10,"minimum":500,"saat":24,"faiz":20,"whatsapp":"994502899141","satis":false,"yerler":[]};
  const voen = body.voen.replace(/\s+/g, "");
  if (voen && !/^\d{10}$/.test(voen)) throw new Error("VÖEN 10 rəqəm olmalıdır. Yoxdursa, boş saxla.");
  return { ...body, voen, link: body.link.trim(), loqo: null, mebleg: Math.max(cfg.minimum, body.w * body.h * cfg.qepik) };
  let r;
  try { r = await fetch(url, body && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); }
  catch { throw new Error("Serverə qoşulmaq olmadı. İnterneti yoxla və yenidən cəhd et."); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.xeta || "Xəta oldu. Yenidən cəhd et."), { status: r.status });
  return j;
}
function drawSpots() {
  $("logos").replaceChildren(...spots.map((s) => {
    const el = document.createElement(s.link ? "a" : "div");
    el.className = "spot" + (s.loqo ? "" : " reserved");
    el.title = s.loqo ? `Reklam: ${s.ad}` : "Saxlanılıb";
    place(el, s.x, s.y, s.w, s.h);
    if (s.link) { el.href = s.link; el.target = "_blank"; el.rel = "noopener sponsored"; el.draggable = false; }
    if (s.loqo) {
      const img = new Image();
      img.src = s.loqo; img.alt = `Reklam: ${s.ad}`; img.draggable = false;
      el.append(img);
    }
    return el;
  }));
}
async function refresh() {
  const d = await api("/api/yerler"), text = JSON.stringify(d);
  if (text === lastSpots) return;
  lastSpots = text; cfg = d; spots = d.yerler;
  const taken = spots.reduce((t, s) => t + s.w * s.h, 0);
  $("note").textContent = `1 piksel ${azn(cfg.qepik / 100)}. ` + (taken ? `${fmt(W * H - taken)} boşdur. Loqolar reklamdır.` : `Satışın ${cfg.faiz} faizi yardıma gedir.`);
  drawSpots(); render();
}
setInterval(() => { if (!document.hidden && !drag) refresh().catch(() => {}); }, 15000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh().catch(() => {}); });

/* ── Böyütmə ── */
const board = $("board"), selEl = $("sel"), scroller = $("scroller"), hover = $("hover"), orderDlg = $("orderDlg");
const calm = matchMedia("(prefers-reduced-motion: reduce)"), coarse = matchMedia("(pointer: coarse)");
let sel = null, scale = 1, anim = 0, animEnd = 0;
let finish = null;
const stopAnim = () => { cancelAnimationFrame(anim); clearTimeout(animEnd); finish = null; };
board.style.setProperty("--cols", W); board.style.setProperty("--rows", H);
$("w").max = W; $("h").max = H;
// Enli ekranda bütün sahə görünür; dik telefonda hündürlüyü doldurur, barmaqla hərəkət etdirilir
const minScale = () => {
  const a = scroller.clientWidth / W, b = scroller.clientHeight / H;
  return scroller.clientWidth < scroller.clientHeight ? Math.max(a, b) : Math.min(a, b);
};
// Yaxın görünüşdə kənarlarda boşluq qalır ki, künc pikselləri düymələrin altına düşməsin
const gap = () => {
  const pad = clamp((scale - minScale()) * 25, 0, 200);
  return { x: Math.max(pad, (scroller.clientWidth - W * scale) / 2), y: Math.max(pad, (scroller.clientHeight - H * scale) / 2) };
};
const point = (cx, cy) => { const r = board.getBoundingClientRect(); return { x: (cx - r.left) / scale, y: (cy - r.top) / scale }; };

// (cx, cy) ekran nöqtəsi böyüyəndə yerində qalır
function setScale(s, cx, cy, focus) {
  const r = scroller.getBoundingClientRect();
  cx ??= r.left + r.width / 2; cy ??= r.top + r.height / 2;
  const p = focus || point(cx, cy);
  scale = clamp(s, minScale(), MAX);
  board.style.setProperty("--s", scale);
  board.classList.toggle("close", scale >= CLOSE);
  const g = gap();
  board.style.margin = `${g.y}px ${g.x}px`;
  scroller.scrollLeft = p.x * scale + g.x - (cx - r.left);
  scroller.scrollTop = p.y * scale + g.y - (cy - r.top);
  $("zoomOut").disabled = scale <= minScale() * 1.001;
  $("zoomIn").disabled = scale >= MAX;
  hover.hidden = true;
  render();
}
function zoomTo(target, cx, cy) {
  stopAnim();
  target = clamp(target, minScale(), MAX);
  const r = scroller.getBoundingClientRect();
  cx ??= r.left + r.width / 2; cy ??= r.top + r.height / 2;
  const focus = point(cx, cy);
  if (calm.matches || document.hidden) return setScale(target, cx, cy, focus);
  const from = scale, t0 = performance.now();
  (function step(now) {
    const t = clamp((now - t0) / 380, 0, 1), e = 1 - (1 - t) ** 3;
    setScale(t === 1 ? target : from * (target / from) ** e, cx, cy, focus);
    if (t < 1) anim = requestAnimationFrame(step); else stopAnim();
  })(t0);
  // zəif cihazda kadrlar gecikərsə, böyütmə yarımçıq qalmasın
  finish = () => { stopAnim(); setScale(target, cx, cy, focus); };
  animEnd = setTimeout(finish, 450);
}
$("zoomIn").onclick = () => sel ? zoomSel(scale * 2) : zoomTo(scale * 2);
$("zoomOut").onclick = () => zoomTo(scale / 2);
function zoomSel(s) { showSel(true); zoomTo(s); }
scroller.addEventListener("wheel", (e) => {
  e.preventDefault(); stopAnim();
  setScale(scale * Math.exp(-clamp(e.deltaY, -60, 60) * (e.ctrlKey ? .01 : .006)), e.clientX, e.clientY);
}, { passive: false });
let pinch = null;
const two = (t) => ({ d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
scroller.addEventListener("touchstart", (e) => { if (e.touches.length === 2) { e.preventDefault(); stopAnim(); drag = null; pinch = { ...two(e.touches), s: scale }; } }, { passive: false });
scroller.addEventListener("touchmove", (e) => {
  if (!pinch || e.touches.length !== 2) return;
  e.preventDefault();
  const n = two(e.touches); setScale(pinch.s * n.d / pinch.d, n.x, n.y);
}, { passive: false });
scroller.addEventListener("touchend", () => { pinch = null; });

/* ── Seçim: həmişə tam pikselə oturur ── */
// Fonda görünən xana: uzaqdan 10 × 10 piksel, yaxından 1 piksel. Çəkiləndə yer bu xanalara oturur.
// Ölçü və ox düymələri isə həmişə 1 piksel dəyişir
const step = () => scale < CLOSE ? 10 : 1;
const snap = (v, max) => { const s = step(); return clamp(Math.round(v / s) * s, 0, Math.floor(max / s) * s); };
const cellOf = (v) => Math.floor(v / step()) * step();
const free = () => !spots.some((s) => hits(sel, s));
function set(x, y, w = sel.w, h = sel.h) {
  w = clamp(w, 1, W); h = clamp(h, 1, H);
  sel = { x: clamp(x, 0, W - w), y: clamp(y, 0, H - h), w, h };
  render();
}
const hasLogo = () => !$("selLogo").hidden;
function clearSel() {
  sel = null;
  $("selLogo").hidden = $("thumb").hidden = true;
  $("fileText").textContent = "Loqonu əlavə et";
  $("file").value = $("pick").value = "";
  render();
}
function render() {
  selEl.hidden = $("bar").hidden = !sel;
  $("start").hidden = Boolean(sel);
  if (!sel) {
    $("hint").textContent = scale < CLOSE ? coarse.matches ? "Loqonu yüklə və ya boş yerə bas." : "Loqonu bura at və ya boş yerə bas."
      : coarse.matches ? "Pikselin üstünə bas. Ölçünü sonra dəyişərsən." : "Bir piksel üçün bas, böyük yer üçün çək. Uzaqlaşmaq üçün çarxı fırlat.";
    return;
  }
  const { x, y, w, h } = sel, ok = free(), size = `${w} × ${h}`;
  place(selEl, x, y, w, h);
  selEl.classList.toggle("bad", !ok);
  selEl.classList.toggle("tiny", Math.min(w, h) * scale < 30);
  selEl.classList.toggle("logo", hasLogo());
  selEl.classList.toggle("low", y * scale < 40);
  selEl.classList.toggle("right", (W - x) * scale < 130);
  selEl.setAttribute("aria-label", `Seçilmiş yer: ${size} piksel, x ${x}, y ${y}${ok ? "" : ", tutulub"}`);
  $("tag").textContent = ok ? size : "Tutulub";
  $("price").textContent = $("barPrice").textContent = cost(w * h);
  $("detail").textContent = `${fmt(w * h)} piksel, yeri x ${x}, y ${y}.` + (small(w * h) ? ` Ən kiçik sifariş ${azn(cfg.minimum / 100)}.` : "");
  $("barSize").textContent = ok ? `x ${x}, y ${y}` : "Bu yer tutulub";
  $("next").disabled = !ok;
  if (document.activeElement !== $("w")) $("w").value = w;
  if (document.activeElement !== $("h")) $("h").value = h;
  document.querySelectorAll(".preset").forEach((b) => b.setAttribute("aria-pressed", w === h && +b.dataset.n === w));
  const e = $("err");
  if (!ok) { e.textContent = "Bu ölçüdə yer başqa loqonun üstünə düşür. Ölçünü kiçilt və ya yerini dəyiş."; e.dataset.kind = "spot"; }
  else if (e.dataset.kind === "spot") { e.textContent = ""; e.dataset.kind = ""; }
}
// Seçim ekrandan çıxanda sahəni arxasınca sürüşdür
function showSel(center) {
  const vw = scroller.clientWidth, vh = scroller.clientHeight, m = Math.min(100, vw / 5);
  const axis = (pos, len, view, cur, end, off) => {
    const a = pos * scale + off, b = (pos + len) * scale + off;
    if (center) return (a + b) / 2 - view / 2;
    if (a < cur + m) return a - m;
    if (b > cur + view - end) return Math.min(a - m, b - view + end);
    return cur;
  };
  scroller.scrollLeft = axis(sel.x, sel.w, vw, scroller.scrollLeft, m, gap().x);
  scroller.scrollTop = axis(sel.y, sel.h, vh, scroller.scrollTop, 170, gap().y);
}
function nudge(dx, dy) {
  set(sel.x + dx, sel.y + dy); showSel();
}
function openOrder() { if (sel && free() && !orderDlg.open) { showForm(true); fail(""); refresh().catch(() => {}); orderDlg.showModal(); } }

const at = (e) => { const p = point(e.clientX, e.clientY); return { ...p, cx: clamp(Math.floor(p.x), 0, W - 1), cy: clamp(Math.floor(p.y), 0, H - 1) }; };

let drag = null, skipClick = false;
board.addEventListener("pointerdown", (e) => {
  skipClick = false;
  if (!e.isPrimary) return;
  finish?.();   // böyütmə bitməmiş toxunulsa, xanalar dəyişməsin
  const p = at(e), touch = e.pointerType !== "mouse";
  // barmaqla və ya siçanın sağ düyməsi ilə sahəni hərəkət etdir
  if (e.button || (touch && !selEl.contains(e.target))) {
    drag = { mode: "pan", cx: e.clientX, cy: e.clientY, l: scroller.scrollLeft, t: scroller.scrollTop };
    return;
  }
  if (e.target === $("handle")) drag = { mode: "size" };
  else if (selEl.contains(e.target)) drag = { mode: "move", dx: p.x - sel.x, dy: p.y - sel.y };
  else if (!e.target.closest(".spot")) drag = { mode: "draw", x: cellOf(p.cx), y: cellOf(p.cy), cx: e.clientX, cy: e.clientY };
  else return;
  hover.hidden = true;
  if (drag.mode !== "draw") { board.setPointerCapture(e.pointerId); skipClick = true; }
});
board.addEventListener("pointermove", (e) => {
  const p = at(e), s = step(), x = cellOf(p.cx), y = cellOf(p.cy);
  if (!drag) {
    hover.hidden = e.pointerType !== "mouse" || Boolean(e.target.closest(".spot, .sel"));
    if (!hover.hidden) place(hover, x, y, s, s);
    return;
  }
  if (drag.mode === "pan") {
    const dx = e.clientX - drag.cx, dy = e.clientY - drag.cy;
    if (!drag.on && Math.hypot(dx, dy) < 6) return;
    if (!drag.on) { drag.on = true; skipClick = true; board.setPointerCapture(e.pointerId); }
    scroller.scrollLeft = drag.l - dx; scroller.scrollTop = drag.t - dy;
  }
  else if (drag.mode === "move") set(snap(p.x - drag.dx, W - sel.w), snap(p.y - drag.dy, H - sel.h));
  else if (drag.mode === "size") set(sel.x, sel.y, clamp(Math.round(p.x) - sel.x, 1, W - sel.x), clamp(Math.round(p.y) - sel.y, 1, H - sel.y));
  else {
    if (!drag.on && Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) < 5) return;
    if (!drag.on) { drag.on = true; board.setPointerCapture(e.pointerId); }
    skipClick = true;
    set(Math.min(p.cx, drag.x), Math.min(p.cy, drag.y), Math.abs(p.cx - drag.x) + 1, Math.abs(p.cy - drag.y) + 1);
  }
});
board.addEventListener("pointerup", () => {
  if (drag?.on && drag.mode === "draw") setTimeout(openOrder, 180);
  drag = null;
});
scroller.addEventListener("contextmenu", (e) => { if (!e.target.closest("a")) e.preventDefault(); });
board.addEventListener("pointercancel", () => { drag = null; });
board.addEventListener("pointerleave", () => { hover.hidden = true; });
board.addEventListener("click", (e) => {
  if (skipClick) { skipClick = false; return; }
  if (e.target.closest("a.spot") || selEl.contains(e.target)) return;
  if (sel && hasLogo()) {   // loqo varsa, basılan xanaya keçir
    const p = at(e);
    return set(snap(p.x - sel.w / 2, W - sel.w), snap(p.y - sel.h / 2, H - sel.h));
  }
  if (scale < CLOSE) return zoomTo(WORK, e.clientX, e.clientY);
  if (e.target.closest(".spot")) return;
  const p = at(e);
  set(p.cx, p.cy, 1, 1);
  setTimeout(openOrder, 180);
});
const DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
document.addEventListener("keydown", (e) => {
  if (!sel || document.querySelector("dialog[open]")) return;
  if (e.key === "Escape") return clearSel();
  if (e.target === selEl && e.key === "Enter") { e.preventDefault(); return openOrder(); }
  const d = DIR[e.key];
  if (!d) return;
  e.preventDefault();
  if (e.shiftKey) { set(sel.x, sel.y, clamp(sel.w + d[0], 1, W - sel.x), clamp(sel.h + d[1], 1, H - sel.y)); showSel(); }
  else nudge(...d);
});
document.querySelectorAll(".nudge button").forEach((b) => {
  const [dx, dy] = b.dataset.d.split(",").map(Number);
  let t;
  const stop = () => clearInterval(t);
  b.addEventListener("click", () => nudge(dx, dy));
  // basıb saxlayanda piksel-piksel davam edir
  b.addEventListener("pointerdown", () => { stop(); const t0 = Date.now(); t = setInterval(() => { if (Date.now() - t0 > 400) nudge(dx, dy); }, 70); });
  ["pointerup", "pointerleave", "pointercancel"].forEach((n) => b.addEventListener(n, stop));
  b.addEventListener("contextmenu", (e) => e.preventDefault());
});
$("clear").onclick = clearSel;
$("next").onclick = openOrder;
$("buy").onclick = () => {
  if (!sel) {
    const r = scroller.getBoundingClientRect();
    let { cx: x, cy: y } = at({ clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 });
    const taken = () => { sel = { x, y, w: 1, h: 1 }; return spots.find((s) => hits(sel, s)); };
    for (let s, i = 0; (s = taken()) && i < W * H; i++) { x = s.x + s.w; if (x >= W) { x = 0; y = (y + 1) % H; } }
  }
  if (scale < CLOSE) setScale(WORK);
  showSel(true); render(); selEl.focus();
};

/* ── Modal ── */
document.querySelectorAll("dialog").forEach((d) => {
  d.addEventListener("click", (e) => { if (e.target === d || e.target.closest("[data-close]")) d.close(); });
});
$("howOpen").onclick = () => $("howDlg").showModal();
orderDlg.addEventListener("close", () => { if (sel) { showSel(); selEl.focus({ preventScroll: true }); } });
[1, 10, 50, 100].forEach((n) => {
  const b = document.createElement("button");
  b.type = "button"; b.className = "preset"; b.dataset.n = n; b.textContent = `${n} × ${n}`;
  b.onclick = () => set(sel.x, sel.y, n, n);
  $("presets").append(b);
});
["w", "h"].forEach((k) => {
  $(k).addEventListener("input", () => { const v = Math.round($(k).value); if (v >= 1) set(sel.x, sel.y, k === "w" ? v : sel.w, k === "h" ? v : sel.h); });
  $(k).addEventListener("blur", () => { if (sel) $(k).value = sel[k]; });
});

// Loqo əvvəlcə yalnız brauzerdə görünür, sifariş göndəriləndə serverə gedir
let logoType = "";
const isImage = (f) => f.type.startsWith("image/");
function preview(f) {
  if (!f) return;
  if (!isImage(f)) return fail("Bu fayl şəkil deyil. PNG, JPG və ya SVG seç.");
  URL.revokeObjectURL($("selLogo").src);
  logoType = f.type;
  $("selLogo").src = $("thumb").src = URL.createObjectURL(f);
  $("selLogo").hidden = $("thumb").hidden = false;
  $("fileText").textContent = "Loqo seçdiyin yerdə görünür";
  fail("");
}
$("file").addEventListener("change", (e) => preview(e.target.files[0]));

/* ── Loqonu sahəyə at ── */
const dropSize = () => scale < CLOSE ? 50 : 10;   // uzun tərəfi, piksel
const inField = (e) => { const r = scroller.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; };
function putLogo(f, cx, cy) {
  if (!f) return;
  if (!isImage(f)) { $("hint").textContent = "Bu fayl şəkil deyil. PNG, JPG və ya SVG seç."; return; }
  const img = new Image(), url = URL.createObjectURL(f), c = point(cx, cy);
  img.onload = () => {
    URL.revokeObjectURL(url);
    const ratio = img.naturalWidth / img.naturalHeight || 1, L = dropSize();
    const side = (v) => Math.max(1, Math.round(v));
    const w = side(ratio >= 1 ? L : L * ratio), h = side(ratio >= 1 ? L / ratio : L);
    set(snap(c.x - w / 2, W - w), snap(c.y - h / 2, H - h), w, h);
    preview(f); render();
    showSel(); selEl.focus({ preventScroll: true });
  };
  img.onerror = () => { URL.revokeObjectURL(url); $("hint").textContent = "Şəkil açılmadı. Başqa fayl seç."; };
  img.src = url;
}
document.addEventListener("dragover", (e) => {
  if (!e.dataTransfer.types.includes("Files")) return;
  e.preventDefault();
  const ok = inField(e) && !document.querySelector("dialog[open]");
  hover.hidden = !ok;
  if (!ok) return;
  const p = point(e.clientX, e.clientY), L = dropSize();
  place(hover, snap(p.x - L / 2, W - L), snap(p.y - L / 2, H - L), L, L);
});
document.addEventListener("dragleave", (e) => { if (!e.relatedTarget) hover.hidden = true; });
document.addEventListener("drop", (e) => {
  if (!e.dataTransfer.types.includes("Files")) return;
  e.preventDefault(); hover.hidden = true;
  if (inField(e) && !document.querySelector("dialog[open]")) putLogo(e.dataTransfer.files[0], e.clientX, e.clientY);
});
$("pick").addEventListener("change", (e) => {
  const r = scroller.getBoundingClientRect();
  putLogo(e.target.files[0], r.left + r.width / 2, r.top + r.height / 2);
});
["dragenter", "dragover"].forEach((t) => $("drop").addEventListener(t, (e) => { e.preventDefault(); $("drop").classList.add("over"); }));
["dragleave", "drop"].forEach((t) => $("drop").addEventListener(t, (e) => { e.preventDefault(); $("drop").classList.remove("over"); if (t === "drop") preview(e.dataTransfer.files[0]); }));

function fail(msg) { $("err").textContent = msg; $("err").dataset.kind = ""; if (!msg) render(); }
const showForm = (on) => { $("order").hidden = !on; $("done").hidden = on; };
const toBlob = (c, type, q) => new Promise((ok) => c.toBlob(ok, type, q));
// Loqo PNG-yə çevrilir (SVG də daxil olmaqla), çox ağır olsa JPG-yə
async function logoData() {
  if (!hasLogo()) return null;
  const img = $("selLogo");
  await img.decode().catch(() => {});
  const iw = img.naturalWidth || 600, ih = img.naturalHeight || 600, max = Math.max(iw, ih);
  const k = /svg/.test(logoType) ? 1200 / max : Math.min(1, 1200 / max);
  const c = document.createElement("canvas"), ctx = c.getContext("2d");
  c.width = Math.max(1, Math.round(iw * k)); c.height = Math.max(1, Math.round(ih * k));
  ctx.drawImage(img, 0, 0, c.width, c.height);
  let b = await toBlob(c, "image/png");
  if (b && b.size > 1.5e6) {
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
    b = await toBlob(c, "image/jpeg", .9);
  }
  if (!b) throw new Error("Loqo oxunmadı. Başqa fayl seç.");
  return new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result.split(",")[1]); r.readAsDataURL(b); });
}
let orderText = "";
$("order").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!sel || $("send").disabled) return;
  if (!free()) return render();
  const ad = $("name").value.trim();
  $("name").setAttribute("aria-invalid", !ad);
  if (!ad) { fail("Biznesin adını yaz."); $("name").focus(); return; }
  if (!$("agree").checked) { fail("Davam etmək üçün şərtlərlə razılaş."); $("agree").focus(); return; }
  fail("");
  $("send").disabled = true; $("send").textContent = "Göndərilir…";
  try {
    const s = await api("/api/sifaris", { ...sel, ad, link: $("link").value, voen: $("voen").value, sertler: true, loqo: await logoData() });
    orderText = [
      `Salam! Saytda yer almaq istəyirəm.`, "",
      `Yer: x ${s.x}, y ${s.y}`,
      `Ölçü: ${s.w} × ${s.h} (${fmt(s.w * s.h)} piksel)`,
      `Məbləğ: ${azn(s.mebleg / 100)}`,
      `Biznes: ${s.ad}`, ...(s.link ? [`Link: ${s.link}`] : []), ...(s.voen ? [`VÖEN: ${s.voen}`] : []), "",
      s.loqo ? `Loqo: ${location.origin}${s.loqo}` : "Loqonu bu söhbətə əlavə edirəm.",
    ].join("\n");
    $("doneT").textContent = "Mesaj hazırdır";
    $("doneText").textContent = `Mesajı WhatsApp-da göndər və loqonu söhbətə əlavə et. ${cfg.satis ? "Ödəniş məlumatını orada yazacağıq." : "Satış hələ açılmayıb, ödəniş üçün sənə yazacağıq."}`;
    $("wa").href = `https://wa.me/${cfg.whatsapp}?text=${encodeURIComponent(orderText)}`;
    $("name").value = $("link").value = $("voen").value = ""; $("agree").checked = false;
    clearSel(); showForm(false); $("doneT").focus();
    refresh().catch(() => {});
  } catch (err) {
    if (err.status === 409) await refresh().catch(() => {});
    if (!sel || free()) fail(err.message);
  } finally { $("send").disabled = false; $("send").textContent = "Mesajı hazırla"; }
});
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText(orderText); $("copy").textContent = "Kopyalandı"; }
  catch { $("copy").textContent = "Kopyalanmadı"; }
  setTimeout(() => { $("copy").textContent = "Mətni kopyala"; }, 2000);
};
$("agree").addEventListener("change", () => { if ($("agree").checked && $("err").dataset.kind !== "spot") fail(""); });
$("name").addEventListener("input", () => { if ($("name").value.trim()) { $("name").removeAttribute("aria-invalid"); if ($("err").dataset.kind !== "spot") fail(""); } });

let whole = true;
addEventListener("resize", () => { whole = $("zoomOut").disabled; setScale(whole ? 0 : scale); });
scale = minScale();
setScale(scale);
scroller.scrollTo(0, 0);
refresh().catch((e) => { $("note").textContent = e.message; });
