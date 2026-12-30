/* MOTOR DEL JUEGO: vista 3D por trazado de rayos, movimiento, combos y resultados. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`);
  const CLAVE = "turno-seguro-3d-persecucion", N = ARTE.N;
  const calma = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Estado ---------- */
  let modo = "titulo";        // titulo, explorar, combo, accion, retro, fin
  let zona = 0, salud = 100, puntos = 0, caidas = 0;
  let primer = {};            // id del peligro -> ¿acertó al primer intento?
  let epp = [];               // estaciones con EPP encontrado
  let usados = [];            // botiquines gastados
  let peligros = [], cosas = [];
  const jug = { ...INICIO };
  const puertas = [0, 0, 0, 0, 0]; // 0 cerrada, 1 abierta
  let rival = null, combos = [], tecleado = [], relojCombo = 0, alSeguir = null, desdePanel = 0;
  let aire = 1, agotado = false;  // energía para correr
  let gestoAccion = null;         // paso del combo que se está viendo
  let secuencia = null;           // repetición completa de la acción elegida
  let latido = 0;
  let golpe = 0, temblor = 0, rojo = 0, embestida = 0, paso = 0, incl = 0, chispas = [], gesto = "", gestoT = 0, pausa = 0;

  function montar() {
    peligros = ESTACIONES.flatMap((e, z) => e.peligros.map(p => ({ ...p, z, vivo: true, x0: p.x, y0: p.y, brillo: 0, quieto: 0, caza: 0, talla: 1 })));
    cosas = [...ESTACIONES.map((e, z) => ({ ...e.epp, z, tipo: "epp" })), ...BOTIQUINES.map((b, i) => ({ ...b, i, dibujo: "botiquin", tipo: "botiquin" }))];
  }
  const quedan = z => peligros.filter(p => p.z === z && p.vivo).length;

  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify({ zona, salud, puntos, caidas, primer, epp, usados, vencidos: peligros.filter(p => !p.vivo).map(p => p.id) })); } catch { /* sin almacenamiento */ }
  }
  const borrar = () => { try { localStorage.removeItem(CLAVE); } catch { /* nada */ } };
  function leer() {
    try { const g = JSON.parse(localStorage.getItem(CLAVE)); return g && ENTRADAS[g.zona] && Array.isArray(g.vencidos) && g.vencidos.length ? g : null; } catch { return null; }
  }
  function iniciar(g) {
    montar();
    ({ zona, salud, puntos, caidas, primer, epp, usados } = g || { zona: 0, salud: 100, puntos: 0, caidas: 0, primer: {}, epp: [], usados: [] });
    for (const p of peligros) if (g?.vencidos.includes(p.id)) p.vivo = false;
    cosas = cosas.filter(c => c.tipo === "epp" ? !epp.includes(c.z) : !usados.includes(c.i));
    ESTACIONES.forEach((_, z) => puertas[z] = quedan(z) ? 0 : 1);
    Object.assign(jug, ENTRADAS[zona]);
    chispas = []; rojo = 0; rival = null; secuencia = gestoAccion = null; aire = 1; agotado = false; despertar(zona);
    $("titulo").hidden = true; $("final").hidden = true; $("panel").hidden = true; $("consola").hidden = false;
    modo = "explorar"; medir(); barra(); anunciar();
  }
  const anunciar = () => avisar(zona || !quedan(0) ? `Estación ${zona + 1}: ${ESTACIONES[zona].nombre}. Peligro: ${ESTACIONES[zona].peligro.toLowerCase()}` : "¡Escapa de los peligros! Si te encuentran, véncelos. Con B corres.", 5);

  // Los monstruos de una estación salen a cazar cuando el jugador entra
  const despertar = z => { for (const p of peligros) if (p.z === z && p.vivo && !p.caza) { p.caza = .01; p.quieto = CONFIG.ventaja + (peligros.filter(q => q.z === z).indexOf(p)) * 1.5; } };

  /* ---------- Caminos: distancia de cada casilla a un punto, rodeando muebles ---------- */
  const ANCHO = MAPA[0].length;
  function campo(x, y) {
    const d = new Int16Array(ANCHO * MAPA.length).fill(-1), cola = [Math.floor(y) * ANCHO + Math.floor(x)];
    d[cola[0]] = 0;
    for (let i = 0; i < cola.length; i++) for (const s of [1, -1, ANCHO, -ANCHO]) {
      const n = cola[i] + s, X = n % ANCHO, Y = n / ANCHO | 0;
      if (n >= 0 && n < d.length && d[n] < 0 && libre(X + .5, Y + .5)) { d[n] = d[cola[i]] + 1; cola.push(n); }
    }
    return d;
  }
  function siguienteCasilla(d, x, y) {
    const c = Math.floor(y) * ANCHO + Math.floor(x); let m = c;
    for (const s of [1, -1, ANCHO, -ANCHO]) if (d[c + s] >= 0 && (d[m] < 0 || d[c + s] < d[m])) m = c + s;
    return { x: m % ANCHO + .5, y: (m / ANCHO | 0) + .5 };
  }
  let rastro = null, rastroDe = "";
  function perseguir(dt) {
    const clave = `${Math.floor(jug.x)},${Math.floor(jug.y)},${puertas.map(p => p > .8)}`;
    if (clave !== rastroDe) { rastro = campo(jug.x, jug.y); rastroDe = clave; }
    for (const p of peligros) {
      if (!p.vivo || !p.caza) continue;
      if (p.quieto > 0) { p.quieto -= dt; continue; }
      p.caza += dt;
      const d = Math.hypot(jug.x - p.x, jug.y - p.y), directo = veo(p, d);
      if (d < 1.25 && directo) return enfrentar(p);
      const v = Math.min(CONFIG.velocidadMaxima, CONFIG.velocidad[p.z] + CONFIG.aceleracion * p.caza) * dt;
      const ir = m => {
        const ox = m.x - p.x, oy = m.y - p.y, l = Math.hypot(ox, oy) || 1, nx = p.x + ox / l * Math.min(v, l), ny = p.y + oy / l * Math.min(v, l);
        if (!cabe(nx, ny, .2)) return false;
        p.x = nx; p.y = ny; return true;
      };
      if (!(directo && ir(jug))) { const s = siguienteCasilla(rastro, p.x, p.y); if (!ir(s)) ir({ x: Math.floor(p.x) + .5, y: Math.floor(p.y) + .5 }); }
      // Que no se encimen entre ellos
      for (const q of peligros) if (q !== p && q.vivo && q.caza) { const sx = p.x - q.x, sy = p.y - q.y, s = Math.hypot(sx, sy); if (s < .8 && s > .01 && cabe(p.x + sx * dt, p.y + sy * dt, .2)) { p.x += sx * dt; p.y += sy * dt; } }
    }
  }
  const cazando = () => peligros.filter(p => p.vivo && p.caza);
  const cerca = () => Math.min(99, ...cazando().map(p => Math.hypot(p.x - jug.x, p.y - jug.y)));
  // Crítico: el próximo error detiene el turno
  const critico = () => salud <= (epp.includes(zona) ? CONFIG.danioConEPP : CONFIG.danio);
  // Hacia dónde guiar: al botiquín si está grave, o a la puerta que se abrió
  function destino() {
    if (critico()) {
      const d = campo(jug.x, jug.y), a = c => d[Math.floor(c.y) * ANCHO + Math.floor(c.x)];
      const b = cosas.filter(c => c.tipo === "botiquin" && a(c) >= 0).sort((p, q) => a(p) - a(q))[0];
      if (b) return b;
    }
    if (!quedan(zona)) return ENTRADAS[zona + 1] || { x: .5, y: 11.5 };
    return null;
  }

  /* ---------- Sonido (generado, sin archivos) ---------- */
  let audio = null, mudo = false, compas = 0, proxima = 0;
  function prender() { if (!audio) try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { mudo = true; } audio?.resume?.(); }
  function tono(f, dur, tipo = "square", vol = .05, hasta = f, cuando = 0) {
    if (!audio || mudo) return;
    const t = audio.currentTime + cuando, o = audio.createOscillator(), g = audio.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(hasta, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
  }
  const son = {
    boton: i => tono(330 * 1.19 ** i, .1), roto: () => tono(150, .2, "square", .05, 90), golpe: () => tono(420, .3, "sawtooth", .08, 50),
    dolor: () => { tono(200, .45, "sawtooth", .1, 45); }, item: () => [523, 659, 784].forEach((f, i) => tono(f, .12, "square", .05, f, i * .08)),
    victoria: () => [392, 523, 659, 1046].forEach((f, i) => tono(f, .16, "square", .05, f, .15 + i * .09)), puerta: () => tono(60, .8, "sawtooth", .07, 140), rival: () => tono(90, .5, "sawtooth", .08, 170)
  };
  const BAJO = [0, 0, 12, 0, 0, 10, 0, 0, 8, 0, 0, 7, 0, 5, 7, 10]; // línea de bajo del turno
  function musica() {
    if (!audio || mudo || document.hidden || !["explorar", "combo"].includes(modo)) { proxima = 0; return; }
    if (audio.currentTime < proxima) return;
    proxima = audio.currentTime + (modo === "combo" || cerca() < 3 ? .14 : .2);
    tono(55 * 2 ** (BAJO[compas++ % 16] / 12), .16, "triangle", .1);
  }
  const vibrar = ms => { try { navigator.vibrate?.(ms); } catch { /* no disponible */ } };

  /* ---------- Vista 3D ---------- */
  const lienzo = $("vista"), ctx = lienzo.getContext("2d");
  let W = 0, H = 0, foco = 0, img, buf, fondo;
  function medir() {
    const c = $("pantalla").getBoundingClientRect();
    if (!c.width || !c.height) return;
    W = Math.round(Math.min(320, Math.max(170, c.width / 2.1))); H = Math.max(60, Math.round(W * c.height / c.width));
    if (H > 300) { W = Math.round(W * 300 / H); H = 300; }
    lienzo.width = W; lienzo.height = H; foco = Math.max(W / 1.3, H * .62);
    img = ctx.createImageData(W, H); buf = new Uint32Array(img.data.buffer); fondo = new Float32Array(W);
  }
  const celda = (x, y) => MAPA[y]?.[x] ?? "#";
  const esPuerta = c => c >= "1" && c <= "5";
  const libre = (x, y) => { const c = celda(Math.floor(x), Math.floor(y)); return c === "." || (esPuerta(c) && puertas[c - 1] > .8); };
  const cabe = (x, y, q = .22) => libre(x - q, y - q) && libre(x + q, y - q) && libre(x - q, y + q) && libre(x + q, y + q);
  const luz = d => Math.max(.3, 1 - Math.round(d * 1.6) / 1.6 * .085); // sombra por escalones
  const tinte = (c, s) => (255 << 24 | ((c >> 16 & 255) * s) << 16 | ((c >> 8 & 255) * s) << 8 | (c & 255) * s) >>> 0;

  function dibujarMundo(ahora) {
    const sx = temblor > 0 && !calma ? (Math.random() - .5) * temblor * 10 : 0;
    const hz = Math.round(H / 2 + incl + (calma ? 0 : Math.sin(paso * 9) * 1.5)) + Math.round(sx);
    const dx = Math.cos(jug.a), dy = Math.sin(jug.a), pl = W / 2 / foco, px = -dy * pl, py = dx * pl;

    // Piso y techo
    for (let y = 0; y < H; y++) {
      const k = Math.abs(y - hz) + .5, d = .5 * foco / k;
      if (d > 16) { buf.fill(0xff2a2826, y * W, y * W + W); continue; }
      const s = luz(d), bajo = y >= hz, ax = d * 2 * px / W, ay = d * 2 * py / W;
      let fx = jug.x + d * (dx - px), fy = jug.y + d * (dy - py), o = y * W;
      for (let x = 0; x < W; x++, fx += ax, fy += ay) {
        const t = ((fy * N & N - 1) * N) + (fx * N & N - 1);
        buf[o++] = tinte(bajo ? ARTE.pisos[zonaDe(Math.floor(fx), Math.floor(fy))][t] : ARTE.techo[t], s);
      }
    }
    // Paredes, muebles y puertas
    for (let x = 0; x < W; x++) {
      const cam = 2 * (x + .5) / W - 1, rx = dx + px * cam, ry = dy + py * cam;
      let mx = Math.floor(jug.x), my = Math.floor(jug.y), ax = mx, ay = my;
      const ex = Math.abs(1 / rx), ey = Math.abs(1 / ry), ix = rx < 0 ? -1 : 1, iy = ry < 0 ? -1 : 1;
      let tx = (rx < 0 ? jug.x - mx : mx + 1 - jug.x) * ex, ty = (ry < 0 ? jug.y - my : my + 1 - jug.y) * ey;
      let lado = 0, d = 0, u = 0, tex = ARTE.paredes[0];
      for (let n = 0; n < 60; n++) {
        ax = mx; ay = my;
        if (tx < ty) { d = tx; tx += ex; mx += ix; lado = 0; } else { d = ty; ty += ey; my += iy; lado = 1; }
        const c = celda(mx, my);
        if (c === ".") continue;
        u = lado ? jug.x + d * rx : jug.y + d * ry; u -= Math.floor(u);
        if (esPuerta(c)) { if (u < puertas[c - 1]) continue; u -= puertas[c - 1]; tex = c === "5" ? ARTE.texturas.salida : ARTE.texturas.puerta; }
        else tex = ARTE.texturas[c] || ARTE.paredes[zonaDe(ax, ay)];
        break;
      }
      d = Math.max(d, .05); fondo[x] = d;
      const alto = foco / d, y0 = hz - alto / 2, s = luz(d) * (lado ? .82 : 1), tu = Math.min(N - 1, u * N | 0);
      const a = Math.max(0, Math.ceil(y0)), b = Math.min(H, Math.ceil(y0 + alto)), dv = N / alto;
      let v = (a - y0) * dv;
      for (let y = a, o = a * W + x; y < b; y++, o += W, v += dv) buf[o] = tinte(tex[(Math.min(N - 1, v | 0)) * N + tu], s);
    }
    // Monstruos y objetos, de lejos a cerca
    const vis = [];
    for (const p of peligros) if (p.vivo) vis.push({ p, dib: ARTE.sprites[p.monstruo], tam: .82 * p.talla, sube: calma || p.quieto > 0 ? 0 : Math.abs(Math.sin(ahora / 130 + p.x0)) * .09 });
    for (const c of cosas) vis.push({ p: c, dib: ARTE.sprites[c.dibujo], tam: .42, sube: .1 + (calma ? 0 : Math.sin(ahora / 350) * .04) });
    for (const v of vis) { const ox = v.p.x - jug.x, oy = v.p.y - jug.y; v.d = ox * dx + oy * dy; v.l = -ox * dy + oy * dx; }
    vis.sort((a, b) => b.d - a.d);
    for (const v of vis) {
      let d = v.d; if (d < .2) continue;
      if (v.p === rival) d = Math.max(.5, d - embestida * .8);
      const t = foco / d * v.tam, cx = W / 2 + v.l / d * foco, pie = hz + (.5 - v.sube) * foco / d;
      v.p.sx = cx; v.p.sy = pie - t / 2; v.p.st = t;
      const s = luz(d), blanco = v.p.brillo > 0;
      const x0 = Math.max(0, Math.ceil(cx - t / 2)), x1 = Math.min(W, Math.ceil(cx + t / 2)), y0 = Math.max(0, Math.ceil(pie - t)), y1 = Math.min(H, Math.ceil(pie));
      for (let x = x0; x < x1; x++) {
        if (fondo[x] < d) continue;
        const tu = Math.min(N - 1, (x - cx + t / 2) / t * N | 0);
        for (let y = y0; y < y1; y++) { const c = v.dib[Math.min(N - 1, (y - pie + t) / t * N | 0) * N + tu]; if (c && !(v.p.quieto > 0 && modo === "explorar" && (x + y) % 2 && ahora % 400 < 200)) buf[y * W + x] = blanco ? 0xffffffff : tinte(c, s); }
      }
    }
    // Espátula en la mano
    if (gestoAccion) dibujarAccion();
    else if (modo !== "titulo") {
      const t = Math.round(Math.min(W * .42, H * .4)), g = Math.sin(Math.min(1, golpe) * Math.PI);
      const suelo = modo === "explorar" ? H : hz + foco * .62, mx = W * (modo === "explorar" ? .98 : 1.1) - t - g * W * .3 + (calma ? 0 : Math.sin(paso * 4.5) * 4), my = suelo - t * .93 - g * H * .1 + (calma ? 0 : Math.abs(Math.cos(paso * 4.5)) * 4);
      for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) {
        const c = ARTE.mano[(y / t * N | 0) * N + (x / t * N | 0)], X = Math.round(mx + x), Y = Math.round(my + y);
        if (c && X >= 0 && X < W && Y >= 0 && Y < H) buf[Y * W + X] = c;
      }
    }
    for (const c of chispas) { const X = c.x | 0, Y = c.y | 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (X + i >= 0 && X + i < W && Y + j >= 0 && Y + j < H) buf[(Y + j) * W + X + i] = c.c; }
    if (rojo > 0) for (let i = 0; i < buf.length; i++) if (((i % W) + (i / W | 0)) % 2 < rojo * 2) { const c = buf[i]; buf[i] = (255 << 24 | (c >> 17 & 127) << 16 | (c >> 9 & 127) << 8 | 215) >>> 0; }
    if (modo === "explorar") { alertas(ahora); plano(ahora); }
    ctx.putImageData(img, 0, 0);
  }
  // Dibuja un sprite cuadrado con giro y espejo, encima de todo
  function estampar(d, cx, cy, t, giro = 0, espejo = false) {
    const co = Math.cos(giro), se = Math.sin(giro), q = Math.ceil(t * (giro ? .72 : .5));
    for (let y = -q; y < q; y++) for (let x = -q; x < q; x++) {
      const X = Math.round(cx + x), Y = Math.round(cy + y); if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      let u = ((x * co + y * se) / t + .5) * N | 0; const v = ((y * co - x * se) / t + .5) * N | 0;
      if (u < 0 || v < 0 || u >= N || v >= N) continue;
      if (espejo) u = N - 1 - u;
      const c = d[v * N + u]; if (c) buf[Y * W + X] = c;
    }
  }
  // Cada gesto devuelve [x, y, tamaño, giro] según el avance u (de 0 a 1)
  const suave = u => 1 - (1 - Math.min(1, u)) ** 3;
  const GESTOS = {
    poner: u => [0, .9 * (1 - suave(u * 2.2)), 1 + .15 * Math.max(0, .15 - Math.abs(u - .5)) * 6, 0],
    frotar: u => [Math.sin(u * 19) * .5, .1 + Math.cos(u * 38) * .06, 1, Math.sin(u * 19) * .25],
    alzar: u => [0, .8 - 1.05 * suave(u * 1.6), 1, 0],
    cortar: u => [.1 - u * .25, -.3 + Math.abs(Math.sin(u * 9.4)) * .5, 1, -.35 + Math.abs(Math.sin(u * 9.4)) * .35],
    girar: u => [0, .05, 1, suave(u * 1.3) * Math.PI],
    empujar: u => [0, .45 - .6 * suave(u * 1.3), 1.25 - .6 * suave(u * 1.3), 0],
    jalar: u => [0, -.25 + .5 * suave(u * 1.3), .55 + .7 * suave(u * 1.3), 0],
    golpear: u => [0, .5 - .65 * Math.abs(Math.sin(u * 6.3)), 1, .3 * Math.sin(u * 6.3)],
    pasar: u => [-1.1 + u * 2.2, .3 - Math.abs(Math.sin(u * 9.4)) * .3, 1, 0],
    grita: u => [Math.sin(u * 50) * .03, -.05, .75 + .4 * suave(u * 3), 0],
    mirar: u => [Math.sin(u * 6.3) * .12, 0, .9 + .15 * suave(u * 2), 0]
  };
  const SIN_MANOS = ["globo", "bota", "alto", "dedos", "garra", "ojo", "fuego", "latex", "termicos", "espalda", "rodillas", "grifo", "iman"];
  const visible = () => $("panel").hidden ? H : H * Math.max(.2, 1 - $("panel").offsetHeight / $("pantalla").clientHeight);
  function dibujarAccion() {
    const { paso: [, gesto, util], u } = gestoAccion, ve = visible(), completa = modo === "accion", t = Math.min(W * .5, ve * (completa ? .4 : .62));
    let [x, y, k, giro] = GESTOS[gesto](calma ? .5 : u);
    const cx = W / 2 + x * t, cy = ve * (completa ? .7 : .62) + y * t, q = t * k;
    if (!SIN_MANOS.includes(util)) {
      const h = t * .62;
      estampar(ARTE.puno, cx - q * .5, cy + q * .3 + h * .25, h); estampar(ARTE.utiles[util], cx, cy, q, giro); estampar(ARTE.puno, cx + q * .5, cy + q * .3 + h * .25, h, 0, true);
    } else estampar(ARTE.utiles[util], cx, cy, q, giro);
  }
  // Bordes rojos: por dónde viene un monstruo que no ves, y peligro crítico
  function alertas(ahora) {
    const pinta = (a, b) => { for (let y = 0; y < H; y++) for (let x = a; x < b; x++) if ((x + y) % 2) buf[y * W + x] = 0xff1c2ad4; };
    const late = ahora % 500 < 300 || calma;
    for (const p of cazando()) {
      const ox = p.x - jug.x, oy = p.y - jug.y, d = Math.hypot(ox, oy); if (d > 5 || p.quieto > 0 || !late) continue;
      const g = Math.atan2(oy, ox) - jug.a, r = Math.atan2(Math.sin(g), Math.cos(g)), n = Math.round(W * (.09 - d * .012)); if (Math.abs(r) < .6) continue;
      if (r < 0) pinta(0, n); else pinta(W - n, W);
    }
    if (critico() && late) for (let x = 0; x < W; x++) for (const y of [0, 1, 2, 3, H - 1, H - 2, H - 3, H - 4]) if ((x + y) % 2) buf[y * W + x] = 0xff1c2ad4;
    const m = destino(); // flecha guía
    if (m) {
      const s = siguienteCasilla(campo(m.x, m.y), jug.x, jug.y), f = Math.hypot(m.x - jug.x, m.y - jug.y) < 1.5 ? m : s;
      const g = Math.atan2(f.y - jug.y, f.x - jug.x) - jug.a, cx = W / 2, cy = 26, dx = Math.sin(g), dy = -Math.cos(g), col = critico() ? 0xff1c2ad4 : 0xff5cc06a;
      for (let y = -13; y <= 13; y++) for (let x = -13; x <= 13; x++) {
        const a = x * dx + y * dy, l = Math.abs(-x * dy + y * dx), dentro = e => (a > 0 && a < 11 + e && l < (11 + e - a) * .85) || (a <= 0 && a > -9 - e && l < 3 + e);
        if (dentro(1.6)) { const i = (cy + y) * W + (cx + x | 0); if (i >= 0 && i < buf.length) buf[i] = dentro(0) ? col : 0xffffffff; }
      }
    }
  }
  function plano(ahora) { // mapa pequeño, arriba a la derecha
    const k = 2, w = MAPA[0].length, X0 = W - w * k - 4, Y0 = 4;
    const punto = (x, y, c, q = k) => { for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) { const X = X0 + Math.round(x * k) + i, Y = Y0 + Math.round(y * k) + j; if (X >= 0 && X < W && Y >= 0 && Y < H) buf[Y * W + X] = c; } };
    const parpadeo = ahora % 600 < 300;
    MAPA.forEach((f, y) => [...f].forEach((c, x) => punto(x, y, c === "." ? 0xff4a4440 : esPuerta(c) ? (puertas[c - 1] ? (c - 1 === zona && parpadeo ? 0xffffffff : 0xff5cc06a) : 0xff30c2f2) : 0xffb1b4a9)));
    for (const c of cosas) if (c.tipo === "botiquin") { if (!critico() || parpadeo) punto(c.x - .7, c.y - .7, 0xffffffff, critico() ? 4 : 2); } else if (c.z === zona) punto(c.x - .5, c.y - .5, 0xfff0c040);
    for (const p of peligros) if (p.vivo && p.caza) punto(p.x - .7, p.y - .7, 0xff2030ff, 3);
    for (let i = 0; i < w * k; i++) { const c = i < aire * w * k ? (agotado ? 0xff1c2ad4 : 0xff30c2f2) : 0xff4a4440; for (let j = 0; j < 3; j++) { const o = (Y0 + MAPA.length * k + 2 + j) * W + X0 + i; if (o < buf.length) buf[o] = c; } }
    punto(jug.x - .7, jug.y - .7, 0xffffffff, 3); punto(jug.x + Math.cos(jug.a) * 1.3 - .5, jug.y + Math.sin(jug.a) * 1.3 - .5, 0xffffffff);
  }

  /* ---------- Barra inferior ---------- */
  function rostro() {
    const k = gestoT > 0 ? gesto : salud > 60 ? "bien" : salud > 40 ? "regular" : "mal";
    if (rostro.ultimo === k) return;
    rostro.ultimo = k;
    const c = $("cara").getContext("2d"), i = c.createImageData(32, 32);
    new Uint32Array(i.data.buffer).set(ARTE.caras[k]); c.putImageData(i, 0, 0);
  }
  const gesticular = (g, s) => { gesto = g; gestoT = s; };
  function barra() {
    const total = ESTACIONES[zona].peligros.length;
    $("b-salud").textContent = `${salud}%`; $("b-salud").classList.toggle("baja", salud <= 40);
    $("b-peligros").textContent = `${total - quedan(zona)}/${total}`;
    $("b-puntos").textContent = puntos; $("b-epp").textContent = epp.includes(zona) ? "Sí" : "No";
  }
  let avisoT = 0;
  function avisar(texto, s = 3) { $("aviso").innerHTML = `<span>${esc(texto)}</span>`; avisoT = s; }

  /* ---------- Combate por combos ---------- */
  const BOTONES = ["U", "D", "L", "R", "A", "B"], GIRO = { U: 0, R: 90, D: 180, L: 270 };
  const NOMBRE = { U: "arriba", D: "abajo", L: "izquierda", R: "derecha", A: "A", B: "B" };
  const tecla = b => `<kbd class="${b}" aria-label="${NOMBRE[b]}">${b in GIRO ? `<svg viewBox="0 0 16 16" style="transform:rotate(${GIRO[b]}deg)"><path d="M8 1l7 7h-4v7H5V8H1z"/></svg>` : b}</kbd>`;
  const mezclar = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function enfrentar(p) {
    rival = p; modo = "combo"; p.talla = 1; gestoAccion = null; tecleado = []; relojCombo = 0; soltar();
    // Cada acción empieza con un botón distinto; el resto del combo se sortea
    const primeros = mezclar(BOTONES);
    combos = mezclar(p.acciones).map((a, i) => ({ ...a, teclas: a.pasos.map((_, k) => k ? BOTONES[Math.random() * 6 | 0] : primeros[i]) }));
    const e = $("panel");
    e.className = "";
    e.innerHTML = `<h2>¡Te encontró ${esc(p.nombre)}!</h2><p>${esc(p.situacion)}</p>` +
      combos.map(c => `<div class="accion">${esc(c.texto)}<div class="teclas">${c.teclas.map(tecla).join("")}</div></div>`).join("") + `<div id="tiempo"><i></i></div>`;
    e.hidden = false; e.scrollTop = 0; $("aviso").innerHTML = "";
    son.rival();
  }
  function pintarCombo() {
    const filas = $("panel").querySelectorAll(".accion");
    combos.forEach((c, i) => {
      const va = tecleado.length && tecleado.every((b, k) => c.teclas[k] === b);
      filas[i].classList.toggle("viva", Boolean(va)); filas[i].classList.toggle("fuera", tecleado.length > 0 && !va);
      filas[i].querySelectorAll("kbd").forEach((k, j) => k.classList.toggle("ok", Boolean(va) && j < tecleado.length));
    });
  }
  function gritar(t) { const e = $("paso"); e.textContent = t; e.classList.remove("va"); void e.offsetWidth; e.classList.add("va"); }
  function romper(t) { tecleado = []; relojCombo = 0; son.roto(); gritar(t); pintarCombo(); }
  function teclearCombo(b) {
    if (pausa > 0) return;
    const c = combos.find(c => [...tecleado, b].every((t, k) => c.teclas[k] === t));
    if (!c) return tecleado.length ? romper("¡Combo roto!") : son.roto();
    tecleado.push(b); relojCombo = CONFIG.segundosPorBoton;
    son.boton(tecleado.length); actuar(c.pasos[tecleado.length - 1]); pintarCombo();
    if (tecleado.length === c.teclas.length) { relojCombo = 0; pausa = .3; alPausar = () => representar(c); }
  }
  let alPausar = null;
  const actuar = paso => { gestoAccion = { paso, u: 0 }; gritar(paso[0]); };
  // Combo completo: se quita el panel y el auxiliar hace la acción paso por paso
  function representar(c) {
    modo = "accion"; $("panel").hidden = true; soltar();
    secuencia = { c, i: -1, t: 0 }; avisar(c.texto, 99);
  }
  function avanzarAccion(dt) {
    const s = secuencia, n = s.c.pasos.length;
    s.t -= dt * (activos.A ? 2.5 : 1); // dejar A hundido la acelera
    if (s.t > 0) return;
    if (++s.i < n) {
      s.t = .8; actuar(s.c.pasos[s.i]); son.boton(s.i + 1); chispear(14, false);
      // Lo seguro encoge al peligro; lo inseguro lo hace crecer
      rival.talla = s.c.correcta ? 1 - .45 * (s.i + 1) / n : 1 + .3 * (s.i + 1) / n;
    } else { secuencia = gestoAccion = null; $("aviso").innerHTML = ""; avisoT = 0; resolver(s.c); }
  }
  function chispear(n, fuerte) {
    const p = rival, d = ARTE.sprites[p.monstruo];
    if (calma && !fuerte) return;
    for (let i = 0; i < n; i++) {
      const u = Math.random() * N | 0, v = Math.random() * N | 0, c = d[v * N + u]; if (!c) continue;
      const vx = (u / N - .5) * (fuerte ? 190 : 110), vy = (v / N - .8) * (fuerte ? 190 : 110);
      chispas.push({ x: p.sx + (u / N - .5) * p.st, y: p.sy + (v / N - .5) * p.st, vx, vy, c, t: .5 + Math.random() * .6 });
    }
  }
  function resolver(c) {
    const p = rival, nuevo = !(p.id in primer);
    if (nuevo) primer[p.id] = Boolean(c.correcta);
    if (c.correcta) {
      const pts = nuevo ? CONFIG.puntosPrimera : CONFIG.puntosDespues;
      puntos += pts; p.vivo = false; chispear(700, true); son.golpe(); son.victoria(); gesticular("feliz", 3); vibrar(40);
      const abre = !quedan(p.z);
      panel("bien", `+${pts} pts. ¡Peligro controlado!`, p.acierto, p.regla, abre ? (p.z === 4 ? "Se abrió la salida" : "Se abrió la puerta") : "Seguir", () => {
        rival = null; modo = "explorar"; for (const q of peligros) if (q.caza) q.quieto = Math.max(q.quieto, 1.5);
        if (abre) { son.puerta(); abrir[p.z] = true; avisar(p.z === 4 ? "Turno casi listo: sigue la flecha a la salida" : "Puerta abierta: sigue la flecha", 6); }
      });
    } else {
      const con = epp.includes(p.z), d = con ? CONFIG.danioConEPP : CONFIG.danio;
      salud = Math.max(0, salud - d); embestida = 1; temblor = .5; rojo = .6; son.dolor(); gesticular("golpe", 2); vibrar([80, 40, 120]);
      if (salud) panel("mal", `−${d}% de seguridad${con ? " (el EPP te protegió)" : ""}`, p.riesgo, p.regla, critico() ? "¡Corre al botiquín!" : "¡Huye!", () => {
        rival = null; p.talla = 1; p.quieto = CONFIG.aturdido; p.caza = .01; aire = 1; agotado = false; modo = "explorar";
        for (const q of peligros) if (q !== p && q.caza) q.quieto = Math.max(q.quieto, 2);
        const hay = cosas.some(c => c.tipo === "botiquin");
        avisar(critico() ? (hay ? "¡Otro error y se detiene el turno! Sigue la flecha roja al botiquín" : "¡Otro error y se detiene el turno! Ya no quedan botiquines") : "El peligro sigue ahí y volverá por ti. ¡Muévete!", 5);
      });
      else {
        caidas++;
        panel("mal", "Turno detenido", p.riesgo, p.regla, "Volver a la entrada", () => { salud = 100; rival = null; Object.assign(jug, ENTRADAS[p.z]); for (const q of peligros) { q.x = q.x0; q.y = q.y0; q.talla = 1; q.caza = 0; } usados = []; cosas = [...cosas.filter(c => c.tipo === "epp"), ...BOTIQUINES.map((b, i) => ({ ...b, i, dibujo: "botiquin", tipo: "botiquin" }))]; zona = p.z; aire = 1; agotado = false; despertar(p.z); modo = "explorar"; barra(); guardar(); avisar("Respira y vuelve a intentarlo. Los peligros vencidos no regresan.", 5); });
      }
    }
    barra(); guardar();
  }
  const abrir = {};
  function panel(clase, titulo, texto, regla, boton, seguir) {
    modo = "retro"; desdePanel = performance.now(); alSeguir = seguir; soltar();
    const e = $("panel");
    e.className = clase; e.hidden = false;
    e.innerHTML = `<h2>${esc(titulo)}</h2><p>${esc(texto)}</p><p class="regla"><b>Regla de Oro</b> ${esc(regla)}</p><button class="sigue" type="button">${esc(boton)} (A)</button>`;
    e.scrollTop = 0; e.querySelector("button").onclick = continuar;
  }
  function continuar() {
    if (modo !== "retro" || performance.now() - desdePanel < 600) return;
    $("panel").hidden = true; const f = alSeguir; alSeguir = null; f();
  }

  /* ---------- Controles: táctil y teclado ---------- */
  const activos = {}; // botón -> hundido
  function hundir(b, si) {
    if (Boolean(activos[b]) === si) return;
    activos[b] = si; document.querySelector(`#consola [data-b="${b}"]`).classList.toggle("on", si);
    if (!si) return;
    prender();
    if (modo === "combo") teclearCombo(b);
    else if (modo === "retro") { if (b === "A") continuar(); }
    else if (modo === "explorar" && b === "A") { golpe = 1; son.roto(); }
  }
  function soltar() { for (const b of BOTONES) hundir(b, false); }
  const cruz = $("cruceta"); let dedo = null;
  function apuntar(ev) {
    const c = cruz.getBoundingClientRect(), x = (ev.clientX - c.left) / c.width - .5, y = (ev.clientY - c.top) / c.height - .5;
    const uno = modo !== "explorar", h = Math.abs(x) > Math.abs(y), m = .12;
    const s = { L: x < -m && (h || (!uno && x < -.2)), R: x > m && (h || (!uno && x > .2)), U: y < -m && (!h || (!uno && y < -.2)), D: y > m && (!h || (!uno && y > .2)) };
    for (const b in s) if (!s[b]) hundir(b, false);
    for (const b in s) if (s[b]) hundir(b, true);
  }
  cruz.onpointerdown = ev => { ev.preventDefault(); dedo = ev.pointerId; cruz.setPointerCapture(dedo); apuntar(ev); };
  // En un combo, cada flecha pide levantar el dedo: así deslizar no rompe la secuencia
  cruz.onpointermove = ev => { if (ev.pointerId === dedo && modo === "explorar") apuntar(ev); };
  cruz.onpointerup = cruz.onpointercancel = ev => { if (ev.pointerId === dedo) { dedo = null; for (const b of "UDLR") hundir(b, false); } };
  for (const e of document.querySelectorAll("#acciones button")) {
    e.onpointerdown = ev => { ev.preventDefault(); e.setPointerCapture(ev.pointerId); hundir(e.dataset.b, true); };
    e.onpointerup = e.onpointercancel = () => hundir(e.dataset.b, false);
  }
  let arrastre = null;
  lienzo.onpointerdown = ev => { arrastre = ev.clientX; lienzo.setPointerCapture(ev.pointerId); };
  lienzo.onpointermove = ev => { if (arrastre !== null && modo === "explorar") { jug.a -= (ev.clientX - arrastre) * .008; arrastre = ev.clientX; } };
  lienzo.onpointerup = lienzo.onpointercancel = () => { arrastre = null; };
  $("consola").oncontextmenu = ev => ev.preventDefault();

  const TECLAS = { ArrowUp: "U", KeyW: "U", ArrowDown: "D", KeyS: "D", ArrowLeft: "L", KeyA: "L", ArrowRight: "R", KeyD: "R", KeyJ: "A", KeyZ: "A", Enter: "A", Space: "A", KeyK: "B", KeyX: "B", ShiftLeft: "B", ShiftRight: "B" };
  addEventListener("keydown", ev => {
    const b = TECLAS[ev.code]; if (!b || modo === "titulo" || modo === "fin" || ev.ctrlKey || ev.metaKey) return;
    if (ev.target === $("sonido") && b === "A") return;
    ev.preventDefault(); if (!ev.repeat) hundir(b, true);
  });
  addEventListener("keyup", ev => { const b = TECLAS[ev.code]; if (b && modo !== "titulo" && modo !== "fin") hundir(b, false); });
  addEventListener("blur", soltar);

  /* ---------- Ciclo ---------- */
  function mover(dt) {
    const giro = (activos.R ? 1 : 0) - (activos.L ? 1 : 0), va = (activos.U ? 1 : 0) - (activos.D ? .7 : 0);
    jug.a += giro * 2.3 * dt;
    if (va) {
      const corre = activos.B && !agotado && va > 0;
      if (corre && (aire -= dt / 2.2) <= 0) { aire = 0; agotado = true; }
      const v = va * (corre ? 3.8 : 2.3) * dt, nx = jug.x + Math.cos(jug.a) * v, ny = jug.y + Math.sin(jug.a) * v;
      if (cabe(nx, jug.y)) jug.x = nx;
      if (cabe(jug.x, ny)) jug.y = ny;
      paso += dt * (corre ? 1.5 : 1);
    }
    if (!(activos.B && !agotado && va > 0)) { aire = Math.min(1, aire + dt / 5); if (aire > .5) agotado = false; }
    if (jug.x < 1 && puertas[4]) return terminar();
    const z = zonaDe(Math.floor(jug.x), Math.floor(jug.y));
    if (z !== zona && libre(jug.x, jug.y) && celda(Math.floor(jug.x), Math.floor(jug.y)) === ".") { const nueva = z > zona; zona = z; barra(); if (nueva) { guardar(); anunciar(); despertar(z); } }

    cosas = cosas.filter(c => {
      if (Math.hypot(c.x - jug.x, c.y - jug.y) > .6) return true;
      if (c.tipo === "epp") { epp.push(c.z); avisar(`${c.nombre}: un error aquí te quita menos seguridad`, 5); }
      else { if (salud >= 100) return true; salud = Math.min(100, salud + CONFIG.botiquin); usados.push(c.i); avisar(`Botiquín: +${CONFIG.botiquin}% de seguridad`); }
      son.item(); gesticular("feliz", 2); barra(); guardar(); return false;
    });
    perseguir(dt);
  }
  const veo = (p, d) => { for (let t = .1; t < d; t += .1) if (!libre(jug.x + (p.x - jug.x) * t / d, jug.y + (p.y - jug.y) * t / d)) return false; return true; };

  let antes = 0;
  function cuadro(ahora) {
    requestAnimationFrame(cuadro);
    const dt = Math.min(.05, (ahora - antes) / 1000); antes = ahora;
    if (modo === "fin" || !W) return;
    if (modo === "titulo") jug.a = .08 + (calma ? 0 : Math.sin(ahora / 2600) * .16);
    if (modo === "explorar") mover(dt);
    if (modo === "fin") return;
    // En combate la cámara encara al rival y lo deja visible sobre el panel
    let meta = 0;
    if (modo === "combo" || modo === "retro" || modo === "accion") {
      const ve = visible();
      meta = ve / 2 - H / 2 - foco * .06 - (modo === "accion" ? H * .13 : 0);
      if (rival) { let g = Math.atan2(rival.y - jug.y, rival.x - jug.x) - jug.a; g = Math.atan2(Math.sin(g), Math.cos(g)); jug.a += g * Math.min(1, dt * 9); }
    }
    incl += (meta - incl) * Math.min(1, dt * 10);
    if (relojCombo > 0 && modo === "combo") { relojCombo -= dt; if (relojCombo <= 0) romper("¡Muy lento!"); }
    const t = $("tiempo"); if (t) t.firstChild.style.width = `${Math.max(0, relojCombo) / CONFIG.segundosPorBoton * 100}%`;
    if (pausa > 0 && (pausa -= dt) <= 0) { const f = alPausar; alPausar = null; f?.(); }
    if (gestoAccion && (gestoAccion.u += dt / .75) >= 1 && modo !== "accion") gestoAccion = null;
    if (gestoAccion) gestoAccion.u = Math.min(1, gestoAccion.u);
    if (modo === "accion") avanzarAccion(dt);
    if (critico() && modo === "explorar" && (latido -= dt) <= 0) { latido = .8; tono(70, .12, "sine", .2, 45); tono(60, .12, "sine", .15, 40, .18); }
    if (rival) rival.brillo = golpe > .75 && !calma ? 1 : 0;
    golpe = Math.max(0, golpe - dt * 4.5); temblor = Math.max(0, temblor - dt); rojo = Math.max(0, rojo - dt); embestida = Math.max(0, embestida - dt * 2);
    for (const z in abrir) { puertas[z] = Math.min(1, puertas[z] + dt * 1.1); if (puertas[z] >= 1) delete abrir[z]; }
    for (const c of chispas) { c.t -= dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 260 * dt; }
    chispas = chispas.filter(c => c.t > 0);
    if (gestoT > 0) gestoT -= dt;
    if (avisoT > 0 && (avisoT -= dt) <= 0) $("aviso").innerHTML = "";
    rostro(); musica(); dibujarMundo(ahora);
  }

  /* ---------- Final y certificado ---------- */
  function terminar() {
    modo = "fin"; soltar(); borrar(); son.victoria();
    const bien = peligros.filter(p => primer[p.id]).length, total = peligros.length;
    $("consola").hidden = true; $("final").hidden = false; scrollTo(0, 0);
    $("f-texto").textContent = bien === total ? "Venciste todos los peligros al primer intento." : "Venciste todos los peligros. Repasa los que te costaron, marcados abajo.";
    $("f-cifras").innerHTML = [[`${bien}/${total}`, "al primer intento"], [puntos, `de ${total * CONFIG.puntosPrimera} puntos`], [caidas, caidas === 1 ? "turno detenido" : "turnos detenidos"]].map(([n, d]) => `<div><b>${n}</b>${d}</div>`).join("");
    $("f-reglas").innerHTML = [...peligros].sort((a, b) => primer[a.id] - primer[b.id]).map(p => `<li><b>${esc(p.nombre)}${primer[p.id] ? "" : " <em>(repasar)</em>"}</b>${esc(p.regla)}</li>`).join("");
    $("cert-form").hidden = false; $("cert-form").reset(); $("cert-salida").hidden = true;
    $("f-titulo").focus({ preventScroll: true });
  }
  async function certificar(nombre) {
    try { await Promise.all([document.fonts.load('700 40px Silkscreen'), document.fonts.load("40px VT323")]); } catch { /* fuente del sistema */ }
    const c = document.createElement("canvas"), x = c.getContext("2d"), A = c.width = 1200, M = 80; c.height = 1500;
    const letra = (t, tam) => { x.font = t ? `700 ${tam}px Silkscreen, monospace` : `${tam}px VT323, monospace`; };
    const parrafo = (texto, y, alto) => { let l = ""; for (const w of texto.split(/\s+/)) { const q = l ? `${l} ${w}` : w; if (l && x.measureText(q).width > A - M * 2) { x.fillText(l, M, y); y += alto; l = w; } else l = q; } x.fillText(l, M, y); return y + alto; };
    x.fillStyle = "#f4f2ea"; x.fillRect(0, 0, A, 1500); x.fillStyle = "#1f6b45"; x.fillRect(0, 0, A, 400);
    x.fillStyle = "#f2c230"; letra(1, 80); x.fillText("Turno Seguro 3D", M, 200); x.fillStyle = "#fff"; letra(0, 60); x.fillText("Certificado de participación", M, 300);
    x.fillStyle = "#15181a"; letra(0, 52); x.fillText("Se reconoce a", M, 510);
    let tam = 76; do { letra(1, tam); tam -= 4; } while (tam > 40 && nombre.split(/\s+/).some(w => x.measureText(w).width > A - M * 2));
    let y = parrafo(nombre, 620, tam + 14); letra(0, 52);
    parrafo("por vencer los peligros de la cocina: caídas, cortes, quemaduras, contaminación cruzada, cargas y químicos.", y + 14, 56);
    // Los cinco monstruos representativos
    x.imageSmoothingEnabled = false; const s = document.createElement("canvas"); s.width = s.height = N; const sc = s.getContext("2d");
    ["charco", "mellado", "sarten", "pollo", "mezcla"].forEach((k, i) => { const im = sc.createImageData(N, N); new Uint32Array(im.data.buffer).set(ARTE.sprites[k]); sc.putImageData(im, 0, 0); x.drawImage(s, M + i * 212, 1010, 192, 192); });
    x.fillRect(M, 1240, A - M * 2, 6);
    const bien = peligros.filter(p => primer[p.id]).length, fecha = new Date().toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });
    [["Primer intento", `${bien} de ${peligros.length}`, M], ["Puntos", String(puntos), 460], ["Fecha", fecha, 700]].forEach(([k, v, px]) => { letra(0, 44); x.fillText(k, px, 1320); letra(0, 58); x.fillText(v, px, 1380, A - M - px); });
    $("cert-img").src = c.toDataURL("image/png"); $("cert-img").alt = `Certificado de Turno Seguro 3D para ${nombre}, ${fecha}`;
    $("cert-form").hidden = true; $("cert-salida").hidden = false;
  }

  /* ---------- Arranque ---------- */
  $("empezar").onclick = () => { prender(); borrar(); iniciar(); };
  $("continuar").onclick = () => { prender(); iniciar(leer()); };
  $("repetir").onclick = () => iniciar();
  $("sonido").onclick = () => { mudo = !mudo; $("sonido").textContent = `Sonido: ${mudo ? "no" : "sí"}`; $("sonido").blur(); };
  $("cert-form").onsubmit = ev => { ev.preventDefault(); const n = $("cert-nombre").value.trim(); if (n) certificar(n); };
  $("continuar").hidden = !leer();
  montar(); Object.assign(jug, { x: 2.7, y: 3.3 });
  const marco = new ResizeObserver(medir); marco.observe($("pantalla")); medir(); barra(); rostro();
  requestAnimationFrame(cuadro);
})();
