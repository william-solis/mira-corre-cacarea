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

function clave(c: Combinacion) {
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

function senuelo(
  equipos: Equipo[],
  dificultad: Partida["config"]["dificultad"],
  rng: () => number,
): Combinacion {
  for (let i = 0; i < 32; i += 1) {
    const color = elegir([...COLORES], rng).id;
    const animal = elegir([...ANIMALES], rng).id;
    const candidato = { color, animal, esTrampa: false };
    if (!esDeAlguien(candidato, equipos, dificultad)) return candidato;
  }
  const colorLibre = COLORES.find((c) => !equipos.some((e) => e.identidad.color === c.id));
  return { color: colorLibre?.id ?? "naranja", animal: "pato", esTrampa: false };
}

function cruce(equipos: Equipo[], rng: () => number): Combinacion {
  if (equipos.length < 2) return senuelo(equipos, "adultos", rng);
  const a = elegir(equipos, rng);
  let b = elegir(equipos, rng);
  if (a.id === b.id) b = equipos.find((e) => e.id !== a.id) ?? b;
  return { color: a.identidad.color, animal: b.identidad.animal, esTrampa: false };
}

export function generarMano(
  partida: Partida,
  tipo: TipoRonda,
  t0: number,
  semilla = Date.now(),
): Mano {
  const rng = crearRng(semilla);
  const estaciones = mezclar(
    partida.estaciones.filter((e) => e.conectada),
    rng,
  );
  if (estaciones.length < 2) {
    throw new Error("Hacen falta al menos 2 estaciones conectadas");
  }
  if (partida.equipos.length < 2) {
    throw new Error("Hacen falta al menos 2 equipos");
  }

  const porEstacion: Record<string, Combinacion> = {};
  let objetivo: Combinacion | null = null;
  const dificultad = partida.config.dificultad;

  if (tipo === "simultanea") {
    if (estaciones.length < partida.equipos.length) {
      throw new Error("En simultánea hace falta al menos una estación por equipo");
    }
    const equipos = mezclar(partida.equipos, rng);
    equipos.forEach((equipo, i) => {
      porEstacion[estaciones[i].id] = comboDeEquipo(equipo);
    });
    for (const estacion of estaciones) {
      if (porEstacion[estacion.id]) continue;
      const usarTrampa = partida.config.trampasActivas && rng() < 0.35;
      const base = rng() < 0.5 ? cruce(partida.equipos, rng) : senuelo(partida.equipos, dificultad, rng);
      porEstacion[estacion.id] = usarTrampa ? { ...senuelo(partida.equipos, dificultad, rng), esTrampa: true } : base;
    }
  } else {
    const dueno = elegir(partida.equipos, rng);
    objetivo = comboDeEquipo(dueno);
    porEstacion[estaciones[0].id] = objetivo;
    for (const estacion of estaciones.slice(1)) {
      const usarTrampa = partida.config.trampasActivas && rng() < 0.4;
      let distractor =
        rng() < 0.5 ? cruce(partida.equipos, rng) : senuelo(partida.equipos, dificultad, rng);
      if (clave(distractor) === clave(objetivo)) {
        distractor = senuelo(partida.equipos, dificultad, rng);
      }
      porEstacion[estacion.id] = usarTrampa
        ? { ...senuelo(partida.equipos, dificultad, rng), esTrampa: true }
        : distractor;
    }
  }

  return {
    rondaId: nuevoId("ronda"),
    numero: partida.rondaNumero,
    tipo,
    t0,
    objetivo,
    porEstacion,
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
