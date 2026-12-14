import type { EstadoConsejo, Sesion } from '../types'

// Datos inventados para el modo demo: cuatro proyectos de ejemplo que van
// pasando por los estados del panel. No corresponden a ningún repo real.
const escenas: { po: string; detalle: string; sesiones: Sesion[] }[] = [
  {
    po: 'coordinando',
    detalle: 'Lancé 4 sesiones, una por repo',
    sesiones: [
      { nombre: 'tienda-web', estado: 'trabajando', detalle: 'Arreglando el carrito', etiqueta: 'fix/carrito-vacio' },
      { nombre: 'app-clima', estado: 'trabajando', detalle: 'Sumando pronóstico extendido', etiqueta: 'feat/pronostico' },
      { nombre: 'api-pagos', estado: 'esperando', detalle: 'En cola: actualizar dependencias' },
      { nombre: 'docs-guia', estado: 'trabajando', detalle: 'Reescribiendo la guía de inicio', etiqueta: 'docs/inicio' },
    ],
  },
  {
    po: 'revisando',
    detalle: 'app-clima necesita una decisión',
    sesiones: [
      { nombre: 'tienda-web', estado: 'trabajando', detalle: 'Corriendo las pruebas', etiqueta: 'fix/carrito-vacio' },
      { nombre: 'app-clima', estado: 'te_necesita', detalle: '¿Celsius o Fahrenheit por defecto?', etiqueta: 'feat/pronostico' },
      { nombre: 'api-pagos', estado: 'trabajando', detalle: 'Actualizando dependencias', etiqueta: 'fix/dependencias' },
      { nombre: 'docs-guia', estado: 'listo', detalle: 'PR #12 abierto, CI en verde', etiqueta: 'docs/inicio' },
    ],
  },
  {
    po: 'revisando',
    detalle: 'Revisando los PR que van quedando',
    sesiones: [
      { nombre: 'tienda-web', estado: 'listo', detalle: 'PR #41 abierto, CI en verde', etiqueta: 'fix/carrito-vacio' },
      { nombre: 'app-clima', estado: 'trabajando', detalle: 'Celsius elegido, terminando', etiqueta: 'feat/pronostico' },
      { nombre: 'api-pagos', estado: 'trabajando', detalle: 'Probando el cobro de prueba', etiqueta: 'fix/dependencias' },
      { nombre: 'docs-guia', estado: 'listo', detalle: 'PR #12 abierto, CI en verde', etiqueta: 'docs/inicio' },
    ],
  },
  {
    po: 'listo',
    detalle: '4 PR listos para revisar',
    sesiones: [
      { nombre: 'tienda-web', estado: 'listo', detalle: 'PR #41 abierto, CI en verde', etiqueta: 'fix/carrito-vacio' },
      { nombre: 'app-clima', estado: 'listo', detalle: 'PR #7 abierto, CI en verde', etiqueta: 'feat/pronostico' },
      { nombre: 'api-pagos', estado: 'listo', detalle: 'PR #19 abierto, CI en verde', etiqueta: 'fix/dependencias' },
      { nombre: 'docs-guia', estado: 'listo', detalle: 'PR #12 abierto, CI en verde', etiqueta: 'docs/inicio' },
    ],
  },
]

export const cantidadEscenas = escenas.length

export function escenaDemo(paso: number): EstadoConsejo {
  const indice = ((paso % escenas.length) + escenas.length) % escenas.length
  const escena = escenas[indice] ?? escenas[0]!
  return {
    actualizado: `DEMO ${indice + 1}/${escenas.length}`,
    orden: { codigo: 'DEMO-01', pedido: 'Mantenimiento de 4 repos', prioridad: 'media' },
    po: { estado: escena.po, detalle: escena.detalle },
    sesiones: escena.sesiones,
  }
}
