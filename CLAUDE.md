# Consejo de agentes

Mod de Claude Code (plugin de *function hooks*): un panel al costado del chat con un cuadrante por cada sesión que coordina una sesión principal («PO»). Lee `estado.json`, arma el panel desde `assets/plantilla.html` y lo captura con un navegador Chromium sin ventana. Repo público: https://github.com/Gurizzo/consejo-agentes. Licencia MIT.

## Cómo probar
- `claude plugin validate .` — manifiesto, marketplace, módulo y tipos. Tiene que pasar sin errores (el aviso de «hosts not declared» es esperable: el mod no usa la red).
- `claude plugin test .` — corre `hooks/*.test.ts(x)` contra el motor.
- `claude --plugin-dir .` — abre una sesión con el mod cargado desde la carpeta (se recarga al guardar). Probar `/consejo demo` y, con `CONSEJO_AGENTES_CARPETA` apuntando a una carpeta temporal, un `estado.json` de prueba.
- Instalación real (probada el 14/12/2026 en una configuración limpia, con `CLAUDE_CONFIG_DIR` apuntando a una carpeta temporal): `claude plugin install consejo-agentes --marketplace Gurizzo/consejo-agentes`. Es la única línea que va en el README. `/plugin install …` no se puede probar sin pantalla (`claude -p` responde que `/plugin` no está disponible).
- Probar también con el panel angosto (tamaño celular no aplica: es un panel de escritorio/terminal, pero no debe quedar con scroll horizontal).

## Estructura
- `.claude-plugin/plugin.json` — manifiesto, versión y opciones (`userConfig`: `carpeta`, `demo`, `firma`, `navegador`).
- `.claude-plugin/marketplace.json` — hace del repo un marketplace de un solo plugin (`source: "./"`).
- `.claude-plugin/icon.png` — emblema, 512 × 512.
- `.claude-plugin/types/` — lo genera el motor al cargar el mod; está ignorado por git.
- `hooks/hooks.json` — nombra el módulo.
- `hooks/register.tsx` — el mod: lee el estado, captura con el navegador, dibuja el panel, comando `/consejo` (`demo`, `acerca`).
- `hooks/demo.ts` — escenas inventadas del modo demo.
- `hooks/html.ts` — normaliza `estado.json` y arma la página del panel (`hooks/html.test.ts` lo prueba).
- `hooks/consejo.test.tsx` — pruebas.
- `types/index.d.ts` — formato de `estado.json` y valores de `$.state`.
- `assets/plantilla.html` — diseño del panel; recibe `window.DATOS`, `window.APAGADO` y `window.FIRMA`.
- `docs/demo.gif`, `docs/captura.png` — demo para el README y el portfolio.

## Decisiones
- El panel es una **imagen**: el diseño (clip-path, franjas, kanji) no se puede hacer con los elementos de texto de Claude Code, así que se renderiza el HTML con Edge/Chrome `--headless` y se muestra el PNG. Se capturan dos versiones (normal y «apagada») y se alternan para el parpadeo.
- Carpeta del estado: opción `carpeta` → variable `CONSEJO_AGENTES_CARPETA` → `$CLAUDE_CONFIG_DIR/consejo` → `~/.claude/consejo`. Nada de rutas fijas de usuario.
- Navegador: opción `navegador` o se busca en las rutas típicas de Windows, macOS y Linux. Se ejecuta con `$.process.run([navegador, ...args])`: según los tipos del motor, corre «por su vector de argumentos (no shell)», así que no hay interpretación de comillas, `&` ni `|`. Excepción de Windows: un `.bat`/`.cmd` como `argv[0]` igual lo abre `cmd.exe`, por eso en Windows solo se acepta una ruta terminada en `.exe`. Ningún argumento lleva texto de `estado.json`: solo rutas y medidas.
- Datos de `estado.json`: se normalizan (`hooks/html.ts`, `normalizarEstado`) y se inyectan como JSON sin `<` ni U+2028/2029, con un reemplazo por función (`$&`, `$'` no se interpretan). La plantilla vuelve a validar tipos y escapa todo lo que mete como HTML.
- Mensajes de error: la carpeta de inicio se muestra como `~`, sin el nombre de usuario.
- Firma por defecto `CONSEJO` (genérica); cada quien pone la suya.
- Modo demo con proyectos inventados (`tienda-web`, `app-clima`, `api-pagos`, `docs-guia`). **Nunca** usar nombres de repos reales, privados ni de terceros en la demo, el GIF o los ejemplos.
- «Acerca de»: `/consejo acerca`, con la versión leída del `plugin.json` instalado.
- No hace falta aviso de versión nueva propio: las actualizaciones llegan por el marketplace (`claude plugin update`).
- Los factores `FACTOR_COLUMNAS`, `FACTOR_FILAS` y `PROPORCION_CELDA` se midieron en la app de escritorio para que la imagen ocupe el panel sin scroll.
- Modelos (regla del 20/12/2026): Opus 5.5 coordina; Haiku 5.5 hace el código acotado (textos, estilos, dependencias, pantallas simples, pruebas); Sonnet 5.5 hace los cambios delicados (seguridad, login, cifrado, certificados, migraciones de base, concurrencia, código que borra datos o maneja cámaras). Motivo: ahí un error sale caro y cada corrección se come parte del ahorro. El README lo explica; el mod solo muestra el estado y no elige modelos.
- Ahorro (20/12/2026): medido solo con sesiones de Haiku, sumando los tokens que Claude Code registra por sesión y aplicando la tabla de precios de la API pedido por pedido (Haiku cobra más sobre 100.000 tokens); es una estimación, no el consumo del límite de un plan. Sonnet 5.5 no tiene medición de sesiones reales todavía.
- El README describe el proceso (coordinadora, una sesión por repo, auditor, persona decide). Si cambia el flujo, actualizarlo.

## Cómo regenerar el GIF
Renderizar `assets/plantilla.html` con cada escena de `hooks/demo.ts` (normal y apagada) usando Edge headless a 560 × 782 y armar el GIF con Pillow (700 ms por cuadro mientras parpadea, 3 s en la escena final). Revisar cada cuadro antes de commitear: nada de nombres reales, rutas de usuario ni emails.

## Pendientes
- Release v1.0.0 si se quiere listar versiones en GitHub.
