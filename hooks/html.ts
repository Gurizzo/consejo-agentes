import type { EstadoConsejo, EstadoSesion, Sesion } from '../types'

const ESTADOS: readonly EstadoSesion[] = ['trabajando', 'listo', 'te_necesita', 'esperando', 'libre']

// Texto o nada: un número se acepta como texto; objetos, listas y demás se descartan.
const texto = (valor: unknown): string | undefined =>
  typeof valor === 'string' ? valor : typeof valor === 'number' && Number.isFinite(valor) ? String(valor) : undefined

const objeto = (valor: unknown): Record<string, unknown> | undefined =>
  valor !== null && typeof valor === 'object' && !Array.isArray(valor) ? (valor as Record<string, unknown>) : undefined

// Lleva cualquier JSON al formato que espera la plantilla, así un estado.json raro
// (tipos cambiados, campos de más o de menos) no corta el panel.
export function normalizarEstado(crudo: unknown): EstadoConsejo {
  const d = objeto(crudo) ?? {}
  const orden = objeto(d.orden)
  const po = objeto(d.po)
  const sesiones: Sesion[] = (Array.isArray(d.sesiones) ? d.sesiones : [])
    .map(objeto)
    .filter((s): s is Record<string, unknown> => s !== undefined)
    .map(s => {
      const estado = texto(s.estado)
      return {
        nombre: texto(s.nombre) ?? 'sin nombre',
        estado: ESTADOS.includes(estado as EstadoSesion) ? (estado as EstadoSesion) : 'esperando',
        detalle: texto(s.detalle),
        etiqueta: texto(s.etiqueta),
      }
    })
  return {
    actualizado: texto(d.actualizado),
    orden: orden && { codigo: texto(orden.codigo), pedido: texto(orden.pedido), prioridad: texto(orden.prioridad) },
    po: po && { estado: texto(po.estado), detalle: texto(po.detalle) },
    sesiones,
  }
}

// JSON seguro dentro de <script>: sin "<" (no puede cerrar la etiqueta) ni los
// separadores de línea U+2028/U+2029.
const jsonEnScript = (valor: unknown) =>
  JSON.stringify(valor).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')

// Arma la página del panel. El reemplazo va por función para que `$&`, `$'` o
// `` $` `` dentro de los datos no se interpreten como patrones de replace.
export function armarHtml(plantilla: string, datos: EstadoConsejo, apagado: boolean, firma: string): string {
  const script = `<script>window.DATOS=${jsonEnScript(datos)};window.APAGADO=${apagado};window.FIRMA=${jsonEnScript(firma)}</script>`
  return plantilla.replace('<!--DATOS-->', () => script)
}

// Para mensajes: la carpeta de inicio se muestra como ~, sin el nombre de usuario.
// Solo si la ruta empieza por la carpeta entera (no por un prefijo de su nombre).
export function abreviar(ruta: string, inicio: string): string {
  if (!inicio) return ruta
  const r = ruta.toLowerCase(), i = inicio.toLowerCase()
  return r === i || r.startsWith(`${i}/`) ? `~${ruta.slice(inicio.length)}` : ruta
}
