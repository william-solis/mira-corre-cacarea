import { useEffect, useState, type MouseEvent, type PointerEvent } from "react";

function enPantallaCompleta() {
  const doc = document as Document & { webkitFullscreenElement?: Element | null };
  return Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
}

function esIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function yaInstalada() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return Boolean(nav.standalone) || window.matchMedia("(display-mode: fullscreen)").matches
    || window.matchMedia("(display-mode: standalone)").matches;
}

export function PantallaCompleta({ enBarra = false }: { enBarra?: boolean }) {
  const [activa, setActiva] = useState(enPantallaCompleta);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setActiva(enPantallaCompleta());
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
    };
  }, []);

  if (activa || yaInstalada()) return null;

  async function pedir(ev: PointerEvent | MouseEvent) {
    ev.preventDefault();
    ev.stopPropagation();
    const raiz = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    try {
      if (raiz.requestFullscreen) {
        await raiz.requestFullscreen({ navigationUI: "hide" });
      } else if (raiz.webkitRequestFullscreen) {
        await raiz.webkitRequestFullscreen();
      } else if (esIos()) {
        setAviso("En iPhone: Compartir → Añadir a pantalla de inicio");
        return;
      } else {
        setAviso("Este navegador no deja ocultar la barra");
        return;
      }
      setAviso(null);
    } catch {
      setAviso(
        esIos()
          ? "En iPhone: Compartir → Añadir a pantalla de inicio"
          : "Toca otra vez para pantalla completa",
      );
    }
  }

  return (
    <div className={enBarra ? "pantalla-completa en-barra" : "pantalla-completa"}>
      <button
        type="button"
        onPointerDown={(ev) => ev.stopPropagation()}
        onClick={pedir}
      >
        Pantalla completa
      </button>
      {aviso ? <p>{aviso}</p> : null}
    </div>
  );
}
