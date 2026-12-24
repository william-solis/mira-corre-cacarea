import { reconocerSonido } from "@mira/engine";

type EstadoEscucha = "reconocido" | "no_reconocido" | "sin_microfono" | "sin_reconocimiento";

export type ResultadoEscucha = {
  estado: EstadoEscucha;
  sonidoId: string | null;
  texto: string;
};

type Alternativa = { transcript: string };
type ResultadoVoz = ArrayLike<Alternativa> & { isFinal?: boolean; length: number };

type Reconocimiento = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: { results: ArrayLike<ResultadoVoz> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function constructorReconocimiento() {
  const w = window as Window & {
    SpeechRecognition?: new () => Reconocimiento;
    webkitSpeechRecognition?: new () => Reconocimiento;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function idiomaReconocimiento() {
  const lang = navigator.language || "es-ES";
  return lang.toLowerCase().startsWith("es") ? lang : "es-ES";
}

function textosDe(results: ArrayLike<ResultadoVoz>) {
  const textos: string[] = [];
  for (let i = 0; i < results.length; i++) {
    const resultado = results[i];
    if (!resultado) continue;
    const total = resultado.length || 1;
    for (let j = 0; j < total; j++) {
      const transcript = resultado[j]?.transcript?.trim();
      if (transcript) textos.push(transcript);
    }
  }
  return textos;
}

function elegirSonido(textos: string[]) {
  for (const texto of textos) {
    const sonidoId = reconocerSonido(texto);
    if (sonidoId) return { sonidoId, texto };
  }
  const junto = textos.join(" ");
  const sonidoId = reconocerSonido(junto);
  return { sonidoId, texto: junto };
}

export function escucharSonido(ms = 5500): {
  promesa: Promise<ResultadoEscucha>;
  cancelar: () => void;
} {
  let cerrado = false;
  let reconocimiento: Reconocimiento | null = null;
  let timer = 0;
  let reinicio = 0;
  let texto = "";
  const limite = Date.now() + ms;
  let resolver: (valor: ResultadoEscucha) => void = () => undefined;

  const promesa = new Promise<ResultadoEscucha>((resolve) => {
    resolver = resolve;
  });

  function terminar(resultado: ResultadoEscucha) {
    if (cerrado) return;
    cerrado = true;
    window.clearTimeout(timer);
    window.clearTimeout(reinicio);
    try {
      reconocimiento?.stop();
    } catch {
      /* ya estaba detenido */
    }
    resolver(resultado);
  }

  function cancelar() {
    terminar({ estado: "no_reconocido", sonidoId: null, texto: "" });
  }

  const Ctor = constructorReconocimiento();
  if (!Ctor) {
    terminar({ estado: "sin_reconocimiento", sonidoId: null, texto: "" });
    return { promesa, cancelar };
  }
  const Speech = Ctor;

  function cerrarPorTiempo() {
    const elegido = elegirSonido(texto ? [texto] : []);
    terminar({
      estado: elegido.sonidoId ? "reconocido" : "no_reconocido",
      sonidoId: elegido.sonidoId,
      texto: elegido.texto || texto,
    });
  }

  function arrancar() {
    if (cerrado) return;
    reconocimiento = new Speech();
    reconocimiento.lang = idiomaReconocimiento();
    reconocimiento.continuous = true;
    reconocimiento.interimResults = true;
    reconocimiento.maxAlternatives = 5;
    reconocimiento.onresult = (ev) => {
      const textos = textosDe(ev.results);
      if (textos.length) texto = textos.join(" ");
      const elegido = elegirSonido(textos);
      if (elegido.sonidoId) {
        terminar({ estado: "reconocido", sonidoId: elegido.sonidoId, texto: elegido.texto });
      }
    };
    reconocimiento.onerror = (ev) => {
      if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
        terminar({ estado: "sin_microfono", sonidoId: null, texto });
        return;
      }
      if (ev.error === "audio-capture") {
        terminar({ estado: "sin_microfono", sonidoId: null, texto });
        return;
      }
      if (ev.error === "network") {
        terminar({ estado: "sin_reconocimiento", sonidoId: null, texto });
      }
    };
    reconocimiento.onend = () => {
      if (cerrado) return;
      const elegido = elegirSonido(texto ? [texto] : []);
      if (elegido.sonidoId) {
        terminar({ estado: "reconocido", sonidoId: elegido.sonidoId, texto: elegido.texto });
        return;
      }
      if (Date.now() >= limite) {
        cerrarPorTiempo();
        return;
      }
      reinicio = window.setTimeout(() => {
        try {
          arrancar();
        } catch {
          cerrarPorTiempo();
        }
      }, 80);
    };
    try {
      reconocimiento.start();
    } catch {
      if (Date.now() >= limite) {
        cerrarPorTiempo();
        return;
      }
      reinicio = window.setTimeout(() => {
        try {
          arrancar();
        } catch {
          terminar({ estado: "sin_reconocimiento", sonidoId: null, texto });
        }
      }, 120);
    }
  }

  arrancar();
  timer = window.setTimeout(cerrarPorTiempo, ms);

  return { promesa, cancelar };
}
