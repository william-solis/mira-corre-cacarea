import type {
  Partida,
  VistaEspectador,
  VistaEstacion,
  VistaHost,
} from "@mira/protocol";
import { defaultsPorDificultad } from "./defaults.js";

export function restanteMs(partida: Partida, ahora: number) {
  if (!partida.mano || (partida.fase !== "ronda" && partida.fase !== "arbitraje")) {
    return null;
  }
  return Math.max(0, partida.mano.t0 + partida.config.tiempoRondaMs - ahora);
}

export function vistaHost(
  partida: Partida,
  urls: VistaHost["urls"],
  ahora: number,
): VistaHost {
  return {
    rol: "host",
    partida,
    urls,
    ahora,
    restanteMs: restanteMs(partida, ahora),
  };
}

export function vistaEspectador(partida: Partida, ahora: number): VistaEspectador {
  return {
    rol: "espectador",
    fase: partida.fase,
    codigo: partida.codigo,
    config: partida.config,
    equipos: partida.equipos,
    estaciones: partida.estaciones,
    mano: partida.mano,
    rondaNumero: partida.rondaNumero,
    avisoRotacion: partida.avisoRotacion,
    ganadorIds: partida.ganadorIds,
    ahora,
    restanteMs: restanteMs(partida, ahora),
    ultimaResolucion: partida.ultimaResolucion,
  };
}

export function vistaEstacion(
  partida: Partida,
  estacionId: string,
  ahora: number,
  feedback: VistaEstacion["feedback"] = null,
  extra: { identificando?: boolean; retirada?: boolean } = {},
): VistaEstacion {
  const estacion = partida.estaciones.find((e) => e.id === estacionId);
  const reclamoRonda = partida.reclamos.find((r) => r.estado === "pendiente");
  const estacionTocada = reclamoRonda
    ? partida.estaciones.find((e) => e.id === reclamoRonda.estacionId)
    : null;
  const avisoToque =
    (partida.fase === "ronda" || partida.fase === "arbitraje") &&
    estacionTocada &&
    estacionTocada.id !== estacionId
      ? `${estacionTocada.etiqueta} ya se tocó`
      : null;
  const t0 = partida.mano?.t0 ?? null;
  let cuentaAtras: number | null = null;
  if (t0 && ahora < t0 && (partida.fase === "ronda" || partida.fase === "arbitraje")) {
    cuentaAtras = Math.ceil((t0 - ahora) / 1000);
  }
  const reclamoPropio = [...partida.reclamos]
    .reverse()
    .find((r) => r.estacionId === estacionId && r.rondaId === partida.mano?.rondaId);
  return {
    rol: "estacion",
    fasePartida: partida.fase,
    fase: estacion?.fase ?? "idle",
    etiqueta: estacion?.etiqueta ?? "Estación",
    combinacion: estacion?.combinacion ?? null,
    dificultad: partida.config.dificultad,
    holdActivo: partida.config.holdActivo,
    rondaId: partida.mano?.rondaId ?? null,
    t0,
    tiempoRondaMs: partida.config.tiempoRondaMs,
    ahora,
    feedback,
    cuentaAtras,
    avisoToque,
    identificando: Boolean(extra.identificando),
    retirada: Boolean(extra.retirada) || !estacion,
    pideSonido: defaultsPorDificultad(partida.config.dificultad).pideSonido,
    sonidoEstado: reclamoPropio?.sonidoEstado ?? null,
    sonidoOido: reclamoPropio?.sonidoOido ?? null,
  };
}
