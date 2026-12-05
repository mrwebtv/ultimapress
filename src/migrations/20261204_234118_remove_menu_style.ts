import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * The admin menu has one mode now (the Sidebar), so the per-person "Menu style" choice
 * is removed. Anyone who had chosen the old rail ("spine") simply gets the Sidebar.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "users" DROP COLUMN IF EXISTS "menu_style";
  DROP TYPE IF EXISTS "public"."enum_users_menu_style";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DO $$ BEGIN
    CREATE TYPE "public"."enum_users_menu_style" AS ENUM('spine', 'sidebar');
   EXCEPTION WHEN duplicate_object THEN NULL;
   END $$;
  ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "menu_style" "enum_users_menu_style" DEFAULT 'sidebar';`)
}
