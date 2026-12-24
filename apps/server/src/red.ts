import os from "node:os";

function puntaje(ip: string) {
  if (ip.startsWith("192.168.")) return 3;
  if (ip.startsWith("10.")) return 2;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return 1;
  return 0;
}

export function ipLan() {
  const candidatas: string[] = [];
  const redes = os.networkInterfaces();
  for (const lista of Object.values(redes)) {
    for (const red of lista ?? []) {
      if (red.family === "IPv4" && !red.internal) candidatas.push(red.address);
    }
  }
  candidatas.sort((a, b) => puntaje(b) - puntaje(a));
  return candidatas[0] ?? "127.0.0.1";
}
