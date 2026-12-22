# IA Offline

Chat, biblioteca, mapa conceptual y documentos con citas, en un pendrive. **La IA viene dentro.** Se abre en el navegador, en `http://127.0.0.1:7788`, y trabaja sin internet.

![Pantalla de inicio](capturas/inicio.png)

## Instalar

1. Conecta un pendrive USB 3 de 32 GB o más, en formato **exFAT** o NTFS.
2. Abre PowerShell y pega esto, cambiando `E:` por la letra de tu pendrive:

```powershell
curl.exe -L "https://github.com/moya2025/offline_IA/archive/refs/heads/main.zip" -o "$env:TEMP\ia_offline.zip"
tar.exe -xf "$env:TEMP\ia_offline.zip" -C E:\
```

3. Entra en `E:\offline_IA-main` y haz doble clic en **`INICIAR.bat`**. Desde ahí ya no hace falta internet.

La primera vez tarda un poco más, porque monta el modelo. Deja abiertas la ventana negra y la pestaña del navegador: la IA incluida corre en esa pestaña.

Si ya tenías una versión anterior, copia tu carpeta `datos` a la nueva: conserva chats, biblioteca y documentos.

## Elegir una IA más rápida

La incluida (Qwen3 0.6B) cabe en cualquier ordenador, pero escribe flojo. **`MEJORAR_IA.bat`** mira tu equipo y descarga otra en el pendrive. Lo más rápido es el modelo mayor que quepa **entero** en la tarjeta gráfica:

| Tu tarjeta | IA | Cómo corre |
|---|---|---|
| AMD, Intel, o NVIDIA de menos de 6 GB | Qwen3.5 4B, 3 GB | En el navegador, sin instalar nada |
| NVIDIA de 6 a 9 GB | Qwen3.5 4B, 3,5 GB | Con Ollama |
| NVIDIA de 10 a 15 GB | Qwen3.5 9B, 7 GB | Con Ollama |
| NVIDIA de 16 a 23 GB | gpt-oss 20B, 14 GB | Con Ollama |
| NVIDIA de 24 GB o más | Qwen3.6 35B A3B, 21 a 24 GB | Con Ollama |

Con 32 GB de memoria puedes elegir también la de 35B aunque no quepa en la tarjeta: escribe mejor y va más lenta. [Ollama](https://ollama.com/download) se instala en el ordenador; los modelos se quedan en el pendrive.

En **Ajustes** eliges Rápida, Equilibrada o A fondo, y cuánta memoria puede usar. Cada respuesta dice cuánto ha tardado.

## Internet, cerrado con PIN

La IA no puede salir a internet. Si falta información, o si le pides que busque, te enseña **qué frase saldría y a qué webs**. Tú la cambias, eliges los sitios y escribes tu PIN.

- Busca en Wikipedia, Crossref, DOAJ y ERIC. En ninguno más.
- Cada búsqueda pide el PIN. Tras cinco fallos se bloquea cinco minutos.
- Ves los resultados y marcas cuáles guardar. Lo demás no se guarda.
- En la pantalla Internet queda apuntado todo lo que ha salido.
- `MEJORAR_IA.bat` y `AMPLIAR_CORPUS.bat` también preguntan antes de conectarse.

El PIN evita salidas sin tu permiso. No cifra el pendrive.

## Encargos en MD

Suelta en el chat un archivo MD con lo que quieres. También vale Word, PDF o texto.

```markdown
---
encargo: analizar, mejorar
titulo: El arte pop en 5.º
buscar: arte pop educación primaria
---

# Qué quiero

Revisa si los objetivos encajan con las actividades y acorta las frases largas.

# Material

(aquí el texto)
```

Tareas: `analizar`, `mejorar`, `aprender`, `buscar` y `documento`. Siempre te pregunta antes de empezar. En `mejorar` ves el antes y el después de cada parte y aceptas una a una. La plantilla se descarga desde el inicio.

## Personalizar

Nombre, logo, saludo, color, fondo, claro u oscuro, letra, tamaño, esquinas y espacio. Hay seis diseños listos y se ve el resultado al momento. Puedes guardar tu diseño en un archivo y cargarlo en otro pendrive.

![Personalizar](capturas/personalizar.png)

## Cinco modos

| Modo | Internet | IA |
|---|---|---|
| IA local e internet con PIN | Solo con tu permiso | La del pendrive |
| IA local, sin internet | No | La del pendrive |
| Sin IA | No | Ninguna: plantillas, citas, biblioteca y revisión |
| IA local y otra IA a mano | La que uses tú | Prepara el texto, tú lo copias y pegas la respuesta |
| Todo, siempre con tu permiso | Solo con tu permiso | Las dos |

Nunca envía nada a otra IA por su cuenta.

## Lo que ya sabe

En **Biblioteca** hay dos paquetes que te pregunta si quieres guardar:

- **Cómo se hace un TFG y un documento oficial** (17 fichas): estructura, marco legislativo, APA 7, tablas, figuras y recuadros, solicitudes, actas e informes, rúbricas y defensa. Incluye 10 leyes listas para citar.
- **Pop Art y educación** (38 fichas): de Infantil a posgrado, y museos.

Son fichas y resúmenes, no los documentos completos. **`AMPLIAR_CORPUS.bat`** busca y descarga documentos abiertos. Sirve para cualquier tema:

```
AMPLIAR_CORPUS.bat --corpus surrealismo --nombre "Surrealismo" --busca "surrealismo educación" --debe "surreal" --y "educa|aula|school"
```

Comprueba en el BOE que cada ley sigue vigente y añade el decreto de tu comunidad autónoma.

## Escribir

- Citas: `[@clave, p. 12]`. La lista de referencias se crea sola en APA 7, MLA, Chicago, Harvard, ISO 690, IEEE o Vancouver.
- **Insertar** añade tablas, recuadros, figuras, marco legislativo, objetivos, sesiones, cronogramas y rúbricas.
- Word sale con portada, índice, índice de tablas y de figuras, y numeración.

## Lo que conviene saber

- «Aprender» es guardar tus textos y consultarlos al responder. El modelo no se reentrena.
- Se equivoca, sobre todo la IA incluida. Revisa cada dato y cada cita.
- Trabajar sin internet no cambia lo que ve un detector de IA ni evita el plagio. Documentos > Registro guarda quién escribió qué y prepara la declaración de uso de IA.
- El pendrive no va cifrado. Haz copias de `datos` y no la subas a GitHub.
- El dictado y la transcripción de audio y vídeo no vienen incluidos.

## Qué ejecuta en tu ordenador

- `motor\node.exe`: Node.js 24.24.0, firmado por la OpenJS Foundation.
- Tu Chrome o Edge, donde corre la IA incluida (llama.cpp compilado a WebAssembly).

No instala nada, no pide permisos de administrador y no incluye ningún otro ejecutable. Si Windows o tu empresa bloquean algo, no lo fuerces: consulta con quien administre el equipo.

## Si algo falla

| Síntoma | Solución |
|---|---|
| La IA no contesta | Deja abierta la pestaña y no la minimices mucho rato |
| Va lenta | Ajustes > Rápida, o descarga con `MEJORAR_IA.bat` la que quepa en tu tarjeta |
| El navegador no carga la IA | Actualiza Chrome o Edge |
| No aparece la página | Escribe `http://127.0.0.1:7788` en el navegador |
| Has olvidado el PIN | Cierra el programa y borra `datos\pin.json` |

## Código y licencias

El código está en `fuente` y se compila con `construir.sh`. Node.js, llama.cpp, wllama, docx, marked, JSZip y word-extractor: MIT. pdf.js, Tesseract y Qwen: Apache 2.0. mammoth: BSD. Letras Archivo, Atkinson, Bricolage, Literata y Nunito: OFL. citeproc-js: CPAL o AGPL. Estilos CSL: CC BY-SA 3.0. Si vas a distribuirlo o venderlo, revisa antes las de citeproc-js y CSL.
