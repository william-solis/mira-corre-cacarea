import type {
  ConfigPartida,
  Equipo,
  Estacion,
  Identidad,
  Partida,
} from "@mira/protocol";
import { configPorDefecto, debeRotar } from "./defaults.js";

let secuencia = 0;

export function nuevoId(prefijo: string) {
  secuencia += 1;
  return `${prefijo}_${secuencia.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function crearPartida(ahora = Date.now()): Partida {
  return {
    id: nuevoId("partida"),
    codigo: Math.random().toString(36).slice(2, 6).toUpperCase(),
    fase: "configuracion",
    config: configPorDefecto(),
    equipos: [],
    estaciones: [],
    mano: null,
    reclamos: [],
    rondaNumero: 0,
    rondaExtra: false,
    avisoRotacion: false,
    ganadorIds: [],
    cierraEnMs: null,
    huboAciertoEnRonda: false,
    ultimaResolucion: null,
  };
}

export function aplicarConfig(partida: Partida, config: ConfigPartida): Partida {
  return { ...partida, config, fase: partida.fase === "configuracion" ? "lobby" : partida.fase };
}

export function registrarEquipo(
  partida: Partida,
  nombre: string,
  identidad: Identidad,
): Partida {
  if (partida.equipos.length >= 6) {
    throw new Error("Máximo 6 equipos");
  }
  const equipo: Equipo = {
    id: nuevoId("equipo"),
    nombre: nombre.trim() || `Equipo ${partida.equipos.length + 1}`,
    identidad,
    puntos: 0,
    aciertos: 0,
    fallos: 0,
    sumaTiemposAciertoMs: 0,
    congeladoHastaMs: null,
    resueltoEnRonda: false,
  };
  return { ...partida, equipos: [...partida.equipos, equipo], fase: "lobby" };
}

export function quitarEquipo(partida: Partida, equipoId: string): Partida {
  return { ...partida, equipos: partida.equipos.filter((e) => e.id !== equipoId) };
}

function etiquetaLibre(estaciones: Estacion[], preferida?: string) {
  const usadas = new Set(estaciones.map((e) => e.etiqueta));
  if (preferida && !usadas.has(preferida)) return preferida;
  let n = 1;
  while (usadas.has(`Estación ${n}`)) n += 1;
  return `Estación ${n}`;
}

export function asegurarEstacion(
  partida: Partida,
  estacionId: string,
  etiqueta: string,
): Partida {
  const existente = partida.estaciones.find((e) => e.id === estacionId);
  if (existente) {
    return {
      ...partida,
      estaciones: partida.estaciones.map((e) =>
        e.id === estacionId ? { ...e, conectada: true, etiqueta: etiqueta || e.etiqueta } : e,
      ),
    };
  }
  const vivas = partida.estaciones.filter((e) => e.conectada);
  const hueco = partida.estaciones.find((e) => !e.conectada);
  if (!hueco && vivas.length >= 8) {
    throw new Error("Máximo 8 estaciones");
  }
  const base = hueco
    ? partida.estaciones.filter((e) => e.id !== hueco.id)
    : partida.estaciones;
  const estacion: Estacion = {
    id: estacionId,
    etiqueta: etiqueta || etiquetaLibre(base, hueco?.etiqueta),
    conectada: true,
    fase: "idle",
    combinacion: null,
  };
  return {
    ...partida,
    estaciones: [...base, estacion],
    fase: partida.fase === "configuracion" ? "lobby" : partida.fase,
  };
}

export function incorporarEstacionEnRonda(partida: Partida, estacionId: string): Partida {
  if (!partida.mano || (partida.fase !== "ronda" && partida.fase !== "arbitraje")) {
    return partida;
  }
  const referencia = partida.estaciones.find(
    (e) => e.conectada && e.id !== estacionId && e.fase !== "idle",
  );
  const fase = referencia?.fase === "cuenta_atras" ? "cuenta_atras" : "activa";
  const combinacion =
    partida.mano.porEstacion[estacionId] ??
    partida.estaciones.find((e) => e.id === estacionId)?.combinacion ?? {
      color: "naranja",
      animal: "pato",
      esTrampa: false,
    };
  const mano = {
    ...partida.mano,
    porEstacion: { ...partida.mano.porEstacion, [estacionId]: combinacion },
  };
  return {
    ...partida,
    mano,
    estaciones: partida.estaciones.map((e) =>
      e.id === estacionId ? { ...e, fase, combinacion, conectada: true } : e,
    ),
  };
}

export function terminarPartida(partida: Partida): Partida {
  const { ganadorIds } = desempatarSeguro(partida);
  return {
    ...partida,
    fase: "final",
    ganadorIds,
    cierraEnMs: null,
    reclamos: partida.reclamos.map((r) =>
      r.estado === "pendiente" ? { ...r, estado: "descartado" } : r,
    ),
    estaciones: partida.estaciones.map((e) => ({ ...e, fase: "idle" })),
  };
}

function desempatarSeguro(partida: Partida) {
  if (partida.equipos.length === 0) return { ganadorIds: [] as string[] };
  const orden = [...partida.equipos].sort((a, b) => b.puntos - a.puntos);
  const mejor = orden[0].puntos;
  return { ganadorIds: orden.filter((e) => e.puntos === mejor).map((e) => e.id) };
}

export function nuevaPartida(partida: Partida): Partida {
  return {
    ...crearPartida(),
    codigo: partida.codigo,
    fase: "lobby",
    config: partida.config,
    equipos: partida.equipos.map((e) => ({
      ...e,
      puntos: 0,
      aciertos: 0,
      fallos: 0,
      sumaTiemposAciertoMs: 0,
      congeladoHastaMs: null,
      resueltoEnRonda: false,
    })),
    estaciones: partida.estaciones
      .filter((e) => e.conectada)
      .map((e) => ({ ...e, fase: "idle", combinacion: null })),
  };
}

export function quitarEstacion(partida: Partida, estacionId: string): Partida {
  if (partida.fase !== "configuracion" && partida.fase !== "lobby") {
    throw new Error("Solo se pueden quitar pantallas antes de empezar");
  }
  return {
    ...partida,
    estaciones: partida.estaciones.filter((e) => e.id !== estacionId),
  };
}

export function asignarEstacion(
  partida: Partida,
  estacionId: string,
  etiqueta: string,
): Partida {
  return {
    ...partida,
    estaciones: partida.estaciones.map((e) =>
      e.id === estacionId ? { ...e, etiqueta } : e,
    ),
  };
}

export function marcarDesconectada(partida: Partida, estacionId: string): Partida {
  return {
    ...partida,
    estaciones: partida.estaciones.map((e) =>
      e.id === estacionId ? { ...e, conectada: false } : e,
    ),
  };
}

export function rotarIdentidades(equipos: Equipo[]): Equipo[] {
  if (equipos.length < 2) return equipos;
  const identidades = equipos.map((e) => e.identidad);
  const ultima = identidades[identidades.length - 1];
  return equipos.map((equipo, i) => ({
    ...equipo,
    identidad: i === 0 ? ultima : identidades[i - 1],
  }));
}

export function prepararRonda(partida: Partida, numero: number): Partida {
  const rotar = debeRotar(partida.config, numero);
  const equipos = (rotar ? rotarIdentidades(partida.equipos) : partida.equipos).map(
    (equipo) => ({
      ...equipo,
      resueltoEnRonda: false,
    }),
  );
  return {
    ...partida,
    equipos,
    rondaNumero: numero,
    avisoRotacion: rotar,
    reclamos: [],
    fase: "ronda",
    cierraEnMs: null,
    huboAciertoEnRonda: false,
    ultimaResolucion: null,
  };
}

export function equiposActivos(partida: Partida, ahora: number) {
  return partida.equipos.filter(
    (e) => !e.congeladoHastaMs || e.congeladoHastaMs <= ahora,
  );
}

export function puedeIniciar(partida: Partida) {
  const conectadas = partida.estaciones.filter((e) => e.conectada);
  return partida.equipos.length >= 2 && conectadas.length >= 2;
}
