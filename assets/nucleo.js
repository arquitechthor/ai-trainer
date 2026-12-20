/**
 * El núcleo de energía de la portada (index.html, #nucleo): la IA que guía. Cada anillo es una ruta de
 * data/rutas.json (el exterior, "Toda la IA"; dentro, una por certificación) y cada segmento una ficha en orden:
 * se enciende (cian) cuando está hecha, gris si está escrita y por hacer, apagado si aún no tiene ficha. El
 * centro dice el porcentaje de "Toda la IA" y debajo la guía propone la siguiente ficha. Usa SpiderRutas
 * (assets/ruta.js). Sin cuenta Kopi no hay progreso: solo se ve qué fichas están escritas.
 */
(async function () {
  const cont = document.getElementById('nucleo');
  if (!cont || !window.SpiderRutas) return;
  const D = window.SpiderDatos;
  const R = window.SpiderRutas;
  const e = D.esc;
  const C = 160;

  function arco(r, a0, a1) {
    const p = (a) => [C + r * Math.cos(a), C + r * Math.sin(a)];
    const [x0, y0] = p(a0);
    const [x1, y1] = p(a1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }

  async function pintar() {
    const { rutas, porId } = await R.cargar();
    const puede = D.puede();
    const radios = [138, 116, 98, 80, 62];
    const grosor = [12, 9, 9, 9, 9];
    const anillos = rutas.map((ruta, k) => {
      const g = R.guia(ruta);
      const n = ruta.temas.length;
      const hueco = Math.min(0.06, (Math.PI * 2) / n / 4);
      const segs = ruta.temas.map((t, i) => {
        const a0 = -Math.PI / 2 + (i / n) * Math.PI * 2 + hueco / 2;
        const a1 = -Math.PI / 2 + ((i + 1) / n) * Math.PI * 2 - hueco / 2;
        const est = puede ? g.estados[i] : g.estados[i] === 'proximamente' ? 'proximamente' : 'pendiente';
        return `<path class="seg seg-${est}" d="${arco(radios[k], a0, a1)}" stroke-width="${grosor[k]}"><title>${e(D.nombreTexto(t))}</title></path>`;
      }).join('');
      const titulo = `${ruta.nombre}${puede ? `: ${g.hechas} de ${g.total} ${ruta.conAws ? 'pasos' : 'fichas'}` : ''}`;
      return `<a class="anillo" href="${e(R.urlRuta(ruta.id))}" aria-label="${e(titulo)}"><title>${e(titulo)}</title>${segs}</a>`;
    });
    const todo = porId.get('ia-completa');
    const gTodo = R.guia(todo);
    const pct = gTodo.total ? Math.round((gTodo.hechas / gTodo.total) * 100) : 0;
    cont.innerHTML = `
      <svg viewBox="0 0 320 320" role="img" aria-labelledby="nucleo-titulo">
        <title id="nucleo-titulo">Núcleo de AI Trainer: ${puede ? `${pct} % de toda la IA hecho` : 'tus rutas de estudio'}</title>
        <defs>
          <radialGradient id="nucleo-luz" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stop-color="#ecfeff"/><stop offset="0.4" stop-color="#67e8f9"/>
            <stop offset="0.75" stop-color="#0891b2" stop-opacity="0.35"/><stop offset="1" stop-color="#0891b2" stop-opacity="0"/>
          </radialGradient>
          <linearGradient id="nucleo-acero" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#f1f5f9"/><stop offset="0.5" stop-color="#475569"/><stop offset="1" stop-color="#cbd5e1"/>
          </linearGradient>
        </defs>
        <circle cx="${C}" cy="${C}" r="154" fill="none" stroke="url(#nucleo-acero)" stroke-width="3"/>
        <g class="giro"><circle cx="${C}" cy="${C}" r="150" fill="none" stroke="#94a3b8" stroke-opacity=".35" stroke-width="2" stroke-dasharray="2 10"/></g>
        <g fill="none" stroke-linecap="butt">${anillos.join('')}</g>
        <g class="giro-inverso"><circle cx="${C}" cy="${C}" r="50" fill="none" stroke="url(#nucleo-acero)" stroke-width="4" stroke-dasharray="14 6"/></g>
        <g class="nucleo-centro">
          <circle cx="${C}" cy="${C}" r="44" fill="url(#nucleo-luz)"/>
          <circle cx="${C}" cy="${C}" r="18" fill="#ecfeff"/>
        </g>
        <text x="${C}" y="${C + 6}" text-anchor="middle" font-family="system-ui, -apple-system, Segoe UI, sans-serif" font-size="17" font-weight="800" fill="#082f49">${puede ? `${pct}%` : 'IA'}</text>
      </svg>
      <ul class="nucleo-leyenda">${rutas.map((r, k) => `<li><a href="${e(R.urlRuta(r.id))}">${k === 0 ? 'Anillo exterior' : `Anillo ${k + 1}`}: ${e(r.cert ? r.cert.codigo : r.nombre)}</a></li>`).join('')}</ul>
      <div class="guia-ia" role="status">
        <span class="guia-nucleo" aria-hidden="true"></span>
        <div><p class="guia-titulo">La guía</p>${puede
          ? gTodo.siguiente
            ? `<p>Tu siguiente ficha: <a href="${e(R.urlEnRuta(gTodo.siguiente, 'ia-completa'))}"><strong>${e(D.nombreTexto(gTodo.siguiente))}</strong></a>. ¿Preparas una certificación? Elige su anillo.</p>`
            : '<p>Has hecho todas las fichas escritas. Practica una certificación mientras llegan más.</p>'
          : '<p>Cada anillo es una ruta y cada segmento una ficha, en orden: cada una prela a la siguiente. Entra con tu cuenta Kopi y el núcleo se irá encendiendo.</p>'}
          <p><a class="btn btn-primary btn-sm" href="${e(R.urlRuta('ia-completa'))}">Seguir la ruta</a></p></div>
      </div>`;
  }

  try {
    await pintar();
    document.addEventListener('spider:sincronizado', () => pintar().catch(console.error));
  } catch (err) {
    console.error(err);
  }
})();
