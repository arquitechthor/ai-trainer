# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository context

`ai-trainer` is one of the independent git repos in the `kopi/` workspace (see `../CLAUDE.md`). Public name
**AI Trainer**: a static study site about artificial intelligence (Spanish UI), published with **GitHub Pages** from
`main` / root at `https://arquitechthor.github.io/ai-trainer/` (no workflow; `.nojekyll`). Work directly on `main`.

It was **split out of Tech Trainer** (`../tech-trainer`) on 2026-12-16: the whole `ai` area (62 nodes, its fichas,
questions, images and the AI part of the glossary) moved here. Most of the code is a **copy** of Tech Trainer's
ficha infrastructure (`datos.js`, `arbol.js`, `tema.js`, `quiz.js`, `preguntas.js`, `siglas.js`, `lectura.js`,
`cola.js`, `cuenta.js`, `evaluacion.js`, `glosario.js`, `styles.css`, `scripts/versionar.py`,
`scripts/revisar_arbol.py`): read `../tech-trainer/CLAUDE.md` for how each piece works and keep fixes in sync.
What differs here:

- **No map.** `index.html` + `assets/catalogo.js` is an AWS Trainer-style catalog: certification cards
  (`data/certificaciones.json`: domains with weight and the topics that cover each one) and topic cards grouped by
  block (the direct children of `ai`), filters in the URL (`?q=&bloque=&estado=&cert=`). `tema.js` says "Catálogo"
  where Tech Trainer says "Mapa" and "Ver en el catálogo" links to `index.html?bloque=<block>#catalogo`.
- **`indice` on a node** (`[{"nombre", "ancla", "alias"?}]`): concepts explained inside its ficha (clustering, curva
  ROC, RLHF…). The catalog search (`SpiderArbol.enIndice`, matching from the start of a word) finds them, the card
  says "En la ficha: …" and links to `temas/<id>.html#<ancla>`. The validator checks that each `ancla` is an `id` in
  the ficha. When a ficha gains a section worth finding, add it here. `importar_ai.py` copies it to Tech Trainer,
  whose map search uses the same `arbol.js`.
- `practica.html` + `assets/practica.js`: practice per certification (`?cert=<code>[&dominio=<n>]`), questions
  spread by domain weight. AIF-C01 uses the questions tagged `AIF-C01` and their own `dominio`; the Anthropic ones
  (CCAO-F, CCDV-F, CCAR-F) use every question of the topics mapped to each domain. Answers count in each topic's
  progress.
- **Guided routes** (`data/rutas.json` + `assets/ruta.js` + `ruta.html?r=<id>`, only in this site, 2026-12-20):
  `orden` is the single thematic order of every own topic — each ficha *prela* (is the recommended prerequisite of)
  the next one. Routes are that order whole ("Toda la IA", id `ia-completa`) or filtered by the topics of a
  certification's domains (`"cert": "<code>"`). A ficha is "hecha" when read or its quiz is finished; unwritten
  ones are "próximamente" and the guide skips them. Every ficha page loads `ruta.js`, which appends a "Guía" box
  with the previous/next ficha of the route in `?ruta=<id>` (default `ia-completa`). The validator requires every
  own topic once in `orden` and a route per certification: **a new topic must be placed in `orden`** after the
  ficha that prela it. Cert cards link "Ruta guiada"; nav has "Rutas".
  A route can also interleave **AWS Trainer service guides** (`"aws": { "<ficha>": ["<service id>", …] }`, the
  services go right after that ficha; first used 2026-12-20 for the 50 AIF-C01 services, so that route has 74 steps).
  `ruta.js` builds them as steps with `externo` from `../aws-trainer/data/servicios.json` (same origin; without it
  the route just has no services) and marks them "hecha" when the service is `finalizado` in AWS Trainer
  (`apuntes-aws.progreso`, read-only via `ajenas`). Their links carry `?ruta=<id>`, and AWS Trainer's
  `assets/ruta-ai.js` then adds a box with the previous/next step at the end of the guide (keep both orders in
  sync). The validator checks each service exists and is published there, appears once, follows a ficha of the
  route, and that a certification route lists every service of that certification: **when AWS Trainer adds a
  service to AIF-C01, place it here** (needs `../aws-trainer` next to this repo; otherwise it only warns).
- **Look: "núcleo de energía"** (2026-12-20): metallic steel + cyan light. The palette override is the last block
  of `styles.css` ("Tema núcleo de energía"), so the rest of the file stays a copy of Tech Trainer's. The home hero
  shows `assets/nucleo.js`: a reactor whose rings are the routes (outer = "Toda la IA", inner = one per
  certification) and whose segments are the fichas in order, lit when done; below it, "La guía" proposes the next
  ficha. Logo and PNG icons are the reactor (own drawing; no third-party characters or brands).
- `data/nodos.json`: root `ai-trainer` (tipo `raiz`) → area `ai` → blocks/topics (same schema as Tech Trainer).
  Topics of Tech Trainer related to these (relacionados, or with an acceso into this tree, like `gdpr`) are loose
  nodes without `padre` and with `"sitio": "tech-trainer"`.

## Progress requires the Kopi account (shared `assets/cuenta.js`)

Since 2026-12-16 **all progress and every evaluation require the user's Kopi account** (user's decision): without a
session — or with an account still pending admin approval — everything can be read, but quizzes, exercises,
simulacros, practice, games, queue, "read" marks and self-assessment show the "Entra con tu cuenta Kopi" notice
instead. Progress is **not** stored in the browser any more: `assets/cuenta.js` loads it from the account into
memory (`GET /study/{site}/progress`) and saves every change straight to it (`PUT`, grouping changes ~0.8 s apart,
`keepalive` on `pagehide`; the server merges per key, newest wins). Old local progress keys are deleted on load
(discarded on purpose). Only device preferences (voice, map view, game settings…) stay in `localStorage`.

- `assets/cuenta.js` and `assets/pagina-cuenta.js` are **identical in every study site** (aws-trainer, tech-trainer,
  ai-trainer, english-trainer, italian-trainer, gym-trainer, personal-trainer): never edit them in one repo only. A site only declares
  `window.KOPI_SITIO` (`site` id in the API, `nombre`, `claves` = API name → key the site asks for, optional `ajenas`
  read-only keys of another site, `clavesAntiguas` to delete, `eventoSincronizado`) **before** loading `cuenta.js`.
- API of `window.KopiCuenta` (alias `SpiderCuenta`): `listo` (promise: progress loaded or no session), `puede()`,
  `leer(clave)`, `escribir(clave, valor)`, `aviso(que)` (HTML of the notice), `cargar()`, `entrar()`, `salir()`,
  `borrarRemoto()`, `alCambiar(fn)`. The site's data loader awaits `listo` inside its `cargar()`, so anything
  rendered after it reads the account's progress synchronously.
- A new study site needs: its id added to `STUDY_SITES` of the three `kopi-study` Lambdas and its `cuenta.html`
  to the callback/logout URLs of the Cognito App Client `kopi-study-client` (see
  `../kopi-media-admin/documentation/scripts/bootstrap-study-progress.ps1`), then copy both files and declare
  `KOPI_SITIO`. Policy "Progreso solo con cuenta Kopi" in `../kopi-docs/politicas.md`.

## Sibling sites and shared data

- **Same progress as Tech Trainer**: same Kopi site id (`tech-spider`) and keys `spider.*` in `KOPI_SITIO`
  (`datos.js`); progress made in one site shows in the other. Never rename them. `practica.js` and the shared
  ficha code check `D.puede()` (see "Progress requires the Kopi account").
- `"sitio"` on a node (`SpiderDatos.prefijoSitio/nombreSitio`): its ficha and questions live in the sibling
  (`../tech-trainer/` here; `../ai-trainer/` from Tech Trainer). `urlFicha()` and `quiz.js` use it.
- Tech Trainer keeps the `ai` area in its map with `"sitio": "ai-trainer"` on every node, rebuilt by
  `python scripts/importar_ai.py` **in `../tech-trainer`**: run it (and its validator) after adding, renaming,
  publishing or moving a topic here. Its old `temas/<id>.html` for AI topics are redirects here (`data-redirige`).
- `../aws-trainer` reads the AIF-C01 topics from here (`data/spider.json` `raiz: ../ai-trainer/`, its
  `conceptos-aif-c01.html` and simulacro): after tagging a new AIF-C01 topic, update `data/spider.json` there and run
  `python scripts/generar_conceptos.py --escribir` there.
- The Anthropic certification domains and weights come from third-party study guides (exam guide v1.1,
  December 2026); `data/certificaciones.json` says so in `aviso`. Check them against Anthropic's official guide when
  possible and keep the topic mapping per domain up to date as fichas are written.

## Commands

```bash
python -m http.server 8765        # from the parent folder, then open /ai-trainer/
python scripts/versionar.py       # after changing any assets/*.js or styles.css
python scripts/revisar_arbol.py   # validator: after ANY change to nodos.json, temas/, data/preguntas/ or glosario
```

## Content rules

Same as Tech Trainer (`../tech-trainer/CLAUDE.md`, "Content rules"): Spanish, bare acronyms with glossary entries,
`frase` 60–90 characters, no copied documentation, **never real exam questions** (Anthropic and AWS exams are under
NDA), options of similar length, `revisado` dates (every AI topic is `volatil`). Same nav and footer as the other
sites (policy "Mismo menú y pie" in `../kopi-docs/politicas.md`).
"Trainers" dropdown (`.nav-menu`, opened by `assets/nav.js`) just before "Arquitechthor" on every page, with
links to the other six trainers in footer order; when a trainer is added or renamed, update it in all seven
repos.
