import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import websocket from "@fastify/websocket";
import {
  aplicarConfig,
  aplicarResolucion,
  asegurarEstacion,
  asignarEstacion,
  cerrarRonda,
  crearPartida,
  incorporarEstacionEnRonda,
  nuevaPartida,
  terminarPartida,
  debeCerrarRonda,
  generarMano,
  marcarDesconectada,
  nuevoId,
  pintarEstaciones,
  reconocerSonido,
  prepararRonda,
  puedeIniciar,
  quitarEquipo,
  quitarEstacion,
  registrarEquipo,
  tipoDeRonda,
  vistaEspectador,
  vistaEstacion,
  vistaHost,
} from "@mira/engine";
import type {
  MensajeCliente,
  Partida,
  ResultadoReclamo,
  RolCliente,
} from "@mira/protocol";
import { ipLan } from "./red.js";

type WebSocket = {
  readyState: number;
  send: (data: string) => void;
  on: (event: string, listener: (...args: any[]) => void) => void;
};

const PUERTO = Number(process.env.PORT ?? 8787);
const raiz = path.dirname(fileURLToPath(import.meta.url));
const webDist = path.resolve(raiz, "../../web/dist");

type Cliente = {
  socket: WebSocket;
  rol: RolCliente | null;
  token: string | null;
  estacionId: string | null;
};

let partida: Partida = crearPartida();
const clientes = new Set<Cliente>();
const tokensEstacion = new Map<string, string>();
const feedbackEstacion = new Map<string, ResultadoReclamo>();
const identificandoHasta = new Map<string, number>();
const estacionesRetiradas = new Map<string, string>();

function origenPublico() {
  const explicito = process.env.PUBLIC_ORIGIN ?? process.env.RENDER_EXTERNAL_URL;
  if (explicito) return explicito.replace(/\/$/, "");
  const host = ipLan();
  const puertoPublico = fs.existsSync(webDist) ? PUERTO : 5443;
  const esquema = puertoPublico === 5443 ? "https" : "http";
  return `${esquema}://${host}:${puertoPublico}`;
}

function urls() {
  const origen = origenPublico();
  return {
    unirse: `${origen}/unirse`,
    estacion: `${origen}/estacion`,
    espectador: `${origen}/espectador`,
  };
}

function enviar(socket: WebSocket, data: unknown) {
  if (socket.readyState === 1) socket.send(JSON.stringify(data));
}

function difundir() {
  const ahora = Date.now();
  for (const cliente of clientes) {
    if (!cliente.rol) continue;
    if (cliente.rol === "host") {
      enviar(cliente.socket, {
        type: "sala.estado",
        vista: vistaHost(partida, urls(), ahora),
      });
    } else if (cliente.rol === "espectador") {
      enviar(cliente.socket, {
        type: "sala.estado",
        vista: vistaEspectador(partida, ahora),
      });
    } else if (cliente.estacionId) {
      const vista = vistaEstacion(
        partida,
        cliente.estacionId,
        ahora,
        feedbackEstacion.get(cliente.estacionId) ?? null,
        {
          identificando: (identificandoHasta.get(cliente.estacionId) ?? 0) > ahora,
          retirada: estacionesRetiradas.has(cliente.estacionId),
        },
      );
      const etiquetaRetirada = estacionesRetiradas.get(cliente.estacionId);
      enviar(cliente.socket, {
        type: "sala.estado",
        vista: etiquetaRetirada ? { ...vista, etiqueta: etiquetaRetirada } : vista,
      });
    }
  }
}

function error(socket: WebSocket, mensaje: string) {
  enviar(socket, { type: "servidor.error", mensaje });
}

function iniciarRonda() {
  const numero = partida.rondaNumero + 1;
  partida = prepararRonda(partida, numero);
  const tipo =
    partida.rondaExtra ? "objetivo_unico" : tipoDeRonda(partida.config, numero);
  const t0 = Date.now();
  const mano = generarMano(partida, tipo, t0);
  partida = {
    ...partida,
    mano,
    fase: "ronda",
    estaciones: pintarEstaciones(partida.estaciones, mano, "activa"),
  };
  feedbackEstacion.clear();
  difundir();
}

function quizaCerrar(ahora = Date.now()) {
  if (debeCerrarRonda(partida, ahora)) {
    partida = cerrarRonda(partida, ahora);
    difundir();
  }
}

function tick() {
  const ahora = Date.now();
  if (partida.mano && partida.fase === "ronda" && ahora >= partida.mano.t0) {
    const algunaCuenta = partida.estaciones.some((e) => e.fase === "cuenta_atras");
    if (algunaCuenta) {
      partida = {
        ...partida,
        estaciones: partida.estaciones.map((e) =>
          e.fase === "cuenta_atras" ? { ...e, fase: "activa" } : e,
        ),
      };
      difundir();
    }
  }

  for (const [id, resultado] of feedbackEstacion) {
    const estacion = partida.estaciones.find((e) => e.id === id);
    if (estacion?.fase === "feedback") {
      // feedback se limpia en el siguiente tick largo desde resolver
    }
    void resultado;
  }

  quizaCerrar(ahora);

  const habiaIdentificacion = identificandoHasta.size > 0;
  for (const [id, hasta] of identificandoHasta) {
    if (ahora >= hasta) identificandoHasta.delete(id);
  }

  if (partida.fase === "ronda" || partida.fase === "arbitraje" || habiaIdentificacion) {
    difundir();
  }
}

function manejar(cliente: Cliente, mensaje: MensajeCliente) {
  try {
    if (mensaje.type === "cliente.hola") {
      cliente.rol = mensaje.rol;
      cliente.token = mensaje.token;
      if (mensaje.rol === "estacion") {
        const existente = [...tokensEstacion.entries()].find(([, token]) => token === mensaje.token);
        const estacionId = existente?.[0] ?? nuevoId("estacion");
        partida = asegurarEstacion(partida, estacionId, mensaje.etiqueta ?? "");
        partida = incorporarEstacionEnRonda(partida, estacionId);
        tokensEstacion.set(estacionId, mensaje.token);
        estacionesRetiradas.delete(estacionId);
        cliente.estacionId = estacionId;
        enviar(cliente.socket, {
          type: "host.asignar_estacion",
          estacionId,
          etiqueta: partida.estaciones.find((e) => e.id === estacionId)?.etiqueta ?? "",
        });
      }
      difundir();
      return;
    }

    if (mensaje.type === "cliente.ping") {
      enviar(cliente.socket, {
        type: "servidor.pong",
        tCliente: mensaje.tCliente,
        tServidor: Date.now(),
      });
      return;
    }

    if (mensaje.type.startsWith("host.") && cliente.rol !== "host") {
      error(cliente.socket, "Solo el host puede hacer eso");
      return;
    }

    switch (mensaje.type) {
      case "host.configurar":
        partida = aplicarConfig(partida, mensaje.config);
        break;
      case "host.registrar_equipo":
        partida = registrarEquipo(partida, mensaje.nombre, mensaje.identidad);
        break;
      case "host.quitar_equipo":
        partida = quitarEquipo(partida, mensaje.equipoId);
        break;
      case "host.asignar_estacion":
        partida = asignarEstacion(partida, mensaje.estacionId, mensaje.etiqueta);
        break;
      case "host.quitar_estacion": {
        const etiqueta =
          partida.estaciones.find((e) => e.id === mensaje.estacionId)?.etiqueta ?? "Estación";
        partida = quitarEstacion(partida, mensaje.estacionId);
        tokensEstacion.delete(mensaje.estacionId);
        identificandoHasta.delete(mensaje.estacionId);
        estacionesRetiradas.set(mensaje.estacionId, etiqueta);
        break;
      }
      case "host.identificar_estacion":
        if (!partida.estaciones.some((e) => e.id === mensaje.estacionId)) {
          throw new Error("Esa pantalla ya no está en la sala");
        }
        identificandoHasta.set(mensaje.estacionId, Date.now() + 4000);
        break;
      case "host.iniciar_partida":
        if (!puedeIniciar(partida)) {
          throw new Error("Hacen falta 2 equipos y 2 estaciones conectadas");
        }
        partida = {
          ...partida,
          rondaNumero: 0,
          rondaExtra: false,
          ganadorIds: [],
          equipos: partida.equipos.map((e) => ({
            ...e,
            puntos: 0,
            aciertos: 0,
            fallos: 0,
            sumaTiemposAciertoMs: 0,
            congeladoHastaMs: null,
            resueltoEnRonda: false,
          })),
        };
        iniciarRonda();
        return;
      case "host.iniciar_ronda":
      case "host.siguiente_ronda":
        iniciarRonda();
        return;
      case "estacion.reclamo": {
        if (cliente.rol !== "estacion" || !cliente.estacionId || !partida.mano) return;
        if (mensaje.rondaId !== partida.mano.rondaId) return;
        if (partida.reclamos.some((r) => r.estado === "pendiente")) return;
        const estacion = partida.estaciones.find((e) => e.id === cliente.estacionId);
        if (!estacion || (estacion.fase !== "activa" && estacion.fase !== "hold")) return;
        if (partida.config.holdActivo && !mensaje.holdOk) return;
        const pideSonido = partida.config.dificultad === "adultos";
        const reclamo = {
          id: nuevoId("reclamo"),
          rondaId: mensaje.rondaId,
          estacionId: cliente.estacionId,
          tToque: mensaje.tToque,
          holdOk: mensaje.holdOk,
          recibidoEn: Date.now(),
          estado: "pendiente" as const,
          sonidoEstado: pideSonido ? ("escuchando" as const) : ("no_aplica" as const),
          sonidoOido: null,
          sonidoTexto: "",
        };
        partida = {
          ...partida,
          fase: "arbitraje",
          reclamos: [...partida.reclamos, reclamo].sort((a, b) => a.tToque - b.tToque),
          estaciones: partida.estaciones.map((e) =>
            e.id === cliente.estacionId ? { ...e, fase: "pendiente" } : e,
          ),
        };
        break;
      }
      case "estacion.sonido": {
        if (cliente.rol !== "estacion" || !cliente.estacionId) return;
        const reclamo = [...partida.reclamos]
          .reverse()
          .find(
            (r) =>
              r.estacionId === cliente.estacionId &&
              r.rondaId === mensaje.rondaId &&
              r.estado === "pendiente",
          );
        if (!reclamo || reclamo.sonidoEstado === "no_aplica") return;
        const texto = mensaje.texto.slice(0, 80);
        const oido = mensaje.estado === "sin_microfono" || mensaje.estado === "sin_reconocimiento"
          ? null
          : reconocerSonido(texto);
        const sonidoEstado =
          mensaje.estado === "sin_microfono" || mensaje.estado === "sin_reconocimiento"
            ? mensaje.estado
            : oido
              ? "reconocido"
              : "no_reconocido";
        partida = {
          ...partida,
          reclamos: partida.reclamos.map((r) =>
            r.id === reclamo.id
              ? { ...r, sonidoEstado, sonidoOido: oido, sonidoTexto: texto }
              : r,
          ),
        };
        break;
      }
      case "host.resolver_reclamo": {
        const reclamo = partida.reclamos.find((r) => r.id === mensaje.reclamoId);
        if (!reclamo || reclamo.estado !== "pendiente") {
          throw new Error("Ese reclamo ya no está pendiente");
        }
        const { partida: siguiente, resolucion } = aplicarResolucion(
          partida,
          reclamo,
          mensaje.equipoId,
          mensaje.sonidoCorrecto,
          Date.now(),
        );
        partida = siguiente;
        feedbackEstacion.set(reclamo.estacionId, resolucion.resultado);
        difundir();
        setTimeout(() => {
          feedbackEstacion.delete(reclamo.estacionId);
          if (partida.fase === "ronda" || partida.fase === "arbitraje") {
            partida = {
              ...partida,
              fase: partida.reclamos.some((r) => r.estado === "pendiente")
                ? "arbitraje"
                : "ronda",
              estaciones: partida.estaciones.map((e) =>
                e.id === reclamo.estacionId && e.fase === "feedback"
                  ? { ...e, fase: "activa" }
                  : e,
              ),
            };
          }
          if (debeCerrarRonda(partida, Date.now())) {
            partida = cerrarRonda(partida, Date.now());
          }
          difundir();
        }, 1200);
        return;
      }
      case "host.cerrar_ronda":
        partida = cerrarRonda(partida, Date.now());
        break;
      case "host.terminar_partida":
        partida = terminarPartida(partida);
        break;
      case "host.nueva_partida":
        partida = nuevaPartida(partida);
        break;
      default:
        break;
    }
    difundir();
  } catch (err) {
    error(cliente.socket, err instanceof Error ? err.message : "Error");
  }
}

const app = Fastify({ logger: false });
await app.register(cors, { origin: true });
await app.register(websocket);

app.get("/api/salud", async () => ({ ok: true, codigo: partida.codigo, ip: ipLan() }));

app.get("/ws", { websocket: true }, (socket) => {
  const cliente: Cliente = {
    socket: socket as unknown as WebSocket,
    rol: null,
    token: null,
    estacionId: null,
  };
  clientes.add(cliente);
  socket.on("message", (raw: unknown) => {
    try {
      manejar(cliente, JSON.parse(String(raw)) as MensajeCliente);
    } catch {
      error(socket, "Mensaje inválido");
    }
  });
  socket.on("close", () => {
    clientes.delete(cliente);
    if (cliente.estacionId) {
      partida = marcarDesconectada(partida, cliente.estacionId);
      difundir();
    }
  });
});

try {
  await app.register(fastifyStatic, { root: webDist, wildcard: false });
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith("/ws") || req.url.startsWith("/api")) {
      return reply.code(404).send({ error: "no" });
    }
    return reply.sendFile("index.html");
  });
} catch {
  // En desarrollo Vite sirve la web.
}

setInterval(tick, 200);

await app.listen({ port: PUERTO, host: "0.0.0.0" });
console.log(`Mira, corre y cacarea en http://${ipLan()}:${PUERTO}`);
