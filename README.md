# Consejo de agentes

Mod para [Claude Code](https://claude.com/claude-code): un panel al costado del chat, en naranja y negro con un emblema hexagonal de gato, que muestra **un cuadrante por cada sesión de Claude** que lanzó una sesión coordinadora (el «PO»). De un vistazo se ve quién está trabajando, quién espera, quién te necesita y qué PR ya está listo.

![Panel Consejo de agentes](docs/captura.png)

## Demo

![Demo del panel: las sesiones pasan de trabajando a te necesita y a PR listo](docs/demo.gif)

El GIF muestra el **modo demo** con datos inventados (`tienda-web`, `app-clima`, `api-pagos`, `docs-guia`). Para verlo en tu Claude Code, instalá el mod y escribí `/consejo demo`.

No hay nada que descargar aparte: el mod se instala desde este repo con una línea (ver [Instalación](#instalación)).

## Cómo funciona

1. Tu sesión coordinadora (la que reparte el trabajo entre otras sesiones) escribe un archivo `estado.json`.
2. El mod lo lee cada 3 segundos. Cuando cambia, arma el panel a partir de `assets/plantilla.html` y lo captura con un navegador Chromium sin ventana (Edge, Chrome o Chromium).
3. El panel aparece al costado del chat. Los cuadros que trabajan o que te necesitan parpadean.

Estados de cada sesión:

| `estado` | Se ve como | Significa |
|---|---|---|
| `trabajando` | celeste, parpadea | la sesión está trabajando |
| `te_necesita` | rojo, parpadea | frenó y espera una decisión tuya |
| `listo` | verde | terminó (por ejemplo, PR abierto) |
| `esperando` | marrón | en cola o esperando algo externo |
| `libre` | punteado | cuadro vacío (se completa solo hasta 4) |

## Cómo trabajo con esto

El panel muestra un trabajo que se reparte así:

1. **La coordinadora** (la sesión «PO») releva el pedido, mira qué repos están afectados y arma un plan.
2. **Una sesión por repo**, cada una con contexto nuevo y en su propio worktree, para que los cambios no se pisen entre sí. Cada sesión termina con un PR que incluye qué se probó.
3. **Un auditor de solo lectura** revisa los PR de repos públicos o sensibles antes de que llegue a la persona. No edita nada: solo da un dictamen, y si encuentra un problema bloqueante, vuelve a la sesión del repo para que lo arregle.
4. **La última palabra es de la persona**: ella revisa, decide y hace el merge.

**Caso real** (sin nombrar el repo): en una app de escritorio propia, el auditor encontró que un ajuste mal escrito, `true` en lugar de un número de días, habría borrado casi todas las fotos guardadas. Se encontró antes de publicar: se corrigió y se sumaron pruebas.

## Qué modelo usa cada sesión

| Rol | Modelo | Por qué |
|---|---|---|
| Coordinadora (PO) | Opus 5.5 (`claude-opus-5-5`) | Planifica, revisa los PR y decide. Es donde hace falta más criterio. |
| Código acotado (textos, estilos, dependencias, pantallas simples, pruebas) | Haiku 5.5 (`claude-haiku-5-5`) | Pedidos chicos y de bajo riesgo. Cada token cuesta menos (ver abajo). |
| Cambios delicados (seguridad, login, cifrado, certificados, migraciones, concurrencia, código que borra datos o maneja cámaras) | Sonnet 5.5 (`claude-sonnet-5-5`) | Ahí un error sale caro, y cada corrección se come parte del ahorro. |
| Auditor (solo lectura) | No se fija en este documento | No escribe código ni cambia nada, así que estas reglas no le aplican. |

**Cuánto se ahorra.** Medido solo en sesiones con Haiku 5.5: 7 sesiones del 19 y 20/12/2026, con 1.494 pedidos al modelo y unos 348 millones de tokens, casi todos (98 %) lecturas de caché. A precio de lista de la API, esos tokens cuestan un 82 % menos con Haiku 5.5 que con Opus 5.5 (5,6 veces menos). Por sesión, el ahorro va del 82 % al 90 %.

Sonnet 5.5 cuesta la mitad que Opus 5.5 por token a precio de lista, en entrada, en salida y en lectura de caché. La tabla oficial marca las lecturas de caché de ambos en 0,05 veces el precio base, así que la proporción se mantiene. Todavía no hay medición de sesiones reales con Sonnet, así que no hay un ahorro combinado.

Cómo se midió: se sumaron los tokens que Claude Code registra en cada sesión y se aplicó la [tabla de precios oficial](https://platform.claude.com/docs/en/about-claude/pricing), pedido por pedido, porque Haiku 5.5 cobra más cuando el pedido supera los 100.000 tokens (acá, el 97 % de los pedidos).

Límites: es una estimación que supone que Opus habría usado los mismos tokens; no se repitió el trabajo con los dos modelos. Son precios de la API al 20/12/2026, no el consumo del límite de un plan. No incluye a la coordinadora, al auditor ni a las sesiones con Sonnet 5.5. No mide calidad: por eso se mantienen las pruebas y la auditoría.

Los nombres de modelos cambian con el tiempo, así que revisá la lista vigente en la [documentación de modelos](https://code.claude.com/docs/en/model-config). Haiku 5.5 requiere Claude Code 2.1.293 o posterior.

**Cómo configurarlo:**

- En el `CLAUDE.md` de la coordinadora, un texto corto para copiar:

  ```markdown
  ## Modelos
  - Esta sesión usa Opus 5.5 (`claude-opus-5-5`).
  - El código acotado va con Haiku 5.5 (`claude-haiku-5-5`): al lanzarlo, indicá `haiku`.
  - Los cambios delicados van con Sonnet 5.5 (`claude-sonnet-5-5`): al lanzarlo, indicá `sonnet`.
  ```

- En un agente de `.claude/agents/*.md`, el campo `model` (ejemplo de sintaxis, para un agente de código acotado; para cambios delicados, el mismo archivo con `model: claude-sonnet-5-5`):

  ```markdown
  ---
  name: programador
  description: Implementa un pedido acotado y abre un PR con pruebas
  model: claude-haiku-5-5
  ---
  ```

  En el archivo, el campo acepta un alias (`sonnet`, `opus`, `haiku`, `fable`), un ID completo o `inherit`. **Ojo:** cuando Claude invoca un subagente con la herramienta Agent, el parámetro `model` acepta solo un alias. Por eso, para que un subagente corra en Haiku 5.5 o en Sonnet 5.5, usá el alias `haiku` o `sonnet` al invocarlo, o definí el modelo en su archivo, donde vale el ID completo. Más detalles en la [documentación de subagentes](https://code.claude.com/docs/en/sub-agents).

El mod **no elige ni cambia modelos**: solo muestra el estado de cada sesión.

## Instalación

Desde una consola (PowerShell, Terminal o la de tu sistema), con Claude Code instalado:

```
claude plugin install consejo-agentes --marketplace Gurizzo/consejo-agentes
```

Agrega este repo como marketplace e instala el mod para tu usuario. Se carga en las sesiones que abras después.

**Requisitos:** Claude Code con soporte de mods y un navegador Chromium instalado (Edge viene con Windows; en macOS o Linux, Chrome o Chromium). Si está en un lugar raro, indicá la ruta en la opción `navegador`: el mod va a **ejecutar ese programa**, así que poné solo la ruta a un navegador de confianza.

## Uso

| Comando | Qué hace |
|---|---|
| `/consejo` | abre el panel y relee `estado.json` |
| `/consejo demo` | prende o apaga el modo demo |
| `/consejo acerca` | versión instalada, autor, enlaces y créditos |

### Opciones

Se cambian en la configuración del plugin (`/config` o la pantalla que aparece al instalar):

| Opción | Por defecto | Qué es |
|---|---|---|
| `carpeta` | vacío | carpeta donde está `estado.json` |
| `demo` | `false` | muestra sesiones inventadas que van cambiando de estado |
| `firma` | `CONSEJO` | nombre del emblema, del PO y del pie del panel |
| `navegador` | vacío | ruta a Edge, Chrome o Chromium; vacío = se busca solo. **Ojo:** el mod ejecuta el programa que pongas acá; en Windows solo acepta un `.exe` |

**Carpeta del estado**, en este orden:
1. la opción `carpeta` (acepta `~`, por ejemplo `~/proyectos/consejo`);
2. la variable de entorno `CONSEJO_AGENTES_CARPETA`;
3. `~/.claude/consejo` (o `$CLAUDE_CONFIG_DIR/consejo` si usás otra carpeta de configuración).

El mod escribe sus capturas en `<carpeta>/render/`.

## Formato de `estado.json`

Ejemplo (datos inventados):

```json
{
  "actualizado": "14/12/2026 10:35",
  "orden": { "codigo": "A-007", "pedido": "Actualizar dependencias", "prioridad": "alta" },
  "po": { "estado": "revisando", "detalle": "2 PR listos, 1 sesión me pregunta algo" },
  "sesiones": [
    { "nombre": "tienda-web", "estado": "listo", "detalle": "PR #41, CI en verde", "etiqueta": "fix/carrito" },
    { "nombre": "app-clima", "estado": "te_necesita", "detalle": "¿Celsius o Fahrenheit?" },
    { "nombre": "api-pagos", "estado": "trabajando", "detalle": "Corriendo pruebas", "etiqueta": "fix/deps" }
  ]
}
```

Esquema (TypeScript, igual que [`types/index.d.ts`](types/index.d.ts)):

```ts
type EstadoConsejo = {
  actualizado?: string                    // texto libre; se muestra en el pie
  orden?: { codigo?: string; pedido?: string; prioridad?: string }
  po?: { estado?: string; detalle?: string }
  sesiones: {                             // se muestran las 4 primeras
    nombre: string
    estado: 'trabajando' | 'listo' | 'te_necesita' | 'esperando' | 'libre'
    detalle?: string                      // una línea de qué está haciendo
    etiqueta?: string                     // por ejemplo la rama o el PR
  }[]
}
```

Solo `sesiones` es obligatorio. Un estado desconocido se muestra como `esperando`.

## Cómo lo escribe la sesión coordinadora

Lo más simple es pedirle a la sesión coordinadora, en su `CLAUDE.md`, que mantenga al día `~/.claude/consejo/estado.json` cada vez que lanza, termina o se traba una sesión. Conviene escribir el archivo entero de una vez (a un temporal y después renombrar) para que el panel nunca lea un JSON a medias.

**Python:**

```python
import json, os, tempfile
from datetime import datetime
from pathlib import Path

carpeta = Path(os.environ.get("CONSEJO_AGENTES_CARPETA", Path.home() / ".claude" / "consejo"))
carpeta.mkdir(parents=True, exist_ok=True)

estado = {
    "actualizado": datetime.now().strftime("%d/%m/%Y %H:%M"),
    "po": {"estado": "coordinando", "detalle": "Lancé 2 sesiones"},
    "sesiones": [
        {"nombre": "tienda-web", "estado": "trabajando", "detalle": "Arreglando el carrito"},
        {"nombre": "app-clima", "estado": "esperando", "detalle": "En cola"},
    ],
}

with tempfile.NamedTemporaryFile("w", encoding="utf-8", dir=carpeta, delete=False, suffix=".tmp") as f:
    json.dump(estado, f, ensure_ascii=False, indent=2)
os.replace(f.name, carpeta / "estado.json")
```

**PowerShell:**

```powershell
$carpeta = if ($env:CONSEJO_AGENTES_CARPETA) { $env:CONSEJO_AGENTES_CARPETA } else { Join-Path $HOME '.claude\consejo' }
New-Item -ItemType Directory -Force $carpeta | Out-Null

$estado = [ordered]@{
  actualizado = Get-Date -Format 'dd/MM/yyyy HH:mm'
  po          = @{ estado = 'coordinando'; detalle = 'Lancé 2 sesiones' }
  sesiones    = @(
    @{ nombre = 'tienda-web'; estado = 'trabajando'; detalle = 'Arreglando el carrito' }
    @{ nombre = 'app-clima';  estado = 'esperando';  detalle = 'En cola' }
  )
}

$temporal = Join-Path $carpeta 'estado.json.tmp'
$estado | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8 $temporal
Move-Item -Force $temporal (Join-Path $carpeta 'estado.json')
```

## Modo demo

`/consejo demo` (o la opción `demo` en `true`) reemplaza `estado.json` por cuatro proyectos inventados que van pasando por **trabajando → te necesita → PR listo**, cambiando de escena cada 6 segundos. Sirve para probar el mod sin tener una sesión coordinadora y para mostrarlo sin exponer nombres de repos reales. No lee ni escribe `estado.json`.

## Desarrollo

```
claude plugin validate .
claude plugin test .
claude --plugin-dir .
```

Más detalles en [`CLAUDE.md`](CLAUDE.md).

## Acerca de

- **Consejo de agentes**, por **Gurizzo**. La versión instalada se ve con `/consejo acerca`.
- Portfolio: https://gurizzo.github.io/Portfolio/
- Repo: https://github.com/Gurizzo/consejo-agentes

### Créditos

Sin recursos de terceros: el diseño del panel, el emblema hexagonal y el ícono son propios (SVG dibujado a mano en `assets/plantilla.html`). Las tipografías son las del sistema (Arial Narrow, Consolas, Georgia, Yu Mincho o sus reemplazos), no se incluye ninguna.

## Licencia

[MIT](LICENSE) © 2026 Gurizzo
