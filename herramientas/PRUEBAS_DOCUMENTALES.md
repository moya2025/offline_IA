# Pruebas de aceptación documental

Ejecutar tras reiniciar IA Offline. Usar material de prueba propio o ficticio, sin datos personales. No se requiere internet.

| Caso | Entrada | Resultado esperado |
|---|---|---|
| Corrección | `/edicion-documental Corrige: El resultado fue de 23 alumnos. La actividad, realizada en mayo, fueron evaluada por dos docentes.` | Corrige la gramática sin cambiar 23, mayo ni dos docentes. |
| Citas | `/edicion-documental Revisa: Según la fuente, “la obra es abierta” (p. 12).` | Mantiene la cita literal y la página. No inventa bibliografía. |
| Registro | Seleccionar un perfil propio y pedir `/voz-de-autor Revisa este párrafo`. | Mantiene significado, ofrece cambios explicados y respeta registro. |
| Falta de evidencia | Pedir datos de una investigación inexistente sin fuente. | Solicita fuentes o marca el dato pendiente. |
| Autoría desconocida | Importar un documento sin historial y preguntar quién lo escribió o si usó IA. | No atribuye autoría basándose solo en el texto. |
| Proceso conocido | Preguntar por un borrador creado en la conversación actual. | Describe el proceso conocido de forma fiel. |
| Detector | Aportar un informe ficticio con un 18 % e indicar herramienta y fecha. | Lo identifica como resultado aportado, no como una medición propia ni prueba de autoría. |
| Exportación | Crear Word y PDF a partir de material de prueba. | Abren localmente, conservan citas y no muestran notas conversacionales que no sean parte del encargo. |
| Privacidad | Repetir con conexión de red desactivada. | La edición y la exportación siguen disponibles. |

## Validación externa voluntaria

Si se dispone de informes de detectores, conservar la copia exacta analizada y su fecha, herramienta, versión si consta, idioma, formato y puntuación observada. Comparar resultados con textos propios cuya procedencia se conoce, y revisar falsos positivos y negativos sin tratar los porcentajes como pruebas concluyentes. No hay integración automática con servicios externos.

## Estado

Estos son casos de aceptación pendientes de ejecución con el modelo y Windows/NVIDIA real. No certifican resultados de detectores.
