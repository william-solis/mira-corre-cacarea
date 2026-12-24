import { useEffect, useRef, useState } from "react";
import { useSala } from "../useSala";
import { hexColor, nombreAnimal, nombreColor, nombreSonido } from "../nombres";
import { Animal } from "../Animal";
import { olvidarToken } from "../token";
import { escucharSonido } from "../escuchar";
import { Conectando } from "./Conectando";
import { PantallaCompleta } from "../PantallaCompleta";
import { Escena } from "../Escena";

export function AppEstacion() {
  const { vista, enviar, ahora, error, estado } = useSala("estacion");
  const estacion = vista?.rol === "estacion" ? vista : null;
  const esperando =
    !estacion ||
    estacion.fasePartida === "lobby" ||
    estacion.fasePartida === "configuracion" ||
    estacion.fasePartida === "entre_rondas" ||
    estacion.fasePartida === "final" ||
    !estacion.combinacion;
  const holdTimer = useRef<number | null>(null);
  const tToque = useRef(0);
  const escucha = useRef<{ cancelar: () => void } | null>(null);
  const [progreso, setProgreso] = useState(0);
  const [oyendo, setOyendo] = useState(false);
  const [textoOido, setTextoOido] = useState("");

  useEffect(() => {
    const pedir = async () => {
      try {
        await navigator.wakeLock?.request("screen");
      } catch {
        /* el navegador puede negarlo */
      }
    };
    void pedir();
  }, []);

  useEffect(() => {
    if (estacion?.avisoToque || estacion?.fasePartida === "entre_rondas" || estacion?.fasePartida === "final") {
      escucha.current?.cancelar();
      escucha.current = null;
      setOyendo(false);
      setTextoOido("");
    }
  }, [estacion?.avisoToque, estacion?.fasePartida]);

  useEffect(() => {
    if (!estacion?.feedback) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const suave = estacion.dificultad === "abuelos";
    osc.frequency.value = estacion.feedback === "acierto" ? 660 : 180;
    gain.gain.value = suave ? 0.04 : 0.08;
    osc.start();
    osc.stop(ctx.currentTime + 0.18);
  }, [estacion?.feedback, estacion?.dificultad]);

  if (!estacion) {
    return <Conectando titulo="Estación" error={error} estado={estado} />;
  }

  if (estacion.retirada) {
    return (
      <>
      <Escena />
      <main className="lienzo inicio">
        <PantallaCompleta />
        <div className="espera-carta">
          <Animal id="oveja" titulo="Oveja" />
          <h1>{estacion.etiqueta}</h1>
          <p>El host quitó esta pantalla de la sala.</p>
          <button
            className="primario"
            type="button"
            onClick={() => {
              olvidarToken("estacion");
              location.reload();
            }}
          >
            Volver a unirme
          </button>
        </div>
      </main>
      </>
    );
  }

  const color = estacion.combinacion?.color;
  const fondo = color ? hexColor(color) : "#5eb6e0";
  const grande = estacion.dificultad === "abuelos";
  const puedeTocar =
    Boolean(estacion.rondaId) &&
    estacion.fase === "activa" &&
    !estacion.avisoToque &&
    (estacion.fasePartida === "ronda" || estacion.fasePartida === "arbitraje");

  function enviarReclamo(holdOk: boolean) {
    if (!estacion?.rondaId) return;
    enviar({
      type: "estacion.reclamo",
      rondaId: estacion.rondaId,
      tToque: tToque.current,
      holdOk,
    });
  }

  function empezarEscucha() {
    if (!estacion?.pideSonido || !estacion.rondaId) return;
    escucha.current?.cancelar();
    const sesion = escucharSonido();
    escucha.current = sesion;
    setOyendo(true);
    setTextoOido("");
    const rondaId = estacion.rondaId;
    void sesion.promesa.then((resultado) => {
      if (escucha.current !== sesion) return;
      escucha.current = null;
      setOyendo(false);
      setTextoOido(resultado.texto);
      enviar({
        type: "estacion.sonido",
        rondaId,
        estado: resultado.estado,
        texto: resultado.texto,
      });
    });
  }

  function onDown() {
    if (!puedeTocar || !estacion) return;
    tToque.current = ahora();
    empezarEscucha();
    if (!estacion.holdActivo) {
      enviarReclamo(true);
      return;
    }
    const inicio = Date.now();
    setProgreso(0);
    holdTimer.current = window.setInterval(() => {
      const p = Math.min(1, (Date.now() - inicio) / 1000);
      setProgreso(p);
      if (p >= 1 && holdTimer.current) {
        window.clearInterval(holdTimer.current);
        holdTimer.current = null;
        enviarReclamo(true);
      }
    }, 40);
  }

  function onUp() {
    if (holdTimer.current) {
      window.clearInterval(holdTimer.current);
      holdTimer.current = null;
      setProgreso(0);
      escucha.current?.cancelar();
      escucha.current = null;
      setOyendo(false);
    }
  }

  return (
    <>
      {esperando ? <Escena /> : null}
      <PantallaCompleta />
      <main
        className={`estacion ${estacion.fase} ${estacion.feedback ?? ""} ${grande ? "grande" : ""} ${
          estacion.combinacion?.esTrampa ? "trampa" : ""
        } ${estacion.identificando ? "identificando" : ""} ${esperando ? "espera" : ""} ${
          oyendo || estacion.sonidoEstado === "escuchando" ? "oyendo" : ""
        }`}
        style={esperando ? undefined : { background: fondo }}
        role="button"
        tabIndex={0}
        aria-label={`Tocar ${estacion.etiqueta}`}
        onPointerDown={onDown}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {estacion.identificando ? (
          <div className="sello-identidad">
            <Animal id="gallo" titulo="Gallo" />
            <p>Esta pantalla es</p>
            <strong>{estacion.etiqueta}</strong>
          </div>
        ) : null}
        {error ? <p className="estado">{error}</p> : null}
        {estacion.pideSonido && !window.isSecureContext ? (
          <p className="estado">
            El micrófono necesita https. Abre {location.hostname}:5443
          </p>
        ) : null}
        {estacion.cuentaAtras ? <p className="cuenta">{estacion.cuentaAtras}</p> : null}
        {esperando ? (
          <div className="espera-carta">
            <p className="etiqueta">{estacion.etiqueta}</p>
            {estacion.fasePartida === "lobby" || estacion.fasePartida === "configuracion" ? (
              <div className="manada" aria-hidden="true">
                <Animal id="lobo" titulo="" />
                <Animal id="rana" titulo="" />
                <Animal id="gallo" titulo="" />
                <Animal id="cerdo" titulo="" />
              </div>
            ) : null}
            <h1>
              {estacion.fasePartida === "final"
                ? "Fin de partida"
                : estacion.fasePartida === "entre_rondas"
                  ? "Siguiente ronda"
                  : estacion.fasePartida === "ronda" || estacion.fasePartida === "arbitraje"
                    ? "Entras en la siguiente ronda"
                    : estacion.etiqueta}
            </h1>
            {estacion.fasePartida === "lobby" || estacion.fasePartida === "configuracion" ? (
              <p className="bajada">
                {estacion.pideSonido
                  ? "Al tocar, di tu sonido cerca de esta pantalla"
                  : "Esperando al host"}
              </p>
            ) : null}
          </div>
        ) : (
          <>
            <p className="etiqueta">{estacion.etiqueta}</p>
            {grande ? (
              <h1>{nombreColor(color ?? "")}</h1>
            ) : (
              <>
                <p className="color-nombre">{nombreColor(color ?? "")}</p>
                <Animal
                  id={estacion.combinacion?.animal ?? "pato"}
                  titulo={nombreAnimal(estacion.combinacion?.animal ?? "")}
                />
              </>
            )}
          </>
        )}
        {estacion.avisoToque ? <p className="aviso-toque">{estacion.avisoToque}</p> : null}
        {estacion.holdActivo && progreso > 0 ? (
          <div className="hold">
            <span style={{ width: `${progreso * 100}%` }} />
          </div>
        ) : null}
        {oyendo || estacion.sonidoEstado === "escuchando" ? (
          <p className="estado escucha">¡Haz tu sonido!</p>
        ) : null}
        {estacion.sonidoEstado === "reconocido" && estacion.sonidoOido ? (
          <p className="estado">Oí: {nombreSonido(estacion.sonidoOido)}</p>
        ) : null}
        {estacion.sonidoEstado === "no_reconocido" ? (
          <p className="estado">
            {textoOido ? `Oí “${textoOido}”, no reconocí el sonido` : "No entendí el sonido"}
          </p>
        ) : null}
        {estacion.sonidoEstado === "sin_microfono" ? (
          <p className="estado">Permite el micrófono en esta pantalla</p>
        ) : null}
        {estacion.sonidoEstado === "sin_reconocimiento" ? (
          <p className="estado">Este navegador no reconoce el sonido</p>
        ) : null}
        {estacion.fase === "pendiente" && !oyendo && estacion.sonidoEstado !== "escuchando" ? (
          <p className="estado">Reclamado. Espera al árbitro.</p>
        ) : null}
        {estacion.feedback === "acierto" ? <p className="estado">Acierto</p> : null}
        {estacion.feedback && estacion.feedback !== "acierto" ? <p className="estado">Fallo</p> : null}
      </main>
    </>
  );
}
