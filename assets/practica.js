/**
 * Práctica por certificación (practica.html?cert=<código>[&dominio=<n>]): una tanda de preguntas de las
 * fichas que cubren los dominios del examen (data/certificaciones.json), repartidas según el peso de cada
 * dominio. No imita el examen real (no hay tiempo ni nota de corte): sirve para ver qué dominios flojean.
 *   - AIF-C01: solo las preguntas etiquetadas con esa certificación, con su propio "dominio".
 *   - Anthropic (CCAO-F, CCDV-F, CCAR-F): todas las preguntas de las fichas de cada dominio; el dominio
 *     que se muestra es el del examen elegido.
 * Cada respuesta cuenta en el progreso de SU tema (spider.progreso), igual que en las fichas.
 */
(async function () {
  const D = window.SpiderDatos;
  const P = window.SpiderPreguntas;
  const { esc } = D;
  const cab = document.getElementById('practica-cab');
  const opciones = document.getElementById('practica-opciones');
  const selDominio = document.getElementById('p-dominio');
  const selNum = document.getElementById('p-num');
  const resumen = document.getElementById('practica-resumen');
  const cont = document.getElementById('practica');

  let glosario = null;
  const t = (texto) => {
    const e = esc(texto);
    return glosario && window.SpiderSiglas ? window.SpiderSiglas.marcar(e, glosario) : e;
  };

  const params = new URLSearchParams(location.search);
  let datos;
  let cert;
  try {
    const [d, c] = await Promise.all([D.cargar(), D.json('data/certificaciones.json')]);
    datos = d;
    cert = c.certificaciones.find((x) => x.codigo === params.get('cert'));
    if (window.SpiderSiglas) glosario = await window.SpiderSiglas.cargar().catch(() => null);
  } catch (e) {
    console.error(e);
  }
  if (!cert) {
    cab.insertAdjacentHTML('beforeend', '<p>Elige una certificación en <a href="index.html#certificaciones">Certificaciones</a>.</p>');
    return;
  }
  // Practicar es evaluarse: exige la cuenta Kopi.
  if (!D.puede()) {
    cont.innerHTML = D.avisoCuenta('practicar y guardar tu progreso');
    if (window.KopiCuenta) window.KopiCuenta.alCambiar(() => { if (D.puede()) location.reload(); });
  }
  document.title = `Practicar ${cert.codigo} — AI Trainer`;
  cab.querySelector('h1').innerHTML = `Practicar <span class="gradient-text">${esc(cert.codigo)}</span>`;
  cab.insertAdjacentHTML('beforeend', `<p class="ficha-frase">${esc(cert.nombre)} (${esc(cert.emisor)})</p>
    <p class="text-faint">Preguntas originales de las fichas de AI Trainer, repartidas según el peso de cada dominio. No son
    preguntas reales de examen y no cubren todo el temario: cada dominio dice cuántas fichas tiene escritas.</p>`);

  // Preguntas de cada tema publicado y evaluable que aparece en algún dominio.
  const ids = new Set(cert.dominios.flatMap((d) => d.temas));
  const temas = [...ids].map((id) => datos.porId.get(id)).filter((n) => n && n.estado === 'publicado' && n.evaluable && !n.sitio);
  const porTema = new Map();
  await Promise.all(temas.map(async (n) => {
    try {
      porTema.set(n.id, await D.json(`data/preguntas/${encodeURIComponent(n.id)}.json`));
    } catch {
      // sin preguntas todavía
    }
  }));
  const esAws = cert.emisor === 'AWS';

  /** Banco por dominio: [{ dominio, peso, preguntas: [{ p, tema }] }]. */
  const banco = cert.dominios.map((d) => {
    const preguntas = [];
    for (const [tema, lista] of porTema) {
      for (const p of lista) {
        const entra = esAws
          ? (p.certificaciones || []).includes(cert.codigo) && (p.dominio === d.nombre || (p.dominios || {})[cert.codigo] === d.nombre)
          : d.temas.includes(tema);
        if (entra) preguntas.push({ p, tema });
      }
    }
    return { dominio: d, preguntas };
  });

  selDominio.insertAdjacentHTML('beforeend', banco.map((b, i) =>
    `<option value="${i + 1}"${b.preguntas.length ? '' : ' disabled'}>${esc(b.dominio.nombre)} (${b.dominio.peso} %, ${b.preguntas.length} preguntas)</option>`).join(''));
  if (params.get('dominio')) selDominio.value = params.get('dominio');
  opciones.hidden = false;

  function mezclar(lista) {
    const a = [...lista];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /** Elige `total` preguntas: por dominio, en proporción a su peso, sin repetir y rellenando con el resto. */
  function elegir(total, soloDominio) {
    const fuentes = soloDominio ? [banco[soloDominio - 1]] : banco.filter((b) => b.preguntas.length);
    const pesoTotal = fuentes.reduce((s, b) => s + b.dominio.peso, 0) || 1;
    const usadas = new Set();
    const elegidas = [];
    const restos = [];
    for (const b of fuentes) {
      const cupo = Math.round((total * b.dominio.peso) / pesoTotal);
      const libres = mezclar(b.preguntas).filter((x) => !usadas.has(x.p.id));
      for (const x of libres.slice(0, cupo)) { usadas.add(x.p.id); elegidas.push({ ...x, b }); }
      for (const x of libres.slice(cupo)) restos.push({ ...x, b });
    }
    for (const x of mezclar(restos)) {
      if (elegidas.length >= total) break;
      if (!usadas.has(x.p.id)) { usadas.add(x.p.id); elegidas.push(x); }
    }
    return mezclar(elegidas.slice(0, total));
  }

  let tanda = [];
  const resultado = new Map(); // id pregunta -> acierto

  function pintarResumen() {
    const hechas = tanda.filter((x) => resultado.has(x.p.id));
    if (!tanda.length) { resumen.innerHTML = ''; return; }
    const bien = hechas.filter((x) => resultado.get(x.p.id)).length;
    const filas = banco.map((b) => {
      const suyas = hechas.filter((x) => x.b === b);
      if (!tanda.some((x) => x.b === b)) return '';
      const ok = suyas.filter((x) => resultado.get(x.p.id)).length;
      const pct = suyas.length ? Math.round((ok / suyas.length) * 100) : null;
      return `<li><span>${esc(b.dominio.nombre)}</span><span>${suyas.length ? `${ok}/${suyas.length} (${pct} %)` : '—'}</span></li>`;
    }).join('');
    resumen.innerHTML = `<div class="callout">
        <p><strong>${hechas.length} de ${tanda.length}</strong> respondidas · <strong>${bien}</strong> acertadas</p>
        <ul class="practica-dominios">${filas}</ul>
      </div>`;
  }

  function nueva() {
    const total = Number(selNum.value) || 20;
    tanda = elegir(total, Number(selDominio.value) || 0);
    resultado.clear();
    if (!tanda.length) {
      cont.innerHTML = '<p class="text-faint">Todavía no hay preguntas para este dominio: sus fichas están en preparación.</p>';
      pintarResumen();
      return;
    }
    cont.innerHTML = tanda.map((x, i) => {
      const p = { ...x.p, dominio: x.b.dominio.nombre, certificaciones: [] };
      const tema = datos.porId.get(x.tema);
      return `<fieldset class="quiz-question${P.esDificil(p) ? ' is-dificil' : ''}" data-id="${esc(p.id)}">
          <legend><span class="quiz-num">Pregunta ${i + 1}</span>${P.enunciado(p, t)}</legend>
          <div class="quiz-tags">${P.etiquetas(p)}<a class="chip" href="${esc(D.urlFicha(tema))}">${esc(D.nombreTexto(tema))}</a></div>
          ${P.respuestas(p, `q-${p.id}`, t)}
          <button class="btn btn-secondary btn-sm" type="button" data-accion="comprobar">Comprobar</button>
          <div class="quiz-feedback" hidden></div>
        </fieldset>`;
    }).join('');
    P.activar(cont);
    pintarResumen();
  }

  cont.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-accion]');
    if (!btn) return;
    const fs = btn.closest('.quiz-question');
    const x = tanda.find((y) => y.p.id === fs.dataset.id);
    const fb = fs.querySelector('.quiz-feedback');
    if (btn.dataset.accion === 'reintentar') {
      P.limpiar(fs, x.p, t);
      fb.hidden = true;
      btn.dataset.accion = 'comprobar';
      btn.textContent = 'Comprobar';
      return;
    }
    const resp = P.leer(fs, x.p);
    if (!resp) {
      fb.innerHTML = '<p class="text-faint">Completa la respuesta antes de comprobar.</p>';
      fb.hidden = false;
      return;
    }
    const acierto = P.evaluar(x.p, resp);
    P.marcar(fs, x.p);
    fb.innerHTML = P.correccion(x.p, acierto, t);
    fb.hidden = false;
    btn.dataset.accion = 'reintentar';
    btn.textContent = 'Reintentar';
    if (!resultado.has(x.p.id)) resultado.set(x.p.id, acierto);
    P.registrar(x.tema, (porTema.get(x.tema) || []).map((p) => p.id), x.p.id, acierto);
    pintarResumen();
  });

  if (!D.puede()) { opciones.hidden = true; }
  document.getElementById('p-empezar').addEventListener('click', nueva);
  if (D.puede()) nueva();
})();
