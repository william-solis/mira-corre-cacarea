import { Link } from "react-router-dom";
import { Animal } from "../Animal";
import { PantallaCompleta } from "../PantallaCompleta";
import { Escena } from "../Escena";

export function AppInicio() {
  return (
    <>
    <Escena />
    <main className="lienzo inicio">
      <PantallaCompleta />
      <div className="manada fiesta" aria-hidden="true">
        <img src="/fiesta/lobo.png" alt="" />
        <img src="/fiesta/rana.png" alt="" />
        <img src="/fiesta/gallo.png" alt="" />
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
    </>
  );
}
