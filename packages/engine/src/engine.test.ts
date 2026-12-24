import { describe, expect, it } from "vitest";
import {
  aplicarResolucion,
  configPorDefecto,
  crearPartida,
  debeCerrarRonda,
  defaultsPorDificultad,
  desempatar,
  generarMano,
  puntuar,
  registrarEquipo,
  asegurarEstacion,
  marcarDesconectada,
  quitarEstacion,
  coincide,
  rotarIdentidades,
  tipoDeRonda,
  cerrarRonda,
  nuevaPartida,
  vistaEstacion,
} from "./index.js";
import type { Combinacion, Equipo, Mano, Reclamo } from "@mira/protocol";
import { reconocerSonido } from "./sonido.js";

function equipo(parcial: Partial<Equipo> & Pick<Equipo, "id" | "identidad">): Equipo {
  return {
    nombre: parcial.id,
    puntos: 0,
    aciertos: 0,
    fallos: 0,
    sumaTiemposAciertoMs: 0,
    congeladoHastaMs: null,
    resueltoEnRonda: false,
    ...parcial,
  };
}

const rojoLobo = equipo({
  id: "rojo",
  identidad: { color: "rojo", animal: "lobo", sonido: "miau" },
});
const azulOso = equipo({
  id: "azul",
  identidad: { color: "azul", animal: "oso", sonido: "croac" },
});

const manoSim: Mano = {
  rondaId: "r1",
  numero: 1,
  tipo: "simultanea",
  t0: 1000,
  objetivo: null,
  porEstacion: {},
};

describe("defaults y modos", () => {
  it("adultos piden hold y sonido", () => {
    expect(defaultsPorDificultad("adultos")).toMatchObject({
      holdActivo: true,
      pideSonido: true,
      tiempoRondaMs: 15000,
    });
  });

  it("hibrida alterna simultanea y objetivo unico", () => {
    const config = configPorDefecto();
    expect(tipoDeRonda(config, 1)).toBe("simultanea");
    expect(tipoDeRonda(config, 3)).toBe("objetivo_unico");
    expect(tipoDeRonda(config, 4)).toBe("simultanea");
  });
});

describe("coincidencia", () => {
  it("ninos y adultos piden color y animal", () => {
    const combo: Combinacion = { color: "rojo", animal: "lobo", esTrampa: false };
    expect(coincide(rojoLobo, combo, "ninos", "simultanea", null)).toBe(true);
    expect(coincide(azulOso, combo, "adultos", "simultanea", null)).toBe(false);
  });

  it("abuelos solo piden color", () => {
    const combo: Combinacion = { color: "rojo", animal: "pato", esTrampa: false };
    expect(coincide(rojoLobo, combo, "abuelos", "simultanea", null)).toBe(true);
  });

  it("objetivo unico exige la combinacion publicada", () => {
    const objetivo: Combinacion = { color: "rojo", animal: "lobo", esTrampa: false };
    const otra: Combinacion = { color: "azul", animal: "oso", esTrampa: false };
    expect(coincide(rojoLobo, objetivo, "adultos", "objetivo_unico", objetivo)).toBe(true);
    expect(coincide(azulOso, otra, "adultos", "objetivo_unico", objetivo)).toBe(false);
  });
});

describe("arbol de puntuacion", () => {
  const config = { ...configPorDefecto(), dificultad: "adultos" as const };

  it("trampa resta 2 y congela 5s", () => {
    expect(
      puntuar({
        equipo: rojoLobo,
        combinacion: { color: "verde", animal: "pato", esTrampa: true },
        mano: manoSim,
        config,
        primerAcierto: false,
      }),
    ).toMatchObject({ resultado: "trampa", puntosDelta: -2, freezeMs: 5000 });
  });

  it("fallo resta 1", () => {
    expect(
      puntuar({
        equipo: rojoLobo,
        combinacion: { color: "azul", animal: "oso", esTrampa: false },
        mano: manoSim,
        config,
        primerAcierto: false,
      }),
    ).toMatchObject({ resultado: "fallo", puntosDelta: -1, freezeMs: 3000 });
  });

  it("color distinto es fallo aunque el sonido sea correcto", () => {
    expect(
      puntuar({
        equipo: azulOso,
        combinacion: { color: "rojo", animal: "lobo", esTrampa: false },
        mano: manoSim,
        config,
        sonidoCorrecto: true,
        primerAcierto: true,
      }),
    ).toMatchObject({ resultado: "fallo", acierto: false });
  });

  it("sonido incorrecto deja 0", () => {
    expect(
      puntuar({
        equipo: rojoLobo,
        combinacion: { color: "rojo", animal: "lobo", esTrampa: false },
        mano: manoSim,
        config,
        sonidoCorrecto: false,
        primerAcierto: true,
      }),
    ).toMatchObject({ resultado: "sonido", puntosDelta: 0 });
  });

  it("primer acierto simultaneo suma 4", () => {
    expect(
      puntuar({
        equipo: rojoLobo,
        combinacion: { color: "rojo", animal: "lobo", esTrampa: false },
        mano: manoSim,
        config,
        sonidoCorrecto: true,
        primerAcierto: true,
      }),
    ).toMatchObject({ resultado: "acierto", puntosDelta: 4 });
  });

  it("objetivo unico suma 5", () => {
    const objetivo = { color: "rojo", animal: "lobo", esTrampa: false };
    expect(
      puntuar({
        equipo: rojoLobo,
        combinacion: objetivo,
        mano: { ...manoSim, tipo: "objetivo_unico", objetivo },
        config,
        sonidoCorrecto: true,
        primerAcierto: false,
      }),
    ).toMatchObject({ puntosDelta: 5 });
  });

  it("abuelos no restan en fallo", () => {
    expect(
      puntuar({
        equipo: rojoLobo,
        combinacion: { color: "azul", animal: "oso", esTrampa: false },
        mano: manoSim,
        config: { ...config, dificultad: "abuelos" },
        primerAcierto: false,
      }),
    ).toMatchObject({ puntosDelta: 0, freezeMs: 2000 });
  });
});

describe("estaciones", () => {
  it("no reutiliza una etiqueta que sigue en uso", () => {
    let partida = crearPartida(1);
    partida = asegurarEstacion(partida, "e1", "");
    partida = asegurarEstacion(partida, "e2", "");
    partida = marcarDesconectada(partida, "e1");
    partida = asegurarEstacion(partida, "e3", "");
    const etiquetas = partida.estaciones.map((e) => e.etiqueta);
    expect(new Set(etiquetas).size).toBe(etiquetas.length);
    expect(etiquetas).toContain("Estación 2");
  });

  it("deja la estacion desconectada visible en el lobby", () => {
    let partida = crearPartida(1);
    partida = asegurarEstacion(partida, "e1", "Norte");
    partida = marcarDesconectada(partida, "e1");
    expect(partida.estaciones).toEqual([
      expect.objectContaining({ id: "e1", etiqueta: "Norte", conectada: false }),
    ]);
  });

  it("quita una estacion del lobby", () => {
    let partida = crearPartida(1);
    partida = asegurarEstacion(partida, "e1", "Norte");
    partida = asegurarEstacion(partida, "e2", "Sur");
    partida = quitarEstacion(partida, "e1");
    expect(partida.estaciones.map((e) => e.id)).toEqual(["e2"]);
  });
});

describe("mano y rotacion", () => {
  it("simultanea da una estacion valida a cada equipo", () => {
    let partida = crearPartida(1);
    partida = registrarEquipo(partida, "Rojos", rojoLobo.identidad);
    partida = registrarEquipo(partida, "Azules", azulOso.identidad);
    partida = asegurarEstacion(partida, "e1", "Norte");
    partida = asegurarEstacion(partida, "e2", "Sur");
    partida = asegurarEstacion(partida, "e3", "Este");
    const mano = generarMano(partida, "simultanea", 5000, 42);
    const combos = Object.values(mano.porEstacion);
    expect(combos.some((c) => c.color === "rojo" && c.animal === "lobo")).toBe(true);
    expect(combos.some((c) => c.color === "azul" && c.animal === "oso")).toBe(true);
  });

  it("cambia de estacion y no repite la combinacion anterior", () => {
    let partida = crearPartida(1);
    partida = registrarEquipo(partida, "Rojos", rojoLobo.identidad);
    partida = registrarEquipo(partida, "Azules", azulOso.identidad);
    partida = asegurarEstacion(partida, "e1", "Norte");
    partida = asegurarEstacion(partida, "e2", "Sur");
    partida = asegurarEstacion(partida, "e3", "Este");
    partida = asegurarEstacion(partida, "e4", "Oeste");

    const vistos = { e1: new Set<string>(), e2: new Set<string>(), e3: new Set<string>(), e4: new Set<string>() };
    for (let n = 1; n <= 16; n += 1) {
      partida = { ...partida, rondaNumero: n };
      const tipo = n % 2 === 0 ? "objetivo_unico" : "simultanea";
      const mano = generarMano(partida, tipo, 1000 + n, 100 + n * 17);
      const claves = Object.values(mano.porEstacion).map((combo) => `${combo.color}|${combo.animal}`);
      expect(new Set(claves).size).toBe(4);
      if (partida.mano) {
        for (const id of ["e1", "e2", "e3", "e4"] as const) {
          const antes = partida.mano.porEstacion[id];
          const ahora = mano.porEstacion[id];
          expect(`${ahora.color}|${ahora.animal}`).not.toBe(`${antes.color}|${antes.animal}`);
        }
      }
      for (const id of ["e1", "e2", "e3", "e4"] as const) {
        const combo = mano.porEstacion[id];
        vistos[id].add(`${combo.color}|${combo.animal}`);
      }
      partida = { ...partida, mano };
    }
    for (const id of ["e1", "e2", "e3", "e4"] as const) {
      expect(vistos[id].size).toBeGreaterThan(3);
    }
  });

  it("rota identidades en ciclo", () => {
    const rotados = rotarIdentidades([rojoLobo, azulOso]);
    expect(rotados[0].identidad.color).toBe("azul");
    expect(rotados[1].identidad.color).toBe("rojo");
  });
});

describe("cierre y desempate", () => {
  it("cierra simultanea cuando todos resolvieron", () => {
    let partida = crearPartida(1);
    partida = registrarEquipo(partida, "Rojos", rojoLobo.identidad);
    partida = registrarEquipo(partida, "Azules", azulOso.identidad);
    partida = {
      ...partida,
      fase: "ronda",
      mano: { ...manoSim, t0: 0 },
      equipos: partida.equipos.map((e) => ({ ...e, resueltoEnRonda: true })),
    };
    expect(debeCerrarRonda(partida, 100)).toBe(true);
  });

  it("termina la partida despues de la ronda extra", () => {
    let partida = crearPartida(1);
    partida = registrarEquipo(partida, "Rojos", rojoLobo.identidad);
    partida = registrarEquipo(partida, "Azules", azulOso.identidad);
    partida = {
      ...partida,
      rondaNumero: 9,
      rondaExtra: true,
      config: { ...partida.config, rondas: 9 },
      equipos: partida.equipos.map((e, i) => ({ ...e, puntos: i === 0 ? 5 : 3 })),
    };
    expect(cerrarRonda(partida, 1000).fase).toBe("final");
  });

  it("nueva partida conserva equipos y limpia el marcador", () => {
    let partida = crearPartida(1);
    partida = registrarEquipo(partida, "Rojos", rojoLobo.identidad);
    partida = {
      ...partida,
      fase: "final",
      equipos: partida.equipos.map((e) => ({ ...e, puntos: 8 })),
    };
    const siguiente = nuevaPartida(partida);
    expect(siguiente.fase).toBe("lobby");
    expect(siguiente.equipos[0].puntos).toBe(0);
    expect(siguiente.equipos[0].nombre).toBe("Rojos");
  });

  it("desempata por aciertos si hay mismos puntos", () => {
    const a = { ...rojoLobo, puntos: 6, aciertos: 2, fallos: 0, sumaTiemposAciertoMs: 1000 };
    const b = { ...azulOso, puntos: 6, aciertos: 1, fallos: 0, sumaTiemposAciertoMs: 800 };
    expect(desempatar([a, b]).ganadorIds).toEqual(["rojo"]);
  });
});

describe("resolucion", () => {
  it("ignora toque de equipo congelado", () => {
    let partida = crearPartida(1);
    partida = registrarEquipo(partida, "Rojos", rojoLobo.identidad);
    partida = asegurarEstacion(partida, "e1", "Norte");
    const reclamo: Reclamo = {
      id: "c1",
      rondaId: "r1",
      estacionId: "e1",
      tToque: 1200,
      holdOk: true,
      recibidoEn: 1200,
      estado: "pendiente",
      sonidoEstado: "no_aplica",
      sonidoOido: null,
      sonidoTexto: "",
    };
    partida = {
      ...partida,
      fase: "ronda",
      mano: {
        ...manoSim,
        porEstacion: { e1: { color: "rojo", animal: "lobo", esTrampa: false } },
      },
      reclamos: [reclamo],
      equipos: partida.equipos.map((e) => ({ ...e, congeladoHastaMs: 5000 })),
    };
    const { resolucion } = aplicarResolucion(partida, reclamo, partida.equipos[0].id, true, 2000);
    expect(resolucion.resultado).toBe("congelado");
  });

  it("avisa a las otras estaciones que ya hubo un toque", () => {
    let partida = crearPartida(1);
    partida = registrarEquipo(partida, "Rojos", rojoLobo.identidad);
    partida = asegurarEstacion(partida, "e1", "Norte");
    partida = asegurarEstacion(partida, "e2", "Sur");
    partida = {
      ...partida,
      fase: "arbitraje",
      mano: {
        ...manoSim,
        porEstacion: {
          e1: { color: "rojo", animal: "lobo", esTrampa: false },
          e2: { color: "azul", animal: "oso", esTrampa: false },
        },
      },
      reclamos: [
        {
          id: "c1",
          rondaId: "r1",
          estacionId: "e1",
          tToque: 1200,
          holdOk: true,
          recibidoEn: 1200,
          estado: "pendiente",
          sonidoEstado: "no_aplica",
          sonidoOido: null,
          sonidoTexto: "",
        },
      ],
      estaciones: partida.estaciones.map((e) => ({
        ...e,
        combinacion:
          e.id === "e1"
            ? { color: "rojo", animal: "lobo", esTrampa: false }
            : { color: "azul", animal: "oso", esTrampa: false },
        fase: e.id === "e1" ? "pendiente" : "activa",
      })),
    };
    expect(vistaEstacion(partida, "e2", 1300).avisoToque).toBe("Norte ya se tocó");
    expect(vistaEstacion(partida, "e1", 1300).avisoToque).toBeNull();
  });

  it("en simultanea el segundo acierto suma 3 y el primero 4", () => {
    let partida = crearPartida(1);
    partida = registrarEquipo(partida, "Rojos", rojoLobo.identidad);
    partida = registrarEquipo(partida, "Azules", azulOso.identidad);
    partida = asegurarEstacion(partida, "e1", "Norte");
    partida = asegurarEstacion(partida, "e2", "Sur");
    partida = {
      ...partida,
      fase: "ronda",
      mano: {
        ...manoSim,
        porEstacion: {
          e1: { color: "rojo", animal: "lobo", esTrampa: false },
          e2: { color: "azul", animal: "oso", esTrampa: false },
        },
      },
    };
    const primero: Reclamo = {
      id: "c1",
      rondaId: "r1",
      estacionId: "e1",
      tToque: 1200,
      holdOk: true,
      recibidoEn: 1200,
      estado: "pendiente",
      sonidoEstado: "no_aplica",
      sonidoOido: null,
      sonidoTexto: "",
    };
    const segundo: Reclamo = {
      id: "c2",
      rondaId: "r1",
      estacionId: "e2",
      tToque: 1800,
      holdOk: true,
      recibidoEn: 1800,
      estado: "pendiente",
      sonidoEstado: "no_aplica",
      sonidoOido: null,
      sonidoTexto: "",
    };
    const uno = aplicarResolucion(
      { ...partida, reclamos: [primero] },
      primero,
      partida.equipos[0].id,
      true,
      2000,
    );
    expect(uno.resolucion.puntosDelta).toBe(4);
    expect(debeCerrarRonda(uno.partida, 2000)).toBe(false);
    const dos = aplicarResolucion(
      { ...uno.partida, reclamos: [...uno.partida.reclamos, segundo], fase: "ronda" },
      segundo,
      partida.equipos[1].id,
      true,
      2500,
    );
    expect(dos.resolucion.puntosDelta).toBe(3);
    expect(dos.partida.equipos.map((e) => e.puntos)).toEqual([4, 3]);
  });
});

describe("reconocimiento de sonido", () => {
  it("reconoce onomatopeyas dichas o transcritas", () => {
    expect(reconocerSonido("Miau")).toBe("miau");
    expect(reconocerSonido("dijo croac croac")).toBe("croac");
    expect(reconocerSonido("kikirikí")).toBe("kikiriki");
    expect(reconocerSonido("guau guau")).toBe("guau");
    expect(reconocerSonido("muuuu")).toBe("muu");
  });

  it("no confunde guau con un aullido corto", () => {
    expect(reconocerSonido("guau")).toBe("guau");
    expect(reconocerSonido("hola")).toBeNull();
    expect(reconocerSonido("wow")).toBe("guau");
    expect(reconocerSonido("meow")).toBe("miau");
    expect(reconocerSonido("mi au")).toBe("miau");
    expect(reconocerSonido("mu")).toBe("muu");
    expect(reconocerSonido("mu mu")).toBe("muu");
  });
});
