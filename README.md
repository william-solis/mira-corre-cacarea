# Mira, corre y cacarea

Juego de sala: los equipos buscan la estación que coincide con su color y animal, corren a tocarla y hacen su sonido asignado.

## Requisitos

- Node.js 22 o superior
- pnpm 9

```bash
node -v
pnpm -v
```

## Arranque en desarrollo

En la raíz del proyecto:

```bash
pnpm install
pnpm test
pnpm dev
```

`pnpm dev` levanta tres procesos:

- el servidor del juego en el puerto `8787`
- la web HTTP en `http://localhost:5173`
- la web HTTPS en `https://localhost:5443`, necesaria para el micrófono en teléfonos

Abre el host en `http://localhost:5173/host`.

En otros aparatos de la misma WiFi:

1. En modo adultos, entra por HTTPS: `https://<IP-del-laptop>:5443/unirse`
2. Acepta el certificado local la primera vez
3. Permite el micrófono cuando la estación lo pida

También puedes usar el QR que muestra el host. Si el teléfono solo va a mirar, o juegas en modo niños o abuelos, alcanza con `http://<IP-del-laptop>:5173/unirse`.

Hacen falta al menos 2 equipos y 2 estaciones. El árbitro confirma cada toque.

El reconocimiento de voz del navegador suele necesitar internet, aunque la partida se juegue en la red local.

## Arranque en producción

```bash
pnpm install
pnpm build
pnpm start
```

El servidor queda en `http://localhost:8787` y sirve la web ya compilada. El host está en `http://localhost:8787/host`.

Variables útiles:

- `PORT`: puerto de escucha. Por defecto `8787`
- `PUBLIC_ORIGIN`: URL pública, por ejemplo `https://mira-corre-cacarea.onrender.com`. El QR y los enlaces para unirse la usan

## Despliegue en Render

El servicio publicado está en [https://mira-corre-cacarea.onrender.com](https://mira-corre-cacarea.onrender.com). El host queda en [https://mira-corre-cacarea.onrender.com/host](https://mira-corre-cacarea.onrender.com/host).

Es un Web Service de Node con WebSockets. Render asigna `PORT` y `RENDER_EXTERNAL_URL`.

- Build: `pnpm install --frozen-lockfile --prod=false && pnpm build`
- Start: `pnpm start`
- Health check: `/api/salud`

El plan gratuito se duerme si nadie lo usa; la primera visita después puede tardar cerca de un minuto. La partida vive en memoria: si el servicio se reinicia o se duerme, hay que crear la sala de nuevo.

## Cómo se juega, en corto

Cada equipo tiene color + animal + sonido. Las estaciones muestran combinaciones. El equipo correcto corre, toca y, en modo adultos, hace su sonido aunque no coincida con el animal visible. El host/árbitro valida el reclamo.
