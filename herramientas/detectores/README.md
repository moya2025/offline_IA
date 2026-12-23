# Analizador documental externo (opcional)

La IA Offline sigue funcionando sin conexión. El archivo ANALIZAR_DOCUMENTO.bat abre una herramienta independiente para obtener un resultado del detector. Requiere internet, PIN configurado, modo PIN/híbrido y credenciales del proveedor seleccionado. No se instala nada adicional.

1. Exporta una copia TXT o MD UTF-8 del documento.
2. Abre ANALIZAR_DOCUMENTO.bat e selecciona GPTZero (G) o Sapling (S) e introduce la ruta (o arrastra el archivo).
3. Revisa proveedor, archivo y número de caracteres. Confirma escribiendo ENVIAR, introduce el PIN y la API key (o usa GPTZERO_API_KEY o SAPLING_API_KEY). No compartas la clave con terceros.
4. Consulta el resultado; el JSON se guarda en datos/informes-detectores, fuera del documento. No se modifican archivos originales.
5. Cada consulta debe autorizarse. No hay reintentos automáticos ni envíos a otros detectores.
 
| Proveedor | Estado |
|---|---|
| GPTZero | Adaptador oficial POST /v2/predict/text; requiere clave y créditos. Tests con respuestas simuladas, falta prueba real. |
| Sapling | POST /api/v1/aidetect, clave privada y acceso de pago; se solicita zero_retention, sin crear informes compartibles. Tests simulados. |
| Compilatio Magister | Solicitar acceso API y documentación técnica privada. No se han inventado endpoints. |
| Turnitin TCA | La puntuación IA no está expuesta por su API; consultar informe oficial con acceso autorizado. |

Las tres probabilidades de GPTZero (human, ai, mixed) son clases distintas, no porcentajes de palabras. No se mezclan con índices de similitud o puntuaciones de otros proveedores. Un reporte no determina la autoría. No se reescriben los textos a partir de resultados de detección.

Sapling ofrece claves de prueba para algunos endpoints, pero su detector exige acceso de pago. No guardes ninguna clave en GitHub ni en el pendrive compartido.

Referencias oficiales:
- https://sapling.ai/docs/api/detector/
- https://sapling.ai/docs/api/api-access/
- https://docs.gptzero.me/quickstart/
- https://www.compilatio.net/es/integracion-api/
- https://helpcenter.turnitin.com/hc/en-us/articles/49302416618637-How-do-I-display-and-access-the-AI-Writing-score-in-a-custom-API-integration

Pruebas offline: `motor\node.exe --test herramientas\detectores\gptzero.test.mjs` en Windows. El test no envía datos ni requiere una clave.
