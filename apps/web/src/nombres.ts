import { ANIMALES, COLORES, SONIDOS } from "@mira/protocol";

export function nombreColor(id: string) {
  return COLORES.find((c) => c.id === id)?.nombre ?? id;
}

export function hexColor(id: string) {
  return COLORES.find((c) => c.id === id)?.hex ?? "#444";
}

export function nombreAnimal(id: string) {
  return ANIMALES.find((a) => a.id === id)?.nombre ?? id;
}

export function nombreSonido(id: string) {
  return SONIDOS.find((s) => s.id === id)?.nombre ?? id;
}
