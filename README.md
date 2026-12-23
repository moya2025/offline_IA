# IA Offline

Una inteligencia artificial local en un pendrive: investiga en su biblioteca, razona, aprende de fuentes y correcciones autorizadas, propone soluciones, conversa, escucha y habla. También lee archivos y crea Word, PDF, PowerPoint, Excel, páginas, juegos y diagramas. **Todo viene dentro**, también Ollama y el modelo. Funciona sin internet y sin instalar nada.

## Descargar

### [⬇ Descargar el ZIP completo (5,9 GB)](https://github.com/moya2025/offline_IA/archive/refs/heads/main.zip)

1. **Descomprime** el ZIP entero: botón derecho, «Extraer todo».
2. Abre la carpeta y haz doble clic en **`INICIAR.bat`**.
3. La primera vez espera unos minutos mientras se monta la IA. Se abre sola en el navegador.

No la descomprimas en una carpeta de OneDrive: intentaría subir 7 GB. Mejor `C:\IA`.

Para llevarla en un pendrive, copia la carpeta. Usa un USB 3 de 32 GB o más, en formato exFAT o NTFS. Es mejor abrirla una vez en el ordenador antes de copiarla.

Si Windows pregunta porque el programa no lleva firma, pulsa «Más información» y «Ejecutar de todas formas». Para que no pregunte, antes de descomprimir: botón derecho sobre el ZIP, Propiedades, «Desbloquear».

¿Tenías una versión anterior? Copia tu carpeta `datos` a la nueva.

![Crear un documento desde el chat](capturas/chat.png)

## Pídelo con tus palabras, escrito o hablado

- «Hazme un Word sobre el arte pop en 5.º, con una tabla de actividades.»
- «Pásalo a PDF.» «Cambia el título.» «Quita la última diapositiva.»
- «Hazme un Excel con el presupuesto de la excursión.»
- «Haz un juego para practicar las tablas de multiplicar.»
- «Resume este vídeo.» «Transcribe este audio.»
- «Aprende lo que hay en este ZIP y guárdalo.»
- «Pon el modo oscuro.» «Llámate Profe.»

Lo que crea se abre al lado del chat. Ahí lo ves, lo editas, vuelves a una versión anterior y lo descargas. También queda en la carpeta `CREADOS`.

| Qué | Formatos |
|---|---|
| Documentos, con portada, índice, tablas, citas y bibliografía | Word, PDF, HTML, Markdown, texto |
| Presentaciones, con notas | PowerPoint, PDF, HTML |
| Hojas de cálculo, con fórmulas | Excel, CSV, PDF |
| Páginas, juegos y cuestionarios | HTML que funciona sin internet, PDF |
| Diagramas e ilustraciones | SVG, PNG, HTML |

## Lee cualquier archivo

Word, PDF, también escaneado, PowerPoint, Excel, OpenDocument, EPUB, correos, CSV, bases SQLite, fotos, audio y vídeo. También **ZIP, RAR, 7z y TAR**, con todo lo que llevan dentro. Del vídeo saca lo que se dice y lo que se ve.

Antes de guardar algo en la biblioteca te enseña lo que ha entendido y te pregunta. Lo aprendido se ve en un mapa conceptual y se cita en tus documentos.

## Habla con ella

Pulsa el micrófono para dictar o el botón de conversación para hablar. Contesta en voz alta, puedes interrumpirla y elegir la voz. El audio no sale del ordenador ni se guarda.

![Conversación hablada](capturas/voz.png)

## Escribe como quien firma

En **Voz de autor** pegas textos tuyos. Mide el largo de tus frases, tu ritmo, tus conectores y tu vocabulario, y redacta con esa forma.

## Lo que ya trae para aprender

- **Pop Art: autores, obras y técnicas.** Cronología, artistas, obras, serigrafía paso a paso, España, América Latina, mujeres del Pop y fuentes de museos listas para citar.
- **Pop Art y educación.** 37 fichas, de Infantil a posgrado.
- **Cómo se hace un TFG y un documento oficial.** Estructura, marco legislativo, APA 7, tablas, recuadros, solicitudes, rúbricas y defensa, con 10 leyes.

### Biblioteca avanzada ya incluida

- Catálogo histórico Tate CC0: 1.474 registros de obras y 23 perfiles de artistas, con identificador y enlace individual (instantánea 2014, sin imágenes).
- 10 fichas de historia del Pop Art, cultura visual y análisis.
- 11 fichas de metodología TFG: normativa, ejemplos académicos, planificación, evaluación, bibliografía y defensa.
- `VERIFICAR_CONOCIMIENTO.bat` comprueba los archivos y su indexación en la base local. Los nuevos corpus se cargan la primera vez que se incorporan al pendrive.

Cada cita se comprueba: si la fuente no dice lo que pone en la frase, el programa la quita.

El material son fichas y resúmenes con enlace a la fuente. `AMPLIAR_CORPUS.bat` busca y descarga los documentos abiertos, sobre este tema o sobre otro. Comprueba en el BOE que cada ley sigue vigente.

## Aprendizaje continuo y diagnóstico

- Escribe `/aprendizaje` en el chat: muestra fuentes, fragmentos, conceptos, reglas, correcciones y cobertura de consultas reales.
- Después de una respuesta normal, `/evaluar bien` o `/evaluar mal: motivo` guarda una evaluación. `/corregir respuesta correcta` autoriza una corrección persistente; la IA la recuperará en consultas suficientemente parecidas como material aportado por la persona, no como una fuente verificada.
- `/correcciones` enumera las correcciones y `/olvidar-correccion ID` elimina una. No se entrenan automáticamente los pesos.
- `PROBAR_IA.bat`: prueba la biblioteca real y muestra RAM, GPU NVIDIA si se detecta, cobertura y tiempo de búsqueda. No evalúa la exactitud de las respuestas generadas.
- `PREPARAR_APRENDIZAJE.bat`: exporta solo las correcciones autorizadas a un dataset JSONL local. No entrena ni sube datos; el informe indica si hay suficientes ejemplos para plantear un piloto, no certifica calidad.
- `AMPLIAR_CONOCIMIENTO.bat`: busca documentos abiertos de historia/cultura Pop Art, TFG o educación, con PIN. El resultado depende de los proveedores y de las licencias; no trae todos los PDF ya descargados.
- La recuperación combina búsqueda de raíces, equivalencias bilingües y ranking de conceptos. No necesita internet ni un modelo de embeddings adicional.
- Los corpus incluidos registran las huellas ya procesadas; los nuevos archivos se incorporan al arrancar. La migración conserva los corpus ya visitados: si falta algún archivo antiguo, impórtalo deliberadamente desde Biblioteca. Los documentos borrados no reaparecen automáticamente después de la migración.

## Internet, cerrado con PIN

La barra superior **Cerrar conexión** aplica un bloqueo persistente: revoca permisos de búsqueda, impide nuevas solicitudes de la aplicación y sus herramientas, y cancela las operaciones de red controladas que estén en curso. Si se estaba descargando un modelo, detiene el motor Ollama incluido y lo vuelve a abrir localmente. **Habilitar con PIN** desbloquea el acceso sin iniciar ninguna consulta; cada operación sigue requiriendo su PIN. El estado muestra las operaciones autorizadas activas, no la conexión del wifi. El bloqueo se conserva al reiniciar. No es un cortafuegos de Windows y no controla otras aplicaciones ni conexiones del navegador abiertas manualmente.


No sale nada a internet por su cuenta. Si le pides que busque, te enseña **qué frase saldría y a qué webs**, y te pide tu PIN. Busca en Wikipedia, Crossref, DOAJ y ERIC. Todo lo que sale queda apuntado.

Hay cinco modos: IA local e internet con PIN, IA local sin internet, sin IA, IA local con otra IA a mano, y todo con tu permiso. Nunca envía nada a otra IA sola.

## Qué ordenador necesita

Windows 10 u 11 de 64 bits y 16 GB de memoria. Con una **tarjeta NVIDIA de 6 GB o más** la IA cabe entera en ella y va mucho más rápida. Sin tarjeta también funciona, pero escribe despacio.

Lleva Qwen3.5 4B. En **Ajustes > La IA** puedes traer una mayor con un clic, con tu PIN: la pantalla te dice cuál cabe en tu tarjeta.

## Lo que conviene saber

- Se equivoca a veces, sobre todo en fechas, títulos y cuentas. Revisa cada dato antes de entregarlo.
- El aprendizaje documental y las correcciones persisten y se consultan al responder. La búsqueda conceptual no es un embedding neuronal. El modelo aún no se reentrena; preparar un dataset es solo el paso previo.
- Trabajar sin internet no cambia lo que ve un detector de IA ni evita el plagio. Documentos > Registro guarda quién escribió qué y las versiones anteriores.
- El pendrive no va cifrado. Haz copias de `datos` y no la subas a GitHub.

## Personalizar

Nombre, logo, colores, letra, tamaño y modo oscuro. Hay seis diseños listos y puedes guardar el tuyo.

![Personalizar](capturas/personalizar.png)

## Si algo falla

| Síntoma | Solución |
|---|---|
| «Falta parte del programa» | Has abierto `INICIAR` dentro del ZIP. Extrae todo antes |
| Va lenta | En Ajustes mira si usa la tarjeta gráfica. Si no, actualiza el controlador de NVIDIA |
| No te oye | Pulsa el candado junto a la dirección y permite el micrófono |
| No aparece la página | Escribe `http://127.0.0.1:7788` en el navegador |
| Has olvidado el PIN | Cierra el programa y borra `datos\pin.json` |

## El código

Está en [`fuente`](fuente) y se compila con `construir.sh`. Esa carpeta no va en el ZIP. Los archivos de más de 100 MB van partidos porque GitHub no los admite enteros: `INICIAR` los une la primera vez y comprueba su huella SHA-256.

Para compilar en Linux, después de `npm ci`, define las rutas de los estilos CSL y del paquete de canvas correspondiente. No se presupone ninguna carpeta personal del desarrollador. Ejemplo para preparar el paquete Windows:

```bash
CSL=/ruta/a/citation-style-language LIENZO=/ruta/al/paquete-canvas-windows ./construir.sh /ruta/al/programa
```

Para un paquete Linux, añade el argumento `linux` y omite `LIENZO`. Se mantienen los requisitos de fuentes y dependencias de compilación.

De quién es cada pieza y con qué licencia: [LICENCIAS.md](LICENCIAS.md).
