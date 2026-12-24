import type { Combinacion, Dificultad, Equipo, TipoRonda } from "@mira/protocol";

export function toqueCoincide(
  equipo: Equipo,
  combinacion: Combinacion | null,
  dificultad: Dificultad,
  tipo: TipoRonda,
  objetivo: Combinacion | null,
) {
  if (!combinacion || combinacion.esTrampa) return false;
  if (tipo === "objetivo_unico" && objetivo) {
    if (dificultad === "abuelos") {
      if (combinacion.color !== objetivo.color) return false;
    } else if (combinacion.color !== objetivo.color || combinacion.animal !== objetivo.animal) {
      return false;
    }
  }
  if (dificultad === "abuelos") return equipo.identidad.color === combinacion.color;
  return equipo.identidad.color === combinacion.color && equipo.identidad.animal === combinacion.animal;
}
