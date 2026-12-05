import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Delivery VAT: each delivery method says whether its price includes VAT, and orders keep
 * the VAT on delivery. Existing methods take the store's current setting (prices include
 * tax, or not), so they keep charging what the shop owner expects and the box shows it.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shipping_zones_methods" ADD COLUMN IF NOT EXISTS "price_includes_tax" boolean;
  ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "shipping_tax" numeric DEFAULT 0;
  UPDATE "shipping_zones_methods" SET "price_includes_tax" = COALESCE(
    (SELECT "prices_include_tax" FROM "store_settings" ORDER BY "id" LIMIT 1),
    true
  ) WHERE "price_includes_tax" IS NULL;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "shipping_zones_methods" DROP COLUMN IF EXISTS "price_includes_tax";
  ALTER TABLE "orders" DROP COLUMN IF EXISTS "shipping_tax";`)
}
