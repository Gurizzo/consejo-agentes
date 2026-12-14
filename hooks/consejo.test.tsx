import { expect, test } from 'claude-code/testing'

const PANEL = {
  plugin: 'consejo-agentes',
  component: 'Pane',
  requestId: 'consejo-agentes',
  props: {
    title: 'Consejo de agentes',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

test('/consejo acerca muestra la versión del plugin.json, el autor y los enlaces', async ($, on) => {
  on('fs.read', (_, e) => ({ value: e.path.endsWith('plugin.json') ? '{"version":"9.8.7"}' : '' }))

  const { text } = await $.command.run({
    command: 'consejo',
    args: 'acerca',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })

  expect(text).toContain('Consejo de agentes 9.8.7')
  expect(text).toContain('Gurizzo')
  expect(text).toContain('https://gurizzo.github.io/Portfolio/')
  expect(text).toContain('https://github.com/Gurizzo/consejo-agentes')
})

test('el panel sin captura todavía muestra el título, en cada superficie', async $ => {
  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANEL, surface })
    expect((await ui.find({ type: 'Text', text: /CONSEJO DE AGENTES/ }))?.text).toBe('CONSEJO DE AGENTES')
    await ui.unmount()
  }
})

test('el panel muestra el error guardado, por ejemplo si falta estado.json', async ($, on) => {
  on('state.get', (_, e, next) =>
    e.key === 'estado' ? { value: { value: { shape: 'estado-1', value: { sesiones: [], error: 'No pude leer estado.json' } }, version: 1 } } : next(e),
  )

  const ui = await $.ui.mount({ ...PANEL, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /estado\.json/ }))?.text).toBe('No pude leer estado.json')
  await ui.unmount()
})

