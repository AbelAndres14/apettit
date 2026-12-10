export function piezasPorUnidadProducto(nombre: string) {
  return /\bdocenas?\b/i.test(nombre) ? 12 : 1;
}

export function totalPiezasDetalle(detalle: { cantidad: number; piezasPorUnidad: number }) {
  return detalle.cantidad * detalle.piezasPorUnidad;
}
