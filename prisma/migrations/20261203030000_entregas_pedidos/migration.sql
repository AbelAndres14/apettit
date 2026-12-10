ALTER TABLE "Pedido" ADD COLUMN "entregadoEn" DATETIME;
ALTER TABLE "Pedido" ADD COLUMN "piezasPorUnidad" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "Pedido" ADD COLUMN "ventaId" INTEGER REFERENCES "Venta"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE UNIQUE INDEX "Pedido_ventaId_key" ON "Pedido"("ventaId");
UPDATE "Pedido" SET "piezasPorUnidad" = 12
WHERE "productoId" IN (SELECT "id" FROM "Producto" WHERE lower("nombre") LIKE '%docena%');
