# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

delegated: TypeScript monorepo with a Node.js LAN server and a React web client. Stations, host, and spectator run in the browser so tablets, old screens, Raspberry Pi, and TVs can join without an app store.

## Users

- Host/árbitro: puede ser una persona dedicada que no juega, o alguien del grupo que rota. Configura la partida, ve reclamos y valida equipo y sonido.
- Equipos: grupos de edades mezcladas (niños, adultos, abuelos) que juegan con el cuerpo en una sala. No llevan celular.
- Estaciones: tablets, pantallas o Raspberry Pi fijas en el espacio. Las opera nadie de forma continua: se miran y se tocan al correr.
- Público: mira una pantalla de espectador con marcador y ronda.

## Product Purpose

Mira, corre y cacarea es un juego de sala. Cada equipo tiene color + animal + sonido. Las estaciones muestran combinaciones. El equipo correcto corre, toca y, en modo adultos, hace su sonido aunque no coincida con el animal visible. Gana quien acierta más y mejor.

Éxito del prototipo: una partida local completa, sin internet, con lobby, rondas, arbitraje, puntuación, variantes y pantalla final.

## Positioning

La identidad es triple y el sonido no tiene por qué coincidir con el animal mostrado. El acierto combina carrera física, asociación y inhibición de respuesta, validado por un árbitro humano.

## Operating Context

Sala interior, WiFi local o hotspot, sin internet. El servidor corre en laptop, Raspberry Pi o Android. Host, estaciones y TV abren el navegador. Un QR une los dispositivos. El árbitro mira la sala y confirma cada reclamo.

## Capabilities and Constraints

- Modos de ronda: simultánea, objetivo único, híbrida.
- Dificultades: niños, adultos, abuelos.
- Variantes del prototipo: Stroop de sonido cruzado, trampas, hold de 1 s, rotación de identidades.
- Toque anónimo; el árbitro asigna equipo y, en adultos, valida sonido.
- 2–6 equipos, 3–8 estaciones.
- UI en español.
- Fuera de este prototipo: micrófono, celular por equipo, captura, estación partida, comodín, cooperativo, gestos.

## Brand Commitments

Nombre: Mira, corre y cacarea.

## Evidence on Hand

Especificación de reglas y plan técnico en el repo. No hay marca gráfica, fotos ni partidas grabadas.

## Product Principles

- El cuerpo juega; la pantalla solo muestra, registra y confirma.
- El árbitro es parte del juego, no un apaño.
- Una sala sin internet tiene que poder jugar.
- La misma base sirve a niños, adultos y abuelos cambiando la demanda, no el juego.
- El host tiene que poder usarlo tanto un árbitro dedicado como alguien del grupo.

## Accessibility & Inclusion

Modo abuelos: solo color, UI grande, audio suave. Tipografía legible a distancia en estaciones y espectador. Hold apagado por defecto en niños y abuelos.
