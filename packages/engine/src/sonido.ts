import { SONIDOS } from "@mira/protocol";

const ALIAS: Record<string, string[]> = {
  auuu: ["auuu", "auu", "aullido", "aulla", "aullar", "awoo", "howl"],
  grrr: ["grrr", "grr", "grune", "grunido"],
  croac: ["croac", "croak", "croa", "croack"],
  kikiriki: ["kikiriki", "quiquiriqui", "kikiriqui", "kiki riki", "qui qui ri qui"],
  miau: ["miau", "meow", "miaw", "miao", "miauu", "mi au"],
  cuac: ["cuac", "cuack", "quack", "cua cua"],
  guau: ["guau", "guaw", "woof", "guauguau", "wow"],
  pio: ["pio", "piopio", "pio pio"],
  muu: ["muu", "muuu", "moo", "mu mu"],
  bee: ["bee", "beee", "baa", "be be"],
  oink: ["oink", "oinc"],
  sss: ["sss", "ssss", "siseo", "shhh", "shh"],
};

const PALABRA: Record<string, string> = {
  mu: "muu",
  be: "bee",
  ve: "bee",
  guau: "guau",
  wow: "guau",
  miau: "miau",
  meow: "miau",
};

export function normalizarSonido(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z\s]/g, " ")
    .replace(/(.)\1{2,}/g, "$1$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function reconocerSonido(texto: string): string | null {
  const limpio = normalizarSonido(texto);
  if (!limpio) return null;
  const tokens = limpio.split(" ");
  const junto = tokens.join("");
  let mejorId: string | null = null;
  let mejorLargo = 0;

  function tomar(id: string, largo: number) {
    if (largo > mejorLargo) {
      mejorId = id;
      mejorLargo = largo;
    }
  }

  for (const token of tokens) {
    const corto = PALABRA[token];
    if (corto) tomar(corto, token.length);
  }

  for (const sonido of SONIDOS) {
    const alias = ALIAS[sonido.id] ?? [sonido.id];
    for (const candidato of alias) {
      const clave = normalizarSonido(candidato).replace(/\s/g, "");
      if (clave.length < 3) continue;
      if (junto.includes(clave) || tokens.includes(clave)) {
        tomar(sonido.id, clave.length);
      }
    }
  }
  return mejorId;
}

export function sonidoCoincide(sonidoOido: string | null, sonidoEquipo: string) {
  return Boolean(sonidoOido) && sonidoOido === sonidoEquipo;
}
