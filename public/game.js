{
const $ = id => document.getElementById(id);
const boot = () => {
  if (!window.THREE) { $('bS').textContent = 'Gagal memuat, coba muat ulang'; return; }
  let renderer;
  // Tingkat grafik: 0 halus, 1 sedang, 2 ringan. Pilihan 'auto' menurunkan sendiri kalau gambar tersendat, lalu diingat 7 hari.
  let grafik = 'auto', tingkat = 0, mentok = false;
  try { grafik = { halus: 'halus', ringan: 'ringan' }[localStorage.getItem('kk-grafik')] || 'auto'; const [n, sampai, m] = (localStorage.getItem('kk-grafik-auto') || '').split(':').map(Number); if (sampai > Date.now()) { tingkat = Math.max(0, Math.min(2, n | 0)); mentok = !!m; } } catch {}
  if (grafik !== 'auto') tingkat = grafik === 'ringan' ? 2 : 0;
  try { renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: tingkat < 2 }); }
  catch { $('bS').textContent = 'Perangkat ini tidak mendukung WebGL'; return; }

  // ---------- Pengaturan yang enak diutak-atik ----------
  const CFG = { startTime: 40, maxTime: 90, topSpeed: 19, accel: 13, brake: 30, chickens: 28, carts: 6, bikes: 5, bumpLimit: 9 };
  const P = 30, N = 6, ROAD = 7, SIZE = P * N, INNER = (P - ROAD) / 2;   // jarak jalan, jumlah blok, lebar jalan

  const BONUS = { hujan: .3, malam: .2 };   // tambahan bayaran
  const NELAYAN = { harga: 150000, bonus: .25 };   // kampung kedua: harga buka dan tambahan bayaran
  // Combo: [paket mulus berturut-turut, pengali bayaran]. Paket masih mulus selama lecetnya di bawah BATAS_LECET.
  const KOMBO = [[4, 2], [2, 1.5]], BATAS_LECET = 5, kali = n => KOMBO.find(k => n >= k[0])?.[1] || 1, teksKali = n => '×' + String(kali(n)).replace('.', ',');
  // Pesanan khusus: peluang muncul setelah antaran pertama, dan sifat tiap jenis.
  // bayar = tambahan bayaran, guncang = pengali kerusakan, polisi = batas aman polisi tidur, cair = kondisi hilang per detik, belok/tarik = pengali kendali
  const PELUANG = .6, PELANGGAN = {
    buru: { siapa: laut => laut ? 'Juragan Kapal' : 'Bu RT', info: 'Tidak sabaran', tip: 8000, ambil: laut => `${laut ? 'Juragan Kapal' : 'Bu RT'} tidak sabar, ngebut!` },
    kue: { barang: 'kue ulang tahun', info: 'Jangan terguncang', bayar: .6, guncang: 1.8, polisi: 6, ambil: () => 'Kue ulang tahun, pelan di polisi tidur!' },
    es: { barang: 'es balok', info: 'Mencair, cepat antar', bayar: .5, cair: 1, ambil: () => 'Es balok mulai mencair!' },
    galon: { barang: 'galon air', info: 'Berat, susah belok', bayar: .5, belok: .7, tarik: .65, waktu: 1.2, ambil: () => 'Galon berat, belok lebih awal!' } };
  // Upgrade bengkel: harga per tingkat dan penjelasan. Efeknya dipakai di drive(), hurt(), dan horn()
  const PRICES = [40000, 90000, 180000];
  const UPS = [
    { id: 'mesin', name: 'Mesin', info: 'Lebih kencang dan responsif' },
    { id: 'rem', name: 'Rem dan ban', info: 'Berhenti lebih pendek, belok lebih tajam' },
    { id: 'boks', name: 'Boks empuk', info: 'Paket lebih tahan guncangan' },
    { id: 'klakson', name: 'Klakson', info: 'Mengusir ayam dari lebih jauh' }];

  // ---------- Alat bantu ----------
  let seed = 17;
  const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = a => a[Math.random() * a.length | 0], pickS = a => a[rnd() * a.length | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = { get(k = 'kk-best') { try { return +localStorage.getItem(k) || 0; } catch { return 0; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

  // Tabungan dan upgrade disimpan di browser pemain. Rekor lama dijadikan modal awal.
  const garage = { uang: store.get(), mesin: 0, rem: 0, boks: 0, klakson: 0, nelayan: 0 };
  try { const g = JSON.parse(localStorage.getItem('kk-garage')) || {}; for (const k in garage) if (Number.isFinite(g[k])) garage[k] = k === 'uang' ? Math.max(0, g[k]) : clamp(Math.floor(g[k]), 0, PRICES.length); } catch {}
  const saveGarage = () => { try { localStorage.setItem('kk-garage', JSON.stringify(garage)); } catch {} };

  // Kampung yang dimainkan. Pindah kampung memuat ulang halaman, karena seluruh dunia dibangun sekali di awal.
  let pilih = ''; try { pilih = localStorage.getItem('kk-desa'); } catch {}
  const laut = pilih === 'nelayan' && garage.nelayan > 0, REKOR = laut ? 'kk-best-nelayan' : 'kk-best', DESA = laut ? 'Kampung Nelayan' : 'Kampung Sawah';
  // Kampung Nelayan: kanal di baris blok ketiga, jembatan hanya di jalan 1, 3, dan 5, dermaga di ujung selatan jalan 1 dan 4
  const JEMBATAN = [1, 3, 5].map(i => i * P), DERMAGA = [1, 4].map(i => i * P), KZ0 = 2 * P + ROAD / 2, KZ1 = 3 * P - ROAD / 2, TEPI = SIZE + ROAD / 2, UJUNG = SIZE + 30;
  const diAir = (x, z) => laut && (z > KZ0 && z < KZ1 ? !JEMBATAN.some(b => Math.abs(x - b) < 3.7) : z > TEPI + 12.8 && !DERMAGA.some(d => z < UJUNG && Math.abs(x - d) < (z > UJUNG - 12 ? 6.4 : 2.8)));   // ujung dermaga lebar, cukup untuk berputar
  const seberang = z => z > 2.5 * P;

  const sky = { hujan: false, malam: false };
  try { Object.assign(sky, JSON.parse(localStorage.getItem('kk-sky')) || {}); } catch {}
  const bonus = () => 1 + (laut ? NELAYAN.bonus : 0) + (sky.hujan ? BONUS.hujan : 0) + (sky.malam ? BONUS.malam : 0);

  // ---------- Misi harian ----------
  // Satu misi dari tiap kelompok (mudah, sedang, sulit), dipilih dari tanggal lokal, jadi semua pemain dapat misi yang sama.
  // ev: kejadian yang dihitung. best: true berarti dicatat nilai terbaik dalam satu kali main, bukan dijumlahkan seharian.
  const MISI = [
    [{ ev: 'antar', goal: 5, text: 'Antar 5 paket hari ini' }, { ev: 'usir', goal: 8, text: 'Usir 8 ayam dengan klakson' }, { ev: 'mulus', goal: 2, text: 'Antar 2 paket dengan tip mulus' }],
    [{ ev: 'hujan', goal: 3, text: 'Antar 3 paket saat hujan' }, { ev: 'malam', goal: 3, text: 'Antar 3 paket saat malam' }, { ev: 'uang', goal: 50000, best: true, text: 'Dapat Rp50.000 dalam satu kali main' }, { ev: 'ciprat', goal: 6, text: 'Lindas 6 genangan saat hujan' }],
    [{ ev: 'bersih', goal: 5, best: true, text: 'Antar 5 paket sekali main tanpa menyenggol ayam' }, { ev: 'runtun', goal: 3, best: true, text: 'Antar 3 paket mulus berturut-turut' }, { ev: 'badai', goal: 3, text: 'Antar 3 paket saat hujan dan malam' }]];
  const HADIAH = [15000, 25000, 40000], HADIAH_SEMUA = 20000;
  const dayNo = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
  const daily = { day: 0, p: [0, 0, 0] }; let misi = [], pesan = [];
  try { const g = JSON.parse(localStorage.getItem('kk-misi')); if (g && Array.isArray(g.p) && Number.isFinite(g.day)) { daily.day = g.day; daily.p = [0, 1, 2].map(k => Math.max(0, +g.p[k] || 0)); } } catch {}
  const saveMisi = () => { try { localStorage.setItem('kk-misi', JSON.stringify(daily)); } catch {} };
  const today = () => { const d = dayNo(); if (daily.day !== d) { daily.day = d; daily.p = [0, 0, 0]; saveMisi(); } misi = MISI.map((g, k) => ({ ...g[d % g.length], pay: HADIAH[k] })); };
  const beres = k => daily.p[k] >= misi[k].goal, jumlahBeres = () => misi.filter((_, k) => beres(k)).length;
  const track = (ev, n) => misi.forEach((m, k) => { if (m.ev !== ev || beres(k)) return;
    daily.p[k] = Math.min(m.goal, m.best ? Math.max(daily.p[k], n) : daily.p[k] + n);
    if (beres(k)) { garage.uang += m.pay; pesan.push(`Misi selesai! +${rp(m.pay)}`); S.won = (S.won || 0) + m.pay;
      if (jumlahBeres() === misi.length) { garage.uang += HADIAH_SEMUA; S.won += HADIAH_SEMUA; pesan.push(`Semua misi beres! Bonus ${rp(HADIAH_SEMUA)}`); } saveGarage(); }
    saveMisi(); });
  const misiHtml = () => misi.map((m, k) => { const v = daily.p[k], f = x => m.goal >= 1000 ? rp(x) : x; return `<li class="${beres(k) ? 'ok' : ''}"><div><b>${m.text}</b><span>${beres(k) ? 'Selesai' : `${f(v)} dari ${f(m.goal)}${m.best && v ? ', terbaik hari ini' : ''}`}</span><em><i style="width:${v / m.goal * 100}%"></i></em></div><strong>${rp(m.pay)}</strong></li>`; }).join('');
  today();

  // Kumpulkan banyak bentuk berwarna menjadi satu mesh, supaya ringan di HP
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  class Build {
    constructor() { this.dy = 0; this.p = []; this.n = []; this.c = []; }
    add(g, color, x, y, z, ry = 0, rx = 0, rz = 0) {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y + this.dy, z);
      g = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m);
      const c = new THREE.Color(color), p = g.attributes.position.array, n = g.attributes.normal.array;
      for (let i = 0; i < p.length; i++) { this.p.push(p[i]); this.n.push(n[i]); }
      for (let i = 0; i < p.length; i += 3) this.c.push(c.r, c.g, c.b);
      return this;
    }
    box(x, y, z, w, h, d, color, ry = 0) { return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, ry); }
    cyl(x, y, z, r1, r2, h, color, seg = 8, rx = 0, rz = 0, ry = 0) { return this.add(new THREE.CylinderGeometry(r1, r2, h, seg), color, x, y, z, ry, rx, rz); }
    ball(x, y, z, r, color, sy = 1) { return this.add(new THREE.SphereGeometry(r, 10, 7).scale(1, sy, 1), color, x, y, z); }
    mesh(shadow = true) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
      const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; return m;
    }
    // Benda besar dipotong per petak, supaya yang di luar pandangan tidak ikut digambar
    petak(sisi = 60) {
      const isi = new Map(), grup = new THREE.Group(), { p, n, c } = this;
      for (let i = 0; i < p.length; i += 9) { const k = Math.floor((p[i] + p[i + 3] + p[i + 6]) / 3 / sisi) + ',' + Math.floor((p[i + 2] + p[i + 5] + p[i + 8]) / 3 / sisi); let b = isi.get(k); if (!b) isi.set(k, b = new Build()); for (let j = i; j < i + 9; j++) { b.p.push(p[j]); b.n.push(n[j]); b.c.push(c[j]); } }
      for (const b of isi.values()) grup.add(b.mesh()); return grup;
    }
  }
  const prism = (w, h, d) => {   // atap pelana, bubungan searah x
    const a = [-w/2,0,-d/2], b = [w/2,0,-d/2], c = [w/2,0,d/2], e = [-w/2,0,d/2], r = [-w/2,h,0], s = [w/2,h,0];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([e,c,s, e,s,r, b,a,r, b,r,s, a,e,r, c,b,s, a,b,c, a,c,e].flat(), 3));
    g.computeVertexNormals(); return g;
  };

  // ---------- Panggung ----------
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .3, 700);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const skyTex = stops => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
    stops.forEach((k, i) => g.addColorStop(i * .5, k)); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const LOOK = {   // langit, kabut [warna, dekat, jauh], cahaya langit, cahaya matahari atau bulan, rona benda
    cerah: { sky: skyTex(['#2f9fd0', '#a5e0ea', '#ffe9b8']), fog: ['#c9e9e4', 90, 480], hemi: ['#d9f3ff', '#a98f5a', 1.7], sun: ['#ffe2ae', 2.9], tint: '#ffffff' },
    hujan: { sky: skyTex(['#5f7681', '#93a8ad', '#b9c6c4']), fog: ['#a3b5b7', 25, 230], hemi: ['#d5e4ea', '#7d8274', 2], sun: ['#dfeaf0', .7], tint: '#c3ced2' },
    malam: { sky: skyTex(['#0b1238', '#24336b', '#5a4a80']), fog: ['#2b3466', 40, 330], hemi: ['#7f93dc', '#33304f', .95], sun: ['#a9bcff', .75], tint: '#ffffff' },
    malamhujan: { sky: skyTex(['#0d1630', '#1f2d4c', '#34405c']), fog: ['#25314c', 15, 170], hemi: ['#7f93c4', '#2b2f42', 1], sun: ['#9fb2e0', .25], tint: '#c3ced2' } };
  scene.fog = new THREE.Fog('#c9e9e4', 90, 480);
  const hemi = new THREE.HemisphereLight('#d9f3ff', '#a98f5a', 1.7); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffe2ae', 2.9); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 160 });
  scene.add(sun, sun.target);
  // Tanpa bayangan matahari, motor tetap diberi bayangan bulat sederhana supaya tidak tampak melayang
  const alas = new THREE.Mesh(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(.36, 1, 1.1), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .26, depthWrite: false })); alas.position.y = .06; scene.add(alas);
  const pasangGrafik = () => { renderer.setPixelRatio(Math.min(devicePixelRatio, [1.75, 1.25, 1][tingkat])); sun.castShadow = tingkat < 2; alas.visible = tingkat === 2;
    const m = tingkat ? 1024 : 2048; if (sun.shadow.mapSize.x !== m) { sun.shadow.mapSize.set(m, m); sun.shadow.map?.dispose(); sun.shadow.map = null; } };
  pasangGrafik();
  // Pengawas kelancaran. Kalau tingkat ringan pun tidak menolong (misalnya HP dibatasi mode hemat baterai), gambar dikembalikan ke halus.
  const awas = { tunda: mentok ? Infinity : 3, detik: 0, n: 0, awal: 0 };
  const awasi = ms => { if (grafik !== 'auto' || document.hidden || ms > 1000) return; const s = ms / 1000; if (awas.tunda > 0) { awas.tunda -= s; return; }
    awas.detik += s; awas.n++; if (awas.detik < 2.5) return; const fps = awas.n / awas.detik; awas.detik = awas.n = 0;
    const ubah = (t, m = '') => { tingkat = t; pasangGrafik(); size(); awas.tunda = 1.5; try { localStorage.setItem('kk-grafik-auto', `${t}:${Date.now() + 6048e5}${m}`); } catch {} };
    if (awas.awal && tingkat === 2) { if (fps >= 28 && fps < awas.awal * 1.1) { ubah(0, ':1'); awas.tunda = Infinity; } awas.awal = 0; return; }
    if (fps < 42 && tingkat < 2) { awas.awal ||= fps; ubah(tingkat + 1); } };

  // ---------- Membangun kampung ----------
  const lit = [], lamps = [];   // jendela menyala dan titik lampu jalan
  const W = new Build(), solids = [], homes = [], warungs = [], paddies = [], bumps = [];
  const solid = (x, z, w, d) => solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 });
  const WALLS = laut ? ['#eef3ee', '#6fbfd6', '#f4b183', '#ec8272', '#94cfb0', '#f8dd8f', '#b9a3d6'] : ['#f7c948', '#5cc4b8', '#f28f79', '#f4ede0', '#8cc7e8', '#b5d56a', '#f3a6b8'], ROOFS = laut ? ['#3d8296', '#4f7480', '#a9553a', '#2d6673', '#7d8d8d'] : ['#b8492c', '#a53d26', '#c65a35', '#8f3a2a'];
  const TANAH = laut ? '#c3b36c' : '#7dae48', JALAN = laut ? '#a59d8c' : '#7d8288';
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: TANAH }));
  ground.position.set(SIZE / 2, -.05, SIZE / 2); ground.receiveShadow = true; scene.add(ground);

  for (let i = 0; i <= N; i++) {
    if (laut && !JEMBATAN.includes(i * P)) W.box(i * P, -.1, P, ROAD, .14, 2 * P + ROAD, JALAN).box(i * P, -.1, 4.5 * P, ROAD, .14, 3 * P + ROAD, JALAN);
    else W.box(i * P, -.1, SIZE / 2, ROAD, .14, SIZE + ROAD, JALAN);
    W.box(SIZE / 2, -.1, i * P, SIZE + ROAD, .14, ROAD, JALAN);
    for (let k = 0; k < N; k++) for (let q = 0; q < 4; q++) {
      const s = k * P + 7 + q * 5.4;
      if (!diAir(i * P, s)) W.box(i * P, .04, s, .16, .015, 2, '#e8e6da');
      W.box(s, .04, i * P, 2, .015, .16, '#e8e6da');
    }
  }
  const palm = (x, z, h = 7 + rnd() * 3, col = true) => {
    const l = (rnd() - .5) * .16;
    W.cyl(x, h / 2, z, .16, .28, h, '#94704a', 6, 0, l);
    const tx = x - Math.sin(l) * h / 2, a0 = rnd() * 6;
    for (let k = 0; k < 7; k++) { const a = a0 + k * .9;
      W.add(new THREE.ConeGeometry(.55, 3.6, 4).scale(1, 1, .22).rotateX(Math.PI / 2 + .42).translate(0, -.45, 1.6), k % 2 ? '#3f8f3a' : '#57a83f', tx, h, z, a); }
    W.ball(tx + .3, h - .35, z, .24, '#8a6a2a').ball(tx - .25, h - .4, z + .2, .24, '#7b9a35');
    if (col) solid(x, z, .5, .5);
  };
  const tree = (x, z, r = 1.5) => { W.cyl(x, 1.1, z, .18, .26, 2.2, '#7a5636', 6).ball(x, 3, z, r, '#4a9a3c').ball(x + r * .5, 3.7, z + .3, r * .7, '#6cb548'); solid(x, z, .5, .5); };
  const sign = (text, x, y, z, w, h, ry, bg, fg) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d');
    const draw = () => { g.fillStyle = bg; g.fillRect(0, 0, 512, c.height); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      let s = c.height * .62; do g.font = `${s -= 2}px "Lilita One", sans-serif`; while (g.measureText(text).width > 480); g.fillText(text, 256, c.height * .54); };
    draw(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    document.fonts?.load('40px "Lilita One"').then(() => { draw(); t.needsUpdate = true; }).catch(() => {});
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
  };

  const house = (x, z, s, shop) => {     // s: 1 atau -1, arah muka rumah pada sumbu z
    const w = 7 + rnd() * .7, d = 6.4, h = 3 + rnd() * .5, wall = shop ? '#fff3d6' : pickS(WALLS), roof = pickS(ROOFS), f = z + s * d / 2;
    if (laut && !shop) {
      for (const a of [-w / 2, 0, w / 2]) for (const b of [-d / 2 - .4, 0, d / 2 + .4]) W.box(x + a, .1, z + b, .24, .8, .24, '#6e4a30');
      for (let k = 0; k < 3; k++) W.box(x, .1, f + s * (1.05 + k * .22), 1.3, .62 - k * .2, .22, '#94704a');
      W.dy = .75;
    }
    W.box(x, .1, z, w + .5, .25, d + 1.6, laut ? '#94704a' : '#c9b79a').box(x, .3, z, w, h, d, wall).box(x, .3, z, w + .06, .5, d + .06, '#8a5a44');
    W.add(prism(w + 1.2, 2, d + 2.4), roof, x, h + .25, z).box(x, h + 2.18, z, w + 1.2, .16, .35, '#7c2f22');
    solid(x, z, w, d);
    if (shop) {
      W.box(x, 1.2, f + s * .06, w - 1, 1.7, .1, '#4a2f25').box(x, .3, f + s * .55, w - 1, 1, .9, '#0b8a8f');
      for (let k = 0; k < 7; k++) W.box(x - 2.7 + k * .9, 1.3, f + s * .55, .5, .3 + rnd() * .35, .4, pickS(['#d62f2a', '#ffd23f', '#5fb04a', '#ff8a3d', '#fff']));
      for (let k = 0; k < 8; k++) W.add(new THREE.BoxGeometry(w / 8, .08, 2), k % 2 ? '#fff' : '#d62f2a', x - w / 2 + w / 16 + k * w / 8, 2.95, f + s * 1, 0, s * .28);
      sign(shop, x, 4.05, f + s * 1.4, 5.6, 1.05, s > 0 ? 0 : Math.PI, '#ffd23f', '#a51e1a');
      lit.push([x, 1.2, f + s * .13, w - 1, 1.7, s]); lamps.push([x, z + s * 6.2, 5]);
      warungs.push({ x, z: z + s * 9.2, name: shop });
    } else {
      const dc = pickS(['#7a4326', '#0b6e75', '#a33b2b']);
      W.box(x, .35, f + s * .04, 1.1, 2.1, .1, dc);
      for (const q of [-1, 1]) {
        W.box(x + q * 2.2, 1.2, f + s * .04, 1.35, 1.2, .1, '#fff').box(x + q * 2.2, 1.3, f + s * .08, 1.12, 1, .1, '#2f5d73');
        if (rnd() < .75) lit.push([x + q * 2.2, 1.3 + W.dy, f + s * .15, 1.12, 1, s]);
        W.box(x + q * (w / 2 - .2), .3, f + s * .75, .16, h, .16, '#fff');
        W.cyl(x + q * 1.1, .5, f + s * .6, .2, .15, .35, '#c65a35').ball(x + q * 1.1, .85, f + s * .6, .3, '#4f9f3d');
      }
      homes.push({ x, z: z + s * 9.2 });
    }
    W.dy = 0;
  };

  const SPECIAL = laut ? { '0,2': 'canal', '1,2': 'canal', '2,2': 'canal', '3,2': 'canal', '4,2': 'canal', '5,2': 'canal', '3,4': 'market', '1,3': 'racks', '4,1': 'mosque', '2,5': 'racks' } : { '2,2': 'field', '4,1': 'paddy', '1,4': 'paddy', '3,4': 'mosque' };
  const SHOPS = laut ? { '1,1,0': 'Warung Bu Darmi', '4,3,3': 'Ikan Bakar Jaya', '1,5,2': 'Kedai Pantai', '5,0,2': 'Toko Jaring' } : { '1,1,0': 'Warung Bu Tini', '4,3,3': 'Warung Berkah', '2,5,1': 'Warung Pojok', '5,0,2': 'Toko Jaya' };
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (i + .5) * P, z = (j + .5) * P, kind = SPECIAL[i + ',' + j], S = INNER * 2;
    if (kind === 'canal') { if (j) for (const o of [-.7, .7]) W.box(x - INNER + .5, 6.2, z + 8 - P / 2, .025, .025, P, '#333'); continue; }
    W.box(x, -.1, z, S, .2, S, laut ? '#b7a98a' : '#c4bcae').box(x, -.1, z, S - .5, .22, S - .5, laut ? (kind === 'mosque' ? '#d9d2c2' : '#e5cd94') : kind === 'paddy' ? '#5fa7a0' : kind === 'field' ? '#79b648' : kind === 'mosque' ? '#d9d2c2' : '#b99c6b');
    if (kind === 'paddy') {
      paddies.push([x, z]);
      for (let a = -10; a <= 10; a += 1.25) for (let b = -10; b <= 10; b += 1.25) if (Math.abs(b) > .7 && Math.abs(a) > .7)
        W.add(new THREE.ConeGeometry(.28, .75, 4), rnd() > .5 ? '#7cc244' : '#9ad04e', x + a, .45, z + b, rnd() * 3);
      W.box(x, .1, z, S, .16, .8, '#a5824f').box(x, .1, z, .8, .16, S, '#a5824f');
      W.cyl(x + 4, 1.1, z + 4, .07, .07, 2.2, '#7a5636').cyl(x + 4, 1.6, z + 4, .05, .05, 1.8, '#7a5636', 5, 0, Math.PI / 2).box(x + 4, 1.1, z + 4, .7, .8, .3, '#d62f2a').ball(x + 4, 2.2, z + 4, .25, '#f0c890').add(new THREE.ConeGeometry(.6, .4, 10), '#d9b25f', x + 4, 2.55, z + 4);
    } else if (kind === 'market') {   // tempat pelelangan ikan
      W.box(x, .1, z, 17, .3, 12, '#cfd4cf'); for (const a of [-8, 0, 8]) for (const b of [-5.5, 5.5]) { W.box(x + a, .4, z + b, .35, 4, .35, '#fff'); solid(x + a, z + b, .5, .5); }
      W.add(prism(19, 2.4, 14), '#2d7f9a', x, 4.4, z);
      for (const a of [-5, 0, 5]) { W.box(x + a, .4, z, 3.2, .9, 5, '#7fc4d6').box(x + a, 1.3, z, 3, .1, 4.8, '#eef6f7'); solid(x + a, z, 3.2, 5); for (let k = 0; k < 8; k++) W.add(new THREE.SphereGeometry(.28, 6, 5).scale(.5, .4, 1.4), pickS(['#8fa9b8', '#c9d6dc', '#e98a7a']), x + a - 1 + k % 3, 1.5, z - 2 + (k >> 1) * 1.2, rnd()); }
      sign('Pasar Ikan', x, 4.2, z - 7.05, 6, 1, Math.PI, '#fff', '#0b5f7a'); sign('Pasar Ikan', x, 4.2, z + 7.05, 6, 1, 0, '#fff', '#0b5f7a'); palm(x - 10.4, z - 9.6); palm(x + 10.4, z + 9.6);
    } else if (kind === 'racks') {    // jemuran ikan asin
      for (const a of [-7, 0, 7]) for (const b of [-5, 5]) { W.box(x + a, .9, z + b, 4.4, .08, 5, '#a9794c'); for (const p of [-2, 2]) for (const q of [-2.3, 2.3]) W.box(x + a + p, .1, z + b + q, .12, .8, .12, '#6e4a30'); solid(x + a, z + b, 4.4, 5);
        for (let k = 0; k < 15; k++) W.box(x + a - 1.7 + k % 5 * .85, .98, z + b - 1.6 + (k / 5 | 0) * 1.6, .35, .06, .95, k % 4 ? '#e6d3a8' : '#cdb07c'); }
      palm(x - 10.6, z); palm(x + 10.6, z);
    } else if (kind === 'field') {
      for (const q of [-1, 1]) { W.box(x + q * 8, .1, z - 1.8, .12, 2, .12, '#fff').box(x + q * 8, .1, z + 1.8, .12, 2, .12, '#fff').box(x + q * 8, 2.1, z, .12, .12, 3.72, '#fff'); solid(x + q * 8, z - 1.8, .3, .3); solid(x + q * 8, z + 1.8, .3, .3); }
      W.box(x, .12, z, .15, .02, 16, '#eef5dc').ball(x + 2, .4, z + 1, .28, '#fff');
      W.box(x - 8, .1, z - 9, 3, .4, 2.6, '#c9b79a'); for (const a of [-1.3, 1.3]) for (const b of [-1.1, 1.1]) W.box(x - 8 + a, .5, z - 9 + b, .15, 2, .15, '#7a4326');
      W.add(prism(3.8, 1.2, 3.6), '#b8492c', x - 8, 2.5, z - 9); solid(x - 8, z - 9, 3, 2.6); sign('Pos Ronda', x - 8, 2.35, z - 7.15, 2, .45, 0, '#0b6e75', '#fff');
      tree(x + 9.5, z - 9.5, 2.2); tree(x - 9.5, z + 9.5, 2);
    } else if (kind === 'mosque') {
      W.box(x, .1, z, 11, .4, 11, '#f4f1e6').box(x, .5, z, 9.5, 4, 9.5, '#fff').box(x, 4.5, z, 10.4, .4, 10.4, '#0b8a63').cyl(x, 5.4, z, 2.6, 2.6, 1, '#fff', 16).add(new THREE.SphereGeometry(2.7, 18, 10, 0, 7, 0, Math.PI / 2), '#0b8a63', x, 5.9, z).cyl(x, 9.1, z, .06, .06, 1.4, '#ffd23f').ball(x, 9.8, z, .2, '#ffd23f');
      for (const q of [-3, 0, 3]) for (const s of [-1, 1]) W.box(x + q, .5, z + s * 4.76, 1.5, 2.6, .1, '#0b8a63').cyl(x + q, 3.1, z + s * 4.76, .75, .75, .1, '#0b8a63', 14, Math.PI / 2);
      W.cyl(x + 8.5, 5.5, z + 8.5, .8, 1, 11, '#fff', 10).cyl(x + 8.5, 9, z + 8.5, 1.3, 1.3, .4, '#0b8a63', 10).add(new THREE.ConeGeometry(1, 2.2, 10), '#0b8a63', x + 8.5, 12, z + 8.5);
      solid(x, z, 11, 11); solid(x + 8.5, z + 8.5, 2, 2); palm(x - 9, z - 9); palm(x + 9, z - 9);
    } else {
      let q = 0;
      for (const a of [-1, 1]) for (const b of [-1, 1]) house(x + a * 6, z + b * 5.8, b, SHOPS[`${i},${j},${q++}`]);
      if (rnd() < .6) {   // jemuran di atas gang
        for (let k = 0; k < 5; k++) W.box(x - 1.6 + k * .8, 2.6, z + 6, .55, .75, .04, pickS(['#d62f2a', '#fff', '#2f7fb8', '#ffd23f', '#f3a6b8']));
        W.box(x, 3.35, z + 6, 4.6, .03, .03, '#333');
      }
      if (rnd() < .55) palm(x + 10.6, z); if (rnd() < .5) tree(x - 10.4, z, 1.2);
    }
    // tiang listrik
    const px = x - INNER + .5, pz = z + 8; W.cyl(px, 3.4, pz, .09, .13, 6.8, '#6e6a63', 6).box(px, 6.2, pz, .1, .1, 1.6, '#6e6a63'); solid(px, pz, .3, .3);
    W.box(px - .8, 5.3, pz, 1.7, .07, .07, '#6e6a63').cyl(px - 1.6, 5.22, pz, .12, .34, .22, '#34495a'); lamps.push([px - 2.2, pz, 7, px - 1.6]);
    if (j) for (const o of [-.7, .7]) W.box(px, 6.2, pz - P / 2 + o * 0, .025, .025, P, '#333');
  }
  // umbul-umbul merah putih melintang jalan
  for (let k = 0; k < 16; k++) {
    const i = 1 + (rnd() * (N - 1) | 0), along = (rnd() * N | 0) * P + 9 + rnd() * 12, onX = k % 2; if (onX ? diAir(i * P, along) : diAir(along, i * P)) continue;
    for (let a = 0; a < 11; a++) { const o = (a - 5) * .72, y = 5 - .9 * (1 - (a - 5) ** 2 / 25), c = a % 2 ? '#fff' : '#d62f2a';
      W.add(new THREE.ConeGeometry(.3, .6, 3).scale(1, 1, .1).rotateX(Math.PI), c, onX ? i * P + o : along, y, onX ? along : i * P + o, onX ? 0 : Math.PI / 2); }
    for (const q of [-1, 1]) { const x = onX ? i * P + q * 3.9 : along, z = onX ? along : i * P + q * 3.9; W.cyl(x, 2.6, z, .06, .06, 5.2, '#c9a35a', 5); }
  }
  // polisi tidur
  for (let i = 0; i <= N; i++) for (let k = 0; k < N; k++) for (const alongX of [0, 1]) if (rnd() < .22) {
    const m = (k + .5) * P, x = alongX ? m : i * P, z = alongX ? i * P : m; if (laut && z > KZ0 && z < KZ1) continue; bumps.push({ x, z, alongX });
    for (let s = 0; s < 7; s++) { const o = s - 3; W.add(new THREE.CylinderGeometry(.42, .42, 1, 8).scale(1, 1, .36).rotateX(0), s % 2 ? '#2a2d30' : '#ffd23f', alongX ? x : x + o, .03, alongX ? z + o : z, 0, alongX ? Math.PI / 2 : 0, alongX ? 0 : Math.PI / 2); }
  }
  // pinggiran: sawah, kelapa, gunung
  for (let k = 0; k < 90; k++) { const a = rnd() * 6.283, r = SIZE * .78 + rnd() * 90, pz = SIZE / 2 + Math.sin(a) * r; if (laut && (pz > SIZE + 4 || Math.abs(pz - 2.5 * P) < 15)) continue; palm(SIZE / 2 + Math.cos(a) * r, SIZE / 2 + Math.sin(a) * r, 8 + rnd() * 5, false); }
  for (let k = -1; k <= N; k++) for (const s of [-1, 1]) { const c = (k + .5) * P, e = s < 0 ? -20 : SIZE + 20;
    if (!laut || s < 0) W.box(c, -.1, e, P - 2, .14, 28, k % 2 ? '#8cc84b' : '#a6cf55');
    if (!laut || (k !== 2 && k < N)) W.box(e, -.1, c, 28, .15, P - 2, k % 2 ? '#a6cf55' : '#79bb46'); }
  // Laut, kanal, jembatan, dan dermaga
  const perahu = new Build(), ombak = new THREE.Group(), suar = new THREE.Group();
  if (laut) {
    const air = new THREE.MeshPhongMaterial({ color: '#2a9db5', shininess: 70, specular: '#5f8f9a' }), kolam = (x, z, w, d, y) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), air); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); };
    kolam(SIZE / 2, SIZE + 416, 1500, 800, .02); kolam(SIZE / 2, 2.5 * P, 900, KZ1 - KZ0, .01);
    W.box(SIZE / 2, -.1, TEPI + 5.5, 900, .125, 15, '#ecd9a2');
    for (const z of [KZ0, KZ1]) W.box(SIZE / 2, -.1, z, 900, .24, .5, '#9c9484');
    for (const x of JEMBATAN) for (const q of [-1, 1]) { W.box(x + q * 3.85, .75, 2.5 * P, .18, .16, KZ1 - KZ0, '#d62f2a').box(x + q * 3.85, -.1, 2.5 * P, .3, .5, KZ1 - KZ0, '#8b8474'); for (let k = 0; k <= 8; k++) W.box(x + q * 3.85, .1, KZ0 + k * (KZ1 - KZ0) / 8, .22, .85, .22, '#fff'); solid(x + q * 3.95, 2.5 * P, .3, KZ1 - KZ0); }
    for (let i = 0; i <= N; i++) if (!JEMBATAN.includes(i * P)) for (const [z, q] of [[KZ0, -1], [KZ1, 1]]) for (let k = -3; k < 3; k++) W.box(i * P + k * 1.1 + .55, .5, z + q * .5, 1.1, .35, .12, k % 2 ? '#fff' : '#d62f2a').box(i * P + k * 1.1 + .1, .04, z + q * .5, .1, .8, .1, '#5b5f60');
    for (const x of DERMAGA) { for (let k = 0; k < 28; k++) W.box(x, .02, TEPI + .5 + k * .955, TEPI + k * .955 > UJUNG - 12.2 ? 12.8 : 5.6, .1, .9, k % 2 ? '#a37a50' : '#b58a5c'); for (let k = 0; k < 7; k++) for (const q of [-1, 1]) W.cyl(x + q * (k > 3 ? 6.55 : 2.95), .3, TEPI + 2 + k * 4 - (k === 6 ? 1.2 : 0), .16, .18, 1.6, '#5f4128', 7); homes.push({ x, z: SIZE + 25, kapal: true }); lamps.push([x, SIZE + 26, 6]); }
    const kapal = (x, z, ry, c, r = 1) => { const g = (geo, col, a, b, d) => perahu.add(geo.scale(r, r, r).translate(a * r, b * r, d * r), col, x, 0, z, ry);
      g(new THREE.SphereGeometry(1, 12, 6, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(1.05, .9, 3.8), c, 0, .75, 0); g(new THREE.CylinderGeometry(1, 1, .08, 16).scale(.98, 1, 3.6), '#c79a66', 0, .74, 0); g(new THREE.TorusGeometry(1, .06, 5, 20).rotateX(Math.PI / 2).scale(1.05, 1, 3.8), '#fff', 0, .8, 0);
      g(new THREE.BoxGeometry(1.2, 1, 1.3), '#fff', 0, 1.25, -1); g(new THREE.BoxGeometry(1.5, .12, 1.7), c, 0, 1.8, -1); g(new THREE.CylinderGeometry(.05, .07, 3.2, 6), '#7a5636', 0, 2.3, .6); g(new THREE.BoxGeometry(.04, .3, .8), '#d62f2a', 0, 3.75, 1); g(new THREE.BoxGeometry(.04, .3, .8), '#ffffff', 0, 3.45, 1);
      for (const q of [-1, 1]) { g(new THREE.CylinderGeometry(.09, .09, 4.6, 6).rotateX(Math.PI / 2), '#e8dcae', q * 2.3, .35, 0); for (const e of [-1.2, 1.2]) g(new THREE.BoxGeometry(1.6, .07, .09), '#a9794c', q * 1.55, .85, e); } };
    const CAT = ['#1f6fc4', '#d62f2a', '#f0a51c', '#2c9a6a', '#8b5fb0'];
    for (const [k, x] of DERMAGA.entries()) { kapal(x - 10, SIZE + 19, .1, CAT[k]); kapal(x + 10, SIZE + 24, Math.PI, CAT[k + 2]); kapal(x, SIZE + 35, Math.PI / 2, CAT[4 - k], 1.35); }
    for (let k = 0; k < 9; k++) kapal(-60 + k * 38 + rnd() * 12, SIZE + 62 + rnd() * 90, rnd() * 6, CAT[k % 5], 1.3);
    for (let k = 0; k < 6; k++) kapal(k * P + 15 + rnd() * 6 - 3, 2.5 * P + (k % 2 ? 5 : -5), Math.PI / 2 + rnd() * .2, CAT[(k + 1) % 5], .85);
    for (let k = 0; k < 14; k++) { const x = rnd() * SIZE; if (!DERMAGA.some(d => Math.abs(x - d) < 6)) palm(x, TEPI + 4 + rnd() * 5, 6 + rnd() * 3); }
    const buih = new Build(); for (let k = 0; k < 60; k++) buih.box(rnd() * 420 - 120, .03, SIZE + 18 + (k % 4) * 9 + rnd() * 3, 5 + rnd() * 10, .02, .3, '#dff5f5'); { const m = buih.mesh(false); m.material = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: .75 }); ombak.add(m); } scene.add(ombak);
    const sx = SIZE + 22, sz = SIZE + 14; for (let k = 0; k < 6; k++) W.cyl(sx, 1.5 + k * 3, sz, 2.5 - k * .22 - .22, 2.5 - k * .22, 3, k % 2 ? '#fff' : '#d62f2a', 16); W.cyl(sx, 18.2, sz, 2, 2, .4, '#34495a', 16).cyl(sx, 19.4, sz, .95, .95, 2, '#fff3c4', 12).add(new THREE.ConeGeometry(1.6, 1.4, 14), '#d62f2a', sx, 21.1, sz);
    for (const q of [0, Math.PI]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.7, 9, 90, 14, 1, true).translate(0, -45, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide, fog: false, blending: THREE.AdditiveBlending })); m.rotation.y = q; suar.add(m); } suar.position.set(sx, 19.4, sz);
  }
  const armada = laut ? perahu.mesh() : new THREE.Group(); scene.add(armada);
  scene.add(W.petak());

  // Lampu malam: jendela, bohlam, dan bercak cahaya di tanah. Semuanya bidang polos, bukan lampu sungguhan, supaya ringan
  const nightStuff = new THREE.Group(); scene.add(nightStuff); if (laut) nightStuff.add(suar);
  { const g = new Build(); for (const [x, y, z, w, h, s] of lit) g.add(new THREE.PlaneGeometry(w, h), pickS(['#ffc861', '#ffe0a0', '#ffb347']), x, y + h / 2, z, s > 0 ? 0 : Math.PI);
    for (const l of lamps) if (l[3]) g.ball(l[3], 5.12, l[1], .2, '#fff0b8');
    const m = g.mesh(false); m.material = new THREE.MeshBasicMaterial({ vertexColors: true }); m.receiveShadow = false; nightStuff.add(m); }
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#ffc870'); g.addColorStop(.4, '#8a6228'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const glowMat = new THREE.MeshBasicMaterial({ map: glowTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, opacity: .75 }), glowGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  { const im = new THREE.InstancedMesh(glowGeo, glowMat, lamps.length), m = new THREE.Matrix4(); lamps.forEach(([x, z, r], k) => im.setMatrixAt(k, m.makeScale(r, 1, r).setPosition(x, .16, z))); im.frustumCulled = false; nightStuff.add(im); }
  const spaceThings = new THREE.Group(); scene.add(spaceThings);
  { const p = []; for (let k = 0; k < 420; k++) { const a = rnd() * 6.283, e = .22 + rnd() * 1.2; p.push(SIZE / 2 + Math.cos(a) * Math.cos(e) * 540, Math.sin(e) * 540, SIZE / 2 + Math.sin(a) * Math.cos(e) * 540); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); spaceThings.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#e8edff', size: 2, sizeAttenuation: false, fog: false })));
    for (const [x, z] of [[SIZE / 2 - 60, 580], [600, SIZE / 2 + 70]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(19, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff3cf', fog: false })); m.position.set(x, 205, z); m.userData.z = z; spaceThings.add(m); if (x > 500) m.visible = false; } }

  // Genangan air, hanya ada saat hujan
  const puddles = [], wetStuff = new THREE.Group(); scene.add(wetStuff);
  { const g = new Build(); for (let k = 0; k < 44; k++) { const i = (rnd() * (N + 1) | 0) * P, c = (rnd() * N | 0) * P + 6 + rnd() * 18, o = rnd() * 3.4 - 1.7, r = .9 + rnd() * .8, x = k % 2 ? i + o : c, z = k % 2 ? c : i + o; if (diAir(x, z)) continue; puddles.push({ x, z, r });
      g.add(new THREE.CircleGeometry(r, 18).rotateX(-Math.PI / 2).scale(1, 1, 1.25), '#8fb4c4', x, .062, z); }
    const m = g.mesh(false); m.material = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 90, specular: '#8a9aa5' }); wetStuff.add(m); }
  // Tetes hujan mengikuti pemain, cipratan muncul saat melindas genangan
  const DROPS = 1100, RB = 26, drops = [...Array(DROPS)].map(() => [Math.random() * RB * 2 - RB, Math.random() * 18, Math.random() * RB * 2 - RB]);
  const rainPos = new Float32Array(DROPS * 6), rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rainPos, 3)), new THREE.LineBasicMaterial({ color: '#dcebf2', transparent: true, opacity: .5, fog: false })); rain.frustumCulled = false; wetStuff.add(rain);
  const SPL = 60, bits = [...Array(SPL)].map(() => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0 })), splPos = new Float32Array(SPL * 3), spl = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(splPos, 3)), new THREE.PointsMaterial({ color: '#e4f3f8', size: .16 })); spl.frustumCulled = false; scene.add(spl);
  const mod = (v, n) => ((v % n) + n) % n;
  const rainStep = (dt, cx, cz) => {
    bits.forEach((b, k) => { b.vy -= 14 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; splPos.set([b.x, b.y < 0 ? -9 : b.y, b.z], k * 3); });
    spl.geometry.attributes.position.needsUpdate = true; if (!sky.hujan) return;
    drops.forEach((d, k) => { d[1] = mod(d[1] - 24 * dt, 18); const x = cx + mod(d[0] - cx, RB * 2) - RB, z = cz + mod(d[2] - cz, RB * 2) - RB, o = k * 6; rainPos[o] = x; rainPos[o + 1] = d[1]; rainPos[o + 2] = z; rainPos[o + 3] = x + .07; rainPos[o + 4] = d[1] + .7; rainPos[o + 5] = z; });
    rain.geometry.attributes.position.needsUpdate = true; };
  const splash = (x, z, v) => bits.forEach(b => { const a = Math.random() * 6.283, q = 1 + Math.random() * v * .22; Object.assign(b, { x, y: .1, z, vx: Math.cos(a) * q, vz: Math.sin(a) * q, vy: 2 + Math.random() * 3 }); });
  const far = new Build();
  [[-190, -150, 150, 105], [60, -260, 210, 150], [330, -170, 170, 95], [420, 130, 150, 80], [-240, 120, 170, 90], [80, 440, 230, 100], [330, 380, 150, 70]].forEach(([x, z, r, h], k) => { if (laut && z > 100) return;
    far.add(new THREE.CylinderGeometry(r * .1, r, h, 14), k % 2 ? '#5f9aa0' : '#4c8a94', x, h / 2 - 4, z); });
  for (let k = 0; k < 14; k++) { const a = k * .45, r = 260 + k % 3 * 50, y = 85 + k % 4 * 18; for (let q = 0; q < 4; q++) far.ball(SIZE / 2 + Math.cos(a) * r + q * 15 - 22, y + (q % 2) * 4, SIZE / 2 + Math.sin(a) * r, 12 + q % 2 * 5, '#ffffff', .45); }
  { const m = far.mesh(false); m.receiveShadow = false; scene.add(m); }

  // ---------- Model bergerak ----------
  const person = (shirt, x = 0, y = 0, z = 0, b = new Build()) => b.box(x - .13, y, z, .2, .75, .22, '#34495a').box(x + .13, y, z, .2, .75, .22, '#34495a').box(x, y + .75, z, .55, .65, .32, shirt).box(x - .36, y + .8, z, .15, .6, .18, shirt).box(x + .36, y + .8, z, .15, .6, .18, shirt).ball(x, y + 1.62, z, .23, '#c98d5e').ball(x, y + 1.7, z - .04, .235, '#2a1d17', .8);
  const wheel = (b, z) => b.add(new THREE.TorusGeometry(.3, .09, 6, 14), '#23272a', 0, .38, z, Math.PI / 2).cyl(0, .38, z, .1, .1, .16, '#c8ced1', 8, 0, Math.PI / 2);
  const bike = (body, shirt, helmet, box) => {
    const b = new Build(); wheel(b, .78); wheel(b, -.68);
    b.box(0, .5, -.35, .34, .34, 1.1, body).box(0, .84, -.35, .32, .12, 1, '#2a2d30').box(0, .38, .2, .3, .14, .6, body);
    b.add(new THREE.BoxGeometry(.4, .75, .14), body, 0, .82, .55, 0, -.3).add(new THREE.BoxGeometry(.07, .8, .09), '#c8ced1', 0, .6, .72, 0, -.25).box(0, 1.15, .5, .34, .22, .22, body).cyl(0, 1.28, .42, .035, .035, .8, '#2a2d30', 6, 0, Math.PI / 2).ball(0, 1.24, .63, .1, '#fff6c9').box(0, .72, -.93, .2, .1, .05, '#e02020');
    b.cyl(.24, .42, -.6, .07, .07, .7, '#c8ced1', 7, Math.PI / 2);
    for (const q of [-1, 1]) b.add(new THREE.BoxGeometry(.18, .2, .62), '#34495a', q * .2, .95, .02, 0, .15).add(new THREE.BoxGeometry(.16, .55, .18), '#34495a', q * .24, .62, .3).box(q * .24, .33, .36, .16, .1, .3, '#23272a').add(new THREE.BoxGeometry(.13, .14, .62), shirt, q * .32, 1.38, .14, 0, .25);
    b.add(new THREE.BoxGeometry(.52, .68, .34), shirt, 0, 1.28, -.2, 0, .08).ball(0, 1.85, -.12, .22, '#c98d5e').ball(0, 1.92, -.14, .27, helmet).box(0, 1.8, .09, .34, .13, .08, '#243b47');
    if (box) b.box(0, .92, -.86, .72 + garage.boks * .07, .62, .62, '#ffd23f').box(0, 1.54, -.86, .76 + garage.boks * .07, .08 + garage.boks * .04, .66, '#d62f2a').box(0, 1.15, -1.175, .5, .2, .02, '#d62f2a');
    return b.mesh();
  };
  const cart = () => { const b = new Build(); b.box(0, .6, .5, 1.1, .8, 1.7, '#2f7fb8').box(0, 1.4, .5, 1.15, .08, 1.75, '#fff').box(0, 1.48, .9, 1, .7, .7, '#bfe3ea').box(0, 2.3, .5, 1.4, .12, 2, '#d62f2a');
    for (const x of [-.5, .5]) { b.box(x, 1.4, -.25, .06, .95, .06, '#fff').box(x, 1.4, 1.25, .06, .95, .06, '#fff').cyl(x * 1.25, .42, .5, .42, .42, .1, '#23272a', 12, 0, Math.PI / 2); }
    b.cyl(.25, 1.6, .15, .22, .2, .4, '#c8ced1', 10); person('#5fb04a', 0, .05, -.95, b); return b.mesh(); };
  const chickenModel = c => { const b = new Build(); b.ball(0, .36, 0, .23, c, .9).ball(0, .62, .2, .13, c).add(new THREE.ConeGeometry(.05, .13, 5), '#ff9d2e', 0, .61, .37, 0, Math.PI / 2).box(0, .72, .2, .04, .12, .14, '#d62f2a').add(new THREE.ConeGeometry(.17, .42, 5), c === '#fff' ? '#e9e2d0' : '#234c3f', 0, .52, -.24, 0, -.8);
    for (const x of [-.08, .08]) b.box(x, 0, 0, .03, .18, .03, '#ff9d2e'); return b.mesh(); };

  const me = new THREE.Group(), PAINT = ['#d62f2a', '#1f6fc4', '#23272a', '#f08a1c'];
  let mine; const dress = () => { if (mine) { me.remove(mine); mine.geometry.dispose(); } mine = bike(PAINT[garage.mesin], '#0b8a8f', '#ffd23f', true); me.add(mine); }; dress(); me.rotation.order = 'YXZ'; scene.add(me);
  // Pesanan khusus terlihat di atas boks
  const muatan = {
    kue: new Build().cyl(0, .03, 0, .4, .4, .05, '#fff', 18).cyl(0, .2, 0, .32, .32, .3, '#f59ab5', 18).cyl(0, .37, 0, .34, .34, .08, '#fff6e6', 18).cyl(0, .5, 0, .2, .2, .2, '#f59ab5', 16).cyl(0, .61, 0, .21, .21, .05, '#fff6e6', 16).box(-.09, .62, 0, .04, .2, .04, '#1f6fc4').box(.09, .62, 0, .04, .2, .04, '#d62f2a').box(0, .62, .09, .04, .2, .04, '#2c9a6a'),
    es: new Build().box(-.17, 0, 0, .32, .42, .56, '#bfeaf7').box(.17, 0, 0, .32, .5, .56, '#e3f8fd'),
    galon: new Build().cyl(0, .34, 0, .33, .33, .62, '#4aa8e0', 16).cyl(0, .22, 0, .345, .345, .05, '#8fd0f2', 16).cyl(0, .46, 0, .345, .345, .05, '#8fd0f2', 16).cyl(0, .73, 0, .12, .3, .18, '#4aa8e0', 16).cyl(0, .86, 0, .11, .11, .1, '#1c5f9c', 12) };
  for (const k in muatan) { const m = muatan[k] = muatan[k].mesh(); m.position.set(0, 1.7, -.86); m.visible = false; me.add(m); }
  const lamp = new THREE.SpotLight('#ffe9b5', 0, 48, .52, .7, 1.2); lamp.position.set(0, 1.5, .8); lamp.target.position.set(0, 0, 13); me.add(lamp, lamp.target);
  const carGlow = [];
  const PANAH = { depan: 5, tinggi: 4.1, miring: .75, ukuran: .8 };   // jarak panah penunjuk arah dari pengemudi (meter), kemiringan (radian), dan ukurannya
  // Panah tebal di bidang yang miring ke arah kamera, supaya bentuknya terbaca ke segala arah. Terang-gelapnya dicat menurut arah sisi.
  const arrow = new THREE.Group(), jarum = (() => {
    const b = new THREE.Shape(); [[0, 1.15], [1, .05], [.42, .05], [.42, -1], [-.42, -1], [-.42, .05], [-1, .05]].forEach(([x, y], k) => k ? b.lineTo(x, y) : b.moveTo(x, y));
    const g = new THREE.ExtrudeGeometry(b, { depth: .34, bevelEnabled: true, bevelThickness: .07, bevelSize: .07, bevelSegments: 1 }).translate(0, 0, -.17).rotateX(Math.PI / 2), n = g.attributes.normal, w = [], c = new THREE.Color(), gelap = new THREE.Color('#b35c00'), terang = new THREE.Color('#ffd92e');
    for (let k = 0; k < n.count; k++) { const y = n.getY(k); c.copy(gelap).lerp(terang, y > .9 ? 1 : y > .2 ? .72 : .12 + .14 * Math.abs(n.getX(k))); w.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(w, 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  })(); arrow.rotation.order = 'YXZ'; arrow.rotation.x = -PANAH.miring; arrow.scale.setScalar(PANAH.ukuran); arrow.add(jarum); scene.add(arrow);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 16, 28, 1, true).translate(0, 8, 0), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.9, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff' })); ring.position.y = .1;
  const mark = new THREE.Group(); mark.add(beam, ring); scene.add(mark);
  const fans = ['#f28f79', '#2f7fb8', '#ffd23f'].map(c => person(c).mesh()); fans.forEach(f => scene.add(f));

  const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], movers = [];
  const spawn = (mesh, sp, r) => { const gl = new THREE.Mesh(glowGeo, glowMat); gl.scale.set(1.8, 1, 3); gl.position.set(0, .14, 3); mesh.add(gl); carGlow.push(gl); scene.add(mesh); const m = { mesh, sp, r, i: Math.random() * (N + 1) | 0, j: Math.random() * (N + 1) | 0, d: 0, t: Math.random() * P, x: -99, z: -99, a: 0, hit: 0 }; m.d = turn(m); movers.push(m); };
  const turn = m => { const o = [0, 1, 2, 3].filter(d => { const a = m.i + DIR[d][0], b = m.j + DIR[d][1]; return a >= 0 && b >= 0 && a <= N && b <= N && !(laut && Math.min(m.j, b) === 2 && m.j !== b && !JEMBATAN.includes(m.i * P)) && (m.back === undefined || d !== m.back); }); return pick(o); };
  for (let k = 0; k < CFG.carts; k++) spawn(cart(), 1.3, 1);
  for (let k = 0; k < CFG.bikes; k++) spawn(bike(pick(['#2f7fb8', '#5fb04a', '#8b5fb0', '#fff']), pick(WALLS), pick(['#fff', '#2a2d30', '#d62f2a'])), 5 + Math.random() * 3, .65);
  const hens = [...Array(CFG.chickens)].map((_, k) => { const mesh = chickenModel(['#fff', '#b5622d', '#d9a441'][k % 3]); scene.add(mesh); return { mesh, x: 0, z: 0, a: 0, y: 0, vy: 0, t: 0, run: 0, cd: 0 }; });
  const placeHen = h => { const c = (Math.random() * N + 0) * P, i = (Math.random() * (N + 1) | 0) * P; [h.x, h.z] = Math.random() < .5 ? [i + Math.random() * 5 - 2.5, c] : [c, i + Math.random() * 5 - 2.5]; if (diAir(h.x, h.z)) return placeHen(h); h.a = Math.random() * 6; };
  hens.forEach(placeHen);

  // ---------- Suasana ----------
  let flash = 0, bolt = 9;
  const paintSky = () => { const L = LOOK[(sky.malam ? 'malam' : '') + (sky.hujan ? 'hujan' : '') || 'cerah'];
    scene.background = L.sky; scene.fog.color.set(L.fog[0]); scene.fog.near = L.fog[1]; scene.fog.far = L.fog[2];
    hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = hemi.userData.base = L.hemi[2]; sun.color.set(L.sun[0]); sun.intensity = L.sun[1]; mat.color.set(L.tint); ground.material.color.set(TANAH).multiply(mat.color);
    lamp.intensity = sky.malam ? 95 : 0; nightStuff.visible = sky.malam; spaceThings.visible = sky.malam && !sky.hujan; wetStuff.visible = sky.hujan; carGlow.forEach(g => { g.visible = sky.malam; });
    hens.forEach((h, k) => { h.off = sky.malam && k % 2 > 0; h.mesh.visible = !h.off; });   // malam: separuh ayam sudah tidur
    document.querySelectorAll('.sky button').forEach(b => b.setAttribute('aria-pressed', !!sky[b.dataset.s])); };
  const thunder = dt => { if (!sky.hujan) return; if ((bolt -= dt) < 0) { bolt = 14 + Math.random() * 16; if (!calm) flash = 1; if (S.mode === 'play') setTimeout(() => sfx.thunder(), 700); } flash = Math.max(0, flash - 2.2 * dt); hemi.intensity = hemi.userData.base * (1 + flash * .8); };

  // ---------- Suara ----------
  let rainG, chirp = 0, ac, eng, engG, muted = false;
  const audio = () => { if (ac) { ac.resume?.(); return; } try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); eng = ac.createOscillator(); eng.type = 'sawtooth'; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; engG = ac.createGain(); engG.gain.value = 0; eng.connect(f).connect(engG).connect(ac.destination); eng.start();
    const nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), nd = nb.getChannelData(0); for (let k = 0; k < nd.length; k++) nd[k] = Math.random() * 2 - 1;
    const ns = ac.createBufferSource(), nf = ac.createBiquadFilter(); ns.buffer = nb; ns.loop = true; nf.type = 'lowpass'; nf.frequency.value = 2600; rainG = ac.createGain(); rainG.gain.value = 0; ns.connect(nf).connect(rainG).connect(ac.destination); ns.start(); } catch { ac = null; } };
  // Lagu latar: 'menu' di semua menu, 'main' selama mengantar. Browser baru mengizinkan suara setelah sentuhan pertama.
  const VOL = { menu: .3, main: .2, jeda: .06 };
  let musikOn = true; try { musikOn = localStorage.getItem('kk-musik') !== '0'; } catch {}
  const lagu = {}; let putar = null;
  if (window.KK_MUSIK) (async () => { for (const n of KK_MUSIK.nama) lagu[n] = await KK_MUSIK.olah(n); })().catch(e => console.warn('Lagu latar tidak bisa dibuat', e));
  const musik = () => { if (!ac) return; const now = ac.currentTime, n = S.mode === 'play' || S.mode === 'pause' ? 'main' : 'menu';
    if (putar?.n !== n) {
      if (putar) { putar.g.gain.setTargetAtTime(0, now, .15); putar.src.stop(now + 1); putar = null; }
      if (lagu[n]) { const { kiri, kanan, SR } = lagu[n], b = ac.createBuffer(2, kiri.length, SR), src = ac.createBufferSource(), g = ac.createGain(); b.copyToChannel(kiri, 0); b.copyToChannel(kanan, 1); src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g).connect(ac.destination); src.start(); putar = { n, src, g, v: 0 }; } }
    const v = !musikOn || muted ? 0 : S.mode === 'pause' ? VOL.jeda : VOL[n]; if (putar && putar.v !== v) { putar.v = v; putar.g.gain.setTargetAtTime(v, now, .2); } };
  const tone = (f, at, len, type = 'square', vol = .06, to) => { if (!ac || muted) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
  const sfx = { thunder() { tone(70, 0, 1.6, 'sawtooth', .16, 28); tone(48, .25, 1.8, 'triangle', .22, 25); }, splash() { tone(700, 0, .2, 'triangle', .08, 160); }, cricket() { for (let k = 0; k < 4; k++) tone(4300, k * .06, .04, 'sine', .018); }, horn() { tone(440, 0, .14); tone(554, 0, .14); tone(440, .18, .22); tone(554, .18, .22); }, pick() { tone(520, 0, .12, 'triangle', .15); tone(780, .1, .2, 'triangle', .15); }, combo(x) { (x > 1.5 ? [1047, 1319, 1568, 2093] : [1047, 1319]).forEach((f, k) => tone(f, .32 + k * .07, .2, 'triangle', .11)); }, cash() { [523, 659, 784, 1047].forEach((f, k) => tone(f, k * .08, .22, 'triangle', .15)); }, crash() { tone(130, 0, .3, 'sawtooth', .2, 40); }, cluck() { tone(900, 0, .08, 'square', .06, 600); tone(1200, .1, .18, 'square', .06, 700); }, tick() { tone(880, 0, .06, 'square', .04); }, end() { [440, 370, 294].forEach((f, k) => tone(f, k * .2, .3, 'triangle', .15)); } };

  // ---------- Jalannya permainan ----------
  const ITEMS = laut ? ['ikan asin', 'rumput laut', 'jaring baru', 'udang segar', 'cumi sekilo', 'terasi', 'pempek', 'kopi termos'] : ['nasi uduk', 'bakso kuah', 'galon mini', 'kue lapis', 'telur sekilo', 'es cendol', 'gorengan hangat', 'sayur asem'], NAMES = laut ? ['Pak Nakhoda', 'Bu Laksmi', 'Bang Jaka', 'Mak Ijah', 'Pak Karang', 'Mbak Ombak', 'Cak Rahmat', 'Wak Dul'] : ['Bu Siti', 'Pak RT', 'Mas Joko', 'Teh Rina', 'Pak Haji', 'Mbak Ayu', 'Bang Ucok', 'Nenek Ijah'];
  const best = { v: store.get(REKOR) }, S = { mode: 'menu' }, key = {};
  const fresh = () => Object.assign(S, { x: warungs[0].x - 24, z: warungs[0].z, a: Math.PI / 2, v: 0, y: 0, vy: 0, lean: 0, money: 0, time: CFG.startTime, done: 0, hens: 0, condSum: 0, slip: 0, sent: false, won: 0, runtun: 0, beruntun: 0, pandu: null, aman: { x: warungs[0].x - 24, z: warungs[0].z, a: Math.PI / 2 }, cond: 100, has: false, item: '', who: '', jenis: null, lecet: 0, batas: 0, target: null, dist: 0, shake: 0, safe: 0, last: null });
  // Jarak lewat jalan. Kalau tujuan di seberang kanal, dihitung lewat jembatan yang paling dekat.
  const lewat = (a, b) => JEMBATAN.reduce((q, x) => Math.abs(a.x - x) + Math.abs(b.x - x) < Math.abs(a.x - q) + Math.abs(b.x - q) ? x : q);
  const beda = (a, b) => laut && seberang(a.z) !== seberang(b.z);
  const walk = (a, b) => { const q = beda(a, b) ? lewat(a, b) : b.x; return Math.abs(a.x - q) + Math.abs(q - b.x) + Math.abs(a.z - b.z); };
  // Titik yang ditunjuk panah: tujuan, atau jembatan dulu kalau harus menyeberang
  const arah = () => { const t = S.target; if (!beda(S, t)) return t; const x = lewat(S, t), z0 = seberang(S.z) ? 3 * P : 2 * P; return Math.abs(S.x - x) > 3.5 ? { x, z: z0 } : { x, z: 5 * P - z0 }; };
  const setTarget = (list, min) => { const l = list.filter(p => walk(p, S) > min); S.target = pick(l.length ? l : list); S.dist = walk(S.target, S);
    if (S.done || S.has) S.time = Math.min(CFG.maxTime, S.time + S.dist / Math.min(24, 9 + S.done * .7) * (S.has && S.jenis?.waktu || 1) + 1.5); label(); };
  const wantPickup = () => { S.has = false; S.cond = 100; const lalu = S.jenis; S.jenis = S.done && Math.random() < PELUANG ? pick(Object.values(PELANGGAN).filter(j => j !== lalu)) : null;
    S.item = S.jenis?.barang || pick(ITEMS); S.who = S.jenis?.siapa?.(laut) || pick(NAMES); setTarget(warungs, 25); };
  const label = () => { const t = S.target; mark.position.set(t.x, 0, t.z); beam.material.color.set(S.has ? '#ff5a3c' : '#ffd23f');
    $('oT').textContent = S.has ? `Antar ke ${t.kapal ? 'kapal ' : ''}${S.who}` : `Ambil di ${t.name}`; $('oS').textContent = S.item[0].toUpperCase() + S.item.slice(1) + (S.jenis?.siapa && !S.has ? ` untuk ${S.who}` : ''); $('oP').hidden = !S.jenis; sifat();
    for (const k in muatan) muatan[k].visible = S.has && S.jenis === PELANGGAN[k];
    const side = Math.round((t.z / P)) * P > t.z ? -1 : 1; fans.forEach((f, k) => { f.visible = S.has && !k; if (t.kapal) f.position.set(t.x + 1.9, .1, t.z + 3); else f.position.set(t.x + 3.4, .1, t.z - side * 2.2); }); };
  const sifat = () => { const j = S.jenis; if (!j) return; if (j.cair) muatan.es.scale.setScalar(.45 + S.cond * .0055); const s = j.bayar ? `${j.info} · +${j.bayar * 100}%` : !S.has ? `${j.info} · tip ${rp(j.tip)}` : S.batas > 0 ? `Tip ${rp(j.tip)} · ${Math.ceil(S.batas)} dtk` : 'Tip hangus'; if ($('oP').textContent !== s) $('oP').textContent = s; };
  let toastT = 0;
  const toast = (m, c = '') => { const t = $('toast'); t.textContent = m; t.className = 'on ' + c; toastT = m.length > 24 ? 2.4 : 1.7; };
  const hurt = (n, msg) => { n *= (1 - .22 * garage.boks) * (S.has && S.jenis?.guncang || 1); S.shake = Math.min(1, S.shake + n / 25); if (S.has) { S.lecet += n; if (S.lecet >= BATAS_LECET && S.runtun) { if (kali(S.runtun + 1) > 1) msg += ' Combo putus'; S.runtun = 0; } S.cond = Math.max(0, S.cond - n); if (!S.cond) { toast('Paket hancur, ambil yang baru', 'bad'); wantPickup(); return; } } toast(msg, 'bad'); };
  const arrive = () => {
    if (!S.has) { S.has = true; S.cond = 100; S.lecet = 0; sfx.pick(); setTarget(laut && Math.random() < .25 ? homes.filter(h => h.kapal) : homes, 45); S.batas = S.jenis?.tip ? S.dist / 11 + 4 : 0; sifat(); toast(S.jenis?.ambil(laut) || 'Paket diambil, gas!'); return; }
    const mulus = S.lecet < BATAS_LECET, x = mulus ? kali(S.runtun + 1) : 1, pay = Math.round((4000 + S.dist * 70) * (S.cond / 100) * bonus() * (1 + (S.jenis?.bayar || 0)) * x / 500) * 500, cepat = S.batas > 0 ? S.jenis.tip : 0, tip = (mulus ? 2000 : 0) + cepat;
    S.money += pay + tip; garage.uang += pay + tip; saveGarage(); S.done++; S.condSum += S.cond; sfx.cash(); if (x > 1) sfx.combo(x); toast(`+${rp(pay + tip)}${x > 1 ? ` combo ${teksKali(S.runtun + 1)}${cepat ? ', tip kilat!' : ''}` : cepat ? ', tip kilat!' : mulus ? ` mulus! Berikutnya ${teksKali(S.runtun + 2)}` : ''}`, 'good');
    S.runtun = mulus ? S.runtun + 1 : 0; S.beruntun = Math.max(S.beruntun, S.runtun); track('antar', 1); track('uang', S.money); track('runtun', S.runtun); if (mulus) track('mulus', 1); if (!S.hens) track('bersih', S.done);
    if (sky.hujan) track('hujan', 1); if (sky.malam) track('malam', 1); if (sky.hujan && sky.malam) track('badai', 1);
    wantPickup();
  };
  const kecebur = () => { splash(S.x, S.z, 22); sfx.splash(); sfx.crash(); S.time = Math.max(.1, S.time - 3); const a = S.aman; Object.assign(S, { x: a.x, z: a.z, a: a.a, v: 0, slip: 0, y: 0, vy: 0, lean: 0, safe: 1 }); snap = true; hurt(30, 'Kecebur! −3 detik'); };
  const horn = () => { if (S.mode !== 'play') return; sfx.horn(); if (S.pandu) S.pandu.tiin = true; for (const h of hens) if (!h.off && Math.hypot(h.x - S.x, h.z - S.z) < 16 + garage.klakson * 7) { if (h.run <= 0) track('usir', 1); h.run = 1.6; const side = (h.x - S.x) * Math.cos(S.a) - (h.z - S.z) * Math.sin(S.a) >= 0 ? 1 : -1; h.a = S.a + side * Math.PI / 2; } };
  const inPaddy = () => paddies.some(p => Math.abs(p[0] - S.x) < INNER && Math.abs(p[1] - S.z) < INNER);

  const crash = (nx, nz, dt) => {      // tabrakan dengan arah normal (nx,nz)
    const fx = Math.sin(S.a - S.slip), fz = Math.cos(S.a - S.slip), into = -(fx * nx + fz * nz) * S.v; if (into <= 0) return;
    if (into > 7) { if (S.safe <= 0) { sfx.crash(); hurt(into * 1.6, 'Aduh, nabrak!'); S.safe = .8; } S.v *= -.25; }
    else { S.v -= S.v * Math.min(1, into / Math.abs(S.v) * 5 * dt); const side = Math.sign(fx * nz - fz * nx) || 1, tx = nz * side, tz = -nx * side, want = Math.atan2(tx * Math.sign(S.v), tz * Math.sign(S.v)); let d = want - S.a; d = Math.atan2(Math.sin(d), Math.cos(d)); S.a += d * Math.min(1, 5 * dt); }
  };
  const drive = dt => {
    if (S.has && S.jenis) { S.batas = Math.max(0, S.batas - dt); if (S.jenis.cair) S.cond = Math.min(S.cond, Math.max(15, S.cond - S.jenis.cair * (1 - .22 * garage.boks) * dt)); }
    const gas = key.ArrowUp || key.KeyW, back = key.ArrowDown || key.KeyS, brk = key.Space, st = (key.ArrowLeft || key.KeyA ? 1 : 0) - (key.ArrowRight || key.KeyD ? 1 : 0);
    const mud = inPaddy(), off = Math.abs(S.x - Math.round(S.x / P) * P) > ROAD / 2 && Math.abs(S.z - Math.round(S.z / P) * P) > ROAD / 2, brake = (CFG.brake + garage.rem * 7) * (sky.hujan ? .62 : 1), top = (CFG.topSpeed + garage.mesin * 1.8) * (mud ? .3 : laut && S.z > TEPI && !DERMAGA.some(d => Math.abs(S.x - d) < 2.8) && S.z < UJUNG - 12 ? .5 : off ? .75 : 1);
    if (gas && !brk) S.v += (S.v < 0 ? brake : (CFG.accel + garage.mesin * 2.5) * (S.has && S.jenis?.tarik || 1) * (1 - S.v / top)) * dt;
    if (back || brk) { if (S.v > 0) S.v = Math.max(0, S.v - brake * dt); else if (back) S.v = Math.max(-5, S.v - 9 * dt); }
    if (!gas && !back) S.v -= Math.sign(S.v) * Math.min(Math.abs(S.v), 4 * dt);
    if (S.v > top) S.v -= (S.v - top) * 4 * dt;
    S.steer = (S.steer || 0) + (st - (S.steer || 0)) * Math.min(1, 9 * dt);
    const a0 = S.a; S.a += S.steer * (S.has && S.jenis?.belok || 1) * (2.7 + garage.rem * .25) * Math.min(1, Math.abs(S.v) / 4) * (1 - .32 * Math.abs(S.v) / CFG.topSpeed) * Math.sign(S.v) * dt;
    // Jalan basah: arah laju terlambat mengikuti arah motor, ban yang lebih baik mengurangi selip
    S.slip = sky.hujan ? clamp((S.slip + S.a - a0) * Math.exp(-(4.2 + garage.rem * 1.6) * dt), -.6, .6) : 0;
    const ox = S.x, oz = S.z, go = S.a - S.slip; S.x += Math.sin(go) * S.v * dt; S.z += Math.cos(go) * S.v * dt;
    if (sky.hujan) { const p = puddles.find(p => Math.hypot(p.x - S.x, p.z - S.z) < p.r); if (p && p !== S.wet && Math.abs(S.v) > 5) { splash(S.x, S.z, Math.abs(S.v)); sfx.splash(); track('ciprat', 1); S.v *= .85; S.slip = clamp(S.slip * 2.2, -.6, .6); } S.wet = p; } S.safe -= dt;
    const R = .6;
    for (const b of solids) { const cx = clamp(S.x, b.x0, b.x1), cz = clamp(S.z, b.z0, b.z1); let dx = S.x - cx, dz = S.z - cz, d = Math.hypot(dx, dz); if (d >= R) continue;
      if (d < 1e-4) { S.x = ox; S.z = oz; S.v *= -.2; continue; } dx /= d; dz /= d; S.x = cx + dx * R; S.z = cz + dz * R; crash(dx, dz, dt); }
    const e = ROAD / 2 - .5; if (S.x < -e) { S.x = -e; crash(1, 0, dt); } if (S.x > SIZE + e) { S.x = SIZE + e; crash(-1, 0, dt); } if (S.z < -e) { S.z = -e; crash(0, 1, dt); } if (S.z > SIZE + e && !laut) { S.z = SIZE + e; crash(0, -1, dt); }
    if (diAir(S.x, S.z)) { kecebur(); return; }
    if (laut && ![-2, 0, 2].some(a => [-2, 0, 2].some(b => diAir(S.x + a, S.z + b)))) S.aman = { x: S.x, z: S.z, a: S.z > TEPI ? Math.PI : S.a };
    for (const b of bumps) { const u = b.alongX ? S.x - b.x : S.z - b.z, p = b.alongX ? ox - b.x : oz - b.z, w = b.alongX ? S.z - b.z : S.x - b.x;
      if (Math.abs(w) < 3.6 && (u > 0) !== (p > 0) && S.y < .1) { const v = Math.abs(S.v); S.vy = 1 + v * .22; const aman = S.has && S.jenis?.polisi || CFG.bumpLimit; if (v > aman) { hurt((v - aman) * 1.4 + 3, 'Polisi tidur!'); tone(90, 0, .15, 'square', .12); } } }
    S.vy -= 16 * dt; S.y += S.vy * dt; if (S.y < 0) { S.y = 0; S.vy = 0; }
    if (Math.hypot(S.x - S.target.x, S.z - S.target.z) < 3.1) arrive();
  };
  const crowd = dt => {
    for (const m of movers) { const D = DIR[m.d]; m.hit -= dt; if (m.hit <= 0) m.t += m.sp * dt;
      if (m.t >= P) { m.t -= P; m.i += D[0]; m.j += D[1]; m.back = (m.d + 2) % 4; m.d = turn(m); }
      const E = DIR[m.d], gx = m.i * P + E[0] * m.t + E[1] * 2, gz = m.j * P + E[1] * m.t - E[0] * 2, k = m.x < -50 ? 1 : Math.min(1, 5 * dt); m.x += (gx - m.x) * k; m.z += (gz - m.z) * k;
      let da = Math.atan2(E[0], E[1]) - m.a; da = Math.atan2(Math.sin(da), Math.cos(da)); m.a += da * k; m.mesh.position.set(m.x, .04, m.z); m.mesh.rotation.y = m.a;
      if (S.mode === 'play') { const dx = S.x - m.x, dz = S.z - m.z, d = Math.hypot(dx, dz), r = m.r + .6; if (d < r && d > .001) { S.x = m.x + dx / d * r; S.z = m.z + dz / d * r; m.hit = 1; crash(dx / d, dz / d, dt); } } }
    for (const h of hens) { if (h.off) continue; h.cd -= dt; h.t -= dt; h.run -= dt; const d = Math.hypot(h.x - S.x, h.z - S.z);
      if (h.t < 0) { h.t = .6 + Math.random() * 2; h.a += (Math.random() - .5) * 3; h.go = Math.random() < .6; }
      const sp = h.run > 0 ? 5 : h.go ? .8 : 0, nx = h.x + Math.sin(h.a) * sp * dt, nz = h.z + Math.cos(h.a) * sp * dt;
      if (nx < -3 || nz < -3 || nx > SIZE + 3 || nz > SIZE + 3 || diAir(nx, nz) || solids.some(b => nx > b.x0 - .2 && nx < b.x1 + .2 && nz > b.z0 - .2 && nz < b.z1 + .2)) h.a += 2.2; else { h.x = nx; h.z = nz; }
      h.vy -= 14 * dt; h.y = Math.max(0, h.y + h.vy * dt); if (!h.y) h.vy = h.run > 0 ? 1.4 : 0;
      if (S.mode === 'play' && d < .85 && h.cd < 0 && Math.abs(S.v) > 2) { h.cd = 3; h.vy = 7; h.run = 2.5; h.a = S.a + 1.3; S.hens++; S.time = Math.max(.1, S.time - 2); sfx.cluck(); hurt(4, 'Ayam Pak RT! −2 detik'); }
      h.mesh.position.set(h.x, h.y + .06, h.z); h.mesh.rotation.y = h.a + (h.y > .6 ? h.y * 6 : 0); }
  };

  // ---------- Peta kecil ----------
  const mc = $('map').getContext('2d'), base = document.createElement('canvas'); base.width = base.height = 240;
  const LUAS = laut ? 214 : SIZE, mz = v => 14 + v / LUAS * 212, mp = v => mz(v + (LUAS - SIZE) / 2), MS = 212 / LUAS;
  { const g = base.getContext('2d'); g.fillStyle = laut ? '#e5cd94' : '#8cbf55'; g.fillRect(0, 0, 240, 240);
    if (laut) { g.fillStyle = '#2a9db5'; g.fillRect(0, mz(KZ0), 240, (KZ1 - KZ0) * MS); g.fillRect(0, mz(SIZE + 13), 240, 240); }
    g.strokeStyle = '#fff'; g.lineWidth = 8; const garis = (a, b, c, d) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); };
    for (let i = 0; i <= N; i++) { const x = mp(i * P); garis(mp(0) - 4, mz(i * P), mp(SIZE) + 4, mz(i * P)); if (laut && !JEMBATAN.includes(i * P)) { garis(x, 10, x, mz(2 * P)); garis(x, mz(3 * P), x, mz(SIZE) + 4); } else garis(x, 10, x, mz(SIZE) + 4); }
    if (laut) { g.strokeStyle = '#a37a50'; for (const x of DERMAGA) garis(mp(x), mz(SIZE) + 4, mp(x), mz(UJUNG)); }
    g.fillStyle = '#b8492c'; for (const h of solids) if (h.x1 - h.x0 > 5) g.fillRect(mp(h.x0), mz(h.z0), (h.x1 - h.x0) * MS, (h.z1 - h.z0) * MS); }
  const drawMap = t => { mc.drawImage(base, 0, 0); const r = 11 + Math.sin(t * 5) * 2; mc.fillStyle = S.has ? '#d62f2a' : '#ffd23f'; mc.strokeStyle = '#12343b'; mc.lineWidth = 3; mc.beginPath(); mc.arc(mp(S.target.x), mz(S.target.z), r, 0, 7); mc.fill(); mc.stroke();
    mc.save(); mc.translate(mp(S.x), mz(S.z)); mc.rotate(Math.PI - S.a); mc.fillStyle = '#0b6e75'; mc.strokeStyle = '#fff'; mc.beginPath(); mc.moveTo(0, -15); mc.lineTo(10, 11); mc.lineTo(0, 5); mc.lineTo(-10, 11); mc.closePath(); mc.fill(); mc.stroke(); mc.restore(); };

  // ---------- Kamera dan tampilan ----------
  const cp = new THREE.Vector3(), look = new THREE.Vector3(); let camA = 0, snap = true;
  const blocked = (x, z) => solids.some(b => b.x1 - b.x0 > 5 && x > b.x0 - .5 && x < b.x1 + .5 && z > b.z0 - .9 && z < b.z1 + .9);
  const view = (dt, t) => {
    alas.position.set(S.x, S.y + .14, S.z); alas.rotation.y = S.a; me.position.set(S.x, S.y + .05, S.z); S.lean += (-(S.steer || 0) * Math.min(1, Math.abs(S.v) / 12) * .5 - S.lean) * Math.min(1, 8 * dt); me.rotation.set(S.y > .05 ? -.12 : 0, S.a, S.lean);
    if (S.mode === 'menu') { const a = calm ? Math.PI + .4 : Math.PI + Math.sin(t * .12) * .6, w = warungs[0]; cp.set(w.x + Math.sin(a) * 20, 9.5, w.z + Math.cos(a) * 20); cam.position.copy(cp); cam.lookAt(w.x, 2, w.z); }
    else if (S.mode === 'shop') { const a = Math.PI + (calm ? .7 : .6 + Math.sin(t * .4) * .45); const R = cam.aspect < .8 ? 10 : 5.2; cam.position.set(S.x + Math.sin(a) * R, 2.3, S.z + Math.cos(a) * R); cam.lookAt(S.x, .95, S.z); }
    else {
      let da = S.a - camA; da = Math.atan2(Math.sin(da), Math.cos(da)); camA = snap ? S.a : camA + da * Math.min(1, 5.5 * dt);
      const tall = cam.aspect < 1 ? 1.25 : 1; let L = 7.2 * tall; const fx = Math.sin(camA), fz = Math.cos(camA); while (L > 2.4 && blocked(S.x - fx * L, S.z - fz * L)) L -= .4;
      S.camL = snap ? L : S.camL + (L - S.camL) * Math.min(1, (L < S.camL ? 14 : 3) * dt);
      const sh = calm ? 0 : S.shake * .35; S.shake = Math.max(0, S.shake - 2.5 * dt);
      cam.position.set(S.x - fx * S.camL + (Math.random() - .5) * sh, 3.7 * tall + (7.2 - Math.min(7.2, S.camL)) * .25 + (Math.random() - .5) * sh, S.z - fz * S.camL);
      look.set(S.x + fx * 5, 1.3, S.z + fz * 5); cam.lookAt(look); const fov = 62 + (calm ? 0 : Math.abs(S.v) * .55); if (Math.abs(fov - cam.fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); } snap = false;
    }
    if (laut) { suar.rotation.y = calm ? 2.4 : t * .5; if (!calm) { armada.position.y = Math.sin(t * 1.3) * .07; ombak.position.z = Math.sin(t * .5) * 2.2; } }
    const c = S.mode === 'menu' ? warungs[0] : S; sun.target.position.set(c.x, 0, c.z); sun.position.set(c.x + 42, 58, c.z + 30);
    arrow.visible = mark.visible = S.mode !== 'menu' && S.mode !== 'shop'; if (S.mode === 'shop') fans[0].visible = false;
    if (S.target) { { const dx = S.x - cam.position.x, dz = S.z - cam.position.z, f = PANAH.depan / (Math.hypot(dx, dz) || 1); arrow.position.set(S.x + dx * f, PANAH.tinggi + S.y + (calm ? 0 : Math.sin(t * 5) * .08), S.z + dz * f); } arrow.rotation.y = Math.atan2(S.x - cam.position.x, S.z - cam.position.z); jarum.rotation.y = Math.atan2(arah().x - S.x, arah().z - S.z) - arrow.rotation.y; fans[0].rotation.y = Math.atan2(S.x - fans[0].position.x, S.z - fans[0].position.z); if (!calm) { fans[0].position.y = .1 + Math.abs(Math.sin(t * 6)) * .25; ring.scale.setScalar(1 + Math.sin(t * 4) * .06); } }
  };
  const hud = t => { $('mU').textContent = rp(S.money); { const c = $('mK'), v = kali(S.runtun + 1) > 1 ? teksKali(S.runtun + 1) : ''; if (c.textContent !== v) { c.textContent = v; c.title = v && 'Pengali bayaran kalau paket berikutnya mulus'; c.classList.remove('baru'); void c.offsetWidth; c.classList.add('baru'); } } $('time').classList.toggle('latih', !!S.pandu); if (S.pandu) $('time').textContent = 'Latihan'; const s = Math.ceil(S.time); if (!S.pandu && +$('time').textContent !== s) { $('time').textContent = s; if (s <= 10) sfx.tick(); } if (!S.pandu) $('time').className = 'big' + (s <= 10 ? ' low' : ''); $('sV').textContent = Math.round(Math.abs(S.v) * 3.2); $('cond').hidden = !S.has; $('cB').style.width = S.cond + '%'; $('cB').style.background = S.cond < 45 ? '#d62f2a' : '#0b6e75'; drawMap(t); if (S.has) sifat(); };

  const show = m => { S.mode = m; $('start').hidden = m !== 'menu'; $('pause').hidden = m !== 'pause'; $('end').hidden = m !== 'end'; $('shop').hidden = m !== 'shop'; $('misi').hidden = $('papan').hidden = $('desa').hidden = true; $('bV').innerHTML = $('bW').innerHTML = `Peta<small>${laut ? 'Nelayan' : 'Sawah'}</small>`; if (m !== 'play' && m !== 'pause') today();
    $('bG').innerHTML = $('bE').innerHTML = `Bengkel<small>${rp(garage.uang)}</small>`; $('bD').innerHTML = $('bF').innerHTML = `Misi<small>${jumlahBeres()} dari ${misi.length}</small>`; $('pL').innerHTML = m === 'pause' ? misiHtml() : ''; $('hud').hidden = m !== 'play'; $('atas').hidden = m === 'play' || m === 'pause'; size(); for (const k in key) key[k] = 0; document.querySelectorAll('#touch .on').forEach(b => b.classList.remove('on')); };
  // ---------- Panduan pemain baru: antaran pertama dipandu dan waktu belum berjalan ----------
  // [teks di HP, teks di laptop, tombol yang disorot, selesai kalau]. p.t = lama langkah ini (detik), p.jauh = jarak tempuh, p.belok = total belokan
  const LANGKAH = [
    ['Tahan Gas untuk jalan', 'Tahan W atau ↑ untuk jalan', ['tG'], p => p.jauh > 5],
    ['Ikuti panah kuning ke warung', 'Ikuti panah kuning ke warung', [], () => S.has],
    ['Kiri dan Kanan untuk belok', 'A dan D atau ← → untuk belok', ['tL', 'tR'], p => p.belok > .6],
    ['Antar ke lingkaran merah', 'Antar ke lingkaran merah, ikuti panahnya', [], p => p.t > 5],
    ['Rem sebelum polisi tidur', 'Spasi untuk rem, pelan di polisi tidur', ['tB'], p => p.t > 1.5 && (key.Space || key.ArrowDown || key.KeyS)],
    ['Tiin supaya ayam minggir', 'H untuk klakson, ayam akan minggir', ['tH'], p => p.tiin || p.t > 9],
    ['Jangan menabrak, paket mulus dibayar lebih', 'Jangan menabrak, paket mulus dibayar lebih', [], () => false]];
  let sudahPandu = best.v > 0 || garage.uang > 0 || garage.nelayan > 0; try { sudahPandu ||= localStorage.getItem('kk-panduan') === '1'; } catch {}
  const sorot = ids => { for (const id of ['tG', 'tL', 'tR', 'tB', 'tH']) $(id).classList.toggle('sorot', ids.includes(id)); };
  const tutupPandu = () => { S.pandu = null; $('pandu').hidden = true; sorot([]); };
  const selesaiPandu = () => { tutupPandu(); sudahPandu = true; try { localStorage.setItem('kk-panduan', '1'); } catch {} S.time = Math.max(S.time, CFG.startTime); pesan.push('Waktu mulai berjalan!'); };
  const panduan = dt => { const p = S.pandu; if (!p) return; if (S.done) { selesaiPandu(); return; }
    p.t += dt; p.jauh += Math.abs(S.v) * dt; p.belok += Math.abs(Math.atan2(Math.sin(S.a - p.a), Math.cos(S.a - p.a))); p.a = S.a;
    while (p.i < LANGKAH.length - 1 && (p.t > 1 || p.i < 2) && LANGKAH[p.i][3](p)) { p.i++; p.t = 0; p.tiin = false; if (p.i === 2) p.belok = 0; }
    const ulang = p.i > 1 && !S.has, l = ulang ? LANGKAH[1] : LANGKAH[p.i], teks = l[document.body.classList.contains('touch') ? 0 : 1];
    if ($('pT').textContent !== teks) { $('pT').textContent = teks; sorot(l[2]); } $('pandu').hidden = toastT > 0; };
  $('pX').onclick = () => { if (S.pandu) selesaiPandu(); };
  const begin = () => { audio(); fresh(); tutupPandu(); $('pT').textContent = ''; if (!sudahPandu) S.pandu = { i: 0, t: 0, jauh: 0, belok: 0, a: S.a, tiin: false }; wantPickup(); S.target = warungs[0]; label(); snap = true; hens.forEach(h => { if (Math.hypot(h.x - S.x, h.z - S.z) < 12) placeHen(h); }); toastT = 0; $('toast').className = ''; pesan = []; today(); show('play'); document.activeElement?.blur(); if (!S.pandu) toast(`Ambil pesanan di ${warungs[0].name}`); };
  const tulisRekor = () => { $('best0').textContent = best.v ? `Rekor Anda: ${rp(best.v)}` : ''; $('bH').hidden = !sudahPandu; };
  const keMenu = () => { if (S.money > best.v) { best.v = S.money; store.set(REKOR, S.money); } tutupPandu(); fresh(); toastT = 0; $('toast').className = ''; pesan = []; snap = true; tulisRekor(); show('menu'); $('start').scrollTop = 0; $('bS').focus(); };
  const pause = () => { if (S.mode === 'play') { show('pause'); $('bC').focus(); } }, resume = () => { audio(); show('play'); document.activeElement?.blur(); };
  const finish = () => { S.time = 0; sfx.end(); show('end'); const rec = S.money > best.v; if (rec) { best.v = S.money; store.set(REKOR, S.money); }
    $('eM').textContent = rp(S.money); $('eB').textContent = rec ? 'Rekor baru!' : `Rekor: ${rp(best.v)}`; $('eD').textContent = S.done + (S.beruntun > 1 ? `, ${S.beruntun} mulus beruntun` : ''); $('eC').textContent = S.done ? Math.round(S.condSum / S.done) + '%' : 'belum ada'; $('eA').textContent = S.hens; $('eW').hidden = !S.won; $('eW').textContent = `Hadiah misi: +${rp(S.won)}`;
    $('eN').textContent = S.hens > 4 ? 'Pak RT menunggu Anda di pos ronda. Coba klakson lebih sering.' : S.done >= 8 ? 'Satu kampung sudah hafal suara motor Anda.' : S.done >= 3 ? 'Lumayan! Lewat celah antar rumah bisa menghemat waktu.' : 'Ikuti panah kuning di atas motor, lalu lihat peta untuk memilih jalan.'; $('fS').hidden = !API || !S.money; $('fI').textContent = 'Nama terlihat oleh semua pemain'; $('bA').focus(); };

  // ---------- Bengkel ----------
  let from = 'menu';
  const drawShop = () => { $('gM').textContent = rp(garage.uang);
    $('gL').innerHTML = UPS.map(u => { const l = garage[u.id], cost = PRICES[l];
      return `<li><div><b>${u.name}</b><span>${u.info}</span><i role="img" aria-label="Tingkat ${l} dari ${PRICES.length}">${PRICES.map((_, k) => `<u class="${k < l ? 'f' : ''}"></u>`).join('')}</i></div><button id="up-${u.id}" data-u="${u.id}" ${!cost || cost > garage.uang ? 'disabled' : ''} aria-label="${cost ? `Beli ${u.name} ${rp(cost)}` : `${u.name} sudah maksimal`}">${cost ? rp(cost) : 'Maksimal'}</button></li>`; }).join(''); };
  const openShop = () => { from = S.mode; Object.assign(S, { x: warungs[0].x, z: warungs[0].z + 4, a: Math.PI / 2, v: 0, y: 0, vy: 0, lean: 0, steer: 0 }); drawShop(); show('shop'); };
  const closeShop = () => { snap = true; show(from); };
  $('gL').onclick = e => { const id = e.target.closest('button')?.dataset.u; if (!id) return; const cost = PRICES[garage[id]]; if (!cost || cost > garage.uang) return;
    audio(); garage.uang -= cost; garage[id]++; saveGarage(); dress(); drawShop(); sfx.cash(); if (id === 'klakson') setTimeout(sfx.horn, 450); const b = $('up-' + id); (b.disabled ? $('gB') : b).focus(); };
  $('bG').onclick = $('bE').onclick = openShop; $('gX').onclick = closeShop;

  // Panel misi hanya menutupi layar awal atau layar hasil, mode permainan tidak berubah
  const openMisi = () => { today(); $('mL').innerHTML = misiHtml(); $('mB').textContent = jumlahBeres() === misi.length ? 'Semua beres. Misi baru datang besok.' : `Selesaikan ketiganya untuk bonus ${rp(HADIAH_SEMUA)}. Misi berganti setiap hari.`; $('start').hidden = $('end').hidden = true; $('misi').hidden = false; $('mG').focus(); };
  const closeMisi = () => show(S.mode);
  $('bD').onclick = $('bF').onclick = openMisi; $('mX').onclick = closeMisi;

  // ---------- Pilih kampung ----------
  const drawDesa = () => { $('dM').textContent = rp(garage.uang);
    $('dL').innerHTML = [['sawah', 'Kampung Sawah', 'Jalan lurus dan banyak jalan pintas. Cocok untuk mulai.', !laut, 1], ['nelayan', 'Kampung Nelayan', `Di tepi laut. Cari jembatan untuk menyeberangi kanal dan awas kecebur dari dermaga. Bayaran +${NELAYAN.bonus * 100}%.`, laut, garage.nelayan]].map(([id, nama, info, aktif, punya]) =>
      `<li><div><b>${nama}</b><span>${info}</span></div><button id="ds-${id}" data-d="${id}" ${aktif || (!punya && garage.uang < NELAYAN.harga) ? 'disabled' : ''}>${aktif ? 'Di sini' : punya ? 'Pindah' : `Buka ${rp(NELAYAN.harga)}`}</button></li>`).join(''); };
  const openDesa = () => { drawDesa(); $('dN').textContent = ''; $('start').hidden = $('end').hidden = true; $('desa').hidden = false; $('dX').focus(); };
  $('dL').onclick = e => { const id = e.target.closest('button')?.dataset.d; if (!id) return;
    if (id === 'nelayan' && !garage.nelayan) { if (garage.uang < NELAYAN.harga) return; garage.uang -= NELAYAN.harga; garage.nelayan = 1; saveGarage(); audio(); sfx.cash(); drawDesa(); $('dN').textContent = 'Kampung Nelayan terbuka! Tekan Pindah untuk ke sana.'; $('ds-nelayan').focus(); return; }
    try { localStorage.setItem('kk-desa', id); } catch { $('dN').textContent = 'Browser ini tidak mengizinkan penyimpanan, jadi kampung tidak bisa dipindah.'; return; }
    e.target.closest('button').textContent = 'Menuju…'; location.reload(); };
  $('bV').onclick = $('bW').onclick = openDesa; $('dX').onclick = () => show(S.mode);

  // ---------- Papan skor bersama ----------
  // Hanya aktif di situs yang punya server skor. Versi offline tidak mengisi KK_API, jadi tombolnya tidak muncul.
  const API = window.KK_API || ''; let papan = null, tab = 'minggu';
  if (API) { document.body.classList.add('api'); $('bK').hidden = $('bL').hidden = false; }
  let akun = {}; try { akun = JSON.parse(localStorage.getItem('kk-akun')) || {}; } catch {}
  const saveAkun = () => { try { localStorage.setItem('kk-akun', JSON.stringify(akun)); } catch {} };
  const minta = async (method, body) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
    try { const q = await fetch(`${API}?kampung=${laut ? 2 : 1}`, { method, signal: c.signal, ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) }); const d = await q.json().catch(() => ({}));
      if (!q.ok) throw Object.assign(new Error(), { pesan: q.status === 429 ? 'Terlalu sering, coba sebentar lagi.' : d.pesan }); return d; } finally { clearTimeout(t); } };
  const drawPapan = msg => { const l = papan?.[tab] || []; $('kN').textContent = msg || (l.length ? '' : 'Belum ada skor. Jadilah yang pertama!');
    $('kL').replaceChildren(...l.map((p, k) => { const li = document.createElement('li'); if (p.tag === akun.tag) li.className = 'me'; for (const [t, x] of [['i', k + 1], ['b', p.nama], ['span', `${p.paket} paket`], ['strong', rp(p.skor)]]) { const e = document.createElement(t); e.textContent = x; li.append(e); } return li; }));
    $('kM').setAttribute('aria-pressed', tab === 'minggu'); $('kS').setAttribute('aria-pressed', tab === 'semua'); $('kH').hidden = !akun.tag; };
  $('kD').textContent = DESA;
  const openPapan = async baru => { $('start').hidden = $('end').hidden = true; $('papan').hidden = false; $('kX').focus(); if (baru !== true) { papan = null; drawPapan('Memuat papan skor…'); try { papan = await minta('GET'); drawPapan(); } catch { drawPapan('Papan skor tidak bisa dimuat. Periksa internet Anda.'); } } else drawPapan(); };
  $('bK').onclick = $('bL').onclick = openPapan; $('kX').onclick = () => show(S.mode);
  $('kM').onclick = () => { tab = 'minggu'; if (papan) drawPapan(); }; $('kS').onclick = () => { tab = 'semua'; if (papan) drawPapan(); };
  $('kH').onclick = async () => { const b = $('kH'); if (!b.dataset.yakin) { b.dataset.yakin = 1; b.textContent = 'Yakin? Tekan lagi untuk menghapus'; return; } delete b.dataset.yakin; b.textContent = 'Hapus skor saya';
    try { papan = await minta('DELETE', { kunci: akun.kunci }); akun = {}; saveAkun(); drawPapan('Skor Anda sudah dihapus.'); } catch { drawPapan('Gagal menghapus, coba lagi.'); } };
  $('fN').value = akun.nama || '';
  $('fS').onsubmit = async e => { e.preventDefault(); if (S.sent) return; const nama = $('fN').value.trim(); if (nama.length < 2) { $('fI').textContent = 'Isi nama dulu, minimal 2 huruf.'; return; }
    if (!akun.kunci) akun.kunci = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
    akun.nama = nama; saveAkun(); S.sent = true; $('fB').disabled = true; $('fI').textContent = 'Mengirim…';
    try { const d = await minta('POST', { kunci: akun.kunci, nama, skor: S.money, paket: S.done }); papan = d; akun.tag = d.tag; saveAkun(); $('fS').hidden = true; tab = 'minggu'; if (S.mode === 'end') { await openPapan(true); $('kN').textContent = `Terkirim! Anda peringkat ${d.peringkat} minggu ini.`; } }
    catch (x) { S.sent = false; $('fI').textContent = x.pesan || 'Gagal mengirim. Periksa internet lalu coba lagi.'; } finally { $('fB').disabled = false; } };

  // ---------- Kendali ----------
  addEventListener('keydown', e => { if (/^(Arrow|Space)/.test(e.code) && S.mode === 'play') e.preventDefault(); if (e.repeat) return; if (S.mode === 'play') key[e.code] = 1; if (e.code === 'KeyH') horn(); if (e.code === 'Escape' && !($('misi').hidden && $('papan').hidden && $('desa').hidden)) { closeMisi(); return; } if (e.code === 'Escape' && S.mode === 'shop') { closeShop(); return; } if (e.code === 'KeyP' || e.code === 'Escape') S.mode === 'pause' ? resume() : pause(); });
  addEventListener('keyup', e => { key[e.code] = 0; }); addEventListener('blur', pause); document.addEventListener('visibilitychange', () => document.hidden && pause());
  // Tiap sisi layar jadi satu daerah sentuh. Jari boleh digeser antar tombol tanpa diangkat, dan sentuhan yang sedikit meleset masuk ke tombol terdekat.
  const daerah = (el, isi) => { const jari = new Map();
    const segar = () => { for (const [id, k] of isi) { const on = [...jari.values()].includes(id); key[k] = on ? 1 : 0; $(id).classList.toggle('on', on); } };
    const dekat = e => { let id, d = Infinity; for (const [q] of isi) { const r = $(q).getBoundingClientRect(), v = Math.hypot(Math.max(r.left - e.clientX, 0, e.clientX - r.right), Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)); if (v < d) { d = v; id = q; } } return id; };
    el.onpointerdown = e => { if (e.target.id === 'tH') return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} jari.set(e.pointerId, dekat(e)); segar(); };
    el.onpointermove = e => { if (!jari.has(e.pointerId)) return; const id = dekat(e); if (jari.get(e.pointerId) !== id) { jari.set(e.pointerId, id); segar(); } };
    el.onpointerup = el.onpointercancel = el.onlostpointercapture = e => { if (jari.delete(e.pointerId)) segar(); }; };
  daerah($('kiri'), [['tL', 'ArrowLeft'], ['tR', 'ArrowRight']]); daerah($('kanan'), [['tB', 'ArrowDown'], ['tG', 'ArrowUp']]);
  $('tH').onpointerdown = horn; addEventListener('contextmenu', e => e.preventDefault());
  const useTouch = () => document.body.classList.add('touch'); if (matchMedia('(pointer: coarse)').matches) useTouch(); addEventListener('touchstart', useTouch, { once: true, passive: true });
  $('bS').onclick = $('bA').onclick = $('gB').onclick = $('mG').onclick = $('bR').onclick = begin; $('bP').onclick = pause; $('bC').onclick = resume; $('bZ').onclick = $('bY').onclick = keMenu; $('bH').onclick = () => { sudahPandu = false; begin(); };
  const NAMA_GRAFIK = { auto: 'otomatis', halus: 'halus', ringan: 'ringan' }, grafikText = () => { for (const id of ['bI', 'bJ']) $(id).textContent = `Grafik: ${NAMA_GRAFIK[grafik]}`; };
  $('bI').onclick = $('bJ').onclick = () => { grafik = { auto: 'halus', halus: 'ringan', ringan: 'auto' }[grafik]; tingkat = grafik === 'ringan' ? 2 : 0; try { localStorage.setItem('kk-grafik', grafik); localStorage.removeItem('kk-grafik-auto'); } catch {} Object.assign(awas, { tunda: 2, detik: 0, n: 0, awal: 0 }); pasangGrafik(); size(); grafikText(); }; grafikText();
  const musikText = () => { for (const id of ['bN', 'bO']) { $(id).textContent = musikOn ? 'Musik: nyala' : 'Musik: mati'; $(id).setAttribute('aria-pressed', musikOn); } };
  const gantiMusik = () => { musikOn = !musikOn; try { localStorage.setItem('kk-musik', +musikOn); } catch {} audio(); musikText(); }; $('bN').onclick = $('bO').onclick = gantiMusik; musikText();
  for (const e of ['pointerup', 'click', 'keydown']) addEventListener(e, () => { if (ac?.state !== 'running') audio(); }, true);
  document.addEventListener('visibilitychange', () => { if (document.hidden) ac?.suspend(); else ac?.resume(); });
  addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && e.target.tagName !== 'INPUT') gantiMusik(); });
  const muteText = () => { $('bM').textContent = muted ? 'Senyap' : 'Suara'; $('bM').setAttribute('aria-pressed', muted); }; $('bM').onclick = () => { muted = !muted; muteText(); $('bM').blur(); }; muteText();
  const size = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); cam.aspect = w / h;
    if (S.mode === 'menu' || S.mode === 'shop') { cam.fov = S.mode === 'shop' ? 48 : 62; w > 600 ? cam.setViewOffset(w, h, -Math.min(430, w) / 2, 0, w, h) : cam.setViewOffset(w, h, 0, h * (S.mode === 'shop' ? .38 : .3), w, h); } else cam.clearViewOffset();
    cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  const step = dt => { crowd(dt); if (S.mode === 'play') { drive(dt); panduan(dt); if (!S.pandu) S.time -= dt; if (S.time <= 0) finish(); } };

  addEventListener('click', e => { const k = e.target.closest?.('.sky button')?.dataset.s; if (!k) return; sky[k] = !sky[k]; try { localStorage.setItem('kk-sky', JSON.stringify(sky)); } catch {} paintSky(); });

  const badge = () => document.querySelector('script[data-netlify-site-id]') && document.body.classList.add('badge'); badge(); addEventListener('DOMContentLoaded', badge); addEventListener('load', badge);

  // ---------- Mulai ----------
  fresh(); paintSky();
  if (S.mode === 'menu') show('menu');
  $('bS').disabled = false; $('bS').textContent = 'Mulai antar'; tulisRekor();
  window.kurir = { S, garage, key, CFG, solids, step, laut, arah, warungs, homes, diAir, sky, grafik: () => tingkat, info: () => renderer.info.render, PELANGGAN, muatan, paintSky, daily, track, MISI, misi: () => misi };   // untuk coba-coba lewat konsol
  let prev = performance.now();
  renderer.setAnimationLoop(now => { const dt = Math.min(.1, (now - prev) / 1000), t = now / 1000; awasi(now - prev); prev = now;
    if (S.mode !== 'pause') for (let r = dt; r > 1e-5; r -= .02) step(Math.min(r, .02));
    if ((toastT -= dt) < 0) { $('toast').classList.remove('on'); if (pesan.length && S.mode === 'play') { toast(pesan.shift(), 'good'); sfx.cash(); } }
    if (engG) { eng.frequency.value = 48 + Math.abs(S.v) * 7; engG.gain.value = S.mode === 'play' && !muted ? .035 + Math.abs(S.v) * .0015 : 0; }
    musik();
    if (rainG) rainG.gain.value = sky.hujan && !muted && S.mode !== 'pause' ? .05 : 0;
    if (S.mode === 'play' && sky.malam && !sky.hujan && (chirp -= dt) < 0) { chirp = .8 + Math.random() * 1.6; sfx.cricket(); }
    if (S.mode !== 'pause') { thunder(dt); const c = S.mode === 'menu' ? cam.position : S; rainStep(dt, c.x, c.z); }
    view(dt, t); if (S.mode === 'play') hud(t); renderer.render(scene, cam); });
};
boot();
}
