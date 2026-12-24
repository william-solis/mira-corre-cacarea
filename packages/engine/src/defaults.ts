import type { ConfigPartida, Dificultad } from "@mira/protocol";

export function defaultsPorDificultad(dificultad: Dificultad): Pick<
  ConfigPartida,
  "holdActivo" | "tiempoRondaMs"
> & { pideSonido: boolean } {
  if (dificultad === "ninos") {
    return { holdActivo: false, tiempoRondaMs: 20_000, pideSonido: false };
  }
  if (dificultad === "abuelos") {
    return { holdActivo: false, tiempoRondaMs: 30_000, pideSonido: false };
  }
  return { holdActivo: true, tiempoRondaMs: 15_000, pideSonido: true };
}

export function configPorDefecto(): ConfigPartida {
  const adultos = defaultsPorDificultad("adultos");
  return {
    modoRonda: "hibrida",
    dificultad: "adultos",
    rondas: 9,
    holdActivo: adultos.holdActivo,
    trampasActivas: true,
    rotacionActiva: true,
    tiempoRondaMs: adultos.tiempoRondaMs,
    patronHibrido: ["simultanea", "simultanea", "objetivo_unico"],
  };
}

export function tipoDeRonda(config: ConfigPartida, numero: number) {
  if (config.modoRonda === "hibrida") {
    const patron = config.patronHibrido.length
      ? config.patronHibrido
      : (["simultanea", "simultanea", "objetivo_unico"] as const);
    return patron[(numero - 1) % patron.length];
  }
  return config.modoRonda;
}

export function debeRotar(config: ConfigPartida, numero: number) {
  return config.rotacionActiva && numero > 1 && (numero - 1) % 3 === 0;
}
