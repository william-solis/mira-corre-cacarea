import type {
  Combinacion,
  ConfigPartida,
  Dificultad,
  Equipo,
  Mano,
  Partida,
  Reclamo,
  Resolucion,
  TipoRonda,
} from "@mira/protocol";
import { defaultsPorDificultad } from "./defaults.js";

export function coincide(
  equipo: Equipo,
  combinacion: Combinacion,
  dificultad: Dificultad,
  tipo: TipoRonda,
  objetivo: Combinacion | null,
) {
  if (combinacion.esTrampa) return false;
  if (tipo === "objetivo_unico") {
    if (!objetivo) return false;
    if (dificultad === "abuelos") {
      if (combinacion.color !== objetivo.color) return false;
    } else if (
      combinacion.color !== objetivo.color ||
      combinacion.animal !== objetivo.animal
    ) {
      return false;
    }
  }
  if (dificultad === "abuelos") {
    return equipo.identidad.color === combinacion.color;
  }
  return (
    equipo.identidad.color === combinacion.color &&
    equipo.identidad.animal === combinacion.animal
  );
}

export function puntuar(args: {
  equipo: Equipo;
  combinacion: Combinacion;
  mano: Mano;
  config: ConfigPartida;
  sonidoCorrecto?: boolean;
  primerAcierto: boolean;
}): Omit<Resolucion, "reclamoId" | "equipoId"> {
  const { equipo, combinacion, mano, config, sonidoCorrecto, primerAcierto } = args;
  const suave = config.dificultad === "abuelos";

  if (combinacion.esTrampa) {
    return {
      resultado: "trampa",
      puntosDelta: suave ? 0 : -2,
      freezeMs: suave ? 2000 : 5000,
      acierto: false,
    };
  }
  if (!coincide(equipo, combinacion, config.dificultad, mano.tipo, mano.objetivo)) {
    return {
      resultado: "fallo",
      puntosDelta: suave ? 0 : -1,
      freezeMs: suave ? 2000 : 3000,
      acierto: false,
    };
  }
  if (defaultsPorDificultad(config.dificultad).pideSonido && sonidoCorrecto === false) {
    return { resultado: "sonido", puntosDelta: 0, freezeMs: 2000, acierto: false };
  }
  if (mano.tipo === "objetivo_unico") {
    return { resultado: "acierto", puntosDelta: 5, freezeMs: 0, acierto: true };
  }
  return {
    resultado: "acierto",
    puntosDelta: primerAcierto ? 4 : 3,
    freezeMs: 0,
    acierto: true,
  };
}

export function aplicarResolucion(
  partida: Partida,
  reclamo: Reclamo,
  equipoId: string,
  sonidoCorrecto: boolean | undefined,
  ahora: number,
): { partida: Partida; resolucion: Resolucion } {
  const equipo = partida.equipos.find((e) => e.id === equipoId);
  const combinacion = partida.mano?.porEstacion[reclamo.estacionId];
  if (!equipo || !combinacion || !partida.mano) {
    throw new Error("Reclamo incompleto");
  }

  if (
    (equipo.congeladoHastaMs && equipo.congeladoHastaMs > ahora) ||
    equipo.resueltoEnRonda
  ) {
    return {
      resolucion: {
        reclamoId: reclamo.id,
        equipoId,
        resultado: "congelado",
        puntosDelta: 0,
        freezeMs: 0,
        acierto: false,
      },
      partida: {
        ...partida,
        reclamos: partida.reclamos.map((r) =>
          r.id === reclamo.id ? { ...r, estado: "descartado" } : r,
        ),
        estaciones: partida.estaciones.map((e) =>
          e.id === reclamo.estacionId ? { ...e, fase: "activa" } : e,
        ),
        fase: "ronda",
        ultimaResolucion: {
          reclamoId: reclamo.id,
          equipoId,
          resultado: "congelado",
          puntosDelta: 0,
          freezeMs: 0,
          acierto: false,
        },
      },
    };
  }

  const primerAcierto =
    partida.mano.tipo === "simultanea" && !partida.huboAciertoEnRonda;

  const resultado = puntuar({
    equipo,
    combinacion,
    mano: partida.mano,
    config: partida.config,
    sonidoCorrecto,
    primerAcierto,
  });

  const resolucion: Resolucion = {
    reclamoId: reclamo.id,
    equipoId,
    ...resultado,
  };

  const equipos = partida.equipos.map((e) => {
    if (e.id !== equipoId) return e;
    return {
      ...e,
      puntos: e.puntos + resultado.puntosDelta,
      aciertos: e.aciertos + (resultado.acierto ? 1 : 0),
      fallos: e.fallos + (resultado.acierto ? 0 : 1),
      sumaTiemposAciertoMs:
        e.sumaTiemposAciertoMs +
        (resultado.acierto ? Math.max(0, reclamo.tToque - partida.mano!.t0) : 0),
      congeladoHastaMs: resultado.freezeMs ? ahora + resultado.freezeMs : e.congeladoHastaMs,
      resueltoEnRonda:
        partida.mano?.tipo === "simultanea" ? true : resultado.acierto,
    };
  });

  return {
    resolucion,
    partida: {
      ...partida,
      equipos,
      reclamos: partida.reclamos.map((r) =>
        r.id === reclamo.id ? { ...r, estado: "resuelto" } : r,
      ),
      estaciones: partida.estaciones.map((e) =>
        e.id === reclamo.estacionId ? { ...e, fase: "feedback" } : e,
      ),
      fase: "arbitraje",
      huboAciertoEnRonda: partida.huboAciertoEnRonda || resultado.acierto,
      ultimaResolucion: resolucion,
    },
  };
}

export function debeCerrarRonda(partida: Partida, ahora: number) {
  if (!partida.mano || (partida.fase !== "ronda" && partida.fase !== "arbitraje")) {
    return false;
  }
  if (partida.reclamos.some((r) => r.estado === "pendiente")) return false;
  if (ahora >= partida.mano.t0 + partida.config.tiempoRondaMs) return true;
  if (partida.mano.tipo === "objetivo_unico") {
    return partida.equipos.some((e) => e.resueltoEnRonda);
  }
  return partida.equipos.every((e) => e.resueltoEnRonda);
}

export function desempatar(equipos: Equipo[]) {
  const orden = [...equipos].sort((a, b) => {
    if (b.puntos !== a.puntos) return b.puntos - a.puntos;
    if (b.aciertos !== a.aciertos) return b.aciertos - a.aciertos;
    if (a.fallos !== b.fallos) return a.fallos - b.fallos;
    return a.sumaTiemposAciertoMs - b.sumaTiemposAciertoMs;
  });
  if (orden.length < 2) return { ganadorIds: orden.map((e) => e.id), empate: false };
  const a = orden[0];
  const empatados = orden.filter(
    (e) =>
      e.puntos === a.puntos &&
      e.aciertos === a.aciertos &&
      e.fallos === a.fallos &&
      e.sumaTiemposAciertoMs === a.sumaTiemposAciertoMs,
  );
  return {
    ganadorIds: empatados.length > 1 ? empatados.map((e) => e.id) : [a.id],
    empate: empatados.length > 1,
  };
}

export function cerrarRonda(partida: Partida, ahora: number): Partida {
  const descanso = {
    ...partida,
    fase: "entre_rondas" as const,
    cierraEnMs: ahora + 3000,
    estaciones: partida.estaciones.map((e) => ({ ...e, fase: "idle" as const })),
  };

  if (partida.rondaExtra || partida.rondaNumero >= partida.config.rondas) {
    const { ganadorIds, empate } = desempatar(partida.equipos);
    if (empate && !partida.rondaExtra) {
      return { ...descanso, rondaExtra: true };
    }
    return {
      ...partida,
      fase: "final",
      ganadorIds,
      cierraEnMs: null,
      estaciones: partida.estaciones.map((e) => ({ ...e, fase: "idle" })),
    };
  }

  return descanso;
}
