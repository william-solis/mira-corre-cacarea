import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppInicio } from "./pages/Inicio";
import { AppUnirse } from "./pages/Unirse";
import { AppHost } from "./pages/Host";
import { AppEstacion } from "./pages/Estacion";
import { AppEspectador } from "./pages/Espectador";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<AppInicio />} />
        <Route path="/unirse" element={<AppUnirse />} />
        <Route path="/host" element={<AppHost />} />
        <Route path="/estacion" element={<AppEstacion />} />
        <Route path="/espectador" element={<AppEspectador />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);
