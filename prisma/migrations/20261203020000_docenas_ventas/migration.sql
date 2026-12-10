ALTER TABLE "DetalleVenta" ADD COLUMN "piezasPorUnidad" INTEGER NOT NULL DEFAULT 1;

-- Las cantidades existentes de productos vendidos por docena representan docenas.
UPDATE "DetalleVenta"
SET "piezasPorUnidad" = 12
WHERE "productoId" IN (
  SELECT "id" FROM "Producto" WHERE lower("nombre") LIKE '%docena%'
);
