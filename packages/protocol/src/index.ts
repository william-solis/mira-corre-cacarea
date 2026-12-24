export type ModoRonda = "simultanea" | "objetivo_unico" | "hibrida";
export type TipoRonda = "simultanea" | "objetivo_unico";
export type Dificultad = "ninos" | "adultos" | "abuelos";
export type FasePartida =
  | "configuracion"
  | "lobby"
  | "ronda"
  | "arbitraje"
  | "entre_rondas"
  | "final";
export type FaseEstacion =
  | "idle"
  | "cuenta_atras"
  | "activa"
  | "hold"
  | "pendiente"
  | "feedback";
export type RolCliente = "host" | "estacion" | "espectador";
export type ResultadoReclamo =
  | "acierto"
  | "fallo"
  | "trampa"
  | "sonido"
  | "congelado"
  | "ignorado";
export type EstadoSonido =
  | "no_aplica"
  | "escuchando"
  | "reconocido"
  | "no_reconocido"
  | "sin_microfono"
  | "sin_reconocimiento";

export interface ConfigPartida {
  modoRonda: ModoRonda;
  dificultad: Dificultad;
  rondas: number;
  holdActivo: boolean;
  trampasActivas: boolean;
  rotacionActiva: boolean;
  tiempoRondaMs: number;
  patronHibrido: TipoRonda[];
}

export interface Identidad {
  color: string;
  animal: string;
  sonido: string;
}

export interface Equipo {
  id: string;
  nombre: string;
  identidad: Identidad;
  puntos: number;
  aciertos: number;
  fallos: number;
  sumaTiemposAciertoMs: number;
  congeladoHastaMs: number | null;
  resueltoEnRonda: boolean;
}

export interface Combinacion {
  color: string;
  animal: string;
  esTrampa: boolean;
}

export interface Estacion {
  id: string;
  etiqueta: string;
  conectada: boolean;
  fase: FaseEstacion;
  combinacion: Combinacion | null;
}

export interface Mano {
  rondaId: string;
  numero: number;
  tipo: TipoRonda;
  t0: number;
  objetivo: Combinacion | null;
  porEstacion: Record<string, Combinacion>;
}

export interface Reclamo {
  id: string;
  rondaId: string;
  estacionId: string;
  tToque: number;
  holdOk: boolean;
  recibidoEn: number;
  estado: "pendiente" | "resuelto" | "descartado";
  sonidoEstado: EstadoSonido;
  sonidoOido: string | null;
  sonidoTexto: string;
}

export interface Resolucion {
  reclamoId: string;
  equipoId: string;
  resultado: ResultadoReclamo;
  puntosDelta: number;
  freezeMs: number;
  acierto: boolean;
}

export interface Partida {
  id: string;
  codigo: string;
  fase: FasePartida;
  config: ConfigPartida;
  equipos: Equipo[];
  estaciones: Estacion[];
  mano: Mano | null;
  reclamos: Reclamo[];
  rondaNumero: number;
  rondaExtra: boolean;
  avisoRotacion: boolean;
  ganadorIds: string[];
  cierraEnMs: number | null;
  huboAciertoEnRonda: boolean;
  ultimaResolucion: Resolucion | null;
}

export interface VistaEstacion {
  rol: "estacion";
  fasePartida: FasePartida;
  fase: FaseEstacion;
  etiqueta: string;
  combinacion: Combinacion | null;
  dificultad: Dificultad;
  holdActivo: boolean;
  rondaId: string | null;
  t0: number | null;
  tiempoRondaMs: number;
  ahora: number;
  feedback: ResultadoReclamo | null;
  cuentaAtras: number | null;
  avisoToque: string | null;
  identificando: boolean;
  retirada: boolean;
  pideSonido: boolean;
  sonidoEstado: EstadoSonido | null;
  sonidoOido: string | null;
}

export interface VistaEspectador {
  rol: "espectador";
  fase: FasePartida;
  codigo: string;
  config: ConfigPartida;
  equipos: Equipo[];
  estaciones: Estacion[];
  mano: Mano | null;
  rondaNumero: number;
  avisoRotacion: boolean;
  ganadorIds: string[];
  ahora: number;
  restanteMs: number | null;
  ultimaResolucion: Resolucion | null;
}

export interface VistaHost {
  rol: "host";
  partida: Partida;
  urls: { unirse: string; estacion: string; espectador: string };
  ahora: number;
  restanteMs: number | null;
}

export type VistaCliente = VistaEstacion | VistaEspectador | VistaHost;

export type MensajeCliente =
  | { type: "cliente.hola"; rol: RolCliente; token: string; etiqueta?: string }
  | { type: "host.configurar"; config: ConfigPartida }
  | { type: "host.registrar_equipo"; nombre: string; identidad: Identidad }
  | { type: "host.quitar_equipo"; equipoId: string }
  | { type: "host.asignar_estacion"; estacionId: string; etiqueta: string }
  | { type: "host.quitar_estacion"; estacionId: string }
  | { type: "host.identificar_estacion"; estacionId: string }
  | { type: "host.iniciar_partida" }
  | { type: "host.iniciar_ronda" }
  | { type: "estacion.reclamo"; rondaId: string; tToque: number; holdOk: boolean }
  | {
      type: "estacion.sonido";
      rondaId: string;
      estado: Exclude<EstadoSonido, "no_aplica" | "escuchando">;
      texto: string;
    }
  | {
      type: "host.resolver_reclamo";
      reclamoId: string;
      equipoId: string;
      sonidoCorrecto?: boolean;
    }
  | { type: "host.cerrar_ronda" }
  | { type: "host.siguiente_ronda" }
  | { type: "host.terminar_partida" }
  | { type: "host.nueva_partida" }
  | { type: "cliente.ping"; tCliente: number };

export type MensajeServidor =
  | { type: "sala.estado"; vista: VistaCliente }
  | { type: "host.asignar_estacion"; estacionId: string; etiqueta: string }
  | { type: "servidor.pong"; tCliente: number; tServidor: number }
  | { type: "servidor.error"; mensaje: string };

export const COLORES = [
  { id: "rojo", nombre: "Rojo", hex: "#E23B2F" },
  { id: "azul", nombre: "Azul", hex: "#2F6FED" },
  { id: "verde", nombre: "Verde", hex: "#1F9D55" },
  { id: "amarillo", nombre: "Amarillo", hex: "#E0B000" },
  { id: "naranja", nombre: "Naranja", hex: "#E36B12" },
  { id: "violeta", nombre: "Violeta", hex: "#7A3FF2" },
] as const;

export const ANIMALES = [
  { id: "lobo", nombre: "Lobo" },
  { id: "oso", nombre: "Oso" },
  { id: "rana", nombre: "Rana" },
  { id: "gallo", nombre: "Gallo" },
  { id: "gato", nombre: "Gato" },
  { id: "pato", nombre: "Pato" },
  { id: "perro", nombre: "Perro" },
  { id: "pollito", nombre: "Pollito" },
  { id: "vaca", nombre: "Vaca" },
  { id: "oveja", nombre: "Oveja" },
  { id: "cerdo", nombre: "Cerdo" },
  { id: "serpiente", nombre: "Serpiente" },
] as const;

export const SONIDOS = [
  { id: "auuu", nombre: "Auuu" },
  { id: "grrr", nombre: "Grrr" },
  { id: "croac", nombre: "Croac" },
  { id: "kikiriki", nombre: "Kikirikí" },
  { id: "miau", nombre: "Miau" },
  { id: "cuac", nombre: "Cuac" },
  { id: "guau", nombre: "Guau" },
  { id: "pio", nombre: "Pío" },
  { id: "muu", nombre: "Muu" },
  { id: "bee", nombre: "Bee" },
  { id: "oink", nombre: "Oink" },
  { id: "sss", nombre: "Sss" },
] as const;
