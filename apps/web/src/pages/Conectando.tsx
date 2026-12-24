import { Animal } from "../Animal";
import { PantallaCompleta } from "../PantallaCompleta";

export function Conectando({
  titulo,
  error,
  estado,
}: {
  titulo: string;
  error: string | null;
  estado: "conectando" | "lista" | "reintentando";
}) {
  return (
    <main className="lienzo inicio">
      <PantallaCompleta />
      <Animal id="pollito" titulo="Pollito" />
      <h1>{titulo}</h1>
      <p>{estado === "reintentando" ? "Reintentando conexión…" : "Conectando…"}</p>
      {error ? <p className="error">{error}</p> : null}
      <p className="url">{location.host}</p>
    </main>
  );
}
