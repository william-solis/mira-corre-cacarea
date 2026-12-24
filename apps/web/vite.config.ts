import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const raiz = path.dirname(fileURLToPath(import.meta.url));
const dirCerts = path.join(raiz, "certs");
const clave = path.join(dirCerts, "key.pem");
const certificado = path.join(dirCerts, "cert.pem");
const httpsLocal = process.env.MIRA_HTTPS === "1";

function ipsLan() {
  const ips = ["127.0.0.1"];
  for (const lista of Object.values(os.networkInterfaces())) {
    for (const red of lista ?? []) {
      if (red.family === "IPv4" && !red.internal) ips.push(red.address);
    }
  }
  return [...new Set(ips)];
}

function certificadoCubreRed() {
  if (!fs.existsSync(clave) || !fs.existsSync(certificado)) return false;
  try {
    const san = execFileSync("openssl", ["x509", "-in", certificado, "-noout", "-ext", "subjectAltName"], {
      encoding: "utf8",
    });
    return ipsLan().every((ip) => san.includes(ip));
  } catch {
    return false;
  }
}

function asegurarCertificado() {
  fs.mkdirSync(dirCerts, { recursive: true });
  if (!certificadoCubreRed()) {
    const san = ["DNS:localhost", ...ipsLan().map((ip) => `IP:${ip}`)].join(",");
    execFileSync(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-keyout",
        clave,
        "-out",
        certificado,
        "-days",
        "365",
        "-nodes",
        "-subj",
        "/CN=mira-local",
        "-addext",
        `subjectAltName=${san}`,
      ],
      { stdio: "ignore" },
    );
  }
  return {
    key: fs.readFileSync(clave),
    cert: fs.readFileSync(certificado),
  };
}

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: httpsLocal ? 5443 : 5173,
    strictPort: true,
    https: httpsLocal ? asegurarCertificado() : undefined,
    proxy: {
      "/ws": {
        target: "ws://127.0.0.1:8787",
        ws: true,
      },
      "/api": "http://127.0.0.1:8787",
    },
  },
});
