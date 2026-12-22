# Pluma: tu IA sin internet, en un pendrive

Chat, biblioteca, mapa conceptual y documentos con citas. **La IA viene dentro.** Se abre en el navegador, en `http://127.0.0.1:7788`, y nada sale del ordenador.

## Instalar

1. Conecta un pendrive USB 3 de 16 GB o más, en formato **exFAT** o NTFS.
2. Abre PowerShell y pega esto, cambiando `E:` por la letra de tu pendrive:

```powershell
curl.exe -L "https://github.com/moya2025/offline_IA/archive/refs/heads/main.zip" -o "$env:TEMP\pluma.zip"
tar.exe -xf "$env:TEMP\pluma.zip" -C E:\
```

3. Entra en `E:\offline_IA-main` y haz doble clic en **`INICIAR.bat`**. Desde ahí ya no hace falta internet.

La primera vez tarda un poco más, porque monta el modelo. Deja abiertas la ventana negra y la pestaña del navegador: la IA corre en esa pestaña.

## Qué ejecuta en tu ordenador

- `motor\node.exe`: Node.js 24.24.0, firmado por la OpenJS Foundation.
- Tu Chrome o Edge, donde corre la IA (llama.cpp compilado a WebAssembly).

No instala nada, no pide permisos de administrador y no incluye ningún otro ejecutable. Si Windows o tu empresa bloquean algo, no lo fuerces: consulta con quien administre el equipo.

## Elegir la IA

| IA | Tamaño | Memoria | Para qué |
|---|---|---|---|
| Qwen3 0.6B, **incluida** | 0,4 GB | 4 GB | Resumir fichas, buscar, ideas sueltas. Escribe flojo |
| Qwen3.5 4B, en el navegador | 3 GB | 8 GB | Borradores |
| Qwen3.5 9B, con Ollama | 6 GB | 16 GB o NVIDIA de 8 GB | Escribir un TFG en serio |
| Qwen3.5 27B, con Ollama | 17 GB | NVIDIA de 24 GB | La mejor calidad |

**`MEJORAR_IA.bat`** mira tu ordenador, recomienda una y la descarga en el pendrive. Necesita internet solo ese rato. Para usar NVIDIA hay que instalar [Ollama](https://ollama.com/download) en el ordenador.

NVIDIA no es la memoria de la IA: solo acelera los cálculos. Lo que Pluma aprende está en la carpeta `datos`.

## Cinco modos

| Modo | Internet | IA |
|---|---|---|
| 1. Manual | No | Ninguna: plantillas, citas, biblioteca y revisión |
| 2. IA local | No | La del pendrive |
| 3. Investigar en la web | Sí, abres tú las páginas | La del pendrive |
| 4. Otra IA, a mano | La que uses tú | Pluma prepara el texto, tú lo copias y pegas la respuesta |
| 5. Híbrido | Selectivo | Las dos, con tu permiso |

Pluma nunca envía nada a otra IA por su cuenta.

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

## Si algo falla

| Síntoma | Solución |
|---|---|
| La IA no contesta | Deja abierta la pestaña de Pluma y no la minimices mucho rato |
| Va lenta | Cierra otros programas, o usa Ollama con NVIDIA |
| El navegador no carga la IA | Actualiza Chrome o Edge |
| No aparece la página | Escribe `http://127.0.0.1:7788` en el navegador |

## Código y licencias

El código está en `fuente` y se compila con `construir.sh`. Node.js, llama.cpp, wllama, docx, marked, JSZip y word-extractor: MIT. pdf.js, Tesseract y Qwen: Apache 2.0. mammoth: BSD. citeproc-js: CPAL o AGPL. Estilos CSL: CC BY-SA 3.0. Si vas a distribuir o vender Pluma, revisa antes las de citeproc-js y CSL.
