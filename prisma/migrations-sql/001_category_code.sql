ALTER TABLE "Category" ADD COLUMN "code" TEXT;
CREATE UNIQUE INDEX "Category_code_key" ON "Category"("code");
UPDATE "Category" SET "code" = printf('%02d', (SELECT count(*) FROM "Category" c WHERE c.rowid <= "Category".rowid));
