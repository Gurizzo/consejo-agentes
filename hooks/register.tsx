import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { EstadoConsejo } from '../types'
import { cantidadEscenas, escenaDemo } from './demo'
import { abreviar, armarHtml, normalizarEstado } from './html'

// Panel "Consejo de agentes": un cuadrante por cada sesión que coordina una sesión
// principal (el PO). El PO escribe estado.json en la carpeta del estado. Cuando
// cambia, el panel arma el diseño (assets/plantilla.html) con esos datos y lo
// captura con un navegador Chromium sin ventana, en dos versiones: normal y
// "apagada". Alternar entre las dos hace parpadear los cuadros que trabajan.
const PANEL = 'consejo-agentes'
// Tamaño natural del diseño. La captura nunca es más chica; crece a lo ancho o a lo
// alto hasta tener la misma proporción que el panel, así lo ocupa entero.
const ANCHO = 560
const ALTO = 782
// Medido en la app de escritorio: la imagen usa celdas de 7,54 × 20 px, pero
// `viewport` cuenta con otras (8,93 × 18,4 px). Sin estos factores el panel queda
// angosto y con scroll.
const PROPORCION_CELDA = 20 / 7.54
const FACTOR_COLUMNAS = 1.17
const FACTOR_FILAS = 0.9
const CADA_MS = 3000
const PARPADEO_MS = 700
// En modo demo, cada cuántas lecturas (de CADA_MS) se pasa a la escena siguiente.
const LECTURAS_POR_ESCENA = 2

// Navegadores que se prueban, en orden, si la opción `navegador` está vacía.
const NAVEGADORES = {
  windows: [
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  ],
  macos: [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
  ],
  linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'],
} as const

const estado = atom(
  { plugin: 'consejo-agentes', key: 'estado' } as const,
  { sesiones: [] } as EstadoConsejo,
  { shape: 'estado-1' },
)
// Mitad del parpadeo en la que está el panel.
const parpadeo = atom({ plugin: 'consejo-agentes', key: 'parpadeo' } as const, false, { shape: 'parpadeo-1' })
// Sube cada vez que hay imágenes nuevas, para que el panel se redibuje.
const version = atom({ plugin: 'consejo-agentes', key: 'version' } as const, 0, { shape: 'version-1' })
// Modo demo prendido con /consejo demo (además de la opción `demo`).
const demoPorComando = atom({ plugin: 'consejo-agentes', key: 'demo' } as const, false, { shape: 'demo-1' })

type Rutas = { carpeta: string; render: string; navegador: string | null; windows: boolean; inicio: string }

// Las dos capturas (normal y apagada) en base64; se rearman al recargar el mod.
let imagenes: [string | null, string | null] = [null, null]
let ultimoTexto = ''
let ultimaMedida = ''
// Tamaño del panel en celdas, según el último dibujo.
let vista = { columnas: 60, filas: 50 }
let pasoDemo = 0
let rutas: Rutas | null = null

const normalizar = (ruta: string) => ruta.trim().replace(/\\/g, '/').replace(/\/+$/, '')

async function calcularRutas($: EngineInterface, opciones: Opciones): Promise<Rutas> {
  const { platform } = await $.session.info()
  const windows = platform === 'windows'
  const inicio = normalizar((windows ? await $.env.get('USERPROFILE') : await $.env.get('HOME')) ?? '')
  const configClaude = normalizar((await $.env.get('CLAUDE_CONFIG_DIR')) ?? '') || `${inicio}/.claude`
  const elegida = normalizar(opciones.carpeta || (await $.env.get('CONSEJO_AGENTES_CARPETA')) || '')
  const carpeta = elegida
    ? elegida.replace(/^~(?=\/|$)/, inicio)
    : `${configClaude}/consejo`

  let navegador: string | null = normalizar(opciones.navegador) || null
  if (!navegador) {
    const sistema = platform === 'windows' || platform === 'macos' ? platform : 'linux'
    for (const candidato of NAVEGADORES[sistema]) {
      if (await $.fs.exists(candidato).catch(() => false)) {
        navegador = candidato
        break
      }
    }
  }
  // $.process.run no usa shell, pero en Windows un .bat o .cmd como ejecutable igual
  // pasa por cmd.exe: ahí solo se acepta un .exe.
  if (navegador && windows && !/\.exe$/i.test(navegador)) navegador = null
  return { carpeta, render: `${carpeta}/render`, navegador, windows, inicio }
}

function medidaDeCaptura() {
  const proporcion = (vista.filas * PROPORCION_CELDA) / vista.columnas
  return proporcion >= ALTO / ANCHO
    ? { ancho: ANCHO, alto: Math.min(1900, Math.round(ANCHO * proporcion)) }
    : { ancho: Math.min(1900, Math.round(ALTO / proporcion)), alto: ALTO }
}

async function capturar(
  $: EngineInterface,
  r: Rutas,
  plantilla: string,
  datos: EstadoConsejo,
  firma: string,
  apagado: boolean,
  medida: { ancho: number; alto: number },
) {
  const html = armarHtml(plantilla, datos, apagado, firma)
  const nombre = `panel-${apagado ? 1 : 0}`
  await $.fs.write(`${r.render}/${nombre}.html`, html)
  const png = `${r.render}/${nombre}.png`
  const salida = r.windows ? png.replace(/\//g, '\\') : png
  const pagina = r.render.startsWith('/') ? `file://${r.render}/${nombre}.html` : `file:///${r.render}/${nombre}.html`
  const { exitCode } = await $.process.run([
    r.navegador!, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=2',
    `--window-size=${medida.ancho},${medida.alto}`, `--screenshot=${salida}`, pagina,
  ])
  if (exitCode !== 0) return null
  const { base64 } = await $.fs.read(png, { as: 'bytes' })
  return base64
}

async function enModoDemo($: EngineInterface, opciones: Opciones) {
  return opciones.demo || (await read($, demoPorComando))
}

// Una sola actualización a la vez. El reloj saltea la vuelta si hay una en curso;
// el comando /consejo la espera y después lee de nuevo.
let enCurso: Promise<void> | null = null

async function leerEstado($: EngineInterface, opciones: Opciones, esperar = false) {
  if (enCurso) {
    if (!esperar) return
    await enCurso.catch(() => undefined)
  }
  enCurso = actualizarPanel($, opciones)
  try {
    await enCurso
  } finally {
    enCurso = null
  }
}

async function actualizarPanel($: EngineInterface, opciones: Opciones) {
  const r = rutas ?? (rutas = await calcularRutas($, opciones))
  if (!r.navegador) {
    await update($, estado, anterior => ({
      ...anterior,
      error: 'No encontré Edge, Chrome ni Chromium. Indicá la ruta en la opción «navegador» (en Windows, un .exe).',
    }))
    return
  }

  let texto: string
  if (await enModoDemo($, opciones)) {
    texto = JSON.stringify(escenaDemo(Math.floor(pasoDemo / LECTURAS_POR_ESCENA)))
    pasoDemo = (pasoDemo + 1) % (cantidadEscenas * LECTURAS_POR_ESCENA)
  } else {
    try {
      // Sin BOM: PowerShell 5.1 lo agrega con -Encoding utf8 y rompe JSON.parse.
      texto = (await $.fs.read(`${r.carpeta}/estado.json`)).replace(/^\uFEFF/, '')
    } catch {
      await update($, estado, anterior => ({
        ...anterior,
        error: `No pude leer ${abreviar(r.carpeta, r.inicio)}/estado.json. Probá /consejo demo para ver un ejemplo.`,
      }))
      return
    }
  }

  const medida = medidaDeCaptura()
  const claveMedida = `${medida.ancho}x${medida.alto}`
  if (texto === ultimoTexto && claveMedida === ultimaMedida && imagenes[0]) return
  try {
    const datos = normalizarEstado(JSON.parse(texto))
    await update($, estado, () => datos)
    const plantilla = await $.fs.read(`${$.plugin.root}/assets/plantilla.html`)
    const normal = await capturar($, r, plantilla, datos, opciones.firma, false, medida)
    const apagada = await capturar($, r, plantilla, datos, opciones.firma, true, medida)
    imagenes = [normal, apagada]
    ultimoTexto = texto
    ultimaMedida = claveMedida
    await update($, version, v => v + 1)
  } catch {
    await update($, estado, anterior => ({ ...anterior, error: 'No pude armar el panel (¿estado.json es JSON válido?)' }))
  }
}

async function alternarParpadeo($: EngineInterface) {
  const datos = await read($, estado)
  const hayQueParpadear = datos.sesiones.some(s => s.estado === 'trabajando' || s.estado === 'te_necesita')
  if (hayQueParpadear) await update($, parpadeo, actual => !actual)
  else if (await read($, parpadeo)) await update($, parpadeo, () => false)
}

type Opciones = { carpeta: string; demo: boolean; firma: string; navegador: string }

// "Acerca de": la versión sale del plugin.json instalado, no escrita a mano.
async function acercaDe($: EngineInterface) {
  let versionInstalada = 'desconocida'
  try {
    const manifiesto = JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)) as { version?: string }
    versionInstalada = manifiesto.version ?? versionInstalada
  } catch {
    // Sin manifiesto legible se muestra "desconocida".
  }
  return [
    `Consejo de agentes ${versionInstalada}`,
    'Autor: Gurizzo · Licencia MIT',
    'Portfolio: https://gurizzo.github.io/Portfolio/',
    'Repo: https://github.com/Gurizzo/consejo-agentes',
    'Sin recursos de terceros: el diseño y el emblema son propios.',
  ].join('\n')
}

export const register: Register = (on, options) => {
  const opciones: Opciones = {
    carpeta: String(options.carpeta ?? ''),
    demo: options.demo === true,
    firma: String(options.firma ?? 'CONSEJO'),
    navegador: String(options.navegador ?? ''),
  }

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'consejo',
      description: 'Abre el panel Consejo de agentes («/consejo demo»: modo demo, «/consejo acerca»: versión y créditos)',
    })
    void $.ui.open({ id: PANEL, title: 'Consejo de agentes' })
    void leerEstado($, opciones)
    $.clock.every(CADA_MS, () => leerEstado($, opciones))
    $.clock.every(PARPADEO_MS, () => alternarParpadeo($))

    return next(e)
  })

  on('command.run', { command: 'consejo' }, async ($, e) => {
    const argumento = e.args.trim().toLowerCase()
    if (argumento === 'acerca') return { text: await acercaDe($) }

    let aviso = 'Panel Consejo de agentes abierto.'
    if (argumento === 'demo') {
      if (opciones.demo) {
        aviso = 'El modo demo está prendido por la opción «demo»; apagalo desde la configuración del plugin.'
      } else {
        const prendido = await update($, demoPorComando, actual => !actual)
        pasoDemo = 0
        aviso = prendido
          ? 'Modo demo prendido: sesiones inventadas que cambian de estado. «/consejo demo» de nuevo para volver a estado.json.'
          : 'Modo demo apagado: el panel vuelve a leer estado.json.'
      }
    }
    ultimoTexto = ''
    rutas = null
    await leerEstado($, opciones, true)
    await $.ui.open({ id: PANEL, title: 'Consejo de agentes' })

    return { text: aviso }
  })

  on('ui.render', { component: 'Pane', requestId: PANEL }, async ($, e) => {
    const { Box, Text, Image } = $.ui.resolve(e)
    await read($, version)
    const enApagado = await read($, parpadeo)
    const datos = await read($, estado)
    const imagen = (enApagado ? imagenes[1] : imagenes[0]) ?? imagenes[0]

    vista = {
      columnas: Math.max(20, Math.min(255, Math.floor((e.viewport?.columns ?? 60) * FACTOR_COLUMNAS))),
      filas: Math.max(10, Math.min(255, Math.floor((e.viewport?.rows ?? 50) * FACTOR_FILAS))),
    }

    if (!imagen) {
      return (
        <Box flexDirection="column" padding={1}>
          <Text color="#ff8a1f" bold>CONSEJO DE AGENTES</Text>
          <Text dimColor>{datos.error ?? 'Armando el panel…'}</Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="column" alignItems="center" backgroundColor="#050302">
        <Image source={{ png: imagen }} columns={vista.columnas} rows={vista.filas} alt="Panel Consejo de agentes" />
        {datos.error && <Text color="#ff3b30">{datos.error}</Text>}
      </Box>
    )
  })
}
