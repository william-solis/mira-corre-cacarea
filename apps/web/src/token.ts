function nuevoToken() {
  const generarUuid = Reflect.get(globalThis.crypto ?? {}, "randomUUID");
  if (typeof generarUuid === "function") {
    try {
      return generarUuid.call(globalThis.crypto) as string;
    } catch {
      // http://IP-LAN no es contexto seguro; randomUUID puede fallar en el móvil.
    }
  }
  const bytes = new Uint8Array(16);
  const rellenar = Reflect.get(globalThis.crypto ?? {}, "getRandomValues");
  if (typeof rellenar === "function") {
    rellenar.call(globalThis.crypto, bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function olvidarToken(rol: string) {
  const clave = `mira.token.${rol}`;
  sessionStorage.removeItem(clave);
  localStorage.removeItem(clave);
}

export function tokenDe(rol: string) {
  const clave = `mira.token.${rol}`;
  const almacen = rol === "estacion" ? sessionStorage : localStorage;
  const existente = almacen.getItem(clave);
  if (existente) return existente;
  const token = nuevoToken();
  almacen.setItem(clave, token);
  return token;
}
