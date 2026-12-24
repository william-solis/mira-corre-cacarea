const ANIMALES_CON_IMAGEN = new Set([
  "lobo",
  "oso",
  "rana",
  "gallo",
  "gato",
  "pato",
  "perro",
  "pollito",
  "vaca",
  "oveja",
  "cerdo",
  "serpiente",
]);

export function Animal({
  id,
  titulo,
  className,
}: {
  id: string;
  titulo: string;
  className?: string;
}) {
  const clave = ANIMALES_CON_IMAGEN.has(id) ? id : "pato";
  return (
    <img
      className={className ? `animal ${className}` : "animal"}
      src={`/animales/${clave}.png`}
      alt={titulo}
    />
  );
}
