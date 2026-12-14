import { expect, test } from 'claude-code/testing'

import { abreviar, armarHtml, normalizarEstado } from './html'

test("armarHtml no interpreta $' ni deja pasar </script> en nombre, detalle y firma", async () => {
  const plantilla = '<html><head><!--DATOS--></head><body><script>x()</script></body></html>'
  const peligroso = "a$'b$&c$`d</script><img src=x onerror=alert(1)>"
  const datos = normalizarEstado({
    sesiones: [{ nombre: peligroso, estado: 'trabajando', detalle: peligroso, etiqueta: peligroso }],
  })

  const html = armarHtml(plantilla, datos, false, peligroso)

  // Solo los dos </script> legítimos: el inyectado y el de la plantilla.
  expect(html.split('</script>').length - 1).toBe(2)
  // La plantilla queda entera alrededor del script (un $' la habría duplicado).
  expect(html.startsWith('<html><head><script>window.DATOS=')).toBe(true)
  expect(html.endsWith('</head><body><script>x()</script></body></html>')).toBe(true)
  // Los datos vuelven idénticos al leerlos.
  const json = html.slice(html.indexOf('window.DATOS=') + 13, html.indexOf(';window.APAGADO'))
  expect(JSON.parse(json).sesiones[0].nombre).toBe(peligroso)
  const firma = html.slice(html.indexOf('window.FIRMA=') + 13, html.indexOf('</script>'))
  expect(JSON.parse(firma)).toBe(peligroso)
})

test('normalizarEstado tolera un estado.json con tipos raros', async () => {
  const datos = normalizarEstado({
    actualizado: { fecha: 'x' },
    orden: 'no es objeto',
    po: { estado: 42, detalle: ['lista'] },
    sesiones: [null, 'texto', { nombre: 7, estado: 'inventado', detalle: {} }, { estado: 'listo' }],
  })

  expect(datos.actualizado).toBeUndefined()
  expect(datos.orden).toBeUndefined()
  expect(datos.po).toEqual({ estado: '42', detalle: undefined })
  expect(datos.sesiones).toEqual([
    { nombre: '7', estado: 'esperando', detalle: undefined, etiqueta: undefined },
    { nombre: 'sin nombre', estado: 'listo', detalle: undefined, etiqueta: undefined },
  ])
  expect(normalizarEstado(null).sesiones).toEqual([])
  expect(normalizarEstado([1, 2]).sesiones).toEqual([])
})

test('abreviar muestra la carpeta de inicio como ~', async () => {
  expect(abreviar('C:/Users/persona/.claude/consejo', 'C:/Users/persona')).toBe('~/.claude/consejo')
  expect(abreviar('c:/users/persona/x', 'C:/Users/persona')).toBe('~/x')
  expect(abreviar('C:/Users/persona2/x', 'C:/Users/persona')).toBe('C:/Users/persona2/x')
  expect(abreviar('D:/datos/consejo', 'C:/Users/persona')).toBe('D:/datos/consejo')
  expect(abreviar('/home/persona/consejo', '')).toBe('/home/persona/consejo')
})
