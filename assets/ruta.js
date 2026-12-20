/**
 * Rutas guiadas de AI Trainer (solo de esta web, no está en Tech Trainer).
 * data/rutas.json guarda el orden temático global ("orden"): cada ficha prela a la siguiente, es decir,
 * la anterior de la lista es la que conviene haber hecho antes. Cada ruta es ese orden entero ("Toda la
 * IA") o filtrado por los temas de los dominios de una certificación (data/certificaciones.json).
 * Una ficha está "hecha" si se marcó como leída o se terminó su evaluación (spider.leidas /
 * spider.progreso, en la cuenta Kopi); las que aún no tienen ficha escrita son "próximamente" y la guía
 * las salta. La guía propone siempre el primer paso de la ruta sin hacer.
 * Una ruta puede intercalar guías de servicios de AWS Trainer ("aws": { "<ficha>": ["<servicio>", …] }:
 * esos servicios van justo después de esa ficha). Son pasos con "externo" (como los nodos externos del
 * árbol), sus datos salen de ../aws-trainer/data/servicios.json y están "hechos" cuando el servicio está
 * finalizado en AWS Trainer (todas sus preguntas acertadas; apuntes-aws.progreso, solo lectura).
 * Pinta:
 *   - en ruta.html (#ruta): la ruta elegida (?r=<id>) con la guía y sus fichas en orden;
 *   - en cada ficha (main[data-ficha]): una caja "Guía" al final con la anterior y la siguiente de la ruta
 *     (?ruta=<id> en la URL; sin ella, "Toda la IA").
 * Expone window.SpiderRutas = { cargar, estado, guia, urlRuta, urlEnRuta }.
 */
(function () {
  const D = window.SpiderDatos;
  const GENERAL = 'ia-completa';
  let cache = null;

  function cargar() {
    if (!cache) {
      const servicios = D.json('../aws-trainer/data/servicios.json')
        .then((x) => new Map((Array.isArray(x) ? x : x.servicios).map((sv) => [sv.id, sv])))
        .catch(() => new Map());
      cache = Promise.all([D.cargar(), D.json('data/rutas.json'), D.json('data/certificaciones.json'), servicios])
        .then(([datos, r, c, svs]) => {
          const pasoAws = (id) => {
            const sv = svs.get(id);
            return sv && { id: `aws:${id}`, nombre: sv.nombre, frase: sv.frase, tipo: 'servicio',
              externo: { id, url: `../aws-trainer/servicios/${id}.html`, sitio: 'AWS Trainer' } };
          };
          const certs = new Map(c.certificaciones.map((x) => [x.codigo, x]));
          const rutas = r.rutas.map((ruta) => {
            const cert = ruta.cert ? certs.get(ruta.cert) : null;
            const deCert = cert ? new Set(cert.dominios.flatMap((d) => d.temas)) : null;
            const ids = r.orden.filter((id) => !deCert || deCert.has(id));
            const temas = [];
            ids.forEach((id) => {
              const n = datos.porId.get(id);
              if (n) temas.push(n);
              ((ruta.aws || {})[id] || []).forEach((s) => { const p = pasoAws(s); if (p) temas.push(p); });
            });
            return {
              id: ruta.id,
              nombre: ruta.nombre || (cert ? `${cert.codigo} · ${cert.nombreCorto || cert.nombre}` : ruta.id),
              descripcion: ruta.descripcion || (cert ? `Las fichas de ${cert.nombre} en orden temático.` : ''),
              cert,
              temas,
              conAws: temas.some((t) => t.externo),
            };
          });
          return { datos, rutas, porId: new Map(rutas.map((x) => [x.id, x])) };
        });
    }
    return cache;
  }

  /** 'hecha' | 'pendiente' | 'proximamente' (sin ficha escrita y sin evaluación terminada). */
  function estado(nodo, leidas = D.leer('leidas'), progreso = D.leerProgreso(), aws = D.leerProgresoAws()) {
    if (nodo.externo) {
      const pa = D.progresoAws(nodo, aws);
      return pa && pa.finalizado ? 'hecha' : 'pendiente';
    }
    const p = progreso[nodo.id];
    if (D.lecturaDe(nodo, leidas) || (p && p.finalizado)) return 'hecha';
    return D.tieneFicha(nodo) ? 'pendiente' : 'proximamente';
  }

  /** { siguiente, hechas, total } de una ruta: la primera ficha escrita sin hacer. */
  function guia(ruta) {
    const leidas = D.leer('leidas');
    const progreso = D.leerProgreso();
    const aws = D.leerProgresoAws();
    const estados = ruta.temas.map((t) => estado(t, leidas, progreso, aws));
    const i = estados.indexOf('pendiente');
    return {
      estados,
      siguiente: i >= 0 ? ruta.temas[i] : null,
      hechas: estados.filter((e) => e === 'hecha').length,
      escritas: estados.filter((e) => e !== 'proximamente').length,
      total: ruta.temas.length,
    };
  }

  const urlRuta = (id) => D.url(`ruta.html${id && id !== GENERAL ? `?r=${encodeURIComponent(id)}` : ''}`);
  function urlEnRuta(nodo, idRuta) {
    const u = new URL(D.urlFicha(nodo));
    if (idRuta && idRuta !== GENERAL) u.searchParams.set('ruta', idRuta);
    return u.href;
  }

  const ICONO = { hecha: '✓', pendiente: '○', proximamente: '…' };
  const paso = (r) => (r.conAws ? 'pasos' : 'fichas');
  /** Nombre de un paso para enlaces y botones: los servicios llevan la web donde están. */
  const nombrePaso = (t) => (t.externo ? `${t.nombre} (AWS Trainer)` : D.nombreTexto(t));
  /** Texto de estado de un servicio de AWS Trainer empezado: "4/9 preguntas". */
  function avanceAws(t) {
    const pa = D.progresoAws(t);
    return pa && !pa.finalizado ? `${pa.aciertos}/${pa.total} preguntas` : '';
  }
  const TEXTO = { hecha: 'hecha', pendiente: 'por hacer', proximamente: 'ficha próximamente' };

  function mensajeGuia(ruta, g) {
    const e = D.esc;
    if (!D.puede()) return `<p>Sigue ${ruta.conAws ? 'los pasos' : 'las fichas'} en orden: cada ${ruta.conAws ? 'uno' : 'una'} prela al siguiente.${ruta.conAws ? ' Los servicios de AWS se estudian en AWS Trainer y cuentan como hechos al acertar todas sus preguntas.' : ''}</p>${D.avisoCuenta('que la guía recuerde por dónde vas')}`;
    if (g.siguiente) {
      const i = ruta.temas.indexOf(g.siguiente);
      const prev = ruta.temas[i - 1];
      return `<p>Llevas <strong>${g.hechas} de ${g.total}</strong> ${paso(ruta)}. Tu siguiente paso:
        <a href="${e(urlEnRuta(g.siguiente, ruta.id))}"><strong>${e(nombrePaso(g.siguiente))}</strong></a>${prev ? ` (la prela ${e(nombrePaso(prev))})` : ''}.${g.siguiente.externo ? ' Lee su guía y acierta todas sus preguntas para darlo por hecho.' : ''}</p>`;
    }
    return g.escritas < g.total
      ? `<p>Has hecho todos los pasos disponibles de esta ruta (${g.hechas} de ${g.total}). Las demás llegarán pronto: practica mientras tanto.</p>`
      : '<p>Ruta completa. Repasa con la práctica o empieza otra ruta.</p>';
  }

  async function pintarPagina(cont) {
    const { rutas, porId } = await cargar();
    const pedida = new URLSearchParams(location.search).get('r');
    const ruta = porId.get(pedida) || porId.get(GENERAL);
    const g = guia(ruta);
    const e = D.esc;
    document.title = `Ruta: ${ruta.nombre} — AI Trainer`;
    const selector = rutas.map((r) =>
      `<a class="btn btn-sm ${r === ruta ? 'btn-primary' : 'btn-secondary'}" href="${e(urlRuta(r.id))}"${r === ruta ? ' aria-current="page"' : ''}>${e(r.cert ? r.cert.codigo : r.nombre)}</a>`).join('');
    const pct = g.total ? Math.round((g.hechas / g.total) * 100) : 0;
    const filas = ruta.temas.map((t, i) => {
      const est = g.estados[i];
      const actual = t === g.siguiente;
      const extra = t.externo && D.puede() && est !== 'hecha' ? avanceAws(t) : '';
      return `<li class="ruta-paso ruta-${est}${actual ? ' ruta-actual' : ''}${t.externo ? ' ruta-aws' : ''}">
        <span class="ruta-num">${i + 1}</span>
        <span class="ruta-icono" aria-hidden="true">${D.puede() ? ICONO[est] : ''}</span>
        <span class="ruta-texto"><a href="${e(urlEnRuta(t, ruta.id))}">${e(D.nombreTexto(t))}</a>${t.externo ? ' <span class="chip-aws">AWS Trainer</span>' : ''}
          ${t.frase ? `<span class="ruta-frase">${e(t.frase)}</span>` : ''}</span>
        <span class="ruta-estado">${actual ? 'siguiente' : extra || (D.puede() || est === 'proximamente' ? TEXTO[est] : '')}</span>
      </li>`;
    }).join('');
    cont.innerHTML = `
      <div class="ruta-selector" role="navigation" aria-label="Rutas">${selector}</div>
      <h1 class="ficha-titulo">${e(ruta.nombre)}</h1>
      <p class="ficha-frase">${e(ruta.descripcion)}</p>
      <div class="guia-ia" role="status">
        <span class="guia-nucleo" aria-hidden="true"></span>
        <div><p class="guia-titulo">Guía</p>${mensajeGuia(ruta, g)}
          ${D.puede() ? `<div class="barra-ruta" aria-label="${pct} % hecho"><span style="width:${pct}%"></span></div>` : ''}
          ${ruta.cert ? `<p class="ruta-extra"><a href="${e(D.url(`practica.html?cert=${encodeURIComponent(ruta.cert.codigo)}`))}">Practicar ${e(ruta.cert.codigo)}</a></p>` : ''}
        </div>
      </div>
      <ol class="ruta-lista">${filas}</ol>`;
  }

  async function pintarFicha(main) {
    const id = main.dataset.ficha || new URLSearchParams(location.search).get('id');
    const { rutas, porId } = await cargar();
    const pedida = new URLSearchParams(location.search).get('ruta');
    let ruta = porId.get(pedida);
    if (!ruta || !ruta.temas.some((t) => t.id === id)) ruta = porId.get(GENERAL);
    const i = ruta.temas.findIndex((t) => t.id === id);
    if (i < 0) return;
    const prev = ruta.temas[i - 1];
    const sig = ruta.temas[i + 1];
    const e = D.esc;
    const otras = rutas.filter((r) => r.cert && r !== ruta && r.temas.some((t) => t.id === id));
    const caja = document.createElement('aside');
    caja.className = 'guia-ia guia-ficha';
    caja.setAttribute('aria-label', 'Guía de la ruta');
    caja.innerHTML = `
      <span class="guia-nucleo" aria-hidden="true"></span>
      <div>
        <p class="guia-titulo">Guía · <a href="${e(urlRuta(ruta.id))}">${e(ruta.nombre)}</a> · ${ruta.conAws ? 'paso' : 'ficha'} ${i + 1} de ${ruta.temas.length}</p>
        <div class="guia-pasos">
          ${prev ? `<a class="btn btn-secondary btn-sm" href="${e(urlEnRuta(prev, ruta.id))}">← La prela: ${e(nombrePaso(prev))}</a>` : '<span class="text-faint">Primera ficha de la ruta</span>'}
          ${sig ? `<a class="btn btn-primary btn-sm" href="${e(urlEnRuta(sig, ruta.id))}">Siguiente: ${e(nombrePaso(sig))} →</a>` : '<span class="text-faint">Último paso de la ruta</span>'}
        </div>
        ${otras.length ? `<p class="ruta-extra">También en: ${otras.map((r) => `<a href="${e(urlEnRuta(ruta.temas[i], r.id))}">${e(r.cert.codigo)}</a>`).join(' · ')}</p>` : ''}
      </div>`;
    const destino = main.querySelector('article.doc') || main.querySelector('.container');
    (destino || main).appendChild(caja);
  }

  window.SpiderRutas = { cargar, estado, guia, urlRuta, urlEnRuta };

  document.addEventListener('DOMContentLoaded', () => {
    const cont = document.getElementById('ruta');
    if (cont) pintarPagina(cont).catch((e) => console.error(e));
    const main = document.querySelector('main[data-ficha]');
    if (main) pintarFicha(main).catch((e) => console.error(e));
  });
})();
