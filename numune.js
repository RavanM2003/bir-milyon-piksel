// Demo loqolar (.env faylında DEMO=1). Adlar uydurmadır. Yer tutmurlar: həmin yeri almaq olur.
"use strict";
window.numuneYerler = (W, H) => {
  let s = 20261222;
  const r = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (a) => a[Math.floor(r() * a.length)];
  const A = ["Nar", "Zefir", "Lalə", "Xəzri", "Turac", "Çinar", "Səba", "Mirvari", "Günəş", "Badam", "Ceyran", "Tufan", "Kəhrəba", "Pərvanə", "Zirvə", "Bulaq"];
  const B = ["Kafe", "Studio", "Market", "Tur", "Optika", "Kitab", "Servis", "Dizayn", "Moda", "Tex", "Mebel", "Çap"];
  const C = [["#d9402b", "#fff4e6"], ["#0f7b6c", "#f3fff9"], ["#f2b01e", "#2a1c05"], ["#1d4ed8", "#eef4ff"], ["#111827", "#ffd166"], ["#ffffff", "#c2185b"], ["#ffffff", "#0b7a3b"], ["#e85d9e", "#fff"], ["#2fb5c9", "#06262b"], ["#ffffff", "#d9402b"], ["#7a3e12", "#ffe3c2"], ["#93c01f", "#16240a"]];
  const mark = [
    (c) => `<circle cx="50" cy="42" r="26" fill="${c}"/><circle cx="60" cy="36" r="20" fill="BG"/>`,
    (c) => `<path d="M50 12 78 66H22z" fill="${c}"/>`,
    (c) => `<path d="M24 18h22v22H24zM54 18h22v22H54zM24 48h22v22H24z" fill="${c}"/><circle cx="65" cy="59" r="11" fill="${c}"/>`,
    (c) => `<path d="M50 14c18 18 24 28 24 36a24 24 0 0 1-48 0c0-8 6-18 24-36z" fill="${c}"/>`,
    (c) => `<path d="M20 58q15-40 30-12t30-20v14Q66 72 50 58T20 70z" fill="${c}"/>`,
    (c) => `<circle cx="50" cy="42" r="28" fill="none" stroke="${c}" stroke-width="10"/><circle cx="50" cy="42" r="8" fill="${c}"/>`,
  ];
  const out = [];
  const hit = (a) => out.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
  const add = (w, h) => {
    for (let i = 0; i < 80; i++) {
      const a = { x: Math.floor(r() * (W - w) / 10) * 10, y: Math.floor(r() * (H - h) / 10) * 10, w, h };
      if (hit(a)) continue;
      const [bg, fg] = pick(C), ad = `${pick(A)} ${pick(B)}`, wide = w / h > 1.5, vw = wide ? 100 * w / h : 100, vh = wide ? 100 : 100 * h / w;
      const f = `font-family="Arial,sans-serif" font-weight="700" fill="${fg}"`, m = pick(mark)(fg).replace("BG", bg);
      const body = wide ? `<g transform="translate(4 8)">${m}</g><text x="98" y="62" font-size="${Math.min(38, (vw - 108) / ad.length * 1.75)}" ${f}>${ad}</text>`
        : `<g transform="translate(0 ${(vh - 100) / 2})">${m}<text x="50" y="91" text-anchor="middle" font-size="${Math.min(17, 150 / ad.length)}" ${f}>${ad}</text></g>`;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(vw * 4)}" height="${Math.round(vh * 4)}" viewBox="0 0 ${vw} ${vh}"><rect width="100%" height="100%" fill="${bg}"/>${body}</svg>`;
      out.push({ id: out.length + 1, ...a, ad: `${ad} (nümunə)`, link: "", loqo: "data:image/svg+xml," + encodeURIComponent(svg) });
      return;
    }
  };
  [[180, 180], [150, 150], [240, 80], [120, 160]].forEach((q) => add(...q));
  for (let i = 0; i < 14; i++) add(100, 100);
  for (let i = 0; i < 12; i++) add(120, 50);
  for (let i = 0; i < 45; i++) add(50, 50);
  for (let i = 0; i < 70; i++) { const n = pick([20, 30, 40]); add(n, n); }
  for (let i = 0; i < 60; i++) add(10, 10);
  return out;
};
