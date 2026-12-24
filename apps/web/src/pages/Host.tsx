import { useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  ANIMALES,
  COLORES,
  SONIDOS,
  type Combinacion,
  type ConfigPartida,
  type Dificultad,
  type TipoRonda,
  type VistaHost,
} from "@mira/protocol";
import { useSala } from "../useSala";
import { hexColor, nombreAnimal, nombreColor, nombreSonido } from "../nombres";
import { Animal } from "../Animal";
import {
  IconoBandera,
  IconoCopiar,
  IconoEditar,
  IconoEstrella,
  IconoMando,
  IconoOjo,
  IconoPantalla,
  IconoQuitar,
  IconoReloj,
  IconoRotar,
  IconoTrampa,
} from "../Iconos";
import { toqueCoincide } from "../coincide";
import { Conectando } from "./Conectando";
import { PantallaCompleta } from "../PantallaCompleta";
import { Escena } from "../Escena";

const DIFICULTADES: { id: Dificultad; nombre: string; estrellas: number }[] = [
  { id: "ninos", nombre: "Niños", estrellas: 1 },
  { id: "adultos", nombre: "Adultos", estrellas: 2 },
  { id: "abuelos", nombre: "Abuelos", estrellas: 3 },
];

export function AppHost() {
  const { vista, error, enviar, estado } = useSala("host");
  const host = vista?.rol === "host" ? vista : null;
  const [qr, setQr] = useState("");
  const [nombre, setNombre] = useState("");
  const [color, setColor] = useState<string>(COLORES[0].id);
  const [animal, setAnimal] = useState<string>(ANIMALES[0].id);
  const [sonido, setSonido] = useState<string>(SONIDOS[0].id);
  const [equipoId, setEquipoId] = useState("");
  const [sonidoCorrecto, setSonidoCorrecto] = useState(true);
  const [editandoId, setEditandoId] = useState("");
  const [copiado, setCopiado] = useState("");
  const ajusteSonido = useRef(false);

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(texto);
      window.setTimeout(() => setCopiado((actual) => (actual === texto ? "" : actual)), 1600);
    } catch {
      setCopiado("");
    }
  }

  useEffect(() => {
    if (!host) return;
    QRCode.toDataURL(host.urls.unirse, { margin: 1, width: 240 }).then(setQr);
  }, [host?.urls.unirse]);

  const pendiente = useMemo(() => {
    if (!host) return null;
    return host.partida.reclamos
      .filter((r) => r.estado === "pendiente")
      .sort((a, b) => a.tToque - b.tToque)[0] ?? null;
  }, [host]);

  useEffect(() => {
    setEquipoId("");
    setSonidoCorrecto(true);
    ajusteSonido.current = false;
  }, [pendiente?.id, host?.partida.rondaNumero, host?.partida.fase]);

  useEffect(() => {
    ajusteSonido.current = false;
  }, [equipoId]);

  useEffect(() => {
    if (!pendiente || !equipoId || ajusteSonido.current) return;
    if (pendiente.sonidoEstado !== "reconocido" || !pendiente.sonidoOido) return;
    const equipo = host?.partida.equipos.find((e) => e.id === equipoId);
    if (!equipo) return;
    setSonidoCorrecto(pendiente.sonidoOido === equipo.identidad.sonido);
  }, [pendiente, equipoId, host?.partida.equipos]);

  if (!host) {
    return <Conectando titulo="Host / árbitro" error={error} estado={estado} />;
  }

  const { partida } = host;
  const estacionPendiente = pendiente
    ? partida.estaciones.find((e) => e.id === pendiente.estacionId)
    : null;
  const pideSonido = partida.config.dificultad === "adultos";
  const conectadas = partida.estaciones.filter((e) => e.conectada).length;
  const puedeEmpezar = partida.equipos.length >= 2 && conectadas >= 2;
  const estrellas = DIFICULTADES.find((d) => d.id === partida.config.dificultad)?.estrellas ?? 1;

  function configurar(parcial: Partial<ConfigPartida>) {
    enviar({ type: "host.configurar", config: { ...partida.config, ...parcial } });
  }

  return (
    <>
    <Escena />
    <main className="lienzo host">
      <header className="barra-host">
        <div className="barra-titulo">
          <img src="/fiesta/lobo.png" alt="" />
          <h1>Host / árbitro</h1>
          <img src="/fiesta/gallo.png" alt="" />
        </div>
        <div className="barra-acciones">
          <p className="codigo">Sala: {partida.codigo}</p>
          <button
            type="button"
            className="icono"
            aria-label="Copiar código de sala"
            title="Copiar código"
            onClick={() => void copiar(partida.codigo)}
          >
            <IconoCopiar />
          </button>
          <PantallaCompleta enBarra />
        </div>
      </header>

      {error ? <p className="error">{error}</p> : null}
      {copiado ? <p className="aviso copiado">Copiado</p> : null}

      {(partida.fase === "configuracion" || partida.fase === "lobby") && (
        <section className="rejilla-host">
          <article className="carta">
            <h2>
              <IconoMando />
              Ajustes de partida
            </h2>
            <div className="carta-cuerpo">
              <label>
                Modo
                <select
                  value={partida.config.modoRonda}
                  onChange={(e) => configurar({ modoRonda: e.target.value as ConfigPartida["modoRonda"] })}
                >
                  <option value="simultanea">Simultánea</option>
                  <option value="objetivo_unico">Objetivo único</option>
                  <option value="hibrida">Híbrida</option>
                </select>
              </label>
              <label>
                Dificultad
                <span className="campo-dificultad">
                  <select
                    value={partida.config.dificultad}
                    onChange={(e) => {
                      const dificultad = e.target.value as Dificultad;
                      configurar({
                        dificultad,
                        holdActivo: dificultad === "adultos",
                        tiempoRondaMs:
                          dificultad === "ninos" ? 20000 : dificultad === "abuelos" ? 30000 : 15000,
                      });
                    }}
                  >
                    {DIFICULTADES.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nombre}
                      </option>
                    ))}
                  </select>
                  <span className="estrellas" aria-label={`${estrellas} de 3`}>
                    {Array.from({ length: estrellas }, (_, i) => (
                      <IconoEstrella key={i} />
                    ))}
                  </span>
                </span>
              </label>
              <label>
                Rondas
                <span className="paso-rondas">
                  <button
                    type="button"
                    aria-label="Quitar una ronda"
                    disabled={partida.config.rondas <= 1}
                    onClick={() => configurar({ rondas: partida.config.rondas - 1 })}
                  >
                    −
                  </button>
                  <output>{partida.config.rondas}</output>
                  <button
                    type="button"
                    aria-label="Añadir una ronda"
                    disabled={partida.config.rondas >= 21}
                    onClick={() => configurar({ rondas: partida.config.rondas + 1 })}
                  >
                    +
                  </button>
                </span>
              </label>
              <div className="reglas">
                <label className="regla">
                  <input
                    type="checkbox"
                    checked={partida.config.holdActivo}
                    onChange={(e) => configurar({ holdActivo: e.target.checked })}
                  />
                  <span className="pista" aria-hidden="true">
                    <span className="bola" />
                  </span>
                  <IconoReloj />
                  <span>Hold de 1 segundo</span>
                </label>
                <label className="regla">
                  <input
                    type="checkbox"
                    checked={partida.config.trampasActivas}
                    onChange={(e) => configurar({ trampasActivas: e.target.checked })}
                  />
                  <span className="pista" aria-hidden="true">
                    <span className="bola" />
                  </span>
                  <IconoTrampa />
                  <span>Trampas</span>
                </label>
                <label className="regla">
                  <input
                    type="checkbox"
                    checked={partida.config.rotacionActiva}
                    onChange={(e) => configurar({ rotacionActiva: e.target.checked })}
                  />
                  <span className="pista" aria-hidden="true">
                    <span className="bola" />
                  </span>
                  <IconoRotar />
                  <span>Rotar identidades cada 3 rondas</span>
                </label>
              </div>
            </div>
          </article>

          <article className="carta">
            <h2>
              <IconoPantalla />
              Unir pantallas
            </h2>
            <div className="carta-cuerpo unir">
              <div className="marco-qr">
                {qr ? <img className="qr" src={qr} alt="Código QR para unirse" /> : null}
                <p className="escanear">Escanea para unirte</p>
                <p className="url">{host.urls.unirse}</p>
                <button type="button" className="copiar-enlace" onClick={() => void copiar(host.urls.unirse)}>
                  <IconoCopiar />
                  Copiar enlace
                </button>
              </div>
              <h3>Pantallas conectadas ({conectadas})</h3>
              {partida.estaciones.length === 0 ? (
                <div className="vacio-sala">
                  <img className="mascotas" src="/fiesta/mascotas.png" alt="" />
                  <p>Escanea el QR o abre el enlace en cada pantalla.</p>
                </div>
              ) : (
                <ul className="lista estaciones-lobby">
                  {partida.estaciones.map((e) => (
                    <li
                      key={e.id}
                      className={`ficha-estacion ${e.conectada ? "conectada" : "desconectada"}`}
                    >
                      <span
                        className={`foco-estado ${e.conectada ? "vivo" : "dormido"}`}
                        role="img"
                        aria-label={e.conectada ? "conectada" : "desconectada"}
                        title={e.conectada ? "conectada" : "desconectada"}
                      />
                      <input
                        defaultValue={e.etiqueta}
                        aria-label={`Nombre de ${e.etiqueta}`}
                        onBlur={(ev) =>
                          enviar({
                            type: "host.asignar_estacion",
                            estacionId: e.id,
                            etiqueta: ev.target.value,
                          })
                        }
                      />
                      <button
                        type="button"
                        className="icono"
                        aria-label={`Mostrar ${e.etiqueta}`}
                        title="Mostrar"
                        onClick={() => enviar({ type: "host.identificar_estacion", estacionId: e.id })}
                      >
                        <IconoOjo />
                      </button>
                      <button
                        type="button"
                        className="icono peligro"
                        aria-label={`Quitar ${e.etiqueta}`}
                        title="Quitar"
                        onClick={() => enviar({ type: "host.quitar_estacion", estacionId: e.id })}
                      >
                        <IconoQuitar />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </article>

          <article className="carta">
            <h2>
              <IconoBandera />
              Equipos
            </h2>
            <div className="carta-cuerpo">
              <form
                className="alta"
                onSubmit={(ev) => {
                  ev.preventDefault();
                  if (editandoId) {
                    enviar({ type: "host.quitar_equipo", equipoId: editandoId });
                  }
                  enviar({
                    type: "host.registrar_equipo",
                    nombre,
                    identidad: { color, animal, sonido },
                  });
                  setNombre("");
                  setEditandoId("");
                }}
              >
                <label>
                  Nombre del equipo
                  <input
                    placeholder="Nombre del equipo…"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                </label>
                <label>
                  Color
                  <select value={color} onChange={(e) => setColor(e.target.value)}>
                    {COLORES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Animal
                  <select value={animal} onChange={(e) => setAnimal(e.target.value)}>
                    {ANIMALES.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Grito / sonido
                  <select value={sonido} onChange={(e) => setSonido(e.target.value)}>
                    {SONIDOS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="alta-acciones">
                  <button type="submit">{editandoId ? "Guardar equipo" : "+ Añadir equipo"}</button>
                  {editandoId ? (
                    <button
                      type="button"
                      onClick={() => {
                        setEditandoId("");
                        setNombre("");
                      }}
                    >
                      Cancelar
                    </button>
                  ) : null}
                </div>
              </form>
              <ul className="lista">
                {partida.equipos.map((eq) => (
                  <li key={eq.id} className="ficha-equipo">
                    <span className="punto" style={{ background: hexColor(eq.identidad.color) }} />
                    <Animal id={eq.identidad.animal} titulo={nombreAnimal(eq.identidad.animal)} className="mini" />
                    <span className="nombre-equipo">
                      {eq.nombre} · {nombreColor(eq.identidad.color)} · {nombreAnimal(eq.identidad.animal)} · {nombreSonido(eq.identidad.sonido)}
                    </span>
                    <button
                      type="button"
                      className="icono"
                      aria-label={`Editar ${eq.nombre}`}
                      title="Editar"
                      onClick={() => {
                        setEditandoId(eq.id);
                        setNombre(eq.nombre);
                        setColor(eq.identidad.color);
                        setAnimal(eq.identidad.animal);
                        setSonido(eq.identidad.sonido);
                      }}
                    >
                      <IconoEditar />
                    </button>
                    <button
                      type="button"
                      className="icono peligro"
                      aria-label={`Quitar ${eq.nombre}`}
                      title="Quitar"
                      onClick={() => {
                        if (editandoId === eq.id) {
                          setEditandoId("");
                          setNombre("");
                        }
                        enviar({ type: "host.quitar_equipo", equipoId: eq.id });
                      }}
                    >
                      <IconoQuitar />
                    </button>
                  </li>
                ))}
              </ul>
              {partida.equipos.length === 0 ? (
                <div className="vacio-sala">
                  <div className="manada fiesta" aria-hidden="true">
                    <img src="/fiesta/lobo.png" alt="" />
                    <img src="/fiesta/rana.png" alt="" />
                    <img src="/fiesta/gallo.png" alt="" />
                  </div>
                  <p>¡Añade al menos dos equipos para empezar!</p>
                </div>
              ) : null}
              <button
                className="jugar"
                type="button"
                disabled={!puedeEmpezar}
                onClick={() => enviar({ type: "host.iniciar_partida" })}
              >
                <span>¡Jugar!</span>
                <small>
                  {puedeEmpezar
                    ? "Empezar partida"
                    : "Hacen falta 2 equipos y 2 pantallas conectadas"}
                </small>
              </button>
            </div>
          </article>
        </section>
      )}

      {(partida.fase === "ronda" || partida.fase === "arbitraje") && (
        <section className="arbitraje">
          <div className="marcador-mini">
            {partida.equipos.map((eq) => (
              <article key={eq.id}>
                <span className="punto" style={{ background: hexColor(eq.identidad.color) }} />
                <strong>{eq.nombre}</strong>
                <b>{eq.puntos}</b>
                {eq.congeladoHastaMs && eq.congeladoHastaMs > host.ahora ? <em>congelado</em> : null}
              </article>
            ))}
          </div>
          <p>
            Ronda {partida.rondaNumero} · {partida.mano?.tipo === "objetivo_unico" ? "objetivo único" : "simultánea"}
            {host.restanteMs != null ? ` · ${Math.ceil(host.restanteMs / 1000)} s` : ""}
          </p>
          {partida.avisoRotacion ? <p className="aviso">Identidades rotadas</p> : null}
          {partida.mano?.objetivo ? (
            <p className="objetivo-host">
              Objetivo: {nombreColor(partida.mano.objetivo.color)}
              <Animal
                id={partida.mano.objetivo.animal}
                titulo={nombreAnimal(partida.mano.objetivo.animal)}
                className="mini"
              />
            </p>
          ) : null}

          {partida.ultimaResolucion ? (
            <p className="aviso">
              {nombreResolucion(partida, partida.ultimaResolucion)}
            </p>
          ) : null}
          {pendiente && estacionPendiente ? (
            <FichaArbitraje
              estacion={estacionPendiente}
              reclamo={pendiente}
              equipos={partida.equipos}
              dificultad={partida.config.dificultad}
              tipo={partida.mano?.tipo ?? "simultanea"}
              objetivo={partida.mano?.objetivo ?? null}
              pideSonido={pideSonido}
              equipoId={equipoId}
              sonidoCorrecto={sonidoCorrecto}
              onEquipo={setEquipoId}
              onSonido={(ok) => {
                ajusteSonido.current = true;
                setSonidoCorrecto(ok);
              }}
              onConfirmar={(sonido) => {
                enviar({
                  type: "host.resolver_reclamo",
                  reclamoId: pendiente.id,
                  equipoId,
                  sonidoCorrecto: sonido,
                });
                setEquipoId("");
                setSonidoCorrecto(true);
              }}
            />
          ) : (
            <p>
              {partida.reclamos.some((r) => r.estado === "resuelto")
                ? "Esperando el siguiente toque…"
                : "Esperando el primer toque…"}
            </p>
          )}
          <div className="acciones">
            <button type="button" onClick={() => enviar({ type: "host.cerrar_ronda" })}>
              Cerrar ronda
            </button>
            <button type="button" onClick={() => enviar({ type: "host.terminar_partida" })}>
              Terminar partida
            </button>
          </div>
        </section>
      )}

      {partida.fase === "entre_rondas" && (
        <section>
          <h2>Fin de ronda</h2>
          {partida.ultimaResolucion ? (
            <p className="aviso">
              {nombreResolucion(partida, partida.ultimaResolucion)}
            </p>
          ) : null}
          <Marcador vista={host} />
          <div className="acciones">
            <button className="primario" type="button" onClick={() => enviar({ type: "host.siguiente_ronda" })}>
              Siguiente ronda
            </button>
            <button type="button" onClick={() => enviar({ type: "host.terminar_partida" })}>
              Terminar partida
            </button>
          </div>
        </section>
      )}

      {partida.fase === "final" && (
        <section>
          <h2>Final</h2>
          <Marcador vista={host} />
          <p>
            Gana{" "}
            {partida.equipos
              .filter((e) => partida.ganadorIds.includes(e.id))
              .map((e) => e.nombre)
              .join(" y ")}
          </p>
          <button className="primario" type="button" onClick={() => enviar({ type: "host.nueva_partida" })}>
            Nueva partida
          </button>
        </section>
      )}
    </main>
    </>
  );
}

function FichaArbitraje({
  estacion,
  reclamo,
  equipos,
  dificultad,
  tipo,
  objetivo,
  pideSonido,
  equipoId,
  sonidoCorrecto,
  onEquipo,
  onSonido,
  onConfirmar,
}: {
  estacion: VistaHost["partida"]["estaciones"][number];
  reclamo: VistaHost["partida"]["reclamos"][number];
  equipos: VistaHost["partida"]["equipos"];
  dificultad: VistaHost["partida"]["config"]["dificultad"];
  tipo: TipoRonda;
  objetivo: Combinacion | null;
  pideSonido: boolean;
  equipoId: string;
  sonidoCorrecto: boolean;
  onEquipo: (id: string) => void;
  onSonido: (ok: boolean) => void;
  onConfirmar: (sonido?: boolean) => void;
}) {
  const equipo = equipos.find((e) => e.id === equipoId) ?? null;
  const combo = estacion.combinacion;
  const valido = equipo ? toqueCoincide(equipo, combo, dificultad, tipo, objetivo) : false;
  const motivo = motivoInvalido(equipo, combo, dificultad, tipo, objetivo);
  const escuchando = pideSonido && reclamo.sonidoEstado === "escuchando";
  const oido = reclamo.sonidoOido ? nombreSonido(reclamo.sonidoOido) : null;
  const esperado = equipo ? nombreSonido(equipo.identidad.sonido) : "";

  return (
    <div className="ficha">
      <h2>Primer toque</h2>
      <div className="toque">
        <span
          className="sello"
          style={{ background: hexColor(combo?.color ?? "") }}
        >
          {combo && dificultad !== "abuelos" ? (
            <Animal id={combo.animal} titulo={nombreAnimal(combo.animal)} />
          ) : null}
        </span>
        <p>
          {estacion.etiqueta}: {nombreColor(combo?.color ?? "")}
          {combo?.esTrampa ? " · trampa" : ""}
        </p>
      </div>
      <p>¿Qué equipo tocó primero?</p>
      <div className="equipos-botones">
        {equipos.map((eq) => (
          <button
            key={eq.id}
            type="button"
            className={equipoId === eq.id ? "elegido" : ""}
            onClick={() => onEquipo(eq.id)}
          >
            <span className="punto" style={{ background: hexColor(eq.identidad.color) }} />
            {eq.nombre} · {nombreColor(eq.identidad.color)}
            {dificultad !== "abuelos" ? (
              <Animal id={eq.identidad.animal} titulo={nombreAnimal(eq.identidad.animal)} className="mini" />
            ) : null}
          </button>
        ))}
      </div>
      {motivo ? <p className="invalido">{motivo}</p> : null}
      {equipo && valido && !pideSonido ? <p className="ok">La combinación coincide. Confirma la calificación.</p> : null}
      {equipo && valido && pideSonido ? (
        <div className="sonido">
          {escuchando ? <p>La estación está escuchando el sonido…</p> : null}
          {reclamo.sonidoEstado === "reconocido" && oido ? (
            <p className={sonidoCorrecto ? "ok" : "invalido"}>
              {sonidoCorrecto
                ? `La estación oyó ${oido}. Coincide con ${esperado}.`
                : `La estación oyó ${oido}. ${equipo.nombre} debía decir ${esperado}.`}
            </p>
          ) : null}
          {reclamo.sonidoEstado === "no_reconocido" ? (
            <p>
              {reclamo.sonidoTexto
                ? `La estación oyó “${reclamo.sonidoTexto}” y no lo reconoció. ${equipo.nombre} debía decir ${esperado}.`
                : `La estación no entendió el sonido. ${equipo.nombre} debía decir ${esperado}.`}
            </p>
          ) : null}
          {reclamo.sonidoEstado === "sin_microfono" ? (
            <p>La estación no pudo usar el micrófono. Valida el sonido tú.</p>
          ) : null}
          {reclamo.sonidoEstado === "sin_reconocimiento" ? (
            <p>Este navegador no reconoce el sonido. Valídalo tú.</p>
          ) : null}
          <button type="button" className={sonidoCorrecto ? "elegido" : ""} onClick={() => onSonido(true)}>
            Sonido correcto
          </button>
          <button type="button" className={!sonidoCorrecto ? "elegido" : ""} onClick={() => onSonido(false)}>
            Sonido incorrecto
          </button>
        </div>
      ) : null}
      <button
        className="primario"
        type="button"
        disabled={!equipoId || (Boolean(equipo && valido) && escuchando)}
        onClick={() => onConfirmar(valido && pideSonido ? sonidoCorrecto : valido ? true : false)}
      >
        {motivo ? "Registrar inválido" : escuchando && valido ? "Escuchando el sonido…" : "Confirmar calificación"}
      </button>
    </div>
  );
}

function motivoInvalido(
  equipo: VistaHost["partida"]["equipos"][number] | null,
  combo: Combinacion | null,
  dificultad: Dificultad,
  tipo: TipoRonda,
  objetivo: Combinacion | null,
) {
  if (!equipo) return null;
  if (!combo) return "Inválido: esta pantalla no tiene combinación.";
  if (combo.esTrampa) return "Inválido: esta pantalla es una trampa.";
  if (toqueCoincide(equipo, combo, dificultad, tipo, objetivo)) return null;
  if (equipo.identidad.color !== combo.color) {
    return `Inválido: ${equipo.nombre} es ${nombreColor(equipo.identidad.color)} y tocó una pantalla ${nombreColor(combo.color)}.`;
  }
  if (dificultad !== "abuelos" && equipo.identidad.animal !== combo.animal) {
    return `Inválido: el animal de ${equipo.nombre} no coincide con esta pantalla.`;
  }
  return `Inválido: esta pantalla no es el objetivo de la ronda.`;
}

function nombreResolucion(
  partida: VistaHost["partida"],
  resolucion: NonNullable<VistaHost["partida"]["ultimaResolucion"]>,
) {
  const equipo = partida.equipos.find((e) => e.id === resolucion.equipoId);
  const nombre = equipo?.nombre ?? "Equipo";
  const delta =
    resolucion.puntosDelta > 0 ? `+${resolucion.puntosDelta}` : `${resolucion.puntosDelta}`;
  if (resolucion.resultado === "acierto") return `${nombre} ${delta} pts`;
  if (resolucion.resultado === "sonido") return `${nombre} 0 pts: sonido incorrecto`;
  if (resolucion.resultado === "trampa") return `${nombre} ${delta} pts: trampa`;
  if (resolucion.resultado === "congelado") return `${nombre} ya estaba fuera de esta ronda`;
  return `${nombre} ${delta} pts`;
}

function Marcador({ vista }: { vista: VistaHost }) {
  return (
    <ol className="ranking">
      {[...vista.partida.equipos]
        .sort((a, b) => b.puntos - a.puntos)
        .map((eq) => (
          <li key={eq.id}>
            {eq.nombre} · {eq.puntos} pts
          </li>
        ))}
    </ol>
  );
}
