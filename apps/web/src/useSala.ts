import { useEffect, useRef, useState } from "react";
import type { MensajeCliente, MensajeServidor, RolCliente, VistaCliente } from "@mira/protocol";
import { tokenDe } from "./token";

function urlsWebSocket() {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const principal = `${proto}://${location.host}/ws`;
  if (location.port === "5173" || location.port === "5443") {
    return [principal, `${proto}://${location.hostname}:8787/ws`];
  }
  return [principal];
}

export function useSala(rol: RolCliente, etiqueta?: string) {
  const [vista, setVista] = useState<VistaCliente | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [estado, setEstado] = useState<"conectando" | "lista" | "reintentando">("conectando");
  const [offset, setOffset] = useState(0);
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let cerrado = false;
    let ping: number | undefined;
    let intento = 0;

    function conectar() {
      const urls = urlsWebSocket();
      const url = urls[intento % urls.length];
      intento += 1;
      setEstado(intento === 1 ? "conectando" : "reintentando");
      const socket = new WebSocket(url);
      socketRef.current = socket;

      socket.addEventListener("open", () => {
        try {
          socket.send(
            JSON.stringify({
              type: "cliente.hola",
              rol,
              token: tokenDe(rol),
              etiqueta,
            } satisfies MensajeCliente),
          );
          setError(null);
          ping = window.setInterval(() => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: "cliente.ping", tCliente: Date.now() }));
            }
          }, 2000);
        } catch (err) {
          setError(err instanceof Error ? err.message : "No se pudo entrar a la partida");
          socket.close();
        }
      });

      socket.addEventListener("message", (ev) => {
        try {
          const mensaje = JSON.parse(String(ev.data)) as MensajeServidor;
          if (mensaje.type === "sala.estado") {
            setVista(mensaje.vista);
            setEstado("lista");
            setError(null);
          }
          if (mensaje.type === "servidor.error") setError(mensaje.mensaje);
          if (mensaje.type === "servidor.pong") {
            const ahora = Date.now();
            const rtt = ahora - mensaje.tCliente;
            setOffset(mensaje.tServidor + rtt / 2 - ahora);
          }
        } catch {
          setError("Llegó un mensaje inválido del servidor");
        }
      });

      socket.addEventListener("error", () => {
        setError(`No hay enlace con ${url}`);
      });

      socket.addEventListener("close", () => {
        if (ping) window.clearInterval(ping);
        ping = undefined;
        if (!cerrado) {
          setEstado("reintentando");
          window.setTimeout(conectar, 800);
        }
      });
    }

    conectar();
    return () => {
      cerrado = true;
      if (ping) window.clearInterval(ping);
      socketRef.current?.close();
    };
  }, [rol, etiqueta]);

  function enviar(mensaje: MensajeCliente) {
    socketRef.current?.send(JSON.stringify(mensaje));
  }

  return { vista, error, estado, enviar, ahora: () => Date.now() + offset };
}
