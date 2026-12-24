import {
  ANIMALES,
  COLORES,
  type Combinacion,
  type Equipo,
  type Estacion,
  type Mano,
  type Partida,
  type TipoRonda,
} from "@mira/protocol";
import { crearRng, elegir, mezclar } from "./rng.js";
import { nuevoId } from "./partida.js";

function comboDeEquipo(equipo: Equipo): Combinacion {
  return {
    color: equipo.identidad.color,
    animal: equipo.identidad.animal,
    esTrampa: false,
  };
}

function clave(c: Pick<Combinacion, "color" | "animal">) {
  return `${c.color}|${c.animal}`;
}

function esDeAlguien(
  c: Combinacion,
  equipos: Equipo[],
  dificultad: Partida["config"]["dificultad"],
) {
  return equipos.some((equipo) =>
    dificultad === "abuelos"
      ? equipo.identidad.color === c.color
      : equipo.identidad.color === c.color && equipo.identidad.animal === c.animal,
  );
}

function comboLibre(
  equipos: Equipo[],
  dificultad: Partida["config"]["dificultad"],
  usados: Set<string>,
  rng: () => number,
  esTrampa = false,
): Combinacion {
  const candidatos: Combinacion[] = [];
  for (const color of COLORES) {
    for (const animal of ANIMALES) {
      const candidato = { color: color.id, animal: animal.id, esTrampa };
      if (usados.has(clave(candidato))) continue;
      if (esDeAlguien(candidato, equipos, dificultad)) continue;
      candidatos.push(candidato);
    }
  }
  if (candidatos.length > 0) return elegir(candidatos, rng);
  const color = elegir([...COLORES], rng).id;
  const animal = elegir([...ANIMALES], rng).id;
  return { color, animal, esTrampa };
}

function cruceLibre(
  equipos: Equipo[],
  usados: Set<string>,
  rng: () => number,
): Combinacion | null {
  if (equipos.length < 2) return null;
  const candidatos: Combinacion[] = [];
  for (const a of equipos) {
    for (const b of equipos) {
      if (a.id === b.id) continue;
      const candidato = {
        color: a.identidad.color,
        animal: b.identidad.animal,
        esTrampa: false,
      };
      if (!usados.has(clave(candidato))) candidatos.push(candidato);
    }
  }
  return candidatos.length ? elegir(candidatos, rng) : null;
}

function mismaCombo(
  a: Pick<Combinacion, "color" | "animal"> | undefined,
  b: Pick<Combinacion, "color" | "animal">,
) {
  return Boolean(a && a.color === b.color && a.animal === b.animal);
}

function repartir(
  estaciones: Estacion[],
  combos: Combinacion[],
  anterior: Record<string, Combinacion>,
  rng: () => number,
): Record<string, Combinacion> {
  const ordenEstaciones = mezclar(estaciones, rng);
  const pendientes = mezclar(combos, rng);
  const porEstacion: Record<string, Combinacion> = {};

  for (const estacion of ordenEstaciones) {
    const indiceNuevo = pendientes.findIndex(
      (combo) => !mismaCombo(anterior[estacion.id], combo),
    );
    const indice = indiceNuevo >= 0 ? indiceNuevo : 0;
    porEstacion[estacion.id] = pendientes.splice(indice, 1)[0];
  }

  for (const estacion of ordenEstaciones) {
    if (!mismaCombo(anterior[estacion.id], porEstacion[estacion.id])) continue;
    const otra = ordenEstaciones.find((candidata) => {
      if (candidata.id === estacion.id) return false;
      return (
        !mismaCombo(anterior[estacion.id], porEstacion[candidata.id]) &&
        !mismaCombo(anterior[candidata.id], porEstacion[estacion.id])
      );
    });
    if (!otra) continue;
    const actual = porEstacion[estacion.id];
    porEstacion[estacion.id] = porEstacion[otra.id];
    porEstacion[otra.id] = actual;
  }

  return porEstacion;
}

function semillaDeRonda(partida: Partida, t0: number, semilla?: number) {
  if (semilla != null) return semilla >>> 0;
  const extra = Math.floor(Math.random() * 0x100000000);
  return (t0 ^ extra ^ (partida.rondaNumero * 2654435761)) >>> 0;
}

export function generarMano(
  partida: Partida,
  tipo: TipoRonda,
  t0: number,
  semilla?: number,
): Mano {
  const rng = crearRng(semillaDeRonda(partida, t0, semilla));
  const estaciones = partida.estaciones.filter((e) => e.conectada);
  if (estaciones.length < 2) {
    throw new Error("Hacen falta al menos 2 estaciones conectadas");
  }
  if (partida.equipos.length < 2) {
    throw new Error("Hacen falta al menos 2 equipos");
  }

  const dificultad = partida.config.dificultad;
  const usados = new Set<string>();
  const combos: Combinacion[] = [];
  let objetivo: Combinacion | null = null;

  if (tipo === "simultanea") {
    if (estaciones.length < partida.equipos.length) {
      throw new Error("En simultánea hace falta al menos una estación por equipo");
    }
    for (const equipo of partida.equipos) {
      const combo = comboDeEquipo(equipo);
      combos.push(combo);
      usados.add(clave(combo));
    }
  } else {
    const dueno = elegir(partida.equipos, rng);
    objetivo = comboDeEquipo(dueno);
    combos.push(objetivo);
    usados.add(clave(objetivo));
  }

  while (combos.length < estaciones.length) {
    const usarTrampa = partida.config.trampasActivas && rng() < (tipo === "simultanea" ? 0.35 : 0.4);
    const cruzado = !usarTrampa && rng() < 0.5 ? cruceLibre(partida.equipos, usados, rng) : null;
    const combo =
      cruzado ??
      comboLibre(partida.equipos, dificultad, usados, rng, usarTrampa);
    combos.push(combo);
    usados.add(clave(combo));
  }

  return {
    rondaId: nuevoId("ronda"),
    numero: partida.rondaNumero,
    tipo,
    t0,
    objetivo,
    porEstacion: repartir(estaciones, combos, partida.mano?.porEstacion ?? {}, rng),
  };
}

export function pintarEstaciones(
  estaciones: Estacion[],
  mano: Mano,
  fase: Estacion["fase"],
): Estacion[] {
  return estaciones.map((estacion) => ({
    ...estacion,
    combinacion: mano.porEstacion[estacion.id] ?? estacion.combinacion,
    fase: estacion.conectada ? fase : estacion.fase,
  }));
}
