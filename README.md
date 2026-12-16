# AI Trainer

Fichas de estudio de **inteligencia artificial** en español, con preguntas de práctica originales y una guía por
certificación: **AWS Certified AI Practitioner (AIF-C01)** y las tres *Foundations* de Anthropic
(**Claude Certified Associate, Developer y Architect – Foundations**).

**Web:** https://arquitechthor.github.io/ai-trainer/

- **Catálogo** de temas en tarjetas, por bloque (fundamentos, LLM, prompts, RAG, agentes, integración, IA en
  producción, seguridad y gobierno), con filtros por certificación y estado.
- **Certificaciones**: cada dominio del examen con su peso y las fichas que lo cubren, y una práctica por
  certificación repartida según esos pesos.
- Fichas con lectura en voz alta, siglas explicadas, glosario, cola de estudio y evaluación por tema o por bloque.

Estos temas eran el área «IA» de [Tech Trainer](https://github.com/arquitechthor/tech-trainer), que los sigue
mostrando en su telaraña. Las dos webs comparten el progreso (mismo origen y mismas claves de `localStorage`) y la
cuenta Kopi opcional.

Sitio personal, educativo y sin fines comerciales. No está afiliado a AWS ni a Anthropic y no contiene preguntas
reales de examen.

## Desarrollo

HTML, CSS y JavaScript sin compilar ni dependencias. Sirve la carpeta padre (para que funcionen los enlaces a
Tech Trainer y AWS Trainer) y abre `/ai-trainer/`:

```bash
cd ..   # carpeta que contiene ai-trainer, tech-trainer y aws-trainer
python -m http.server 8765
python ai-trainer/scripts/revisar_arbol.py   # validador
python ai-trainer/scripts/versionar.py       # tras tocar assets/*.js o styles.css
```

## Licencia

**[Creative Commons Atribución-CompartirIgual 4.0 Internacional (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.es)**.
Ver [`LICENSE`](LICENSE). El logotipo queda fuera de la licencia.
