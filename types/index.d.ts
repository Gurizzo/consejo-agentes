// Contrato del mod: el formato de estado.json y los valores que guarda en $.state.
export type EstadoSesion = 'trabajando' | 'listo' | 'te_necesita' | 'esperando' | 'libre'

export type Sesion = {
  nombre: string
  estado: EstadoSesion
  detalle?: string
  etiqueta?: string
}

export type EstadoConsejo = {
  actualizado?: string
  orden?: { codigo?: string; pedido?: string; prioridad?: string }
  po?: { estado?: string; detalle?: string }
  sesiones: Sesion[]
  error?: string
}

declare module 'claude-code' {
  interface PluginState {
    'consejo-agentes': {
      estado: Shaped<EstadoConsejo>
      parpadeo: Shaped<boolean>
      version: Shaped<number>
      demo: Shaped<boolean>
    }
  }
}
