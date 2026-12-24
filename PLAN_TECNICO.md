# Plan técnico: Mira, corre y cacarea

Prototipo jugable multiplataforma. Las reglas viven en la especificación de juego ya confirmada: toque + árbitro, modos de ronda configurables, Stroop de sonido cruzado, trampas, hold de 1 s, rotación de identidades y modos por edad.

Este documento fija stack, arquitectura, modelo de datos, protocolo y orden de implementación. Todavía no hay código.

## Objetivo del prototipo

Una partida real en una sala, sin internet:

- Un **host/árbitro** configura y valida.
- Varias **estaciones** muestran color+animal y registran toques.
- Una **pantalla de espectador** muestra marcador y ronda.
- Los equipos juegan con el cuerpo. No llevan celular.

Criterio de éxito: 2–6 equipos y 3–8 estaciones completan una partida de 9 rondas en WiFi local, con arbitraje, puntuación y feedback correctos.

## Decisión de stack

**Clientes web + servidor autoritativo en la LAN.**

| Pieza | Elección | Motivo |
|---|---|---|
| Lenguaje | TypeScript en todo el repo | Un solo modelo de mensajes, reglas y UI |
| Monorepo | pnpm workspaces | Separar protocolo, motor y apps |
| Servidor | Node.js 22 + Fastify + `ws` | HTTP estático + WebSocket, un proceso, estado en memoria |
| Clientes | React + Vite, PWA | Host, estación y espectador en el mismo bundle, rutas distintas |
| Tests de reglas | Vitest | El motor es puro y se prueba sin red |
| Tests de flujo | Playwright | Lobby, ronda, toque, arbitraje, marcador |
| QR | `qrcode` en el host | Las estaciones entran abriendo una URL |

Por qué no Flutter o React Native como base:

- Las estaciones pueden ser tablets viejas, PCs, Raspberry Pi o TVs. Casi todas tienen navegador; muchas no pueden instalar una app de tienda.
- El espectador es una TV o un monitor en kiosk.
- Un solo cliente web cubre host, estación y espectador.

El servidor es la autoridad. Los clientes pintan estado y envían intenciones. Nadie calcula puntos en el dispositivo de estación.

## Topología

```mermaid
flowchart LR
  subgraph sala [Sala en WiFi local]
    HostUI[Host arbitro]
    Est1[Estacion 1]
    Est2[Estacion 2]
    EstN[Estacion N]
    TV[Espectador]
  end
  Server[Servidor de partida]
  HostUI -->|WebSocket| Server
  Est1 -->|WebSocket| Server
  Est2 -->|WebSocket| Server
  EstN -->|WebSocket| Server
  TV -->|WebSocket| Server
  Server -->|HTTP estatico| HostUI
  Server -->|HTTP estatico| Est1
  Server -->|HTTP estatico| TV
```

El servidor escucha en `0.0.0.0:8787`. El QR del lobby apunta a `http://<IP-LAN>:8787/unirse`.

### Dónde corre el servidor

La especificación pide que el host pueda ser un celular. En el prototipo se separan dos roles que a menudo coinciden en la misma persona:

1. **Máquina servidor**: laptop, Raspberry Pi o Android. Es quien acepta conexiones.
2. **UI de host**: cualquier celular o tablet con navegador, en la misma red.

Orden de despliegue:

1. **Desarrollo y primera partida**: `pnpm dev` en laptop. Host, estaciones y TV abren el navegador.
2. **Sala sin laptop**: Raspberry Pi con Chromium en kiosk para una estación o para el espectador, y el mismo proceso Node.
3. **Host Android como servidor**: envolver el servidor en Capacitor + servicio en primer plano. El celular crea hotspot si no hay WiFi.
4. **Host iPhone como servidor**: solo en primer plano. iOS suspende el proceso al salir de la app; si eso ocurre, la partida se pausa y se reanuda al volver. No es el camino del primer prototipo.

iOS y Android sí pueden ser **clientes** desde el día 1: Safari o Chrome abren la URL del QR.

Requisito de red: misma LAN, sin aislamiento de clientes. El firewall debe permitir el puerto 8787.

## Estructura del repo

```
mira-corre-cacarea/
  package.json
  pnpm-workspace.yaml
  packages/
    protocol/          tipos y validación de mensajes
    engine/            reglas puras: mano, coincidencia, puntos, cierre, rotación
  apps/
    server/            Fastify + ws + estado de partida
    web/               React: /host /estacion /espectador /unirse
  PLAN_TECNICO.md
```

`packages/engine` no importa red ni React. Recibe estado + evento y devuelve estado nuevo + efectos (`broadcast`, `feedback_estacion`, `pedir_arbitraje`). El servidor es el único que aplica efectos.

## Roles de cliente

Tras `/unirse`, el dispositivo elige rol o lo trae en la URL:

- `/host` — configuración, lobby, arbitraje, cierre manual de ronda
- `/estacion?pos=...` — pantalla a pantalla completa, toque/hold
- `/espectador` — marcador, identidades, combinaciones, tiempo

Cada cliente guarda un `token` en `localStorage` para reconectar al mismo asiento si se recarga o se duerme la pantalla.

## Modelo de datos

```ts
type ModoRonda = "simultanea" | "objetivo_unico" | "hibrida";
type Dificultad = "ninos" | "adultos" | "abuelos";
type FasePartida =
  | "configuracion"
  | "lobby"
  | "ronda"
  | "arbitraje"
  | "entre_rondas"
  | "final";
type FaseEstacion =
  | "idle"
  | "cuenta_atras"
  | "activa"
  | "hold"
  | "pendiente"
  | "feedback";

interface ConfigPartida {
  modoRonda: ModoRonda;
  dificultad: Dificultad;
  rondas: number;              // default 9
  holdActivo: boolean;
  trampasActivas: boolean;
  rotacionActiva: boolean;
  tiempoRondaMs: number;
  patronHibrido: Array<"simultanea" | "objetivo_unico">; // default [S,S,U]
}

interface Identidad {
  color: string;
  animal: string;
  sonido: string;
}

interface Equipo {
  id: string;
  nombre: string;
  identidad: Identidad;
  puntos: number;
  aciertos: number;
  fallos: number;
  sumaTiemposAciertoMs: number;
  congeladoHastaMs: number | null;
  resueltoEnRonda: boolean;
}

interface Estacion {
  id: string;
  etiqueta: string;            // "esquina norte"
  conectada: boolean;
  fase: FaseEstacion;
  combinacion: Combinacion | null;
}

interface Combinacion {
  color: string;
  animal: string;
  esTrampa: boolean;
}

interface Mano {
  rondaId: string;
  numero: number;
  tipo: "simultanea" | "objetivo_unico";
  t0: number;                  // reloj del servidor
  objetivo: Combinacion | null;
  porEstacion: Record<string, Combinacion>;
}

interface Reclamo {
  id: string;
  rondaId: string;
  estacionId: string;
  tToque: number;
  holdOk: boolean;
  recibidoEn: number;
  estado: "pendiente" | "resuelto" | "descartado";
}

interface Partida {
  id: string;
  codigo: string;
  fase: FasePartida;
  config: ConfigPartida;
  equipos: Equipo[];
  estaciones: Estacion[];
  mano: Mano | null;
  reclamos: Reclamo[];
  rondaNumero: number;
}
```

Reloj: el servidor es NTP de la sala. Al unirse y al inicio de cada ronda, cada cliente estima `offset = t_servidor - t_local`. `tToque` se envía ya convertido a reloj del servidor.

## Protocolo WebSocket

Sobre JSON. Todo mensaje lleva `type` y `partidaId` cuando aplica.

### Cliente → servidor

| type | Quién | Uso |
|---|---|---|
| `cliente.hola` | todos | rol, token, etiqueta opcional |
| `host.configurar` | host | `ConfigPartida` |
| `host.registrar_equipo` | host | nombre + identidad |
| `host.asignar_estacion` | host | `estacionId` + etiqueta |
| `host.iniciar_partida` | host | pasa de lobby a ronda 1 |
| `host.iniciar_ronda` | host | arranca cuenta atrás |
| `estacion.reclamo` | estación | `rondaId`, `tToque`, `holdOk` |
| `host.resolver_reclamo` | host | `reclamoId`, `equipoId`, `sonidoCorrecto?` |
| `host.cerrar_ronda` | host | cierre manual |
| `cliente.ping` | todos | sync de reloj |

### Servidor → cliente

| type | Quién | Uso |
|---|---|---|
| `host.asignar_estacion` | estación | id y etiqueta confirmados |
| `sala.estado` | todos | snapshot filtrado por rol |
| `host.iniciar_ronda` | todos | mano, `t0`, flags, cuenta atrás |
| `estacion.feedback` | estación | acierto, fallo, trampa, pendiente |
| `host.congelar_equipo` | host + espectador | freeze visible |
| `host.estado_espectador` | espectador | marcador y combinaciones |
| `host.fin_ronda` | todos | puntos de la ronda |
| `host.fin_partida` | todos | ranking y desempate |
| `servidor.pong` | todos | `t_servidor` |

Filtro de vista:

- La estación solo ve su combinación, su fase y su feedback.
- El espectador ve marcador, identidades vigentes y combinaciones de todas las estaciones.
- El host ve reclamos pendientes, freezes y controles.

La estación no recibe la identidad de los equipos. Así un toque sigue siendo anónimo hasta que el árbitro asigna.

## Motor de reglas

Funciones puras en `packages/engine`:

- `defaultsPorDificultad(dificultad)` — hold, tiempo, si pide sonido
- `tipoDeRonda(config, numero)` — resuelve híbrida
- `rotarIdentidades(equipos)` — permutación de color/animal/sonido en rondas 4, 7, …
- `generarMano(...)` — simultánea u objetivo único; garantiza al menos una estación válida por equipo activo en simultánea; coloca señuelos y trampas
- `coincide(identidad, combinacion, dificultad, tipoRonda, objetivo)`
- `puntuar(reclamo, equipo, mano, config)` — árbol de la especificación
- `aplicarResolucion(partida, resolucion)` — puntos, freeze, `resueltoEnRonda`, feedback
- `debeCerrarRonda(partida, ahora)` — tiempo, todos resueltos, o acierto en objetivo único
- `desempatar(equipos)` — puntos, aciertos, fallos, suma de tiempos; si sigue empate, marca ronda extra

Puntuación por defecto, igual que la especificación:

- Trampa: −2 y freeze 5 s
- Fallo de coincidencia: −1 y freeze 3 s (−0 y 2 s en abuelos)
- Sonido incorrecto en adultos: 0 y freeze 2 s
- Acierto simultánea: +3, +1 si es el primer acierto de la ronda
- Acierto objetivo único: +5 y cierra ronda
- Hold incompleto: no hay reclamo

El servidor ignora toques de un equipo congelado **después** de que el árbitro lo identificó. Antes de arbitrar, la estación ya está en `pendiente` y no acepta otro toque.

## Sincronización de ronda

1. Host pulsa iniciar ronda.
2. Servidor genera mano, fija `t0 = ahora + 3000`, broadcast `host.iniciar_ronda`.
3. Clientes muestran 3-2-1 usando `t0` y su offset.
4. En `t0` las estaciones pasan a `activa`.
5. Reloj de ronda = `tiempoRondaMs` desde `t0`. El servidor cierra; los clientes solo muestran.

Si una estación se reconecta a mitad de ronda, recibe el snapshot y pinta la combinación vigente. No reabre un reclamo ya pendiente.

## Hold de 1 s

En la estación:

- `pointerdown` entra en `hold` y guarda `tToque`.
- Si `pointerup` o `pointercancel` antes de 1000 ms, vuelve a `activa`.
- Si se cumplen 1000 ms, envía `estacion.reclamo` con `holdOk: true` y pasa a `pendiente`.

Con hold apagado, `pointerdown` reclama al instante.

Usar Pointer Events, no solo `click`, para tablets y pantallas táctiles.

## UI mínima del prototipo

Estética de juego de sala: alto contraste, tipografía grande, color de identidad como mancha principal. Tres pantallas distintas, un mismo sistema.

**Host**

- Configuración de partida
- Lobby: QR, estaciones conectadas, equipos
- Durante la ronda: cola de reclamos
- Ficha de arbitraje: estación, combinación, hora, botones de equipo, sonido sí/no, confirmar
- Cerrar ronda, ver freezes

**Estación**

- Casi toda la pantalla = color + animal
- Trampa: pulso de luz
- Hold: anillo de progreso
- Pendiente: borde ámbar
- Feedback: flash verde o rojo + beep
- Modo abuelos: color enorme, poco texto, audio suave

**Espectador**

- Marcador
- Ronda, modo, tiempo
- Identidades vigentes
- Combinación de cada estación
- Aviso de rotación

Idioma de UI: español.

## Orden de implementación

Cada fase deja algo jugable o comprobable. No se empieza la siguiente si el motor de la anterior no tiene tests.

### Fase 0 — Andamiaje

- Monorepo, TypeScript estricto, Vitest, Playwright
- `protocol` y `engine` vacíos con un test de humo
- Servidor que sirve la web y acepta un WebSocket

### Fase 1 — Motor

- Config, coincidencia, generación de mano, puntuación, cierre, rotación, desempate
- Tests de mesa para niños, adultos, abuelos, simultánea, objetivo único, híbrida, trampas, freeze y bonus

### Fase 2 — Lobby LAN

- Servidor autoritativo, códigos, tokens de reconexión
- `/unirse`, QR, asignación de estaciones, alta de equipos
- Snapshot por rol

### Fase 3 — Ronda visible

- Cuenta atrás sincronizada
- Broadcast de mano
- Estación a pantalla completa
- Espectador con combinaciones y tiempo

### Fase 4 — Toque y arbitraje

- Hold / toque inmediato
- Cola de reclamos ordenada por `tToque`
- UI de árbitro
- Feedback y freeze
- Cierre automático y manual

### Fase 5 — Variantes del prototipo

- Modos de ronda configurables
- Dificultades
- Trampas, rotación, híbrida
- Pantalla final y ronda extra de desempate

### Fase 6 — Sala real

- Reconexión
- Pi / kiosk
- Guía de red: IP, firewall, aislamiento de clientes
- Ensayo con 3 estaciones simuladas en un mismo laptop y luego con dispositivos físicos

Fuera de este plan, igual que en la especificación: micrófono, celular por equipo, captura/robo, estación partida, comodín, cooperativo, gestos, cuarto atributo, empaquetado iOS/Android como servidor.

## Cómo se prueba

**Motor (Vitest)**  
Cada regla de la especificación tiene un caso. El árbol de puntuación se cubre rama por rama.

**Servidor**  
Dos estaciones falsas y un host: misma mano, reclamo, arbitraje, marcador.

**E2E (Playwright)**  
Tres contextos de navegador: host, estación, espectador. Flujo feliz de una ronda simultánea adulta y una de objetivo único.

**Partida física**  
Checklist: QR, 3 estaciones, hold, trampa, sonido cruzado, rotación en ronda 4, TV de espectador, corte de WiFi y reconexión.

## Riesgos y mitigación

| Riesgo | Mitigación |
|---|---|
| iPhone no sostiene el servidor en segundo plano | Prototipo: servidor en laptop, Pi o Android. iPhone como cliente o host en primer plano |
| WiFi de invitados con aislamiento | Documentar hotspot o red propia; el QR usa IP LAN, no localhost |
| Relojes distintos | Offset contra el servidor al unirse y en cada ronda |
| El árbitro no ve quién tocó | El toque es anónimo a propósito; la UI de arbitraje es el camino principal, no un apaño |
| Estación dormida | Wake lock en la página de estación + token de reconexión |
| Hold accidental | Umbral de 1 s y cancelación al soltar; default off en niños y abuelos |

## Arranque previsto cuando empiece el código

```bash
pnpm install
pnpm test
pnpm dev
```

Luego abrir `http://localhost:8787/host` y, en otros dispositivos de la misma red, la URL del QR.

## Siguiente paso

Con este plan confirmado, implementar desde la fase 0 hasta tener una ronda arbitrada de punta a punta.
