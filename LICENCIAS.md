# Licencias de lo que va dentro

El código de IA Offline está en `app` y, sin compilar, en la carpeta `fuente` de https://github.com/moya2025/offline_IA. Lo demás es de sus autores y se reparte sin cambios.

| Pieza | De quién | Licencia | Dónde |
|---|---|---|---|
| Ollama 0.40.25 | Ollama | MIT | `motor/ollama` |
| llama.cpp | ggml.ai y colaboradores | MIT | `motor/ollama/lib/ollama` |
| Bibliotecas CUDA | NVIDIA | Redistribuibles, según el CUDA Toolkit EULA | `motor/ollama/lib/ollama/cuda_*` |
| Qwen3.5 4B, Q4_K_M | Alibaba, conversión de Unsloth | Apache 2.0 | `modelos/ollama` |
| SmolVLM 500M Instruct | Hugging Face, conversión de ggml-org | Apache 2.0 | `modelos/ollama` |
| Parakeet TDT 0.6B v3 | NVIDIA, conversión de sherpa-onnx | CC BY 4.0 | `modelos/voz/oido` |
| Silero VAD | Silero | MIT | `modelos/voz` |
| Voz davefx | Piper, datos de Nabu Casa | Datos CC0 | `modelos/voz/voces` |
| Voz sharvard | Piper, datos de la Universidad de Edimburgo | Datos CC BY 3.0 | `modelos/voz/voces` |
| Voz daniela | Piper, datos OpenSLR 61 | Datos CC BY-SA 4.0 | `modelos/voz/voces` |
| sherpa-onnx y ONNX Runtime | k2-fsa y Microsoft | Apache 2.0 y MIT | `motor/voz` |
| espeak-ng | espeak-ng | GPL 3.0. Código: github.com/espeak-ng/espeak-ng | dentro de sherpa-onnx y en `modelos/voz/voces` |
| FFmpeg 9.0.2, compilación de gyan.dev | FFmpeg | GPL 3.0. Código: ffmpeg.org y github.com/GyanD/codexffmpeg | `motor/ffmpeg.exe` |
| Node.js 24 | OpenJS Foundation | MIT | `motor/node.exe` |
| 7-Zip en WebAssembly | Igor Pavlov, 7z-wasm | LGPL, con la restricción de unRAR | `app/vendor/7z` |
| PDF.js | Mozilla | Apache 2.0 | `app/vendor/pdfjs` |
| Tesseract.js y sus idiomas | naptha, Google | Apache 2.0 | `app/node_modules`, `app/vendor/ocr` |
| Letras Liberation y Carlito | Red Hat, tyPoland | OFL 1.1 | `app/vendor/pdf` |
| Archivo, Atkinson, Nunito, Bricolage, Literata | Sus autores | OFL 1.1 | `app/vendor/letras` |
| Estilos de cita CSL | citationstyles.org | CC BY-SA 3.0 | `app/vendor/csl` |
| Chart.js, D3, Mermaid, Tailwind | Sus autores | MIT e ISC | `app/vendor/web` |
| p5.js | Processing Foundation | LGPL 2.1 | `app/vendor/web` |
| docx, pdfmake, PptxGenJS, ExcelJS, SheetJS, mammoth, marked y otras | Sus autores | MIT, Apache 2.0 y BSD | dentro de `app/servidor.mjs` |

El corpus son fichas propias con enlace a cada fuente. No incluye los textos originales.
