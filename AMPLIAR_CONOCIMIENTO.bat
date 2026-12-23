@echo off
chcp 65001 >nul
title IA Offline - Ampliar conocimiento
cd /d "%~dp0"
echo 1. Pop Art: historia, cultura, artistas y obras
echo 2. TFG: metodologia, investigacion y ejemplos
echo 3. Pop Art y educacion
choice /c 123 /n /m "Elige 1, 2 o 3. Cada busqueda exige el PIN: "
if errorlevel 3 goto educacion
if errorlevel 2 goto tfg
"motor\node.exe" "herramientas\ampliar_corpus.mjs" --corpus pop-art-investigacion --nombre "Pop Art - historia y cultura" --max 120 --debe "pop[ -]?art|arte pop|warhol|lichtenstein|hamilton|boty|corita|equipo cr[oó]nica|oldenburg|rosenquist|wesselmann" --y "art|arte|culture|cultura|artist|artist|histor|obras|work|painting|museum|museo|exposi|pop" --busca "pop art history" --busca "pop art visual culture" --busca "pop art consumer society" --busca "Andy Warhol art" --busca "Roy Lichtenstein art" --busca "Pauline Boty art" --busca "Equipo Cronica arte pop" --busca "Corita Kent printmaking" --busca "pop art Latin America" --busca "pop art women artists"
goto fin
:tfg
"motor\node.exe" "herramientas\ampliar_corpus.mjs" --corpus tfg-investigacion --nombre "TFG - metodologia y ejemplos" --max 120 --debe "trabajo de fin de grado|trabajo fin de grado|tfg|bachelor thesis|undergraduate dissertation|educaci[oó]n|education|investigaci[oó]n|research" --y "metodolog|method|rubric|r[uú]brica|propuesta|evaluaci|assessment|primary|primaria|arte|art |did[aá]ct|teaching|revisi[oó]n|review" --busca "trabajo fin de grado educacion primaria" --busca "metodologia investigacion educativa" --busca "trabajo fin grado propuesta didactica arte" --busca "bachelor thesis art education" --busca "systematic review art education" --busca "undergraduate dissertation assessment rubric"
goto fin
:educacion
"motor\node.exe" "herramientas\ampliar_corpus.mjs"
:fin
echo Si se descargaron documentos, revisalos en Biblioteca y vuelve a iniciar IA Offline.
pause
