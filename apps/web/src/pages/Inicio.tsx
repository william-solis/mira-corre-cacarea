import { Link } from "react-router-dom";
import { Animal } from "../Animal";
import { PantallaCompleta } from "../PantallaCompleta";

export function AppInicio() {
  return (
    <main className="lienzo inicio">
      <PantallaCompleta />
      <div className="manada" aria-hidden="true">
        <Animal id="lobo" titulo="" />
        <Animal id="rana" titulo="" />
        <Animal id="gallo" titulo="" />
        <Animal id="cerdo" titulo="" />
      </div>
      <h1>Mira, corre y cacarea</h1>
      <p className="bajada">Elige qué pantalla es este aparato.</p>
      <div className="roles">
        <Link className="rol rol-host" to="/host">
          <Animal id="oso" titulo="" className="mini" />
          Host / árbitro
        </Link>
        <Link className="rol rol-estacion" to="/estacion">
          <Animal id="perro" titulo="" className="mini" />
          Estación
        </Link>
        <Link className="rol rol-espectador" to="/espectador">
          <Animal id="pato" titulo="" className="mini" />
          Espectador
        </Link>
      </div>
    </main>
  );
}
