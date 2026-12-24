import { useSala } from "../useSala";
import { hexColor, nombreAnimal, nombreColor, nombreSonido } from "../nombres";
import { Animal } from "../Animal";
import { Conectando } from "./Conectando";
import { PantallaCompleta } from "../PantallaCompleta";
import { Escena } from "../Escena";

const ANIMALES_LOBBY = ["lobo", "oso", "rana", "gallo", "gato", "pato", "perro", "pollito"];

export function AppEspectador() {
  const { vista, error, estado } = useSala("espectador");
  const sala = vista?.rol === "espectador" ? vista : null;

  if (!sala) {
    return <Conectando titulo="Espectador" error={error} estado={estado} />;
  }

  return (
    <>
    <Escena />
    <main className="lienzo espectador">
      <header className="barra">
        <div>
          <h1>Marcador</h1>
        </div>
        <p>
          Ronda {sala.rondaNumero || "—"}
          {sala.restanteMs != null ? ` · ${Math.ceil(sala.restanteMs / 1000)} s` : ""}
        </p>
      </header>
      <PantallaCompleta />
      {sala.avisoRotacion ? <p className="aviso">Identidades rotadas</p> : null}
      {sala.ultimaResolucion ? (
        <p className="aviso">
          {sala.equipos.find((e) => e.id === sala.ultimaResolucion?.equipoId)?.nombre ?? "Equipo"}{" "}
          {sala.ultimaResolucion.puntosDelta > 0
            ? `+${sala.ultimaResolucion.puntosDelta}`
            : sala.ultimaResolucion.puntosDelta}{" "}
          pts
        </p>
      ) : null}
      {sala.mano?.objetivo ? (
        <p className="objetivo">
          Objetivo: {nombreColor(sala.mano.objetivo.color)}
          <Animal
            id={sala.mano.objetivo.animal}
            titulo={nombreAnimal(sala.mano.objetivo.animal)}
            className="mini"
          />
        </p>
      ) : null}
      {sala.equipos.length === 0 ? (
        <section className="marcador-vacio">
          <div className="manada" aria-hidden="true">
            <Animal id="lobo" titulo="" />
            <Animal id="rana" titulo="" />
            <Animal id="gallo" titulo="" />
            <Animal id="cerdo" titulo="" />
          </div>
          <p>El host todavía está armando los equipos.</p>
        </section>
      ) : (
        <section className="marcador-tv">
          {[...sala.equipos]
            .sort((a, b) => b.puntos - a.puntos)
            .map((eq) => (
              <article key={eq.id} style={{ borderColor: hexColor(eq.identidad.color) }}>
                <h2>{eq.nombre}</h2>
                <p className="pts">{eq.puntos}</p>
                <p className="identidad-tv">
                  {nombreColor(eq.identidad.color)}
                  <Animal id={eq.identidad.animal} titulo={nombreAnimal(eq.identidad.animal)} className="mini" />
                  {nombreSonido(eq.identidad.sonido)}
                </p>
              </article>
            ))}
        </section>
      )}
      <section className="estaciones-tv">
        {sala.estaciones.filter((e) => e.conectada || e.combinacion).map((e, i) => (
          <article
            key={e.id}
            className={e.combinacion ? undefined : "espera-tv"}
            style={e.combinacion ? { background: hexColor(e.combinacion.color) } : undefined}
          >
            <p>{e.etiqueta}</p>
            {e.combinacion ? (
              <>
                <strong>{nombreColor(e.combinacion.color)}</strong>
                <Animal id={e.combinacion.animal} titulo={nombreAnimal(e.combinacion.animal)} />
              </>
            ) : (
              <>
                <Animal id={ANIMALES_LOBBY[i % ANIMALES_LOBBY.length]} titulo="" />
                <strong>En la sala</strong>
              </>
            )}
          </article>
        ))}
      </section>
      {sala.fase === "final" ? (
        <p className="aviso">
          Gana{" "}
          {sala.equipos
            .filter((e) => sala.ganadorIds.includes(e.id))
            .map((e) => e.nombre)
            .join(" y ")}
        </p>
      ) : null}
    </main>
    </>
  );
}
