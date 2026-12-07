import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_audience" AS ENUM('everyone', 'members');
  CREATE TYPE "public"."enum__pages_v_version_audience" AS ENUM('everyone', 'members');
  CREATE TYPE "public"."enum_posts_audience" AS ENUM('everyone', 'members');
  CREATE TYPE "public"."enum__posts_v_version_audience" AS ENUM('everyone', 'members');
  CREATE TYPE "public"."enum_subscriptions_status" AS ENUM('active', 'on_hold', 'paused', 'pending_cancel', 'cancelled', 'expired', 'pending');
  CREATE TYPE "public"."enum_subscriptions_unit" AS ENUM('day', 'week', 'month', 'year');
  CREATE TYPE "public"."enum_subscriptions_renewal" AS ENUM('automatic', 'manual');
  CREATE TYPE "public"."enum_memberships_status" AS ENUM('active', 'ended');
  CREATE TYPE "public"."enum_memberships_source" AS ENUM('manual', 'order', 'subscription');
  CREATE TYPE "public"."enum_products_subscription_plans_unit" AS ENUM('day', 'week', 'month', 'year');
  CREATE TYPE "public"."enum_products_subscription_mode" AS ENUM('none', 'only', 'optional');
  CREATE TYPE "public"."enum__products_v_version_subscription_plans_unit" AS ENUM('day', 'week', 'month', 'year');
  CREATE TYPE "public"."enum__products_v_version_subscription_mode" AS ENUM('none', 'only', 'optional');
  ALTER TYPE "public"."enum_store_emails_event" ADD VALUE 'subscription_started';
  ALTER TYPE "public"."enum_store_emails_event" ADD VALUE 'subscription_upcoming';
  ALTER TYPE "public"."enum_store_emails_event" ADD VALUE 'subscription_payment_failed';
  ALTER TYPE "public"."enum_store_emails_event" ADD VALUE 'subscription_cancelled';
  ALTER TYPE "public"."enum_store_emails_event" ADD VALUE 'subscription_ended';
  ALTER TYPE "public"."enum_store_emails_event" ADD VALUE 'subscription_new';
  ALTER TYPE "public"."enum_orders_created_via" ADD VALUE 'renewal';
  CREATE TABLE "subscriptions_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"variant_id" integer,
  	"quantity" numeric DEFAULT 1 NOT NULL,
  	"title" varchar,
  	"options" jsonb
  );
  
  CREATE TABLE "subscriptions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"status" "enum_subscriptions_status" DEFAULT 'pending' NOT NULL,
  	"next_payment_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"every" numeric DEFAULT 1 NOT NULL,
  	"unit" "enum_subscriptions_unit" DEFAULT 'month' NOT NULL,
  	"plan_label" varchar,
  	"renewal_total" numeric,
  	"currency" varchar,
  	"payments_made" numeric DEFAULT 0,
  	"payments_limit" numeric,
  	"customer_id" integer NOT NULL,
  	"customer_email" varchar,
  	"billing_address_first_name" varchar,
  	"billing_address_last_name" varchar,
  	"billing_address_company" varchar,
  	"billing_address_address_line1" varchar,
  	"billing_address_address_line2" varchar,
  	"billing_address_city" varchar,
  	"billing_address_state" varchar,
  	"billing_address_postal_code" varchar,
  	"billing_address_country" varchar,
  	"billing_address_phone" varchar,
  	"shipping_address_first_name" varchar,
  	"shipping_address_last_name" varchar,
  	"shipping_address_company" varchar,
  	"shipping_address_address_line1" varchar,
  	"shipping_address_address_line2" varchar,
  	"shipping_address_city" varchar,
  	"shipping_address_state" varchar,
  	"shipping_address_postal_code" varchar,
  	"shipping_address_country" varchar,
  	"shipping_address_phone" varchar,
  	"shipping_rate_id" varchar,
  	"shipping_title" varchar,
  	"payment_method" varchar,
  	"renewal" "enum_subscriptions_renewal" DEFAULT 'automatic',
  	"payment_label" varchar,
  	"saved_payment" jsonb,
  	"failed_attempts" numeric DEFAULT 0,
  	"retry_at" timestamp(3) with time zone,
  	"last_error" varchar,
  	"pending_order_id" integer,
  	"parent_order_id" integer,
  	"started_at" timestamp(3) with time zone,
  	"trial_ends_at" timestamp(3) with time zone,
  	"cancelled_at" timestamp(3) with time zone,
  	"upcoming_notice_for" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "membership_plans" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"join_url" varchar,
  	"length_days" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "memberships" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"customer_id" integer NOT NULL,
  	"plan_id" integer NOT NULL,
  	"status" "enum_memberships_status" DEFAULT 'active' NOT NULL,
  	"starts_at" timestamp(3) with time zone,
  	"ends_at" timestamp(3) with time zone,
  	"source" "enum_memberships_source" DEFAULT 'manual',
  	"order_id" integer,
  	"subscription_id" integer,
  	"customer_email" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "products_subscription_plans" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"every" numeric DEFAULT 1,
  	"unit" "enum_products_subscription_plans_unit" DEFAULT 'month'
  );
  
  CREATE TABLE "_products_v_version_subscription_plans" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"every" numeric DEFAULT 1,
  	"unit" "enum__products_v_version_subscription_plans_unit" DEFAULT 'month',
  	"_uuid" varchar
  );
  
  ALTER TABLE "orders" ALTER COLUMN "payment_method" SET DATA TYPE varchar;
  ALTER TABLE "transactions" ALTER COLUMN "payment_method" SET DATA TYPE varchar;
  ALTER TABLE "pages" ADD COLUMN "audience" "enum_pages_audience" DEFAULT 'everyone';
  ALTER TABLE "pages_rels" ADD COLUMN "membership_plans_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN "version_audience" "enum__pages_v_version_audience" DEFAULT 'everyone';
  ALTER TABLE "_pages_v_rels" ADD COLUMN "membership_plans_id" integer;
  ALTER TABLE "posts" ADD COLUMN "audience" "enum_posts_audience" DEFAULT 'everyone';
  ALTER TABLE "posts_rels" ADD COLUMN "membership_plans_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN "version_audience" "enum__posts_v_version_audience" DEFAULT 'everyone';
  ALTER TABLE "_posts_v_rels" ADD COLUMN "membership_plans_id" integer;
  ALTER TABLE "products" ADD COLUMN "subscription_mode" "enum_products_subscription_mode" DEFAULT 'none';
  ALTER TABLE "products" ADD COLUMN "subscription_discount_percent" numeric;
  ALTER TABLE "products" ADD COLUMN "subscription_length" numeric;
  ALTER TABLE "products" ADD COLUMN "subscription_trial_days" numeric;
  ALTER TABLE "products" ADD COLUMN "subscription_sign_up_fee" numeric;
  ALTER TABLE "products_rels" ADD COLUMN "membership_plans_id" integer;
  ALTER TABLE "_products_v" ADD COLUMN "version_subscription_mode" "enum__products_v_version_subscription_mode" DEFAULT 'none';
  ALTER TABLE "_products_v" ADD COLUMN "version_subscription_discount_percent" numeric;
  ALTER TABLE "_products_v" ADD COLUMN "version_subscription_length" numeric;
  ALTER TABLE "_products_v" ADD COLUMN "version_subscription_trial_days" numeric;
  ALTER TABLE "_products_v" ADD COLUMN "version_subscription_sign_up_fee" numeric;
  ALTER TABLE "_products_v_rels" ADD COLUMN "membership_plans_id" integer;
  ALTER TABLE "carts_items" ADD COLUMN "plan" varchar;
  ALTER TABLE "orders_items" ADD COLUMN "plan" varchar;
  ALTER TABLE "orders_items" ADD COLUMN "chosen_options" jsonb;
  ALTER TABLE "orders" ADD COLUMN "subscription_id" integer;
  ALTER TABLE "orders" ADD COLUMN "saved_payment_method" jsonb;
  ALTER TABLE "orders" ADD COLUMN "subscriptions_created" boolean DEFAULT false;
  ALTER TABLE "orders" ADD COLUMN "memberships_granted" boolean DEFAULT false;
  ALTER TABLE "search" ADD COLUMN "members_only" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "subscriptions_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "subscriptions_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "membership_plans_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "membership_plans_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "membership_plans_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "membership_plans_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "memberships_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "memberships_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "memberships_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "memberships_delete" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "subscriptions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "membership_plans_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "memberships_id" integer;
  ALTER TABLE "store_settings" ADD COLUMN "subscription_reminder_days" numeric DEFAULT 3;
  ALTER TABLE "subscriptions_items" ADD CONSTRAINT "subscriptions_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscriptions_items" ADD CONSTRAINT "subscriptions_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscriptions_items" ADD CONSTRAINT "subscriptions_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_pending_order_id_orders_id_fk" FOREIGN KEY ("pending_order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_parent_order_id_orders_id_fk" FOREIGN KEY ("parent_order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "memberships" ADD CONSTRAINT "memberships_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "memberships" ADD CONSTRAINT "memberships_plan_id_membership_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."membership_plans"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "memberships" ADD CONSTRAINT "memberships_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "memberships" ADD CONSTRAINT "memberships_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_subscription_plans" ADD CONSTRAINT "products_subscription_plans_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_subscription_plans" ADD CONSTRAINT "_products_v_version_subscription_plans_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "subscriptions_items_order_idx" ON "subscriptions_items" USING btree ("_order");
  CREATE INDEX "subscriptions_items_parent_id_idx" ON "subscriptions_items" USING btree ("_parent_id");
  CREATE INDEX "subscriptions_items_product_idx" ON "subscriptions_items" USING btree ("product_id");
  CREATE INDEX "subscriptions_items_variant_idx" ON "subscriptions_items" USING btree ("variant_id");
  CREATE INDEX "subscriptions_status_idx" ON "subscriptions" USING btree ("status");
  CREATE INDEX "subscriptions_next_payment_at_idx" ON "subscriptions" USING btree ("next_payment_at");
  CREATE INDEX "subscriptions_customer_idx" ON "subscriptions" USING btree ("customer_id");
  CREATE INDEX "subscriptions_customer_email_idx" ON "subscriptions" USING btree ("customer_email");
  CREATE INDEX "subscriptions_payment_method_idx" ON "subscriptions" USING btree ("payment_method");
  CREATE INDEX "subscriptions_pending_order_idx" ON "subscriptions" USING btree ("pending_order_id");
  CREATE INDEX "subscriptions_parent_order_idx" ON "subscriptions" USING btree ("parent_order_id");
  CREATE INDEX "subscriptions_updated_at_idx" ON "subscriptions" USING btree ("updated_at");
  CREATE INDEX "subscriptions_created_at_idx" ON "subscriptions" USING btree ("created_at");
  CREATE INDEX "membership_plans_updated_at_idx" ON "membership_plans" USING btree ("updated_at");
  CREATE INDEX "membership_plans_created_at_idx" ON "membership_plans" USING btree ("created_at");
  CREATE INDEX "memberships_customer_idx" ON "memberships" USING btree ("customer_id");
  CREATE INDEX "memberships_plan_idx" ON "memberships" USING btree ("plan_id");
  CREATE INDEX "memberships_status_idx" ON "memberships" USING btree ("status");
  CREATE INDEX "memberships_ends_at_idx" ON "memberships" USING btree ("ends_at");
  CREATE INDEX "memberships_order_idx" ON "memberships" USING btree ("order_id");
  CREATE INDEX "memberships_subscription_idx" ON "memberships" USING btree ("subscription_id");
  CREATE INDEX "memberships_updated_at_idx" ON "memberships" USING btree ("updated_at");
  CREATE INDEX "memberships_created_at_idx" ON "memberships" USING btree ("created_at");
  CREATE INDEX "products_subscription_plans_order_idx" ON "products_subscription_plans" USING btree ("_order");
  CREATE INDEX "products_subscription_plans_parent_id_idx" ON "products_subscription_plans" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_subscription_plans_order_idx" ON "_products_v_version_subscription_plans" USING btree ("_order");
  CREATE INDEX "_products_v_version_subscription_plans_parent_id_idx" ON "_products_v_version_subscription_plans" USING btree ("_parent_id");
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_membership_plans_fk" FOREIGN KEY ("membership_plans_id") REFERENCES "public"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_membership_plans_fk" FOREIGN KEY ("membership_plans_id") REFERENCES "public"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "posts_rels" ADD CONSTRAINT "posts_rels_membership_plans_fk" FOREIGN KEY ("membership_plans_id") REFERENCES "public"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_posts_v_rels" ADD CONSTRAINT "_posts_v_rels_membership_plans_fk" FOREIGN KEY ("membership_plans_id") REFERENCES "public"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_membership_plans_fk" FOREIGN KEY ("membership_plans_id") REFERENCES "public"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_membership_plans_fk" FOREIGN KEY ("membership_plans_id") REFERENCES "public"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_subscription_id_subscriptions_id_fk" FOREIGN KEY ("subscription_id") REFERENCES "public"."subscriptions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_subscriptions_fk" FOREIGN KEY ("subscriptions_id") REFERENCES "public"."subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_membership_plans_fk" FOREIGN KEY ("membership_plans_id") REFERENCES "public"."membership_plans"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_memberships_fk" FOREIGN KEY ("memberships_id") REFERENCES "public"."memberships"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_audience_idx" ON "pages" USING btree ("audience");
  CREATE INDEX "pages_rels_membership_plans_id_idx" ON "pages_rels" USING btree ("membership_plans_id");
  CREATE INDEX "_pages_v_version_version_audience_idx" ON "_pages_v" USING btree ("version_audience");
  CREATE INDEX "_pages_v_rels_membership_plans_id_idx" ON "_pages_v_rels" USING btree ("membership_plans_id");
  CREATE INDEX "posts_audience_idx" ON "posts" USING btree ("audience");
  CREATE INDEX "posts_rels_membership_plans_id_idx" ON "posts_rels" USING btree ("membership_plans_id");
  CREATE INDEX "_posts_v_version_version_audience_idx" ON "_posts_v" USING btree ("version_audience");
  CREATE INDEX "_posts_v_rels_membership_plans_id_idx" ON "_posts_v_rels" USING btree ("membership_plans_id");
  CREATE INDEX "products_rels_membership_plans_id_idx" ON "products_rels" USING btree ("membership_plans_id");
  CREATE INDEX "_products_v_rels_membership_plans_id_idx" ON "_products_v_rels" USING btree ("membership_plans_id");
  CREATE INDEX "orders_payment_method_idx" ON "orders" USING btree ("payment_method");
  CREATE INDEX "orders_subscription_idx" ON "orders" USING btree ("subscription_id");
  CREATE INDEX "transactions_payment_method_idx" ON "transactions" USING btree ("payment_method");
  CREATE INDEX "search_members_only_idx" ON "search" USING btree ("members_only");
  CREATE INDEX "payload_locked_documents_rels_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("subscriptions_id");
  CREATE INDEX "payload_locked_documents_rels_membership_plans_id_idx" ON "payload_locked_documents_rels" USING btree ("membership_plans_id");
  CREATE INDEX "payload_locked_documents_rels_memberships_id_idx" ON "payload_locked_documents_rels" USING btree ("memberships_id");
  DROP TYPE "public"."enum_orders_payment_method";
  DROP TYPE "public"."enum_transactions_payment_method";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_orders_payment_method" AS ENUM('stripe', 'paypal', 'bank', 'cod', 'free', 'manual');
  CREATE TYPE "public"."enum_transactions_payment_method" AS ENUM('stripe', 'paypal', 'bank', 'cod', 'free', 'manual');
  ALTER TABLE "subscriptions_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "subscriptions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "membership_plans" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "memberships" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_subscription_plans" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_subscription_plans" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "subscriptions_items" CASCADE;
  DROP TABLE "subscriptions" CASCADE;
  DROP TABLE "membership_plans" CASCADE;
  DROP TABLE "memberships" CASCADE;
  DROP TABLE "products_subscription_plans" CASCADE;
  DROP TABLE "_products_v_version_subscription_plans" CASCADE;
  ALTER TABLE "pages_rels" DROP CONSTRAINT "pages_rels_membership_plans_fk";
  
  ALTER TABLE "_pages_v_rels" DROP CONSTRAINT "_pages_v_rels_membership_plans_fk";
  
  ALTER TABLE "posts_rels" DROP CONSTRAINT "posts_rels_membership_plans_fk";
  
  ALTER TABLE "_posts_v_rels" DROP CONSTRAINT "_posts_v_rels_membership_plans_fk";
  
  ALTER TABLE "products_rels" DROP CONSTRAINT "products_rels_membership_plans_fk";
  
  ALTER TABLE "_products_v_rels" DROP CONSTRAINT "_products_v_rels_membership_plans_fk";
  
  ALTER TABLE "orders" DROP CONSTRAINT "orders_subscription_id_subscriptions_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_subscriptions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_membership_plans_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_memberships_fk";
  
  ALTER TABLE "store_emails" ALTER COLUMN "event" SET DATA TYPE text;
  DROP TYPE "public"."enum_store_emails_event";
  CREATE TYPE "public"."enum_store_emails_event" AS ENUM('order_received', 'new_order', 'order_processing', 'order_on_hold', 'order_shipped', 'order_completed', 'order_cancelled', 'order_refunded', 'order_failed', 'customer_note', 'return_requested', 'return_approved', 'return_rejected', 'abandoned_cart', 'low_stock', 'account_created', 'password_reset', 'gift_card', 'review_received');
  ALTER TABLE "store_emails" ALTER COLUMN "event" SET DATA TYPE "public"."enum_store_emails_event" USING "event"::"public"."enum_store_emails_event";
  ALTER TABLE "orders" ALTER COLUMN "created_via" SET DATA TYPE text;
  ALTER TABLE "orders" ALTER COLUMN "created_via" SET DEFAULT 'admin'::text;
  DROP TYPE "public"."enum_orders_created_via";
  CREATE TYPE "public"."enum_orders_created_via" AS ENUM('checkout', 'admin', 'import');
  ALTER TABLE "orders" ALTER COLUMN "created_via" SET DEFAULT 'admin'::"public"."enum_orders_created_via";
  ALTER TABLE "orders" ALTER COLUMN "created_via" SET DATA TYPE "public"."enum_orders_created_via" USING "created_via"::"public"."enum_orders_created_via";
  DROP INDEX "pages_audience_idx";
  DROP INDEX "pages_rels_membership_plans_id_idx";
  DROP INDEX "_pages_v_version_version_audience_idx";
  DROP INDEX "_pages_v_rels_membership_plans_id_idx";
  DROP INDEX "posts_audience_idx";
  DROP INDEX "posts_rels_membership_plans_id_idx";
  DROP INDEX "_posts_v_version_version_audience_idx";
  DROP INDEX "_posts_v_rels_membership_plans_id_idx";
  DROP INDEX "products_rels_membership_plans_id_idx";
  DROP INDEX "_products_v_rels_membership_plans_id_idx";
  DROP INDEX "orders_payment_method_idx";
  DROP INDEX "orders_subscription_idx";
  DROP INDEX "transactions_payment_method_idx";
  DROP INDEX "search_members_only_idx";
  DROP INDEX "payload_locked_documents_rels_subscriptions_id_idx";
  DROP INDEX "payload_locked_documents_rels_membership_plans_id_idx";
  DROP INDEX "payload_locked_documents_rels_memberships_id_idx";
  ALTER TABLE "orders" ALTER COLUMN "payment_method" SET DATA TYPE "public"."enum_orders_payment_method" USING "payment_method"::"public"."enum_orders_payment_method";
  ALTER TABLE "transactions" ALTER COLUMN "payment_method" SET DATA TYPE "public"."enum_transactions_payment_method" USING "payment_method"::"public"."enum_transactions_payment_method";
  ALTER TABLE "pages" DROP COLUMN "audience";
  ALTER TABLE "pages_rels" DROP COLUMN "membership_plans_id";
  ALTER TABLE "_pages_v" DROP COLUMN "version_audience";
  ALTER TABLE "_pages_v_rels" DROP COLUMN "membership_plans_id";
  ALTER TABLE "posts" DROP COLUMN "audience";
  ALTER TABLE "posts_rels" DROP COLUMN "membership_plans_id";
  ALTER TABLE "_posts_v" DROP COLUMN "version_audience";
  ALTER TABLE "_posts_v_rels" DROP COLUMN "membership_plans_id";
  ALTER TABLE "products" DROP COLUMN "subscription_mode";
  ALTER TABLE "products" DROP COLUMN "subscription_discount_percent";
  ALTER TABLE "products" DROP COLUMN "subscription_length";
  ALTER TABLE "products" DROP COLUMN "subscription_trial_days";
  ALTER TABLE "products" DROP COLUMN "subscription_sign_up_fee";
  ALTER TABLE "products_rels" DROP COLUMN "membership_plans_id";
  ALTER TABLE "_products_v" DROP COLUMN "version_subscription_mode";
  ALTER TABLE "_products_v" DROP COLUMN "version_subscription_discount_percent";
  ALTER TABLE "_products_v" DROP COLUMN "version_subscription_length";
  ALTER TABLE "_products_v" DROP COLUMN "version_subscription_trial_days";
  ALTER TABLE "_products_v" DROP COLUMN "version_subscription_sign_up_fee";
  ALTER TABLE "_products_v_rels" DROP COLUMN "membership_plans_id";
  ALTER TABLE "carts_items" DROP COLUMN "plan";
  ALTER TABLE "orders_items" DROP COLUMN "plan";
  ALTER TABLE "orders_items" DROP COLUMN "chosen_options";
  ALTER TABLE "orders" DROP COLUMN "subscription_id";
  ALTER TABLE "orders" DROP COLUMN "saved_payment_method";
  ALTER TABLE "orders" DROP COLUMN "subscriptions_created";
  ALTER TABLE "orders" DROP COLUMN "memberships_granted";
  ALTER TABLE "search" DROP COLUMN "members_only";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "subscriptions_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "subscriptions_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "membership_plans_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "membership_plans_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "membership_plans_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "membership_plans_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "memberships_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "memberships_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "memberships_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN "memberships_delete";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "subscriptions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "membership_plans_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "memberships_id";
  ALTER TABLE "store_settings" DROP COLUMN "subscription_reminder_days";
  DROP TYPE "public"."enum_pages_audience";
  DROP TYPE "public"."enum__pages_v_version_audience";
  DROP TYPE "public"."enum_posts_audience";
  DROP TYPE "public"."enum__posts_v_version_audience";
  DROP TYPE "public"."enum_subscriptions_status";
  DROP TYPE "public"."enum_subscriptions_unit";
  DROP TYPE "public"."enum_subscriptions_renewal";
  DROP TYPE "public"."enum_memberships_status";
  DROP TYPE "public"."enum_memberships_source";
  DROP TYPE "public"."enum_products_subscription_plans_unit";
  DROP TYPE "public"."enum_products_subscription_mode";
  DROP TYPE "public"."enum__products_v_version_subscription_plans_unit";
  DROP TYPE "public"."enum__products_v_version_subscription_mode";`)
}
