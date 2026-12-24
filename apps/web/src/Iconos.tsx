import type { ReactNode } from "react";

export function IconoOjo() {
  return (
    <svg className="icono-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M2.4 12s3.4-6.2 9.6-6.2S21.6 12 21.6 12s-3.4 6.2-9.6 6.2S2.4 12 2.4 12Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.7" fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

function Icono({ children }: { children: ReactNode }) {
  return (
    <svg className="icono-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const trazo = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function IconoMando() {
  return (
    <Icono>
      <path d="M7.2 9.2h9.6a3.4 3.4 0 0 1 3.3 4.2l-.6 2.4a2.4 2.4 0 0 1-4.2.8L14 15.2h-4l-1.3 1.4a2.4 2.4 0 0 1-4.2-.8l-.6-2.4a3.4 3.4 0 0 1 3.3-4.2Z" {...trazo} />
      <path d="M8.2 12.2h2.4M9.4 11v2.4M15.2 12.4h.01M17 13.6h.01" {...trazo} />
    </Icono>
  );
}

export function IconoPantalla() {
  return (
    <Icono>
      <rect x="3.2" y="4.4" width="17.6" height="12.2" rx="2" {...trazo} />
      <path d="M8.5 19.6h7M12 16.6v3" {...trazo} />
    </Icono>
  );
}

export function IconoBandera() {
  return (
    <Icono>
      <path d="M6 20V4.6" {...trazo} />
      <path d="M6.4 5.2h10.2l-2 3.2 2 3.2H6.4Z" {...trazo} />
    </Icono>
  );
}

export function IconoReloj() {
  return (
    <Icono>
      <circle cx="12" cy="13" r="7" {...trazo} />
      <path d="M12 9.6V13l2.4 1.6M9.2 4.4h5.6" {...trazo} />
    </Icono>
  );
}

export function IconoTrampa() {
  return (
    <Icono>
      <rect x="5" y="5" width="14" height="14" rx="3" {...trazo} />
      <circle cx="9" cy="9" r="1.1" fill="currentColor" />
      <circle cx="15" cy="9" r="1.1" fill="currentColor" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" />
      <circle cx="9" cy="15" r="1.1" fill="currentColor" />
      <circle cx="15" cy="15" r="1.1" fill="currentColor" />
    </Icono>
  );
}

export function IconoRotar() {
  return (
    <Icono>
      <path d="M7 8.2A6.2 6.2 0 0 1 18 10.4" {...trazo} />
      <path d="M18 6.6v3.8h-3.8" {...trazo} />
      <path d="M17 15.8A6.2 6.2 0 0 1 6 13.6" {...trazo} />
      <path d="M6 17.4v-3.8h3.8" {...trazo} />
    </Icono>
  );
}

export function IconoCopiar() {
  return (
    <Icono>
      <rect x="8.2" y="8.2" width="10.2" height="10.2" rx="2" {...trazo} />
      <path d="M6.2 15.2H5.6A1.6 1.6 0 0 1 4 13.6V5.6A1.6 1.6 0 0 1 5.6 4h8a1.6 1.6 0 0 1 1.6 1.6v.6" {...trazo} />
    </Icono>
  );
}

export function IconoEditar() {
  return (
    <Icono>
      <path d="M5 19h3.2L18.6 8.6a1.8 1.8 0 0 0 0-2.6l-.6-.6a1.8 1.8 0 0 0-2.6 0L5 15.8V19Z" {...trazo} />
      <path d="M13.8 6.6 17.4 10.2" {...trazo} />
    </Icono>
  );
}

export function IconoEstrella() {
  return (
    <svg className="estrella" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 3.4 14.4 9l6 .5-4.6 3.8 1.5 5.8L12 16.2 6.7 19.1l1.5-5.8L3.6 9.5l6-.5Z" fill="currentColor" />
    </svg>
  );
}

export function IconoQuitar() {
  return (
    <svg className="icono-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M5 7.2h14M9.2 7.2V5.6A1.6 1.6 0 0 1 10.8 4h2.4a1.6 1.6 0 0 1 1.6 1.6v1.6M8.2 7.2l.7 11.2A1.6 1.6 0 0 0 10.5 20h3a1.6 1.6 0 0 0 1.6-1.6l.7-11.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
