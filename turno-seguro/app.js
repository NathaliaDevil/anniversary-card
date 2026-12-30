/* LÓGICA DEL JUEGO. Los textos viven en scenarios.js y los dibujos en scenes.js. */
(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`);
  const CLAVE = "turno-seguro";

  // Todas las situaciones en una sola lista, recordando su estación
  const PASOS = ESTACIONES.flatMap((est, e) => est.situaciones.map((s, n) => ({ ...s, e, n })));
  const MAXIMO = PASOS.length * CONFIG.puntosPorAcierto;

  let respuestas = [];   // true = acierto, false = error; una por situación
  let elegido = null;    // objeto señalado en "detectar"

  const errores = () => respuestas.filter(x => !x).length;
  const aciertos = () => respuestas.filter(Boolean).length;
  const vidas = () => CONFIG.vidas - errores();
  const puntos = () => aciertos() * CONFIG.puntosPorAcierto;
  const terminado = () => vidas() <= 0 || respuestas.length === PASOS.length;

  /* ---------- Guardar avance (para retomar si se cierra el navegador) ---------- */
  function guardar() {
    try {
      if (terminado() || !respuestas.length) localStorage.removeItem(CLAVE);
      else localStorage.setItem(CLAVE, JSON.stringify({ total: PASOS.length, respuestas }));
    } catch { /* sin almacenamiento, el juego sigue igual */ }
  }
  function leerGuardado() {
    try {
      const g = JSON.parse(localStorage.getItem(CLAVE));
      const valido = g.total === PASOS.length && Array.isArray(g.respuestas) && g.respuestas.length > 0 &&
        g.respuestas.length < PASOS.length && g.respuestas.filter(x => !x).length < CONFIG.vidas;
      return valido ? g.respuestas.map(Boolean) : null;
    } catch { return null; }
  }

  /* ---------- Utilidades de pantalla ---------- */
  function mostrar(id, foco) {
    for (const p of document.querySelectorAll(".pantalla")) p.hidden = p.id !== id;
    window.scrollTo(0, 0);
    if (foco) $(foco).focus({ preventScroll: true });
  }
  function dibujar(caja, nombre) {
    const svg = nombre && ESCENAS[nombre];
    caja.hidden = !svg;
    caja.classList.remove("resuelta");
    caja.innerHTML = svg ? `<svg viewBox="0 0 360 240" aria-hidden="true">${svg}</svg>` : "";
    return Boolean(svg);
  }
  function mezclar(lista) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ---------- Marcador ---------- */
  function pintarMarcador(paso, acabaDePerder) {
    const v = vidas();
    $("m-estacion").textContent = `Estación ${paso.e + 1} de ${ESTACIONES.length}`;
    $("m-puntos").textContent = `${puntos()} pts`;
    $("m-vidas").setAttribute("aria-label", `Vidas: ${v} de ${CONFIG.vidas}`);
    $("m-vidas").innerHTML = Array.from({ length: CONFIG.vidas }, (_, i) =>
      `<svg viewBox="0 0 24 24" class="${i < v ? "" : "perdida"} ${acabaDePerder && i === v ? "recien" : ""}"><path d="M12 20.5C5 15.5 2.5 12 2.5 8.300A5 5 0 0 1 12 6.200A5 5 0 0 1 21.500 8.300C21.500 12 19 15.500 12 20.500Z"/></svg>`).join("");
    $("m-avance").innerHTML = ESTACIONES.map((est, e) => {
      const hechas = PASOS.filter((s, i) => s.e === e && i < respuestas.length).length;
      const total = est.situaciones.length;
      return `<i class="${hechas === total ? "hecha" : "actual"}" style="--p:${hechas / total * 100}%"></i>`;
    }).join("");
  }

  /* ---------- Pregunta ---------- */
  function pintarPregunta() {
    const paso = PASOS[respuestas.length];
    const est = ESTACIONES[paso.e];
    elegido = null;
    pintarMarcador(paso);
    const hayDibujo = dibujar($("escena"), paso.escena);
    $("retro").hidden = true;
    $("pregunta").hidden = false;
    $("p-lugar").textContent = `${est.nombre}: situación ${paso.n + 1} de ${est.situaciones.length}`;
    $("p-situacion").textContent = paso.situacion;

    const detectar = paso.tipo === "detectar";
    const enDibujo = detectar && hayDibujo;
    $("p-instruccion").textContent = !detectar ? "¿Qué haces?"
      : enDibujo ? "Toca en la imagen lo que está mal." : "¿Cuál es el peligro?";
    $("reportar").hidden = !enDibujo;
    $("reportar").disabled = true;
    $("reportar").textContent = "Toca un objeto de la imagen";

    $("p-opciones").replaceChildren();
    if (enDibujo) {
      activarDibujo(paso);
    } else {
      const lista = detectar ? paso.objetos.map(o => ({ texto: o.nombre, correcta: o.peligro })) : paso.opciones;
      for (const op of mezclar(lista)) {
        const b = document.createElement("button");
        b.textContent = op.texto;
        b.onclick = () => responder(Boolean(op.correcta));
        $("p-opciones").append(b);
      }
    }
    mostrar("juego", "p-situacion");
  }

  function activarDibujo(paso) {
    const svg = $("escena").firstChild;
    svg.removeAttribute("aria-hidden");
    for (const o of paso.objetos) {
      const g = svg.querySelector(`[data-obj="${o.id}"]`);
      if (!g) { console.error(`La escena "${paso.escena}" no tiene el objeto "${o.id}"`); continue; }
      g.setAttribute("role", "button");
      g.setAttribute("tabindex", "0");
      g.setAttribute("aria-label", o.nombre);
      const elegir = () => {
        if ($("pregunta").hidden) return;
        svg.querySelector(".elegido")?.classList.remove("elegido");
        g.classList.add("elegido");
        elegido = o;
        $("reportar").disabled = false;
        $("reportar").textContent = `Reportar: ${o.nombre}`;
      };
      g.onclick = elegir;
      g.onkeydown = ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); elegir(); } };
    }
  }

  /* ---------- Retroalimentación ---------- */
  function responder(bien) {
    if ($("pregunta").hidden) return; // evita el doble toque
    const paso = PASOS[respuestas.length];
    respuestas.push(bien);
    guardar();
    pintarMarcador(paso, !bien);

    const peligro = paso.objetos?.find(o => o.peligro);
    $("escena").classList.add("resuelta");
    for (const g of $("escena").querySelectorAll("[data-obj]")) {
      g.removeAttribute("tabindex");
      if (peligro && g.dataset.obj === peligro.id) g.classList.add("peligro");
    }

    const v = vidas();
    $("r-veredicto").classList.toggle("fallo", !bien);
    $("r-titulo").textContent = bien ? `+${CONFIG.puntosPorAcierto} pts. ¡Bien hecho!` : "Pierdes una vida";
    $("r-texto").textContent = bien ? paso.acierto
      : v > 1 ? `Te quedan ${v} vidas.` : v === 1 ? "Te queda 1 vida." : "Era la última. El turno se detiene aquí.";

    const correcta = paso.tipo === "detectar" ? peligro.nombre : paso.opciones.find(o => o.correcta).texto;
    $("r-detalle").innerHTML =
      (bien ? "" : `<div><dt>El riesgo que corriste</dt><dd>${esc(paso.riesgo)}</dd></div>
        <div><dt>${paso.tipo === "detectar" ? "El peligro era" : "Lo seguro era"}</dt><dd>${esc(correcta)}</dd></div>`) +
      `<div class="oro"><dt>Regla de Oro</dt><dd>${esc(paso.regla)}</dd></div>`;

    const sig = PASOS[respuestas.length];
    $("siguiente").textContent = terminado() ? "Ver mi resultado"
      : sig.e !== paso.e ? `Ir a ${ESTACIONES[sig.e].nombre}` : "Siguiente situación";
    $("pregunta").hidden = true;
    $("retro").hidden = false;
    window.scrollTo(0, 0);
    $("r-titulo").focus({ preventScroll: true });
  }

  /* ---------- Resultado ---------- */
  function pintarResultado() {
    const aprobo = vidas() > 0;
    $("f-cierre").classList.toggle("detenido", !aprobo);
    $("f-titulo").textContent = aprobo ? "Turno completado" : "Turno detenido";
    $("f-texto").textContent = !aprobo
      ? "Te quedaste sin vidas. Repasa las reglas de abajo e inténtalo otra vez: ya sabes en qué fijarte."
      : errores() ? "Terminaste tu turno. Repasa abajo lo que se te pasó." : "Turno perfecto: ni un solo accidente.";
    $("f-cifras").innerHTML = [[puntos(), `de ${MAXIMO} puntos`], [aciertos(), `de ${PASOS.length} aciertos`], [vidas(), `de ${CONFIG.vidas} vidas`]]
      .map(([n, d]) => `<div><b>${n}</b>${d}</div>`).join("");

    $("f-estaciones").innerHTML = ESTACIONES.map((est, e) => {
      const suyas = respuestas.filter((_, i) => PASOS[i].e === e);
      const nota = suyas.length ? `${suyas.filter(Boolean).length} de ${est.situaciones.length}` : "Sin jugar";
      return `<li><span>${esc(est.nombre)}<small>${esc(est.peligro)}</small></span><span class="marcas">${nota}</span></li>`;
    }).join("");

    const fallados = PASOS.filter((_, i) => respuestas[i] === false);
    $("f-repaso").hidden = !fallados.length;
    $("f-errores").innerHTML = fallados.map(s => `<article><p>${esc(s.situacion)}</p><p>${esc(s.regla)}</p></article>`).join("");

    $("f-certificado").hidden = !aprobo;
    $("cert-form").hidden = false;
    $("cert-form").reset();
    $("cert-salida").hidden = true;
    mostrar("resultado", "f-titulo");
  }

  async function crearCertificado(nombre) {
    try { await Promise.all([document.fonts.load('700 40px "Inter Tight"'), document.fonts.load('400 40px "Inter Tight"')]); } catch { /* usa la fuente del sistema */ }
    const A = 1200, H = 1500, M = 90;
    const lienzo = document.createElement("canvas");
    lienzo.width = A; lienzo.height = H;
    const x = lienzo.getContext("2d");
    const letra = (peso, tam) => { x.font = `${peso} ${tam}px "Inter Tight", Helvetica, Arial, sans-serif`; };
    // Escribe texto con saltos de línea y devuelve la siguiente posición
    const parrafo = (texto, y, alto) => {
      let linea = "";
      for (const palabra of texto.split(/\s+/)) {
        const prueba = linea ? `${linea} ${palabra}` : palabra;
        if (linea && x.measureText(prueba).width > A - M * 2) { x.fillText(linea, M, y); y += alto; linea = palabra; }
        else linea = prueba;
      }
      x.fillText(linea, M, y);
      return y + alto;
    };
    x.fillStyle = "#fff"; x.fillRect(0, 0, A, H);
    x.fillStyle = "#14694a"; x.fillRect(0, 0, A, 430);
    x.fillStyle = "#fff";
    letra(700, 128); x.fillText("Turno Seguro", M - 6, 235);
    letra(400, 44); x.fillText("Certificado de participación", M, 335);
    x.fillStyle = "#1b2022";
    letra(400, 38); x.fillText("Se reconoce a", M, 540);
    let tam = 92;
    do { letra(700, tam); tam -= 4; } while (tam > 44 && nombre.split(/\s+/).some(w => x.measureText(w).width > A - M * 2));
    let y = parrafo(nombre, 650, tam + 12);
    letra(400, 38);
    y = parrafo("por completar el reto de seguridad del auxiliar de cocina: caídas, cortes, quemaduras, contaminación cruzada, cargas y químicos.", y + 10, 54);
    x.fillRect(M, 1190, A - M * 2, 4);
    const fecha = new Date().toLocaleDateString("es", { day: "numeric", month: "long", year: "numeric" });
    [["Aciertos", `${aciertos()} de ${PASOS.length}`, M], ["Puntos", `${puntos()} de ${MAXIMO}`, 400], ["Fecha", fecha, 720]].forEach(([k, v, px]) => {
      letra(400, 32); x.fillText(k, px, 1260);
      letra(700, 40); x.fillText(v, px, 1318, A - M - px);
    });
    $("cert-img").src = lienzo.toDataURL("image/png");
    $("cert-img").alt = `Certificado de Turno Seguro para ${nombre}, ${aciertos()} de ${PASOS.length} aciertos, ${fecha}`;
    $("cert-form").hidden = true;
    $("cert-salida").hidden = false;
  }

  /* ---------- Eventos y arranque ---------- */
  function nuevoTurno() { respuestas = []; guardar(); pintarPregunta(); }

  $("empezar").onclick = nuevoTurno;
  $("repetir").onclick = nuevoTurno;
  $("reportar").onclick = () => elegido && responder(Boolean(elegido.peligro));
  $("siguiente").onclick = () => terminado() ? pintarResultado() : pintarPregunta();
  $("cert-form").onsubmit = ev => {
    ev.preventDefault();
    const nombre = $("cert-nombre").value.trim();
    if (nombre) crearCertificado(nombre);
  };

  dibujar($("portada"), "portada");
  $("n-estaciones").textContent = ESTACIONES.length;
  $("n-situaciones").textContent = PASOS.length;
  $("n-vidas").textContent = CONFIG.vidas;

  const guardado = leerGuardado();
  if (guardado) {
    $("continuar").hidden = false;
    $("empezar").textContent = "Empezar de nuevo";
    $("continuar").onclick = () => { respuestas = guardado; pintarPregunta(); };
  }
})();
