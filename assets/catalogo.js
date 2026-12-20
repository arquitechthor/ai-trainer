/**
 * Portada de AI Trainer (index.html): tarjetas de certificaciones (data/certificaciones.json) y catálogo de
 * temas (data/nodos.json) agrupado por bloque, al estilo del catálogo de servicios de AWS Trainer.
 * Filtros en la URL (?q=&bloque=&estado=&cert=) para poder compartir o volver a una búsqueda.
 * El texto busca también en el "indice" de cada tema (conceptos tratados dentro de su ficha): la tarjeta
 * dice qué conceptos coinciden y lleva directamente a la sección del primero.
 * El estado de cada tema (leída, preguntas acertadas) sale de spider.leidas y spider.progreso, que son
 * los mismos de Tech Trainer: AI Trainer nació separando su área de IA.
 */
(async function () {
  const D = window.SpiderDatos;
  const A = window.SpiderArbol;
  const { esc } = D;
  const AREA = 'ai';

  const grupos = document.getElementById('catalogo-grupos');
  const certGrid = document.getElementById('cert-grid');
  const f = {
    q: document.getElementById('f-q'),
    bloque: document.getElementById('f-bloque'),
    estado: document.getElementById('f-estado'),
    cert: document.getElementById('f-cert'),
    resultados: document.getElementById('resultados'),
    limpiar: document.getElementById('f-limpiar'),
  };

  let datos;
  let certs;
  try {
    [datos, certs] = await Promise.all([D.cargar(), D.json('data/certificaciones.json')]);
  } catch (e) {
    console.error(e);
    grupos.innerHTML = '<p class="callout">No se han podido cargar los temas. Prueba a recargar la página.</p>';
    certGrid.innerHTML = '';
    return;
  }
  const area = datos.porId.get(AREA);
  const lista = certs.certificaciones;

  // Bloques: los hijos directos del área (un tema con hijos también hace de bloque).
  const bloques = (datos.hijos.get(AREA) || []).filter((h) => !h.acceso).map((h) => h.nodo);
  const bloqueDe = new Map();
  for (const b of bloques) for (const t of D.temasDe(datos, b.id)) bloqueDe.set(t.id, b);
  const temas = D.temasDe(datos, AREA).filter((t) => !t.sitio && !t.externo);
  // Orden del árbol (temasDe usa una pila).
  const orden = new Map(datos.nodos.map((n, i) => [n.id, i]));
  temas.sort((a, b) => orden.get(a.id) - orden.get(b.id));

  /** Certificaciones en las que entra cada tema: { id: [codigo…] }. */
  const certsDe = new Map();
  for (const c of lista) {
    for (const d of c.dominios) {
      for (const id of d.temas) {
        if (!certsDe.has(id)) certsDe.set(id, new Set());
        certsDe.get(id).add(c.codigo);
      }
    }
  }

  // ── Certificaciones ───────────────────────────────────────────────────────────────────
  const aviso = document.getElementById('cert-aviso');
  if (certs.aviso && aviso) { aviso.textContent = certs.aviso; aviso.hidden = false; }

  function cobertura(ids) {
    const nodos = [...new Set(ids)].map((id) => datos.porId.get(id)).filter(Boolean);
    return { con: nodos.filter((n) => n.estado === 'publicado').length, total: nodos.length };
  }

  certGrid.innerHTML = lista.map((c) => {
    const todos = c.dominios.flatMap((d) => d.temas);
    const cob = cobertura(todos);
    const ex = c.examen || {};
    const meta = [ex.preguntas && `${ex.preguntas} preguntas`, ex.minutos && `${ex.minutos} min`, ex.aprobado && `aprobado ${ex.aprobado}`]
      .filter(Boolean).join(' · ');
    const dominios = c.dominios.map((d) => {
      const cd = cobertura(d.temas);
      const chips = d.temas.map((id) => datos.porId.get(id)).filter(Boolean).map((n) =>
        `<a class="chip${n.estado === 'publicado' ? '' : ' chip-pendiente'}" href="${esc(D.urlFicha(n))}">${esc(D.nombreTexto(n))}</a>`).join('');
      return `<li class="dominio">
          <div class="dominio-cab"><span class="dominio-nombre">${esc(d.nombre)} <span class="nombre-en">(${esc(d.en)})</span></span>
            <span class="dominio-peso">${d.peso} %</span></div>
          <div class="dominio-barra" aria-hidden="true"><span style="width:${d.peso * 2.5}%"></span></div>
          <p class="dominio-cob">${cd.con} de ${cd.total} fichas escritas</p>
          <div class="chips">${chips}</div>
        </li>`;
    }).join('');
    const acciones = [
      `<a class="btn btn-secondary btn-sm" href="?cert=${encodeURIComponent(c.codigo)}#catalogo" data-cert="${esc(c.codigo)}">Ver temas</a>`,
      `<a class="btn btn-primary btn-sm" href="ruta.html?r=${encodeURIComponent(c.codigo)}">Ruta guiada</a>`,
      `<a class="btn btn-secondary btn-sm" href="practica.html?cert=${encodeURIComponent(c.codigo)}">Practicar</a>`,
    ];
    if (c.guia) acciones.push(`<a class="btn btn-secondary btn-sm" href="${esc(c.guia)}" target="_blank" rel="noopener">Guía oficial</a>`);
    if (c.enlaceExtra) acciones.push(`<a class="btn btn-secondary btn-sm" href="${esc(c.enlaceExtra.url)}">${esc(c.enlaceExtra.texto)}</a>`);
    return `<article class="card cert-card cert-${esc(c.emisor.toLowerCase())}">
        <span class="cert-code">${esc(c.codigo)} · ${esc(c.emisor)}</span>
        <h3>${esc(c.nombre)}</h3>
        <p class="cert-meta">${esc(c.nivel)}${meta ? ` · ${esc(meta)}` : ''}</p>
        <p class="cert-desc">${esc(c.descripcion)}</p>
        <p class="cert-meta"><strong>${cob.con} de ${cob.total}</strong> fichas de sus dominios ya escritas.</p>
        ${c.nota ? `<p class="cert-meta">${esc(c.nota)}</p>` : ''}
        <details class="cert-dominios">
          <summary>Dominios del examen (${c.dominios.length})</summary>
          <ol>${dominios}</ol>
        </details>
        <div class="cert-actions">${acciones.join('')}</div>
      </article>`;
  }).join('');

  // ── Filtros ───────────────────────────────────────────────────────────────────────────
  f.bloque.insertAdjacentHTML('beforeend', bloques.map((b) => `<option value="${esc(b.id)}">${esc(D.nombreTexto(b))}</option>`).join(''));
  f.cert.innerHTML = lista.map((c) =>
    `<button class="chip chip-cert" type="button" data-cert="${esc(c.codigo)}" aria-pressed="false" title="${esc(c.nombre)}">${esc(c.codigo)}</button>`).join('');

  const params = new URLSearchParams(location.search);
  const estado = {
    q: params.get('q') || '',
    bloque: params.get('bloque') || '',
    estado: params.get('estado') || '',
    cert: params.get('cert') || '',
  };
  // Un tema enlazado desde una ficha ("Ver en el catálogo") puede ser un tema-bloque o un tema suelto.
  if (estado.bloque && !bloques.some((b) => b.id === estado.bloque)) {
    const b = bloqueDe.get(estado.bloque);
    estado.bloque = b ? b.id : '';
  }

  function aUrl() {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(estado)) if (v) p.set(k, v);
    const qs = p.toString();
    history.replaceState(null, '', `${location.pathname}${qs ? `?${qs}` : ''}${location.hash}`);
  }

  function pintarFiltros() {
    f.q.value = estado.q;
    f.bloque.value = estado.bloque;
    f.estado.value = estado.estado;
    f.cert.querySelectorAll('[data-cert]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cert === estado.cert)));
  }

  function progresoTema(n, progreso) {
    const p = progreso[n.id];
    if (!p || !p.total) return null;
    return { aciertos: Math.min(p.total, new Set(p.aciertos || []).size), total: p.total, finalizado: p.finalizado };
  }

  function tarjeta(n, leidas, progreso) {
    const pub = n.estado === 'publicado';
    const l = D.lecturaDe(n, leidas);
    const pr = progresoTema(n, progreso);
    const chips = [];
    chips.push(pub ? '<span class="badge badge-publicado">Ficha</span>' : '<span class="badge badge-pendiente">Próximamente</span>');
    if (l) chips.push(l.actualizada ? '<span class="badge badge-actualizada">↻ Actualizada</span>' : '<span class="badge badge-leida">✓ Leída</span>');
    if (pr) chips.push(pr.finalizado ? '<span class="badge badge-leida">Test superado</span>' : `<span class="badge badge-pendiente">Test ${pr.aciertos}/${pr.total}</span>`);
    if (n.audio) chips.push('<span class="badge badge-publicado">🎧 Audio</span>');
    const cs = [...(certsDe.get(n.id) || [])].map((c) => `<span class="chip chip-cert">${esc(c)}</span>`).join('');
    const enFicha = estado.q ? A.enIndice(n, estado.q) : [];
    const href = D.urlFicha(n) + (enFicha.length ? `#${encodeURIComponent(enFicha[0].ancla)}` : '');
    const padre = datos.porId.get(n.padre);
    const ruta = padre && padre.id !== AREA && padre.id !== (bloqueDe.get(n.id) || {}).id ? `${D.nombreTexto(padre)} › ` : '';
    return `<a class="service-card${pub ? '' : ' service-card-pendiente'}" href="${esc(href)}">
        <div class="service-card-head">
          <div class="service-card-title">${D.iconoArea(area)}<div>
            <h3>${D.nombreHtml(n)}</h3>
            ${ruta ? `<p class="service-cat">${esc(ruta)}</p>` : ''}
          </div></div>
        </div>
        ${n.frase ? `<p class="service-resumen">${esc(n.frase)}</p>` : ''}
        ${enFicha.length ? `<p class="service-indice"><span>En la ficha:</span> ${enFicha.map((x) => esc(x.nombre)).join(' · ')}</p>` : ''}
        <div class="chips">${chips.join('')}</div>
        ${cs ? `<div class="chips">${cs}</div>` : ''}
      </a>`;
  }

  function cumple(n, leidas) {
    if (estado.bloque && (bloqueDe.get(n.id) || {}).id !== estado.bloque) return false;
    if (estado.cert && !(certsDe.get(n.id) || new Set()).has(estado.cert)) return false;
    const pub = n.estado === 'publicado';
    const leida = Boolean(D.lecturaDe(n, leidas));
    if (estado.estado === 'publicado' && !pub) return false;
    if (estado.estado === 'pendiente' && pub) return false;
    if (estado.estado === 'leida' && !leida) return false;
    if (estado.estado === 'sin-leer' && (!pub || leida)) return false;
    if (estado.q) {
      const q = A.normalizar(estado.q).trim();
      const texto = A.normalizar([n.nombre, n.nombreEs, n.frase, ...(n.alias || [])].join(' '));
      if (!texto.includes(q) && !A.enIndice(n, q).length) return false;
    }
    return true;
  }

  function pintar() {
    const leidas = D.leer('leidas');
    const progreso = D.leerProgreso();
    const visibles = temas.filter((n) => cumple(n, leidas));
    const html = bloques.map((b) => {
      const suyos = visibles.filter((n) => (bloqueDe.get(n.id) || {}).id === b.id);
      if (!suyos.length) return '';
      const escritos = D.temasDe(datos, b.id).filter((t) => t.estado === 'publicado').length;
      return `<section class="catalogo-bloque" aria-labelledby="b-${esc(b.id)}">
          <div class="catalogo-bloque-cab">
            <h3 id="b-${esc(b.id)}"><a href="${esc(D.urlFicha(b))}">${D.nombreHtml(b)}</a></h3>
            ${b.frase ? `<p class="text-faint">${esc(b.frase)}</p>` : ''}
            ${escritos > 1 ? `<a class="btn btn-secondary btn-sm" href="evaluacion.html?id=${encodeURIComponent(b.id)}">Evaluar este bloque</a>` : ''}
          </div>
          <div class="service-grid">${suyos.map((n) => tarjeta(n, leidas, progreso)).join('')}</div>
        </section>`;
    }).join('');
    grupos.innerHTML = html || '<p class="text-faint">Ningún tema cumple esos filtros.</p>';
    const con = visibles.filter((n) => n.estado === 'publicado').length;
    f.resultados.textContent = `${visibles.length} ${visibles.length === 1 ? 'tema' : 'temas'} (${con} con ficha)`;
  }

  function cambiar(cambios) {
    Object.assign(estado, cambios);
    aUrl();
    pintarFiltros();
    pintar();
  }

  f.q.addEventListener('input', () => cambiar({ q: f.q.value }));
  f.bloque.addEventListener('change', () => cambiar({ bloque: f.bloque.value }));
  f.estado.addEventListener('change', () => cambiar({ estado: f.estado.value }));
  f.cert.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cert]');
    if (b) cambiar({ cert: estado.cert === b.dataset.cert ? '' : b.dataset.cert });
  });
  f.limpiar.addEventListener('click', () => cambiar({ q: '', bloque: '', estado: '', cert: '' }));
  certGrid.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-cert]');
    if (!a) return;
    e.preventDefault();
    cambiar({ q: '', bloque: '', estado: '', cert: a.dataset.cert });
    document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.addEventListener('spider:sincronizado', pintar);

  pintarFiltros();
  pintar();
  if (location.hash === '#catalogo' && (estado.bloque || estado.cert)) {
    document.getElementById('catalogo').scrollIntoView({ block: 'start' });
  }
})();

/**
 * Sección "Certificaciones" de la portada: plegada al cargar, como en AWS Trainer. El botón bajo su
 * descripción la despliega y desaparece (no se vuelve a ocultar salvo recargando). Los enlaces a
 * #certificaciones (botón de la cabecera, menú) y llegar con ese ancla también la despliegan.
 */
(function () {
  const boton = document.getElementById('cert-desplegar');
  const cuerpo = document.getElementById('cert-cuerpo');
  if (!boton || !cuerpo) return;

  function desplegar(enfocar) {
    if (!cuerpo.hidden) return;
    cuerpo.hidden = false;
    boton.setAttribute('aria-expanded', 'true');
    boton.hidden = true;
    if (enfocar) {
      cuerpo.setAttribute('tabindex', '-1');
      cuerpo.focus({ preventScroll: true });
    }
  }

  boton.addEventListener('click', () => desplegar(true));
  document.querySelectorAll('a[href$="#certificaciones"]').forEach((a) => a.addEventListener('click', () => desplegar(false)));
  if (location.hash === '#certificaciones') desplegar(false);
  window.addEventListener('hashchange', () => { if (location.hash === '#certificaciones') desplegar(false); });
})();
