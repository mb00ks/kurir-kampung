// Lagu latar Kurir Kampung. Not ditulis di bawah ini lalu disintesis di browser, jadi tidak ada berkas audio.
// "menu": santai ala keroncong. "main": ceria ala dangdut koplo.
(() => {
 const pabrik = () => {
  const SR = 22050, NADA = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = s => 12 * (+s.slice(-1) + 1) + NADA[s[0]] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);
  const AKOR = { F: 'F3 A3 C4 F4', Dm: 'D3 A3 D4 F4', Bb: 'Bb2 F3 Bb3 D4', C: 'C3 G3 C4 E4', Gm: 'G2 G3 Bb3 D4', Am: 'A2 A3 C4 E4', C7: 'C3 G3 Bb3 E4', G: 'G2 G3 B3 D4', E: 'E2 G#3 B3 D4' };
  const akor = n => AKOR[n].split(' ').map(midi);

  // Satu baris = satu birama 8 ketukan kecil. "C5.3" = nada C5 sepanjang 3, "-" = diam.
  const LAGU = {
    menu: { bpm: 96, ayun: .12,
      akor: 'F Dm Bb C F Dm Gm/C F Bb C Am Dm Gm C F C7',
      melodi: `C5.3 A4.1 C5.2 D5.2 | F5.3 D5.1 A4.4 | D5.3 Bb4.1 D5.2 F5.2 | G5.3 E5.1 C5.4 | C5.3 A4.1 C5.2 F5.2 | A5.3 F5.1 D5.4 | D5.2 Bb4.2 E5.2 C5.2 | F5.6 -.2 |
        D5.2 F5.2 D5.3 C5.1 | E5.2 G5.2 E5.4 | C5.2 E5.2 A5.3 G5.1 | F5.3 E5.1 D5.4 | Bb4.2 D5.2 G5.3 F5.1 | E5.3 D5.1 C5.4 | A4.2 C5.2 F5.2 A5.2 | G5.3 E5.1 C5.2 -.2` },
    main: { bpm: 134, ayun: 0,
      akor: 'Am Am F G Am Dm E Am F G C Am Dm G C E Am G F E Am G F E',
      melodi: `E5.1 E5.1 D5.1 C5.1 A4.2 C5.2 | D5.1 C5.1 D5.1 E5.1 C5.2 A4.2 | C5.1 C5.1 D5.1 C5.1 A4.2 F5.2 | D5.3 B4.1 G4.2 B4.2 | E5.1 E5.1 D5.1 C5.1 A4.2 E5.2 | F5.1 E5.1 D5.1 F5.1 A5.2 F5.2 | E5.1 F5.1 E5.1 D5.1 B4.2 G#4.2 | A4.4 -.4 |
        A5.2 G5.1 F5.1 C5.2 F5.2 | G5.2 F5.1 D5.1 B4.2 D5.2 | E5.2 D5.1 C5.1 G4.2 C5.2 | E5.3 D5.1 C5.2 A4.2 | D5.1 E5.1 F5.2 A5.2 F5.2 | G5.1 F5.1 D5.2 B4.2 D5.2 | E5.2 G5.2 E5.1 D5.1 C5.2 | B4.1 C5.1 D5.1 E5.1 G#5.2 E5.2 |
        A5.2 -.1 A5.1 G5.1 E5.1 C5.2 | G5.2 -.1 G5.1 D5.1 B4.1 G4.2 | F5.2 -.1 F5.1 E5.1 C5.1 A4.2 | E5.2 -.1 G#4.1 B4.1 D5.1 E5.2 | A5.2 -.1 A5.1 G5.1 E5.1 C5.2 | G5.2 -.1 G5.1 D5.1 B4.1 G4.2 | F5.1 E5.1 F5.1 A5.1 F5.2 C5.2 | E5.1 D5.1 B4.1 G#4.1 B4.2 E5.2` },
  };

  // ---------- Alat musik ----------
  let benih = 7; const acak = () => (benih = benih * 16807 % 2147483647) / 1073741823.5 - 1;
  const hz = m => 440 * 2 ** ((m - 69) / 12), buat = (det, f) => { const a = new Float32Array(det * SR | 0), n = a.length; for (let i = 0; i < n; i++) a[i] = f(i / SR, i) * Math.min(1, (n - i) / 300); return a; };
  const { sin, exp, PI } = Math;
  const ALAT = {
    petik(m, len, redup = .996) {   // dawai ukulele dan gitar (Karplus-Strong)
      const L = SR / hz(m) - .5, N = L | 0, fr = L - N, d = new Float32Array(N + 2); let h = 0; for (let i = 0; i < d.length; i++) d[i] = h += (acak() - h) * .55;
      const n = d.length; let w = 0, lalu = 0; const baca = k => d[(w - k + n * 2) % n];
      return buat(len, () => { const x = baca(N) * (1 - fr) + baca(N + 1) * fr, y = (x + lalu) * .5 * redup; lalu = x; d[w] = y; w = (w + 1) % n; return x; });
    },
    suling(m, len) { const f = hz(m); let fase = 0, b = 0; return buat(len + .12, t => { fase += 2 * PI * f * (1 + .006 * sin(2 * PI * 5.3 * t) * Math.min(1, t / .35) - .02 * exp(-t * 40)) / SR; b += (acak() - b) * .3; const e = Math.min(1, t / .045) * (t > len ? exp(-(t - len) * 28) : 1); return e * (sin(fase) + .22 * sin(2 * fase) + .07 * sin(3 * fase) + b * .07) * .7; }); },
    kayu(m, len) { const w = 2 * PI * hz(m); return buat(Math.max(.5, len), t => Math.min(1, t / .002) * (sin(w * t) * exp(-t * 6.5) + .35 * sin(w * 3.93 * t) * exp(-t * 22) + .12 * sin(w * 9.2 * t) * exp(-t * 60))); },
    bas(m, len) { const w = 2 * PI * hz(m); return buat(len, t => Math.min(1, t / .006) * exp(-t * 2.6) * (sin(w * t) + .4 * sin(2 * w * t) * exp(-t * 5) + .16 * sin(3 * w * t) * exp(-t * 8))); },
    dut() { let p = 0; return buat(.34, t => { p += 2 * PI * (78 + 75 * exp(-t * 17)) / SR; return sin(p) * exp(-t * 9); }); },
    dang() { let p = 0; return buat(.26, t => { p += 2 * PI * (150 + 95 * (1 - exp(-t * 22))) / SR; return sin(p) * exp(-t * 14) * Math.min(1, t / .003); }); },
    tak() { let b = 0; return buat(.09, t => { const n = acak(); b += (n - b) * .5; return ((n - b) * .8 + sin(2 * PI * 760 * t) * .6) * exp(-t * 60); }); },
    kocok() { let b = 0; return buat(.07, t => { const n = acak(); b += (n - b) * .6; return (n - b) * exp(-t * 55) * Math.min(1, t / .008); }); },
  };

  const siapkan = nama => {
    const L = LAGU[nama], d8 = 30 / L.bpm, bar = L.akor.split(' '), n = Math.round(bar.length * 8 * d8 * SR), kiri = new Float32Array(n), kanan = new Float32Array(n), simpan = {}, antre = [];
    const main = (alat, m, ketuk, len, vol, pan = 0, x) => antre.push(() => {
      const k = [alat, m, len, x].join(), s = simpan[k] ||= ALAT[alat](m, len, x), at = Math.round((ketuk + (ketuk % 2 === 1 ? L.ayun : 0)) * d8 * SR), l = vol * Math.min(1, 1 - pan), r = vol * Math.min(1, 1 + pan);
      for (let i = 0, j = at % n; i < s.length; i++) { kiri[j] += s[i] * l; kanan[j] += s[i] * r; if (++j === n) j = 0; }   // ekor nada melingkar ke awal supaya ulangannya mulus
    });
    const santai = nama === 'menu';
    bar.forEach((b, i) => { const q = i * 8, [a1, a2 = a1] = b.split('/').map(akor);
      if (santai) {
        [0, 2, 1, 3, 2, 1, 3, 2].forEach((k, e) => main('petik', (e < 4 ? a1 : a2)[k] + (k ? 12 : 0), q + e, 1.1, e % 2 ? .3 : .22, -.35));
        for (const e of [2, 6]) (e < 4 ? a1 : a2).slice(1).forEach((m, k) => main('petik', m + 12, q + e + k * .06, .5, .15, .4, .985));
        main('bas', a1[0] - 12 < 34 ? a1[0] : a1[0] - 12, q, d8 * 3.4, .5); main('bas', a2 === a1 ? (a1[0] - 12 < 34 ? a1[0] : a1[0] - 12) + 7 : a2[0] - 12 < 34 ? a2[0] : a2[0] - 12, q + 4, d8 * 3.4, .42);
        for (let e = 0; e < 8; e++) main('kocok', 0, q + e, 0, e % 2 ? .1 : .05, .25); main('dang', 0, q + 6, 0, .1, -.1);
      } else {
        const r = a1[0] - (a1[0] > 45 ? 12 : 0), jeda = i % 8 === 7;
        for (const [e, m, v] of [[0, 0, .55], [3, 0, .42], [4, 7, .5], [6, 12, .4], [7, 7, .34]]) main('bas', r + m, q + e, d8 * 1.6, v);
        for (const e of [1, 3, 5, 7]) a1.slice(1).forEach((m, k) => main('petik', m + 12, q + e + k * .04, .22, .19, .4, .97));
        for (const [e, v] of [[0, .6], [3, .4], [4, .5], [6.5, .35]]) main('dut', 0, q + e, 0, v);
        for (const [e, v] of [[1, .22], [2, .34], [2.5, .2], [5, .24], [6, .36], [7, .3], [7.5, .24]]) main('dang', 0, q + e, 0, v, -.25);
        for (const e of [2, 6, ...(jeda ? [4.5, 5, 5.5, 6.5, 7, 7.5] : [])]) main('tak', 0, q + e, 0, .3, .15);
        for (let e = 0; e < 8; e++) main('kocok', 0, q + e + .5, 0, .12, .3);
      } });
    let q = 0; L.melodi.split('|').forEach((b, i) => { const awal = q; for (const s of b.trim().split(/\s+/)) { const [nd, l] = s.split('.'), len = +l; if (nd !== '-') { const m = midi(nd);
      if (santai) main('suling', m, q, len * d8 * .94, .34, .1);
      else { main('kayu', m, q, .5, .42, -.1); if (i >= 8) main('suling', m, q, len * d8 * .85, i < 16 ? .24 : .17, .2); } } q += len; } if (q - awal !== 8) throw Error(`${nama} birama ${i + 1}: ${q - awal} ketukan`); });
    if (q !== bar.length * 8) throw Error(`${nama}: jumlah birama tidak cocok`);
    const beres = () => { let p = 0; for (let i = 0; i < n; i++) p = Math.max(p, Math.abs(kiri[i]), Math.abs(kanan[i])); for (let i = 0; i < n; i++) { kiri[i] *= .9 / p; kanan[i] *= .9 / p; } return { kiri, kanan, SR }; };
    return { antre, beres };
  };
  return { nama: Object.keys(LAGU), buat: nama => { const { antre, beres } = siapkan(nama); for (const f of antre) f(); return beres(); } };
 };
 const { nama, buat } = pabrik();
 // Dibuat di Web Worker supaya game tidak tersendat. Kalau browser menolak, dibuat langsung di halaman.
 const olah = n => new Promise(ok => {
   const langsung = () => ok(buat(n));
   try {
     const url = URL.createObjectURL(new Blob([`const p = (${pabrik})(); onmessage = e => { const h = p.buat(e.data); postMessage(h, [h.kiri.buffer, h.kanan.buffer]); };`], { type: 'text/javascript' })), w = new Worker(url);
     const tutup = () => { w.terminate(); URL.revokeObjectURL(url); };
     w.onmessage = e => { tutup(); ok(e.data); }; w.onerror = e => { e.preventDefault(); tutup(); langsung(); }; w.postMessage(n);
   } catch { langsung(); }
 });
 globalThis.KK_MUSIK = { nama, olah };
})();
