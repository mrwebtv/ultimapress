import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_customer_uploads_kind" AS ENUM('option', 'review');
  CREATE TYPE "public"."enum_store_emails_event" AS ENUM('order_received', 'new_order', 'order_processing', 'order_on_hold', 'order_shipped', 'order_completed', 'order_cancelled', 'order_refunded', 'order_failed', 'customer_note', 'return_requested', 'return_approved', 'return_rejected', 'abandoned_cart', 'low_stock', 'account_created', 'password_reset', 'gift_card', 'review_received');
  CREATE TYPE "public"."enum_store_emails_recipient" AS ENUM('customer', 'admin');
  CREATE TYPE "public"."enum_order_statuses_behaves_like" AS ENUM('pending', 'on_hold', 'processing', 'shipped', 'completed', 'cancelled', 'refunded', 'failed');
  CREATE TYPE "public"."enum_coupons_type" AS ENUM('percent', 'fixed_cart', 'fixed_product', 'free_shipping');
  CREATE TYPE "public"."enum_shipping_zones_countries" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_shipping_zones_methods_type" AS ENUM('flat', 'free', 'weight', 'per_item', 'pickup');
  CREATE TYPE "public"."enum_product_reviews_status" AS ENUM('pending', 'approved', 'rejected');
  CREATE TYPE "public"."enum_stock_movements_reason" AS ENUM('manual', 'order', 'refund', 'cancelled', 'purchase_order', 'return', 'import', 'correction');
  CREATE TYPE "public"."enum_purchase_orders_status" AS ENUM('draft', 'ordered', 'partial', 'received', 'cancelled');
  CREATE TYPE "public"."enum_return_requests_status" AS ENUM('requested', 'approved', 'rejected', 'received', 'refunded');
  CREATE TYPE "public"."enum_addresses_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_variants_backorders" AS ENUM('no', 'notify', 'yes');
  CREATE TYPE "public"."enum_variants_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__variants_v_version_backorders" AS ENUM('no', 'notify', 'yes');
  CREATE TYPE "public"."enum__variants_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_variant_types_display" AS ENUM('buttons', 'swatches', 'dropdown');
  CREATE TYPE "public"."enum_products_custom_options_type" AS ENUM('text', 'textarea', 'select', 'checkbox', 'date', 'file');
  CREATE TYPE "public"."enum_products_tier_prices_type" AS ENUM('percent', 'fixed');
  CREATE TYPE "public"."enum_products_product_type" AS ENUM('simple', 'variable', 'grouped', 'digital', 'bundle', 'external');
  CREATE TYPE "public"."enum_products_backorders" AS ENUM('no', 'notify', 'yes');
  CREATE TYPE "public"."enum_products_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum__products_v_version_custom_options_type" AS ENUM('text', 'textarea', 'select', 'checkbox', 'date', 'file');
  CREATE TYPE "public"."enum__products_v_version_tier_prices_type" AS ENUM('percent', 'fixed');
  CREATE TYPE "public"."enum__products_v_version_product_type" AS ENUM('simple', 'variable', 'grouped', 'digital', 'bundle', 'external');
  CREATE TYPE "public"."enum__products_v_version_backorders" AS ENUM('no', 'notify', 'yes');
  CREATE TYPE "public"."enum__products_v_version_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_carts_currency" AS ENUM('EUR', 'USD', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'JPY', 'CNY', 'INR', 'SGD', 'HKD', 'ZAR', 'BRL', 'MXN', 'AED');
  CREATE TYPE "public"."enum_orders_status" AS ENUM('pending', 'on_hold', 'processing', 'shipped', 'completed', 'cancelled', 'refunded', 'failed');
  CREATE TYPE "public"."enum_orders_payment_method" AS ENUM('stripe', 'paypal', 'bank', 'cod', 'free', 'manual');
  CREATE TYPE "public"."enum_orders_payment_status" AS ENUM('unpaid', 'paid', 'partially_refunded', 'refunded');
  CREATE TYPE "public"."enum_orders_currency" AS ENUM('EUR', 'USD', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'JPY', 'CNY', 'INR', 'SGD', 'HKD', 'ZAR', 'BRL', 'MXN', 'AED');
  CREATE TYPE "public"."enum_orders_created_via" AS ENUM('checkout', 'admin', 'import');
  CREATE TYPE "public"."enum_transactions_status" AS ENUM('pending', 'processing', 'succeeded', 'failed', 'cancelled', 'expired', 'refunded');
  CREATE TYPE "public"."enum_transactions_currency" AS ENUM('EUR', 'USD', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'JPY', 'CNY', 'INR', 'SGD', 'HKD', 'ZAR', 'BRL', 'MXN', 'AED');
  CREATE TYPE "public"."enum_transactions_payment_method" AS ENUM('stripe', 'paypal', 'bank', 'cod', 'free', 'manual');
  CREATE TYPE "public"."enum_transactions_kind" AS ENUM('payment', 'refund');
  CREATE TYPE "public"."enum_store_settings_currencies_code" AS ENUM('EUR', 'USD', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'JPY', 'CNY', 'INR', 'SGD', 'HKD', 'ZAR', 'BRL', 'MXN', 'AED');
  CREATE TYPE "public"."enum_store_settings_sell_to_countries" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_store_settings_base_currency" AS ENUM('EUR', 'USD', 'GBP', 'CAD', 'AUD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'JPY', 'CNY', 'INR', 'SGD', 'HKD', 'ZAR', 'BRL', 'MXN', 'AED');
  CREATE TYPE "public"."enum_store_settings_store_country" AS ENUM('AF', 'AX', 'AL', 'DZ', 'AS', 'AD', 'AO', 'AI', 'AG', 'AR', 'AM', 'AW', 'AU', 'AT', 'AZ', 'BS', 'BH', 'BD', 'BB', 'BY', 'BE', 'BZ', 'BJ', 'BM', 'BT', 'BO', 'BA', 'BW', 'BR', 'IO', 'VG', 'BN', 'BG', 'BF', 'BI', 'KH', 'CM', 'CA', 'CV', 'BQ', 'KY', 'CF', 'TD', 'CL', 'CN', 'CX', 'CC', 'CO', 'KM', 'CG', 'CD', 'CK', 'CR', 'CI', 'HR', 'CU', 'CW', 'CY', 'CZ', 'DK', 'DJ', 'DM', 'DO', 'EC', 'EG', 'SV', 'GQ', 'ER', 'EE', 'SZ', 'ET', 'FK', 'FO', 'FJ', 'FI', 'FR', 'GF', 'PF', 'GA', 'GM', 'GE', 'DE', 'GH', 'GI', 'GR', 'GL', 'GD', 'GP', 'GU', 'GT', 'GG', 'GN', 'GW', 'GY', 'HT', 'HN', 'HK', 'HU', 'IS', 'IN', 'ID', 'IR', 'IQ', 'IE', 'IM', 'IL', 'IT', 'JM', 'JP', 'JE', 'JO', 'KZ', 'KE', 'KI', 'XK', 'KW', 'KG', 'LA', 'LV', 'LB', 'LS', 'LR', 'LY', 'LI', 'LT', 'LU', 'MO', 'MG', 'MW', 'MY', 'MV', 'ML', 'MT', 'MH', 'MQ', 'MR', 'MU', 'YT', 'MX', 'FM', 'MD', 'MC', 'MN', 'ME', 'MS', 'MA', 'MZ', 'MM', 'NA', 'NR', 'NP', 'NL', 'NC', 'NZ', 'NI', 'NE', 'NG', 'NU', 'NF', 'KP', 'MK', 'MP', 'NO', 'OM', 'PK', 'PW', 'PS', 'PA', 'PG', 'PY', 'PE', 'PH', 'PN', 'PL', 'PT', 'PR', 'QA', 'RE', 'RO', 'RU', 'RW', 'WS', 'SM', 'ST', 'SA', 'SN', 'RS', 'SC', 'SL', 'SG', 'SX', 'SK', 'SI', 'SB', 'SO', 'ZA', 'KR', 'SS', 'ES', 'LK', 'BL', 'SH', 'KN', 'LC', 'MF', 'PM', 'VC', 'SD', 'SR', 'SE', 'CH', 'SY', 'TW', 'TJ', 'TZ', 'TH', 'TL', 'TG', 'TK', 'TO', 'TT', 'TN', 'TR', 'TM', 'TC', 'TV', 'VI', 'UG', 'UA', 'AE', 'GB', 'US', 'UY', 'UZ', 'VU', 'VA', 'VE', 'VN', 'WF', 'EH', 'YE', 'ZM', 'ZW');
  CREATE TYPE "public"."enum_store_settings_weight_unit" AS ENUM('kg', 'g', 'lb', 'oz');
  CREATE TYPE "public"."enum_store_settings_dimension_unit" AS ENUM('cm', 'm', 'mm', 'in');
  CREATE TYPE "public"."enum_store_settings_display_prices" AS ENUM('incl', 'excl');
  CREATE TYPE "public"."enum_store_settings_tax_based_on" AS ENUM('shipping', 'billing', 'store');
  CREATE TABLE "customers_sessions" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"created_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone NOT NULL
  );
  
  CREATE TABLE "customers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"phone" varchar,
  	"group_id" integer,
  	"reward_points" numeric DEFAULT 0,
  	"accepts_marketing" boolean DEFAULT false,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"email" varchar NOT NULL,
  	"reset_password_token" varchar,
  	"reset_password_expiration" timestamp(3) with time zone,
  	"salt" varchar,
  	"hash" varchar,
  	"reset_password_requested_at" timestamp(3) with time zone,
  	"login_attempts" numeric DEFAULT 0,
  	"lock_until" timestamp(3) with time zone
  );
  
  CREATE TABLE "customers_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"products_id" integer
  );
  
  CREATE TABLE "product_categories_breadcrumbs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"doc_id" integer,
  	"url" varchar,
  	"label" varchar
  );
  
  CREATE TABLE "product_categories" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"description" varchar,
  	"image_id" integer,
  	"order" numeric DEFAULT 0,
  	"meta_title" varchar,
  	"meta_image_id" integer,
  	"meta_description" varchar,
  	"meta_focus_keyword" varchar,
  	"meta_og_title" varchar,
  	"meta_og_description" varchar,
  	"meta_canonical_u_r_l" varchar,
  	"meta_noindex" boolean DEFAULT false,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"parent_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "brands" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"logo_id" integer,
  	"description" varchar,
  	"website" varchar,
  	"meta_title" varchar,
  	"meta_image_id" integer,
  	"meta_description" varchar,
  	"meta_focus_keyword" varchar,
  	"meta_og_title" varchar,
  	"meta_og_description" varchar,
  	"meta_canonical_u_r_l" varchar,
  	"meta_noindex" boolean DEFAULT false,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "product_tags" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "spec_groups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "spec_attributes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"group_id" integer NOT NULL,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "customer_groups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"discount_percent" numeric,
  	"tax_exempt" boolean DEFAULT false,
  	"minimum_order" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tax_classes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"key" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tax_rates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar DEFAULT 'VAT' NOT NULL,
  	"rate" numeric NOT NULL,
  	"tax_class" varchar DEFAULT 'standard',
  	"country" varchar,
  	"region" varchar,
  	"priority" numeric DEFAULT 1,
  	"postcodes" varchar,
  	"compound" boolean DEFAULT false,
  	"shipping" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "product_files" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "customer_uploads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_customer_uploads_kind" DEFAULT 'option',
  	"token" varchar,
  	"approved" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "store_emails" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"event" "enum_store_emails_event" NOT NULL,
  	"recipient" "enum_store_emails_recipient" DEFAULT 'customer',
  	"enabled" boolean DEFAULT true,
  	"subject" varchar NOT NULL,
  	"heading" varchar NOT NULL,
  	"body" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "order_statuses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"behaves_like" "enum_order_statuses_behaves_like" DEFAULT 'processing' NOT NULL,
  	"color" varchar DEFAULT '#6366f1',
  	"notify_customer" boolean DEFAULT false,
  	"message" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "coupons" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"type" "enum_coupons_type" DEFAULT 'percent' NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"amount" numeric,
  	"free_shipping" boolean DEFAULT false,
  	"description" varchar,
  	"min_spend" numeric,
  	"max_spend" numeric,
  	"exclude_sale_items" boolean DEFAULT false,
  	"individual_use" boolean DEFAULT false,
  	"allowed_emails" varchar,
  	"starts_at" timestamp(3) with time zone,
  	"expires_at" timestamp(3) with time zone,
  	"usage_limit" numeric,
  	"usage_limit_per_customer" numeric,
  	"usage_count" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "coupons_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"products_id" integer,
  	"product_categories_id" integer
  );
  
  CREATE TABLE "gift_cards_usage" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"note" varchar,
  	"amount" numeric,
  	"date" timestamp(3) with time zone
  );
  
  CREATE TABLE "gift_cards" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar,
  	"enabled" boolean DEFAULT true,
  	"initial_amount" numeric NOT NULL,
  	"balance" numeric,
  	"expires_at" timestamp(3) with time zone,
  	"recipient_email" varchar,
  	"sender_name" varchar,
  	"message" varchar,
  	"send_now" boolean DEFAULT false,
  	"order_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "reward_transactions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"customer_id" integer NOT NULL,
  	"points" numeric NOT NULL,
  	"reason" varchar DEFAULT 'Adjusted by the shop' NOT NULL,
  	"order_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "shipping_zones_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_shipping_zones_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "shipping_zones_methods_weight_rates" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"up_to" numeric,
  	"cost" numeric
  );
  
  CREATE TABLE "shipping_zones_methods" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"type" "enum_shipping_zones_methods_type" DEFAULT 'flat' NOT NULL,
  	"enabled" boolean DEFAULT true,
  	"taxable" boolean DEFAULT true,
  	"cost" numeric,
  	"per_item_cost" numeric,
  	"min_amount" numeric,
  	"requires_coupon" boolean DEFAULT false,
  	"pickup_address" varchar
  );
  
  CREATE TABLE "shipping_zones" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"order" numeric DEFAULT 0,
  	"regions" varchar,
  	"postcodes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "product_reviews" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"rating" numeric NOT NULL,
  	"status" "enum_product_reviews_status" DEFAULT 'pending',
  	"verified" boolean DEFAULT false,
  	"title" varchar,
  	"body" varchar NOT NULL,
  	"author_name" varchar NOT NULL,
  	"author_email" varchar,
  	"customer_id" integer,
  	"reply" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "product_reviews_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"customer_uploads_id" integer
  );
  
  CREATE TABLE "stock_movements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"product_id" integer,
  	"variant_id" integer,
  	"change" numeric NOT NULL,
  	"stock_after" numeric,
  	"reason" "enum_stock_movements_reason" NOT NULL,
  	"order_id" integer,
  	"purchase_order_id" integer,
  	"return_request_id" integer,
  	"user_id" integer,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "suppliers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"contact_name" varchar,
  	"email" varchar,
  	"phone" varchar,
  	"address" varchar,
  	"lead_time_days" numeric,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "purchase_orders_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"product_id" integer NOT NULL,
  	"variant_id" integer,
  	"quantity" numeric NOT NULL,
  	"received" numeric DEFAULT 0,
  	"unit_cost" numeric,
  	"stock_added" numeric DEFAULT 0
  );
  
  CREATE TABLE "purchase_orders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" varchar,
  	"supplier_id" integer NOT NULL,
  	"status" "enum_purchase_orders_status" DEFAULT 'draft',
  	"expected_at" timestamp(3) with time zone,
  	"notes" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "return_requests_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"item_id" varchar,
  	"title" varchar,
  	"quantity" numeric,
  	"restock" boolean DEFAULT true
  );
  
  CREATE TABLE "return_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" varchar,
  	"order_id" integer NOT NULL,
  	"status" "enum_return_requests_status" DEFAULT 'requested',
  	"customer_id" integer,
  	"reason" varchar,
  	"response" varchar,
  	"restocked" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "download_grants" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"order_id" integer NOT NULL,
  	"product_id" integer,
  	"file_id" integer NOT NULL,
  	"customer_id" integer,
  	"customer_email" varchar,
  	"token" varchar,
  	"download_count" numeric DEFAULT 0,
  	"download_limit" numeric,
  	"expires_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "addresses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"customer_id" integer,
  	"title" varchar,
  	"first_name" varchar,
  	"last_name" varchar,
  	"company" varchar,
  	"address_line1" varchar,
  	"address_line2" varchar,
  	"city" varchar,
  	"state" varchar,
  	"postal_code" varchar,
  	"country" "enum_addresses_country" NOT NULL,
  	"phone" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "variants" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"product_id" integer,
  	"enabled" boolean DEFAULT true,
  	"price" numeric,
  	"sale_price" numeric,
  	"sale_start" timestamp(3) with time zone,
  	"sale_end" timestamp(3) with time zone,
  	"sku" varchar,
  	"barcode" varchar,
  	"manage_stock" boolean DEFAULT false,
  	"backorders" "enum_variants_backorders" DEFAULT 'no',
  	"low_stock_threshold" numeric,
  	"weight" numeric,
  	"length" numeric,
  	"width" numeric,
  	"height" numeric,
  	"inventory" numeric DEFAULT 0,
  	"cost_price" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone,
  	"_status" "enum_variants_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "variants_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"variant_options_id" integer,
  	"media_id" integer
  );
  
  CREATE TABLE "_variants_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_product_id" integer,
  	"version_enabled" boolean DEFAULT true,
  	"version_price" numeric,
  	"version_sale_price" numeric,
  	"version_sale_start" timestamp(3) with time zone,
  	"version_sale_end" timestamp(3) with time zone,
  	"version_sku" varchar,
  	"version_barcode" varchar,
  	"version_manage_stock" boolean DEFAULT false,
  	"version_backorders" "enum__variants_v_version_backorders" DEFAULT 'no',
  	"version_low_stock_threshold" numeric,
  	"version_weight" numeric,
  	"version_length" numeric,
  	"version_width" numeric,
  	"version_height" numeric,
  	"version_inventory" numeric DEFAULT 0,
  	"version_cost_price" numeric,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"version__status" "enum__variants_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_variants_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"variant_options_id" integer,
  	"media_id" integer
  );
  
  CREATE TABLE "variant_types" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"display" "enum_variant_types_display" DEFAULT 'buttons',
  	"filterable" boolean DEFAULT true,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "variant_options" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"_variantoptions_options_order" varchar,
  	"variant_type_id" integer NOT NULL,
  	"label" varchar NOT NULL,
  	"value" varchar NOT NULL,
  	"swatch" varchar,
  	"order" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "products_bundle_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"product_id" integer,
  	"variant_id" integer,
  	"quantity" numeric DEFAULT 1
  );
  
  CREATE TABLE "products_custom_options_choices" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"extra_price" numeric
  );
  
  CREATE TABLE "products_custom_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"type" "enum_products_custom_options_type" DEFAULT 'text',
  	"extra_price" numeric,
  	"required" boolean DEFAULT false,
  	"max_length" numeric
  );
  
  CREATE TABLE "products_tier_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"min_qty" numeric,
  	"type" "enum_products_tier_prices_type" DEFAULT 'percent',
  	"value" numeric
  );
  
  CREATE TABLE "products_group_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"group_id" integer,
  	"price" numeric
  );
  
  CREATE TABLE "products_downloads" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"file_id" integer
  );
  
  CREATE TABLE "products_specs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"attribute_id" integer,
  	"value" varchar
  );
  
  CREATE TABLE "products" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"product_type" "enum_products_product_type" DEFAULT 'simple',
  	"short_description" varchar,
  	"description" jsonb,
  	"price" numeric,
  	"sale_price" numeric,
  	"sale_start" timestamp(3) with time zone,
  	"sale_end" timestamp(3) with time zone,
  	"tax_class" varchar DEFAULT 'standard',
  	"external_url" varchar,
  	"external_button_text" varchar DEFAULT 'Buy now',
  	"is_gift_card" boolean DEFAULT false,
  	"enable_variants" boolean,
  	"sku" varchar,
  	"barcode" varchar,
  	"manage_stock" boolean DEFAULT true,
  	"backorders" "enum_products_backorders" DEFAULT 'no',
  	"low_stock_threshold" numeric,
  	"weight" numeric,
  	"length" numeric,
  	"width" numeric,
  	"height" numeric,
  	"inventory" numeric DEFAULT 0,
  	"min_qty" numeric,
  	"max_qty" numeric,
  	"supplier_id" integer,
  	"cost_price" numeric,
  	"download_limit" numeric,
  	"download_expiry_days" numeric,
  	"meta_title" varchar,
  	"meta_image_id" integer,
  	"meta_description" varchar,
  	"meta_focus_keyword" varchar,
  	"meta_og_title" varchar,
  	"meta_og_description" varchar,
  	"meta_canonical_u_r_l" varchar,
  	"meta_noindex" boolean DEFAULT false,
  	"brand_id" integer,
  	"featured" boolean DEFAULT false,
  	"published_at" timestamp(3) with time zone,
  	"admin_notes" varchar,
  	"generate_slug" boolean DEFAULT true,
  	"slug" varchar,
  	"price_from" numeric,
  	"price_to" numeric,
  	"in_stock" boolean DEFAULT true,
  	"rating_average" numeric DEFAULT 0,
  	"rating_count" numeric DEFAULT 0,
  	"total_sales" numeric DEFAULT 0,
  	"search_text" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"deleted_at" timestamp(3) with time zone,
  	"_status" "enum_products_status" DEFAULT 'draft'
  );
  
  CREATE TABLE "products_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer,
  	"products_id" integer,
  	"variant_types_id" integer,
  	"product_categories_id" integer,
  	"product_tags_id" integer,
  	"variant_options_id" integer
  );
  
  CREATE TABLE "_products_v_version_bundle_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"product_id" integer,
  	"variant_id" integer,
  	"quantity" numeric DEFAULT 1,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_custom_options_choices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"extra_price" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_custom_options" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"type" "enum__products_v_version_custom_options_type" DEFAULT 'text',
  	"extra_price" numeric,
  	"required" boolean DEFAULT false,
  	"max_length" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_tier_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"min_qty" numeric,
  	"type" "enum__products_v_version_tier_prices_type" DEFAULT 'percent',
  	"value" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_group_prices" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"group_id" integer,
  	"price" numeric,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_downloads" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"file_id" integer,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v_version_specs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"attribute_id" integer,
  	"value" varchar,
  	"_uuid" varchar
  );
  
  CREATE TABLE "_products_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_title" varchar,
  	"version_product_type" "enum__products_v_version_product_type" DEFAULT 'simple',
  	"version_short_description" varchar,
  	"version_description" jsonb,
  	"version_price" numeric,
  	"version_sale_price" numeric,
  	"version_sale_start" timestamp(3) with time zone,
  	"version_sale_end" timestamp(3) with time zone,
  	"version_tax_class" varchar DEFAULT 'standard',
  	"version_external_url" varchar,
  	"version_external_button_text" varchar DEFAULT 'Buy now',
  	"version_is_gift_card" boolean DEFAULT false,
  	"version_enable_variants" boolean,
  	"version_sku" varchar,
  	"version_barcode" varchar,
  	"version_manage_stock" boolean DEFAULT true,
  	"version_backorders" "enum__products_v_version_backorders" DEFAULT 'no',
  	"version_low_stock_threshold" numeric,
  	"version_weight" numeric,
  	"version_length" numeric,
  	"version_width" numeric,
  	"version_height" numeric,
  	"version_inventory" numeric DEFAULT 0,
  	"version_min_qty" numeric,
  	"version_max_qty" numeric,
  	"version_supplier_id" integer,
  	"version_cost_price" numeric,
  	"version_download_limit" numeric,
  	"version_download_expiry_days" numeric,
  	"version_meta_title" varchar,
  	"version_meta_image_id" integer,
  	"version_meta_description" varchar,
  	"version_meta_focus_keyword" varchar,
  	"version_meta_og_title" varchar,
  	"version_meta_og_description" varchar,
  	"version_meta_canonical_u_r_l" varchar,
  	"version_meta_noindex" boolean DEFAULT false,
  	"version_brand_id" integer,
  	"version_featured" boolean DEFAULT false,
  	"version_published_at" timestamp(3) with time zone,
  	"version_admin_notes" varchar,
  	"version_generate_slug" boolean DEFAULT true,
  	"version_slug" varchar,
  	"version_price_from" numeric,
  	"version_price_to" numeric,
  	"version_in_stock" boolean DEFAULT true,
  	"version_rating_average" numeric DEFAULT 0,
  	"version_rating_count" numeric DEFAULT 0,
  	"version_total_sales" numeric DEFAULT 0,
  	"version_search_text" varchar,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"version_deleted_at" timestamp(3) with time zone,
  	"version__status" "enum__products_v_version_status" DEFAULT 'draft',
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"latest" boolean,
  	"autosave" boolean
  );
  
  CREATE TABLE "_products_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"media_id" integer,
  	"products_id" integer,
  	"variant_types_id" integer,
  	"product_categories_id" integer,
  	"product_tags_id" integer,
  	"variant_options_id" integer
  );
  
  CREATE TABLE "carts_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"product_id" integer,
  	"variant_id" integer,
  	"quantity" numeric DEFAULT 1 NOT NULL,
  	"item_id" varchar,
  	"options" jsonb
  );
  
  CREATE TABLE "carts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"secret" varchar,
  	"customer_id" integer,
  	"purchased_at" timestamp(3) with time zone,
  	"subtotal" numeric,
  	"currency" "enum_carts_currency" DEFAULT 'EUR',
  	"customer_email" varchar,
  	"checkout" jsonb,
  	"recovery_token" varchar,
  	"reminder_sent_at" timestamp(3) with time zone,
  	"order_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "orders_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"product_id" integer,
  	"variant_id" integer,
  	"sku" varchar,
  	"quantity" numeric DEFAULT 1 NOT NULL,
  	"unit_price" numeric DEFAULT 0,
  	"discount" numeric DEFAULT 0,
  	"tax" numeric DEFAULT 0,
  	"total" numeric DEFAULT 0,
  	"options" jsonb,
  	"tax_class" varchar,
  	"shippable" boolean DEFAULT true,
  	"refunded_qty" numeric DEFAULT 0,
  	"gift_card" jsonb
  );
  
  CREATE TABLE "orders_coupons" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"code" varchar,
  	"amount" numeric DEFAULT 0,
  	"coupon_id" integer
  );
  
  CREATE TABLE "orders_gift_cards" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"code" varchar,
  	"amount" numeric DEFAULT 0,
  	"card_id" integer
  );
  
  CREATE TABLE "orders_tax_lines" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"rate" numeric,
  	"amount" numeric DEFAULT 0
  );
  
  CREATE TABLE "orders_refunds" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"amount" numeric DEFAULT 0,
  	"date" timestamp(3) with time zone,
  	"restocked" boolean,
  	"reason" varchar,
  	"items" jsonb,
  	"gateway_id" varchar,
  	"by_id" integer
  );
  
  CREATE TABLE "orders_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"note" varchar NOT NULL,
  	"customer_visible" boolean DEFAULT false,
  	"date" timestamp(3) with time zone,
  	"author" varchar,
  	"sent" boolean DEFAULT false
  );
  
  CREATE TABLE "orders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order_number" varchar,
  	"status" "enum_orders_status" DEFAULT 'pending' NOT NULL,
  	"custom_status_id" integer,
  	"recalculate" boolean DEFAULT false,
  	"subtotal" numeric DEFAULT 0,
  	"discount_total" numeric DEFAULT 0,
  	"shipping_total" numeric DEFAULT 0,
  	"tax_total" numeric DEFAULT 0,
  	"gift_card_total" numeric DEFAULT 0,
  	"points_total" numeric DEFAULT 0,
  	"fee_total" numeric DEFAULT 0,
  	"refunded_total" numeric DEFAULT 0,
  	"prices_include_tax" boolean DEFAULT true,
  	"customer_note" varchar,
  	"customer_name" varchar,
  	"customer_phone" varchar,
  	"billing_address_title" varchar,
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
  	"shipping_address_title" varchar,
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
  	"shipping_method_title" varchar,
  	"shipping_method_type" varchar,
  	"shipping_method_pickup_address" varchar,
  	"payment_method" "enum_orders_payment_method",
  	"payment_status" "enum_orders_payment_status" DEFAULT 'unpaid',
  	"paid_at" timestamp(3) with time zone,
  	"payment_reference" varchar,
  	"payment_session" varchar,
  	"exchange_rate" numeric DEFAULT 1,
  	"points_used" numeric DEFAULT 0,
  	"points_earned" numeric DEFAULT 0,
  	"tracking_carrier" varchar,
  	"tracking_number" varchar,
  	"tracking_url" varchar,
  	"customer_id" integer,
  	"customer_email" varchar,
  	"amount" numeric,
  	"currency" "enum_orders_currency" DEFAULT 'EUR',
  	"email_customer" boolean DEFAULT false,
  	"invoice_number" varchar,
  	"invoice_date" timestamp(3) with time zone,
  	"created_via" "enum_orders_created_via" DEFAULT 'admin',
  	"stock_reduced" boolean DEFAULT false,
  	"coupons_counted" boolean DEFAULT false,
  	"points_awarded" boolean DEFAULT false,
  	"downloads_granted" boolean DEFAULT false,
  	"gift_cards_issued" boolean DEFAULT false,
  	"sales_counted" boolean DEFAULT false,
  	"balances_returned" boolean DEFAULT false,
  	"access_token" varchar,
  	"abandoned_cart_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "orders_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"transactions_id" integer
  );
  
  CREATE TABLE "transactions_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"product_id" integer,
  	"variant_id" integer,
  	"quantity" numeric DEFAULT 1 NOT NULL
  );
  
  CREATE TABLE "transactions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"billing_address_title" varchar,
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
  	"status" "enum_transactions_status" DEFAULT 'pending' NOT NULL,
  	"customer_id" integer,
  	"customer_email" varchar,
  	"order_id" integer,
  	"cart_id" integer,
  	"amount" numeric,
  	"currency" "enum_transactions_currency" DEFAULT 'EUR',
  	"payment_method" "enum_transactions_payment_method",
  	"kind" "enum_transactions_kind" DEFAULT 'payment',
  	"reference" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "store_settings_currencies" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"code" "enum_store_settings_currencies_code" NOT NULL,
  	"rate" numeric NOT NULL,
  	"enabled" boolean DEFAULT true
  );
  
  CREATE TABLE "store_settings_sell_to_countries" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_store_settings_sell_to_countries",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "store_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"shop_title" varchar DEFAULT 'Shop',
  	"products_per_page" numeric DEFAULT 24,
  	"shop_intro" varchar,
  	"base_currency" "enum_store_settings_base_currency" DEFAULT 'EUR' NOT NULL,
  	"store_country" "enum_store_settings_store_country" DEFAULT 'IE',
  	"store_address" varchar,
  	"weight_unit" "enum_store_settings_weight_unit" DEFAULT 'kg',
  	"dimension_unit" "enum_store_settings_dimension_unit" DEFAULT 'cm',
  	"enable_reviews" boolean DEFAULT true,
  	"reviews_verified_only" boolean DEFAULT false,
  	"enable_wishlist" boolean DEFAULT true,
  	"enable_compare" boolean DEFAULT true,
  	"guest_checkout" boolean DEFAULT true,
  	"allow_registration" boolean DEFAULT true,
  	"order_notes" boolean DEFAULT true,
  	"minimum_order" numeric,
  	"terms_page_id" integer,
  	"thank_you_text" varchar DEFAULT 'Thank you. Your order has been received.',
  	"order_number_prefix" varchar DEFAULT '',
  	"next_order_number" numeric DEFAULT 1001,
  	"stripe_enabled" boolean DEFAULT false,
  	"stripe_title" varchar DEFAULT 'Card',
  	"stripe_secret_key" varchar,
  	"stripe_webhook_secret" varchar,
  	"paypal_enabled" boolean DEFAULT false,
  	"paypal_title" varchar DEFAULT 'PayPal',
  	"paypal_sandbox" boolean DEFAULT true,
  	"paypal_client_id" varchar,
  	"paypal_secret" varchar,
  	"bank_enabled" boolean DEFAULT false,
  	"bank_title" varchar DEFAULT 'Bank transfer',
  	"bank_instructions" varchar DEFAULT 'Please pay into the account below and use your order number as the reference. We send your order once the money arrives.',
  	"bank_details" varchar,
  	"cod_enabled" boolean DEFAULT false,
  	"cod_title" varchar DEFAULT 'Cash on delivery',
  	"cod_instructions" varchar DEFAULT 'Pay in cash when your order arrives.',
  	"cod_fee" numeric,
  	"enable_tax" boolean DEFAULT true,
  	"prices_include_tax" boolean DEFAULT true,
  	"display_prices" "enum_store_settings_display_prices" DEFAULT 'incl',
  	"tax_based_on" "enum_store_settings_tax_based_on" DEFAULT 'shipping',
  	"tax_suffix" varchar DEFAULT 'incl. VAT',
  	"low_stock_threshold" numeric DEFAULT 2,
  	"show_stock_count" boolean DEFAULT true,
  	"hide_out_of_stock" boolean DEFAULT false,
  	"notify_email" varchar,
  	"email_footer" varchar,
  	"abandoned_cart_emails" boolean DEFAULT false,
  	"abandoned_cart_hours" numeric DEFAULT 4,
  	"invoice_company" varchar,
  	"vat_number" varchar,
  	"invoice_prefix" varchar DEFAULT 'INV-',
  	"next_invoice_number" numeric DEFAULT 1,
  	"invoice_footer" varchar,
  	"attach_invoice" boolean DEFAULT true,
  	"rewards_enabled" boolean DEFAULT false,
  	"points_per_unit" numeric DEFAULT 1,
  	"point_value" numeric DEFAULT 0.01,
  	"min_points_to_redeem" numeric DEFAULT 100,
  	"signup_points" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "products_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "products_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "products_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "products_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "variants_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "variants_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "variants_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "variants_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_categories_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_categories_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_categories_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_categories_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "brands_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "brands_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "brands_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "brands_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_tags_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_tags_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_tags_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_tags_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "coupons_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "coupons_create" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "coupons_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "coupons_delete" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "orders_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "orders_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_reviews_find" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_reviews_update" boolean DEFAULT false;
  ALTER TABLE "payload_mcp_api_keys" ADD COLUMN "product_reviews_delete" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "customers_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "product_categories_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "brands_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "product_tags_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "spec_groups_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "spec_attributes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "customer_groups_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tax_classes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tax_rates_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "product_files_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "customer_uploads_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "store_emails_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "order_statuses_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "coupons_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "gift_cards_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "reward_transactions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "shipping_zones_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "product_reviews_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "stock_movements_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "suppliers_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "purchase_orders_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "return_requests_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "download_grants_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "addresses_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "variants_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "variant_types_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "variant_options_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "products_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "carts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "orders_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "transactions_id" integer;
  ALTER TABLE "payload_preferences_rels" ADD COLUMN "customers_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN "enable_store" boolean DEFAULT false;
  ALTER TABLE "customers_sessions" ADD CONSTRAINT "customers_sessions_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "customers" ADD CONSTRAINT "customers_group_id_customer_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."customer_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "customers_rels" ADD CONSTRAINT "customers_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "customers_rels" ADD CONSTRAINT "customers_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_categories_breadcrumbs" ADD CONSTRAINT "product_categories_breadcrumbs_doc_id_product_categories_id_fk" FOREIGN KEY ("doc_id") REFERENCES "public"."product_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "product_categories_breadcrumbs" ADD CONSTRAINT "product_categories_breadcrumbs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "product_categories" ADD CONSTRAINT "product_categories_parent_id_product_categories_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."product_categories"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brands" ADD CONSTRAINT "brands_logo_id_media_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "brands" ADD CONSTRAINT "brands_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "spec_attributes" ADD CONSTRAINT "spec_attributes_group_id_spec_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."spec_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "coupons_rels" ADD CONSTRAINT "coupons_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."coupons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "coupons_rels" ADD CONSTRAINT "coupons_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "coupons_rels" ADD CONSTRAINT "coupons_rels_product_categories_fk" FOREIGN KEY ("product_categories_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gift_cards_usage" ADD CONSTRAINT "gift_cards_usage_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."gift_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "gift_cards" ADD CONSTRAINT "gift_cards_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reward_transactions" ADD CONSTRAINT "reward_transactions_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "reward_transactions" ADD CONSTRAINT "reward_transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "shipping_zones_countries" ADD CONSTRAINT "shipping_zones_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."shipping_zones"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shipping_zones_methods_weight_rates" ADD CONSTRAINT "shipping_zones_methods_weight_rates_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shipping_zones_methods"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "shipping_zones_methods" ADD CONSTRAINT "shipping_zones_methods_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."shipping_zones"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_reviews" ADD CONSTRAINT "product_reviews_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "product_reviews" ADD CONSTRAINT "product_reviews_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "product_reviews_rels" ADD CONSTRAINT "product_reviews_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."product_reviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "product_reviews_rels" ADD CONSTRAINT "product_reviews_rels_customer_uploads_fk" FOREIGN KEY ("customer_uploads_id") REFERENCES "public"."customer_uploads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_purchase_order_id_purchase_orders_id_fk" FOREIGN KEY ("purchase_order_id") REFERENCES "public"."purchase_orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_return_request_id_return_requests_id_fk" FOREIGN KEY ("return_request_id") REFERENCES "public"."return_requests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "purchase_orders_items" ADD CONSTRAINT "purchase_orders_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "purchase_orders_items" ADD CONSTRAINT "purchase_orders_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "purchase_orders_items" ADD CONSTRAINT "purchase_orders_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."purchase_orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "return_requests_items" ADD CONSTRAINT "return_requests_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."return_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "return_requests" ADD CONSTRAINT "return_requests_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "download_grants" ADD CONSTRAINT "download_grants_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "download_grants" ADD CONSTRAINT "download_grants_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "download_grants" ADD CONSTRAINT "download_grants_file_id_product_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."product_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "download_grants" ADD CONSTRAINT "download_grants_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "addresses" ADD CONSTRAINT "addresses_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "variants" ADD CONSTRAINT "variants_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "variants_rels" ADD CONSTRAINT "variants_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variants_rels" ADD CONSTRAINT "variants_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variants_rels" ADD CONSTRAINT "variants_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v" ADD CONSTRAINT "_variants_v_parent_id_variants_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_variants_v" ADD CONSTRAINT "_variants_v_version_product_id_products_id_fk" FOREIGN KEY ("version_product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_variants_v_rels" ADD CONSTRAINT "_variants_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_variants_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v_rels" ADD CONSTRAINT "_variants_v_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_variants_v_rels" ADD CONSTRAINT "_variants_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "variant_options" ADD CONSTRAINT "variant_options_variant_type_id_variant_types_id_fk" FOREIGN KEY ("variant_type_id") REFERENCES "public"."variant_types"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_bundle_items" ADD CONSTRAINT "products_bundle_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_bundle_items" ADD CONSTRAINT "products_bundle_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_bundle_items" ADD CONSTRAINT "products_bundle_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_custom_options_choices" ADD CONSTRAINT "products_custom_options_choices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products_custom_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_custom_options" ADD CONSTRAINT "products_custom_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_tier_prices" ADD CONSTRAINT "products_tier_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_group_prices" ADD CONSTRAINT "products_group_prices_group_id_customer_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."customer_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_group_prices" ADD CONSTRAINT "products_group_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_downloads" ADD CONSTRAINT "products_downloads_file_id_product_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."product_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_downloads" ADD CONSTRAINT "products_downloads_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_specs" ADD CONSTRAINT "products_specs_attribute_id_spec_attributes_id_fk" FOREIGN KEY ("attribute_id") REFERENCES "public"."spec_attributes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_specs" ADD CONSTRAINT "products_specs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_supplier_id_suppliers_id_fk" FOREIGN KEY ("supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_meta_image_id_media_id_fk" FOREIGN KEY ("meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products" ADD CONSTRAINT "products_brand_id_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_variant_types_fk" FOREIGN KEY ("variant_types_id") REFERENCES "public"."variant_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_product_categories_fk" FOREIGN KEY ("product_categories_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_product_tags_fk" FOREIGN KEY ("product_tags_id") REFERENCES "public"."product_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "products_rels" ADD CONSTRAINT "products_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_bundle_items" ADD CONSTRAINT "_products_v_version_bundle_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_version_bundle_items" ADD CONSTRAINT "_products_v_version_bundle_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_version_bundle_items" ADD CONSTRAINT "_products_v_version_bundle_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_custom_options_choices" ADD CONSTRAINT "_products_v_version_custom_options_choices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v_version_custom_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_custom_options" ADD CONSTRAINT "_products_v_version_custom_options_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_tier_prices" ADD CONSTRAINT "_products_v_version_tier_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_group_prices" ADD CONSTRAINT "_products_v_version_group_prices_group_id_customer_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."customer_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_version_group_prices" ADD CONSTRAINT "_products_v_version_group_prices_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_downloads" ADD CONSTRAINT "_products_v_version_downloads_file_id_product_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."product_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_version_downloads" ADD CONSTRAINT "_products_v_version_downloads_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_version_specs" ADD CONSTRAINT "_products_v_version_specs_attribute_id_spec_attributes_id_fk" FOREIGN KEY ("attribute_id") REFERENCES "public"."spec_attributes"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_version_specs" ADD CONSTRAINT "_products_v_version_specs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_parent_id_products_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_version_supplier_id_suppliers_id_fk" FOREIGN KEY ("version_supplier_id") REFERENCES "public"."suppliers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_version_meta_image_id_media_id_fk" FOREIGN KEY ("version_meta_image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v" ADD CONSTRAINT "_products_v_version_brand_id_brands_id_fk" FOREIGN KEY ("version_brand_id") REFERENCES "public"."brands"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_products_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_media_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_variant_types_fk" FOREIGN KEY ("variant_types_id") REFERENCES "public"."variant_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_product_categories_fk" FOREIGN KEY ("product_categories_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_product_tags_fk" FOREIGN KEY ("product_tags_id") REFERENCES "public"."product_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_products_v_rels" ADD CONSTRAINT "_products_v_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "carts_items" ADD CONSTRAINT "carts_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "carts" ADD CONSTRAINT "carts_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "carts" ADD CONSTRAINT "carts_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_coupons" ADD CONSTRAINT "orders_coupons_coupon_id_coupons_id_fk" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_coupons" ADD CONSTRAINT "orders_coupons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_gift_cards" ADD CONSTRAINT "orders_gift_cards_card_id_gift_cards_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."gift_cards"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_gift_cards" ADD CONSTRAINT "orders_gift_cards_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_tax_lines" ADD CONSTRAINT "orders_tax_lines_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_refunds" ADD CONSTRAINT "orders_refunds_by_id_users_id_fk" FOREIGN KEY ("by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_refunds" ADD CONSTRAINT "orders_refunds_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_notes" ADD CONSTRAINT "orders_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_custom_status_id_order_statuses_id_fk" FOREIGN KEY ("custom_status_id") REFERENCES "public"."order_statuses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_abandoned_cart_id_carts_id_fk" FOREIGN KEY ("abandoned_cart_id") REFERENCES "public"."carts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_rels" ADD CONSTRAINT "orders_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_rels" ADD CONSTRAINT "orders_rels_transactions_fk" FOREIGN KEY ("transactions_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "transactions_items" ADD CONSTRAINT "transactions_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions_items" ADD CONSTRAINT "transactions_items_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions_items" ADD CONSTRAINT "transactions_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "transactions" ADD CONSTRAINT "transactions_cart_id_carts_id_fk" FOREIGN KEY ("cart_id") REFERENCES "public"."carts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "store_settings_currencies" ADD CONSTRAINT "store_settings_currencies_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."store_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings_sell_to_countries" ADD CONSTRAINT "store_settings_sell_to_countries_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."store_settings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_terms_page_id_pages_id_fk" FOREIGN KEY ("terms_page_id") REFERENCES "public"."pages"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "customers_sessions_order_idx" ON "customers_sessions" USING btree ("_order");
  CREATE INDEX "customers_sessions_parent_id_idx" ON "customers_sessions" USING btree ("_parent_id");
  CREATE INDEX "customers_group_idx" ON "customers" USING btree ("group_id");
  CREATE INDEX "customers_updated_at_idx" ON "customers" USING btree ("updated_at");
  CREATE INDEX "customers_created_at_idx" ON "customers" USING btree ("created_at");
  CREATE UNIQUE INDEX "customers_email_idx" ON "customers" USING btree ("email");
  CREATE INDEX "customers_rels_order_idx" ON "customers_rels" USING btree ("order");
  CREATE INDEX "customers_rels_parent_idx" ON "customers_rels" USING btree ("parent_id");
  CREATE INDEX "customers_rels_path_idx" ON "customers_rels" USING btree ("path");
  CREATE INDEX "customers_rels_products_id_idx" ON "customers_rels" USING btree ("products_id");
  CREATE INDEX "product_categories_breadcrumbs_order_idx" ON "product_categories_breadcrumbs" USING btree ("_order");
  CREATE INDEX "product_categories_breadcrumbs_parent_id_idx" ON "product_categories_breadcrumbs" USING btree ("_parent_id");
  CREATE INDEX "product_categories_breadcrumbs_doc_idx" ON "product_categories_breadcrumbs" USING btree ("doc_id");
  CREATE INDEX "product_categories_image_idx" ON "product_categories" USING btree ("image_id");
  CREATE INDEX "product_categories_meta_meta_image_idx" ON "product_categories" USING btree ("meta_image_id");
  CREATE UNIQUE INDEX "product_categories_slug_idx" ON "product_categories" USING btree ("slug");
  CREATE INDEX "product_categories_parent_idx" ON "product_categories" USING btree ("parent_id");
  CREATE INDEX "product_categories_updated_at_idx" ON "product_categories" USING btree ("updated_at");
  CREATE INDEX "product_categories_created_at_idx" ON "product_categories" USING btree ("created_at");
  CREATE INDEX "brands_logo_idx" ON "brands" USING btree ("logo_id");
  CREATE INDEX "brands_meta_meta_image_idx" ON "brands" USING btree ("meta_image_id");
  CREATE UNIQUE INDEX "brands_slug_idx" ON "brands" USING btree ("slug");
  CREATE INDEX "brands_updated_at_idx" ON "brands" USING btree ("updated_at");
  CREATE INDEX "brands_created_at_idx" ON "brands" USING btree ("created_at");
  CREATE UNIQUE INDEX "product_tags_slug_idx" ON "product_tags" USING btree ("slug");
  CREATE INDEX "product_tags_updated_at_idx" ON "product_tags" USING btree ("updated_at");
  CREATE INDEX "product_tags_created_at_idx" ON "product_tags" USING btree ("created_at");
  CREATE INDEX "spec_groups_updated_at_idx" ON "spec_groups" USING btree ("updated_at");
  CREATE INDEX "spec_groups_created_at_idx" ON "spec_groups" USING btree ("created_at");
  CREATE INDEX "spec_attributes_group_idx" ON "spec_attributes" USING btree ("group_id");
  CREATE INDEX "spec_attributes_updated_at_idx" ON "spec_attributes" USING btree ("updated_at");
  CREATE INDEX "spec_attributes_created_at_idx" ON "spec_attributes" USING btree ("created_at");
  CREATE INDEX "customer_groups_updated_at_idx" ON "customer_groups" USING btree ("updated_at");
  CREATE INDEX "customer_groups_created_at_idx" ON "customer_groups" USING btree ("created_at");
  CREATE UNIQUE INDEX "tax_classes_key_idx" ON "tax_classes" USING btree ("key");
  CREATE INDEX "tax_classes_updated_at_idx" ON "tax_classes" USING btree ("updated_at");
  CREATE INDEX "tax_classes_created_at_idx" ON "tax_classes" USING btree ("created_at");
  CREATE INDEX "tax_rates_updated_at_idx" ON "tax_rates" USING btree ("updated_at");
  CREATE INDEX "tax_rates_created_at_idx" ON "tax_rates" USING btree ("created_at");
  CREATE INDEX "product_files_updated_at_idx" ON "product_files" USING btree ("updated_at");
  CREATE INDEX "product_files_created_at_idx" ON "product_files" USING btree ("created_at");
  CREATE UNIQUE INDEX "product_files_filename_idx" ON "product_files" USING btree ("filename");
  CREATE INDEX "customer_uploads_token_idx" ON "customer_uploads" USING btree ("token");
  CREATE INDEX "customer_uploads_updated_at_idx" ON "customer_uploads" USING btree ("updated_at");
  CREATE INDEX "customer_uploads_created_at_idx" ON "customer_uploads" USING btree ("created_at");
  CREATE UNIQUE INDEX "customer_uploads_filename_idx" ON "customer_uploads" USING btree ("filename");
  CREATE UNIQUE INDEX "store_emails_event_idx" ON "store_emails" USING btree ("event");
  CREATE INDEX "store_emails_updated_at_idx" ON "store_emails" USING btree ("updated_at");
  CREATE INDEX "store_emails_created_at_idx" ON "store_emails" USING btree ("created_at");
  CREATE INDEX "order_statuses_updated_at_idx" ON "order_statuses" USING btree ("updated_at");
  CREATE INDEX "order_statuses_created_at_idx" ON "order_statuses" USING btree ("created_at");
  CREATE UNIQUE INDEX "coupons_code_idx" ON "coupons" USING btree ("code");
  CREATE INDEX "coupons_updated_at_idx" ON "coupons" USING btree ("updated_at");
  CREATE INDEX "coupons_created_at_idx" ON "coupons" USING btree ("created_at");
  CREATE INDEX "coupons_rels_order_idx" ON "coupons_rels" USING btree ("order");
  CREATE INDEX "coupons_rels_parent_idx" ON "coupons_rels" USING btree ("parent_id");
  CREATE INDEX "coupons_rels_path_idx" ON "coupons_rels" USING btree ("path");
  CREATE INDEX "coupons_rels_products_id_idx" ON "coupons_rels" USING btree ("products_id");
  CREATE INDEX "coupons_rels_product_categories_id_idx" ON "coupons_rels" USING btree ("product_categories_id");
  CREATE INDEX "gift_cards_usage_order_idx" ON "gift_cards_usage" USING btree ("_order");
  CREATE INDEX "gift_cards_usage_parent_id_idx" ON "gift_cards_usage" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "gift_cards_code_idx" ON "gift_cards" USING btree ("code");
  CREATE INDEX "gift_cards_order_idx" ON "gift_cards" USING btree ("order_id");
  CREATE INDEX "gift_cards_updated_at_idx" ON "gift_cards" USING btree ("updated_at");
  CREATE INDEX "gift_cards_created_at_idx" ON "gift_cards" USING btree ("created_at");
  CREATE INDEX "reward_transactions_customer_idx" ON "reward_transactions" USING btree ("customer_id");
  CREATE INDEX "reward_transactions_order_idx" ON "reward_transactions" USING btree ("order_id");
  CREATE INDEX "reward_transactions_updated_at_idx" ON "reward_transactions" USING btree ("updated_at");
  CREATE INDEX "reward_transactions_created_at_idx" ON "reward_transactions" USING btree ("created_at");
  CREATE INDEX "shipping_zones_countries_order_idx" ON "shipping_zones_countries" USING btree ("order");
  CREATE INDEX "shipping_zones_countries_parent_idx" ON "shipping_zones_countries" USING btree ("parent_id");
  CREATE INDEX "shipping_zones_methods_weight_rates_order_idx" ON "shipping_zones_methods_weight_rates" USING btree ("_order");
  CREATE INDEX "shipping_zones_methods_weight_rates_parent_id_idx" ON "shipping_zones_methods_weight_rates" USING btree ("_parent_id");
  CREATE INDEX "shipping_zones_methods_order_idx" ON "shipping_zones_methods" USING btree ("_order");
  CREATE INDEX "shipping_zones_methods_parent_id_idx" ON "shipping_zones_methods" USING btree ("_parent_id");
  CREATE INDEX "shipping_zones_updated_at_idx" ON "shipping_zones" USING btree ("updated_at");
  CREATE INDEX "shipping_zones_created_at_idx" ON "shipping_zones" USING btree ("created_at");
  CREATE INDEX "product_reviews_product_idx" ON "product_reviews" USING btree ("product_id");
  CREATE INDEX "product_reviews_status_idx" ON "product_reviews" USING btree ("status");
  CREATE INDEX "product_reviews_customer_idx" ON "product_reviews" USING btree ("customer_id");
  CREATE INDEX "product_reviews_updated_at_idx" ON "product_reviews" USING btree ("updated_at");
  CREATE INDEX "product_reviews_created_at_idx" ON "product_reviews" USING btree ("created_at");
  CREATE INDEX "product_reviews_rels_order_idx" ON "product_reviews_rels" USING btree ("order");
  CREATE INDEX "product_reviews_rels_parent_idx" ON "product_reviews_rels" USING btree ("parent_id");
  CREATE INDEX "product_reviews_rels_path_idx" ON "product_reviews_rels" USING btree ("path");
  CREATE INDEX "product_reviews_rels_customer_uploads_id_idx" ON "product_reviews_rels" USING btree ("customer_uploads_id");
  CREATE INDEX "stock_movements_product_idx" ON "stock_movements" USING btree ("product_id");
  CREATE INDEX "stock_movements_variant_idx" ON "stock_movements" USING btree ("variant_id");
  CREATE INDEX "stock_movements_reason_idx" ON "stock_movements" USING btree ("reason");
  CREATE INDEX "stock_movements_order_idx" ON "stock_movements" USING btree ("order_id");
  CREATE INDEX "stock_movements_purchase_order_idx" ON "stock_movements" USING btree ("purchase_order_id");
  CREATE INDEX "stock_movements_return_request_idx" ON "stock_movements" USING btree ("return_request_id");
  CREATE INDEX "stock_movements_user_idx" ON "stock_movements" USING btree ("user_id");
  CREATE INDEX "stock_movements_updated_at_idx" ON "stock_movements" USING btree ("updated_at");
  CREATE INDEX "stock_movements_created_at_idx" ON "stock_movements" USING btree ("created_at");
  CREATE INDEX "suppliers_updated_at_idx" ON "suppliers" USING btree ("updated_at");
  CREATE INDEX "suppliers_created_at_idx" ON "suppliers" USING btree ("created_at");
  CREATE INDEX "purchase_orders_items_order_idx" ON "purchase_orders_items" USING btree ("_order");
  CREATE INDEX "purchase_orders_items_parent_id_idx" ON "purchase_orders_items" USING btree ("_parent_id");
  CREATE INDEX "purchase_orders_items_product_idx" ON "purchase_orders_items" USING btree ("product_id");
  CREATE INDEX "purchase_orders_items_variant_idx" ON "purchase_orders_items" USING btree ("variant_id");
  CREATE INDEX "purchase_orders_supplier_idx" ON "purchase_orders" USING btree ("supplier_id");
  CREATE INDEX "purchase_orders_updated_at_idx" ON "purchase_orders" USING btree ("updated_at");
  CREATE INDEX "purchase_orders_created_at_idx" ON "purchase_orders" USING btree ("created_at");
  CREATE INDEX "return_requests_items_order_idx" ON "return_requests_items" USING btree ("_order");
  CREATE INDEX "return_requests_items_parent_id_idx" ON "return_requests_items" USING btree ("_parent_id");
  CREATE INDEX "return_requests_order_idx" ON "return_requests" USING btree ("order_id");
  CREATE INDEX "return_requests_status_idx" ON "return_requests" USING btree ("status");
  CREATE INDEX "return_requests_customer_idx" ON "return_requests" USING btree ("customer_id");
  CREATE INDEX "return_requests_updated_at_idx" ON "return_requests" USING btree ("updated_at");
  CREATE INDEX "return_requests_created_at_idx" ON "return_requests" USING btree ("created_at");
  CREATE INDEX "download_grants_order_idx" ON "download_grants" USING btree ("order_id");
  CREATE INDEX "download_grants_product_idx" ON "download_grants" USING btree ("product_id");
  CREATE INDEX "download_grants_file_idx" ON "download_grants" USING btree ("file_id");
  CREATE INDEX "download_grants_customer_idx" ON "download_grants" USING btree ("customer_id");
  CREATE UNIQUE INDEX "download_grants_token_idx" ON "download_grants" USING btree ("token");
  CREATE INDEX "download_grants_updated_at_idx" ON "download_grants" USING btree ("updated_at");
  CREATE INDEX "download_grants_created_at_idx" ON "download_grants" USING btree ("created_at");
  CREATE INDEX "addresses_customer_idx" ON "addresses" USING btree ("customer_id");
  CREATE INDEX "addresses_updated_at_idx" ON "addresses" USING btree ("updated_at");
  CREATE INDEX "addresses_created_at_idx" ON "addresses" USING btree ("created_at");
  CREATE INDEX "variants_product_idx" ON "variants" USING btree ("product_id");
  CREATE INDEX "variants_sku_idx" ON "variants" USING btree ("sku");
  CREATE INDEX "variants_barcode_idx" ON "variants" USING btree ("barcode");
  CREATE INDEX "variants_updated_at_idx" ON "variants" USING btree ("updated_at");
  CREATE INDEX "variants_created_at_idx" ON "variants" USING btree ("created_at");
  CREATE INDEX "variants_deleted_at_idx" ON "variants" USING btree ("deleted_at");
  CREATE INDEX "variants__status_idx" ON "variants" USING btree ("_status");
  CREATE INDEX "variants_rels_order_idx" ON "variants_rels" USING btree ("order");
  CREATE INDEX "variants_rels_parent_idx" ON "variants_rels" USING btree ("parent_id");
  CREATE INDEX "variants_rels_path_idx" ON "variants_rels" USING btree ("path");
  CREATE INDEX "variants_rels_variant_options_id_idx" ON "variants_rels" USING btree ("variant_options_id");
  CREATE INDEX "variants_rels_media_id_idx" ON "variants_rels" USING btree ("media_id");
  CREATE INDEX "_variants_v_parent_idx" ON "_variants_v" USING btree ("parent_id");
  CREATE INDEX "_variants_v_version_version_product_idx" ON "_variants_v" USING btree ("version_product_id");
  CREATE INDEX "_variants_v_version_version_sku_idx" ON "_variants_v" USING btree ("version_sku");
  CREATE INDEX "_variants_v_version_version_barcode_idx" ON "_variants_v" USING btree ("version_barcode");
  CREATE INDEX "_variants_v_version_version_updated_at_idx" ON "_variants_v" USING btree ("version_updated_at");
  CREATE INDEX "_variants_v_version_version_created_at_idx" ON "_variants_v" USING btree ("version_created_at");
  CREATE INDEX "_variants_v_version_version_deleted_at_idx" ON "_variants_v" USING btree ("version_deleted_at");
  CREATE INDEX "_variants_v_version_version__status_idx" ON "_variants_v" USING btree ("version__status");
  CREATE INDEX "_variants_v_created_at_idx" ON "_variants_v" USING btree ("created_at");
  CREATE INDEX "_variants_v_updated_at_idx" ON "_variants_v" USING btree ("updated_at");
  CREATE INDEX "_variants_v_latest_idx" ON "_variants_v" USING btree ("latest");
  CREATE INDEX "_variants_v_autosave_idx" ON "_variants_v" USING btree ("autosave");
  CREATE INDEX "_variants_v_rels_order_idx" ON "_variants_v_rels" USING btree ("order");
  CREATE INDEX "_variants_v_rels_parent_idx" ON "_variants_v_rels" USING btree ("parent_id");
  CREATE INDEX "_variants_v_rels_path_idx" ON "_variants_v_rels" USING btree ("path");
  CREATE INDEX "_variants_v_rels_variant_options_id_idx" ON "_variants_v_rels" USING btree ("variant_options_id");
  CREATE INDEX "_variants_v_rels_media_id_idx" ON "_variants_v_rels" USING btree ("media_id");
  CREATE INDEX "variant_types_updated_at_idx" ON "variant_types" USING btree ("updated_at");
  CREATE INDEX "variant_types_created_at_idx" ON "variant_types" USING btree ("created_at");
  CREATE INDEX "variant_types_deleted_at_idx" ON "variant_types" USING btree ("deleted_at");
  CREATE INDEX "variant_options__variantoptions_options_order_idx" ON "variant_options" USING btree ("_variantoptions_options_order");
  CREATE INDEX "variant_options_variant_type_idx" ON "variant_options" USING btree ("variant_type_id");
  CREATE INDEX "variant_options_updated_at_idx" ON "variant_options" USING btree ("updated_at");
  CREATE INDEX "variant_options_created_at_idx" ON "variant_options" USING btree ("created_at");
  CREATE INDEX "variant_options_deleted_at_idx" ON "variant_options" USING btree ("deleted_at");
  CREATE INDEX "products_bundle_items_order_idx" ON "products_bundle_items" USING btree ("_order");
  CREATE INDEX "products_bundle_items_parent_id_idx" ON "products_bundle_items" USING btree ("_parent_id");
  CREATE INDEX "products_bundle_items_product_idx" ON "products_bundle_items" USING btree ("product_id");
  CREATE INDEX "products_bundle_items_variant_idx" ON "products_bundle_items" USING btree ("variant_id");
  CREATE INDEX "products_custom_options_choices_order_idx" ON "products_custom_options_choices" USING btree ("_order");
  CREATE INDEX "products_custom_options_choices_parent_id_idx" ON "products_custom_options_choices" USING btree ("_parent_id");
  CREATE INDEX "products_custom_options_order_idx" ON "products_custom_options" USING btree ("_order");
  CREATE INDEX "products_custom_options_parent_id_idx" ON "products_custom_options" USING btree ("_parent_id");
  CREATE INDEX "products_tier_prices_order_idx" ON "products_tier_prices" USING btree ("_order");
  CREATE INDEX "products_tier_prices_parent_id_idx" ON "products_tier_prices" USING btree ("_parent_id");
  CREATE INDEX "products_group_prices_order_idx" ON "products_group_prices" USING btree ("_order");
  CREATE INDEX "products_group_prices_parent_id_idx" ON "products_group_prices" USING btree ("_parent_id");
  CREATE INDEX "products_group_prices_group_idx" ON "products_group_prices" USING btree ("group_id");
  CREATE INDEX "products_downloads_order_idx" ON "products_downloads" USING btree ("_order");
  CREATE INDEX "products_downloads_parent_id_idx" ON "products_downloads" USING btree ("_parent_id");
  CREATE INDEX "products_downloads_file_idx" ON "products_downloads" USING btree ("file_id");
  CREATE INDEX "products_specs_order_idx" ON "products_specs" USING btree ("_order");
  CREATE INDEX "products_specs_parent_id_idx" ON "products_specs" USING btree ("_parent_id");
  CREATE INDEX "products_specs_attribute_idx" ON "products_specs" USING btree ("attribute_id");
  CREATE INDEX "products_product_type_idx" ON "products" USING btree ("product_type");
  CREATE INDEX "products_sku_idx" ON "products" USING btree ("sku");
  CREATE INDEX "products_barcode_idx" ON "products" USING btree ("barcode");
  CREATE INDEX "products_supplier_idx" ON "products" USING btree ("supplier_id");
  CREATE INDEX "products_meta_meta_image_idx" ON "products" USING btree ("meta_image_id");
  CREATE INDEX "products_brand_idx" ON "products" USING btree ("brand_id");
  CREATE INDEX "products_featured_idx" ON "products" USING btree ("featured");
  CREATE INDEX "products_published_at_idx" ON "products" USING btree ("published_at");
  CREATE UNIQUE INDEX "products_slug_idx" ON "products" USING btree ("slug");
  CREATE INDEX "products_price_from_idx" ON "products" USING btree ("price_from");
  CREATE INDEX "products_in_stock_idx" ON "products" USING btree ("in_stock");
  CREATE INDEX "products_rating_average_idx" ON "products" USING btree ("rating_average");
  CREATE INDEX "products_total_sales_idx" ON "products" USING btree ("total_sales");
  CREATE INDEX "products_search_text_idx" ON "products" USING btree ("search_text");
  CREATE INDEX "products_updated_at_idx" ON "products" USING btree ("updated_at");
  CREATE INDEX "products_created_at_idx" ON "products" USING btree ("created_at");
  CREATE INDEX "products_deleted_at_idx" ON "products" USING btree ("deleted_at");
  CREATE INDEX "products__status_idx" ON "products" USING btree ("_status");
  CREATE INDEX "products_rels_order_idx" ON "products_rels" USING btree ("order");
  CREATE INDEX "products_rels_parent_idx" ON "products_rels" USING btree ("parent_id");
  CREATE INDEX "products_rels_path_idx" ON "products_rels" USING btree ("path");
  CREATE INDEX "products_rels_media_id_idx" ON "products_rels" USING btree ("media_id");
  CREATE INDEX "products_rels_products_id_idx" ON "products_rels" USING btree ("products_id");
  CREATE INDEX "products_rels_variant_types_id_idx" ON "products_rels" USING btree ("variant_types_id");
  CREATE INDEX "products_rels_product_categories_id_idx" ON "products_rels" USING btree ("product_categories_id");
  CREATE INDEX "products_rels_product_tags_id_idx" ON "products_rels" USING btree ("product_tags_id");
  CREATE INDEX "products_rels_variant_options_id_idx" ON "products_rels" USING btree ("variant_options_id");
  CREATE INDEX "_products_v_version_bundle_items_order_idx" ON "_products_v_version_bundle_items" USING btree ("_order");
  CREATE INDEX "_products_v_version_bundle_items_parent_id_idx" ON "_products_v_version_bundle_items" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_bundle_items_product_idx" ON "_products_v_version_bundle_items" USING btree ("product_id");
  CREATE INDEX "_products_v_version_bundle_items_variant_idx" ON "_products_v_version_bundle_items" USING btree ("variant_id");
  CREATE INDEX "_products_v_version_custom_options_choices_order_idx" ON "_products_v_version_custom_options_choices" USING btree ("_order");
  CREATE INDEX "_products_v_version_custom_options_choices_parent_id_idx" ON "_products_v_version_custom_options_choices" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_custom_options_order_idx" ON "_products_v_version_custom_options" USING btree ("_order");
  CREATE INDEX "_products_v_version_custom_options_parent_id_idx" ON "_products_v_version_custom_options" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_tier_prices_order_idx" ON "_products_v_version_tier_prices" USING btree ("_order");
  CREATE INDEX "_products_v_version_tier_prices_parent_id_idx" ON "_products_v_version_tier_prices" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_group_prices_order_idx" ON "_products_v_version_group_prices" USING btree ("_order");
  CREATE INDEX "_products_v_version_group_prices_parent_id_idx" ON "_products_v_version_group_prices" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_group_prices_group_idx" ON "_products_v_version_group_prices" USING btree ("group_id");
  CREATE INDEX "_products_v_version_downloads_order_idx" ON "_products_v_version_downloads" USING btree ("_order");
  CREATE INDEX "_products_v_version_downloads_parent_id_idx" ON "_products_v_version_downloads" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_downloads_file_idx" ON "_products_v_version_downloads" USING btree ("file_id");
  CREATE INDEX "_products_v_version_specs_order_idx" ON "_products_v_version_specs" USING btree ("_order");
  CREATE INDEX "_products_v_version_specs_parent_id_idx" ON "_products_v_version_specs" USING btree ("_parent_id");
  CREATE INDEX "_products_v_version_specs_attribute_idx" ON "_products_v_version_specs" USING btree ("attribute_id");
  CREATE INDEX "_products_v_parent_idx" ON "_products_v" USING btree ("parent_id");
  CREATE INDEX "_products_v_version_version_product_type_idx" ON "_products_v" USING btree ("version_product_type");
  CREATE INDEX "_products_v_version_version_sku_idx" ON "_products_v" USING btree ("version_sku");
  CREATE INDEX "_products_v_version_version_barcode_idx" ON "_products_v" USING btree ("version_barcode");
  CREATE INDEX "_products_v_version_version_supplier_idx" ON "_products_v" USING btree ("version_supplier_id");
  CREATE INDEX "_products_v_version_meta_version_meta_image_idx" ON "_products_v" USING btree ("version_meta_image_id");
  CREATE INDEX "_products_v_version_version_brand_idx" ON "_products_v" USING btree ("version_brand_id");
  CREATE INDEX "_products_v_version_version_featured_idx" ON "_products_v" USING btree ("version_featured");
  CREATE INDEX "_products_v_version_version_published_at_idx" ON "_products_v" USING btree ("version_published_at");
  CREATE INDEX "_products_v_version_version_slug_idx" ON "_products_v" USING btree ("version_slug");
  CREATE INDEX "_products_v_version_version_price_from_idx" ON "_products_v" USING btree ("version_price_from");
  CREATE INDEX "_products_v_version_version_in_stock_idx" ON "_products_v" USING btree ("version_in_stock");
  CREATE INDEX "_products_v_version_version_rating_average_idx" ON "_products_v" USING btree ("version_rating_average");
  CREATE INDEX "_products_v_version_version_total_sales_idx" ON "_products_v" USING btree ("version_total_sales");
  CREATE INDEX "_products_v_version_version_search_text_idx" ON "_products_v" USING btree ("version_search_text");
  CREATE INDEX "_products_v_version_version_updated_at_idx" ON "_products_v" USING btree ("version_updated_at");
  CREATE INDEX "_products_v_version_version_created_at_idx" ON "_products_v" USING btree ("version_created_at");
  CREATE INDEX "_products_v_version_version_deleted_at_idx" ON "_products_v" USING btree ("version_deleted_at");
  CREATE INDEX "_products_v_version_version__status_idx" ON "_products_v" USING btree ("version__status");
  CREATE INDEX "_products_v_created_at_idx" ON "_products_v" USING btree ("created_at");
  CREATE INDEX "_products_v_updated_at_idx" ON "_products_v" USING btree ("updated_at");
  CREATE INDEX "_products_v_latest_idx" ON "_products_v" USING btree ("latest");
  CREATE INDEX "_products_v_autosave_idx" ON "_products_v" USING btree ("autosave");
  CREATE INDEX "_products_v_rels_order_idx" ON "_products_v_rels" USING btree ("order");
  CREATE INDEX "_products_v_rels_parent_idx" ON "_products_v_rels" USING btree ("parent_id");
  CREATE INDEX "_products_v_rels_path_idx" ON "_products_v_rels" USING btree ("path");
  CREATE INDEX "_products_v_rels_media_id_idx" ON "_products_v_rels" USING btree ("media_id");
  CREATE INDEX "_products_v_rels_products_id_idx" ON "_products_v_rels" USING btree ("products_id");
  CREATE INDEX "_products_v_rels_variant_types_id_idx" ON "_products_v_rels" USING btree ("variant_types_id");
  CREATE INDEX "_products_v_rels_product_categories_id_idx" ON "_products_v_rels" USING btree ("product_categories_id");
  CREATE INDEX "_products_v_rels_product_tags_id_idx" ON "_products_v_rels" USING btree ("product_tags_id");
  CREATE INDEX "_products_v_rels_variant_options_id_idx" ON "_products_v_rels" USING btree ("variant_options_id");
  CREATE INDEX "carts_items_order_idx" ON "carts_items" USING btree ("_order");
  CREATE INDEX "carts_items_parent_id_idx" ON "carts_items" USING btree ("_parent_id");
  CREATE INDEX "carts_items_product_idx" ON "carts_items" USING btree ("product_id");
  CREATE INDEX "carts_items_variant_idx" ON "carts_items" USING btree ("variant_id");
  CREATE INDEX "carts_secret_idx" ON "carts" USING btree ("secret");
  CREATE INDEX "carts_customer_idx" ON "carts" USING btree ("customer_id");
  CREATE INDEX "carts_customer_email_idx" ON "carts" USING btree ("customer_email");
  CREATE INDEX "carts_recovery_token_idx" ON "carts" USING btree ("recovery_token");
  CREATE INDEX "carts_order_idx" ON "carts" USING btree ("order_id");
  CREATE INDEX "carts_updated_at_idx" ON "carts" USING btree ("updated_at");
  CREATE INDEX "carts_created_at_idx" ON "carts" USING btree ("created_at");
  CREATE INDEX "orders_items_order_idx" ON "orders_items" USING btree ("_order");
  CREATE INDEX "orders_items_parent_id_idx" ON "orders_items" USING btree ("_parent_id");
  CREATE INDEX "orders_items_product_idx" ON "orders_items" USING btree ("product_id");
  CREATE INDEX "orders_items_variant_idx" ON "orders_items" USING btree ("variant_id");
  CREATE INDEX "orders_coupons_order_idx" ON "orders_coupons" USING btree ("_order");
  CREATE INDEX "orders_coupons_parent_id_idx" ON "orders_coupons" USING btree ("_parent_id");
  CREATE INDEX "orders_coupons_coupon_idx" ON "orders_coupons" USING btree ("coupon_id");
  CREATE INDEX "orders_gift_cards_order_idx" ON "orders_gift_cards" USING btree ("_order");
  CREATE INDEX "orders_gift_cards_parent_id_idx" ON "orders_gift_cards" USING btree ("_parent_id");
  CREATE INDEX "orders_gift_cards_card_idx" ON "orders_gift_cards" USING btree ("card_id");
  CREATE INDEX "orders_tax_lines_order_idx" ON "orders_tax_lines" USING btree ("_order");
  CREATE INDEX "orders_tax_lines_parent_id_idx" ON "orders_tax_lines" USING btree ("_parent_id");
  CREATE INDEX "orders_refunds_order_idx" ON "orders_refunds" USING btree ("_order");
  CREATE INDEX "orders_refunds_parent_id_idx" ON "orders_refunds" USING btree ("_parent_id");
  CREATE INDEX "orders_refunds_by_idx" ON "orders_refunds" USING btree ("by_id");
  CREATE INDEX "orders_notes_order_idx" ON "orders_notes" USING btree ("_order");
  CREATE INDEX "orders_notes_parent_id_idx" ON "orders_notes" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "orders_order_number_idx" ON "orders" USING btree ("order_number");
  CREATE INDEX "orders_status_idx" ON "orders" USING btree ("status");
  CREATE INDEX "orders_custom_status_idx" ON "orders" USING btree ("custom_status_id");
  CREATE INDEX "orders_payment_status_idx" ON "orders" USING btree ("payment_status");
  CREATE INDEX "orders_customer_idx" ON "orders" USING btree ("customer_id");
  CREATE INDEX "orders_customer_email_idx" ON "orders" USING btree ("customer_email");
  CREATE INDEX "orders_access_token_idx" ON "orders" USING btree ("access_token");
  CREATE INDEX "orders_abandoned_cart_idx" ON "orders" USING btree ("abandoned_cart_id");
  CREATE INDEX "orders_updated_at_idx" ON "orders" USING btree ("updated_at");
  CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");
  CREATE INDEX "orders_rels_order_idx" ON "orders_rels" USING btree ("order");
  CREATE INDEX "orders_rels_parent_idx" ON "orders_rels" USING btree ("parent_id");
  CREATE INDEX "orders_rels_path_idx" ON "orders_rels" USING btree ("path");
  CREATE INDEX "orders_rels_transactions_id_idx" ON "orders_rels" USING btree ("transactions_id");
  CREATE INDEX "transactions_items_order_idx" ON "transactions_items" USING btree ("_order");
  CREATE INDEX "transactions_items_parent_id_idx" ON "transactions_items" USING btree ("_parent_id");
  CREATE INDEX "transactions_items_product_idx" ON "transactions_items" USING btree ("product_id");
  CREATE INDEX "transactions_items_variant_idx" ON "transactions_items" USING btree ("variant_id");
  CREATE INDEX "transactions_customer_idx" ON "transactions" USING btree ("customer_id");
  CREATE INDEX "transactions_order_idx" ON "transactions" USING btree ("order_id");
  CREATE INDEX "transactions_cart_idx" ON "transactions" USING btree ("cart_id");
  CREATE INDEX "transactions_updated_at_idx" ON "transactions" USING btree ("updated_at");
  CREATE INDEX "transactions_created_at_idx" ON "transactions" USING btree ("created_at");
  CREATE INDEX "store_settings_currencies_order_idx" ON "store_settings_currencies" USING btree ("_order");
  CREATE INDEX "store_settings_currencies_parent_id_idx" ON "store_settings_currencies" USING btree ("_parent_id");
  CREATE INDEX "store_settings_sell_to_countries_order_idx" ON "store_settings_sell_to_countries" USING btree ("order");
  CREATE INDEX "store_settings_sell_to_countries_parent_idx" ON "store_settings_sell_to_countries" USING btree ("parent_id");
  CREATE INDEX "store_settings_terms_page_idx" ON "store_settings" USING btree ("terms_page_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_customers_fk" FOREIGN KEY ("customers_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_product_categories_fk" FOREIGN KEY ("product_categories_id") REFERENCES "public"."product_categories"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_brands_fk" FOREIGN KEY ("brands_id") REFERENCES "public"."brands"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_product_tags_fk" FOREIGN KEY ("product_tags_id") REFERENCES "public"."product_tags"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_spec_groups_fk" FOREIGN KEY ("spec_groups_id") REFERENCES "public"."spec_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_spec_attributes_fk" FOREIGN KEY ("spec_attributes_id") REFERENCES "public"."spec_attributes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_customer_groups_fk" FOREIGN KEY ("customer_groups_id") REFERENCES "public"."customer_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tax_classes_fk" FOREIGN KEY ("tax_classes_id") REFERENCES "public"."tax_classes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tax_rates_fk" FOREIGN KEY ("tax_rates_id") REFERENCES "public"."tax_rates"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_product_files_fk" FOREIGN KEY ("product_files_id") REFERENCES "public"."product_files"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_customer_uploads_fk" FOREIGN KEY ("customer_uploads_id") REFERENCES "public"."customer_uploads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_store_emails_fk" FOREIGN KEY ("store_emails_id") REFERENCES "public"."store_emails"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_order_statuses_fk" FOREIGN KEY ("order_statuses_id") REFERENCES "public"."order_statuses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_coupons_fk" FOREIGN KEY ("coupons_id") REFERENCES "public"."coupons"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_gift_cards_fk" FOREIGN KEY ("gift_cards_id") REFERENCES "public"."gift_cards"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_reward_transactions_fk" FOREIGN KEY ("reward_transactions_id") REFERENCES "public"."reward_transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_shipping_zones_fk" FOREIGN KEY ("shipping_zones_id") REFERENCES "public"."shipping_zones"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_product_reviews_fk" FOREIGN KEY ("product_reviews_id") REFERENCES "public"."product_reviews"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_stock_movements_fk" FOREIGN KEY ("stock_movements_id") REFERENCES "public"."stock_movements"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_suppliers_fk" FOREIGN KEY ("suppliers_id") REFERENCES "public"."suppliers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_purchase_orders_fk" FOREIGN KEY ("purchase_orders_id") REFERENCES "public"."purchase_orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_return_requests_fk" FOREIGN KEY ("return_requests_id") REFERENCES "public"."return_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_download_grants_fk" FOREIGN KEY ("download_grants_id") REFERENCES "public"."download_grants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_addresses_fk" FOREIGN KEY ("addresses_id") REFERENCES "public"."addresses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_variants_fk" FOREIGN KEY ("variants_id") REFERENCES "public"."variants"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_variant_types_fk" FOREIGN KEY ("variant_types_id") REFERENCES "public"."variant_types"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_variant_options_fk" FOREIGN KEY ("variant_options_id") REFERENCES "public"."variant_options"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_products_fk" FOREIGN KEY ("products_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_carts_fk" FOREIGN KEY ("carts_id") REFERENCES "public"."carts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_orders_fk" FOREIGN KEY ("orders_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_transactions_fk" FOREIGN KEY ("transactions_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_preferences_rels" ADD CONSTRAINT "payload_preferences_rels_customers_fk" FOREIGN KEY ("customers_id") REFERENCES "public"."customers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_customers_id_idx" ON "payload_locked_documents_rels" USING btree ("customers_id");
  CREATE INDEX "payload_locked_documents_rels_product_categories_id_idx" ON "payload_locked_documents_rels" USING btree ("product_categories_id");
  CREATE INDEX "payload_locked_documents_rels_brands_id_idx" ON "payload_locked_documents_rels" USING btree ("brands_id");
  CREATE INDEX "payload_locked_documents_rels_product_tags_id_idx" ON "payload_locked_documents_rels" USING btree ("product_tags_id");
  CREATE INDEX "payload_locked_documents_rels_spec_groups_id_idx" ON "payload_locked_documents_rels" USING btree ("spec_groups_id");
  CREATE INDEX "payload_locked_documents_rels_spec_attributes_id_idx" ON "payload_locked_documents_rels" USING btree ("spec_attributes_id");
  CREATE INDEX "payload_locked_documents_rels_customer_groups_id_idx" ON "payload_locked_documents_rels" USING btree ("customer_groups_id");
  CREATE INDEX "payload_locked_documents_rels_tax_classes_id_idx" ON "payload_locked_documents_rels" USING btree ("tax_classes_id");
  CREATE INDEX "payload_locked_documents_rels_tax_rates_id_idx" ON "payload_locked_documents_rels" USING btree ("tax_rates_id");
  CREATE INDEX "payload_locked_documents_rels_product_files_id_idx" ON "payload_locked_documents_rels" USING btree ("product_files_id");
  CREATE INDEX "payload_locked_documents_rels_customer_uploads_id_idx" ON "payload_locked_documents_rels" USING btree ("customer_uploads_id");
  CREATE INDEX "payload_locked_documents_rels_store_emails_id_idx" ON "payload_locked_documents_rels" USING btree ("store_emails_id");
  CREATE INDEX "payload_locked_documents_rels_order_statuses_id_idx" ON "payload_locked_documents_rels" USING btree ("order_statuses_id");
  CREATE INDEX "payload_locked_documents_rels_coupons_id_idx" ON "payload_locked_documents_rels" USING btree ("coupons_id");
  CREATE INDEX "payload_locked_documents_rels_gift_cards_id_idx" ON "payload_locked_documents_rels" USING btree ("gift_cards_id");
  CREATE INDEX "payload_locked_documents_rels_reward_transactions_id_idx" ON "payload_locked_documents_rels" USING btree ("reward_transactions_id");
  CREATE INDEX "payload_locked_documents_rels_shipping_zones_id_idx" ON "payload_locked_documents_rels" USING btree ("shipping_zones_id");
  CREATE INDEX "payload_locked_documents_rels_product_reviews_id_idx" ON "payload_locked_documents_rels" USING btree ("product_reviews_id");
  CREATE INDEX "payload_locked_documents_rels_stock_movements_id_idx" ON "payload_locked_documents_rels" USING btree ("stock_movements_id");
  CREATE INDEX "payload_locked_documents_rels_suppliers_id_idx" ON "payload_locked_documents_rels" USING btree ("suppliers_id");
  CREATE INDEX "payload_locked_documents_rels_purchase_orders_id_idx" ON "payload_locked_documents_rels" USING btree ("purchase_orders_id");
  CREATE INDEX "payload_locked_documents_rels_return_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("return_requests_id");
  CREATE INDEX "payload_locked_documents_rels_download_grants_id_idx" ON "payload_locked_documents_rels" USING btree ("download_grants_id");
  CREATE INDEX "payload_locked_documents_rels_addresses_id_idx" ON "payload_locked_documents_rels" USING btree ("addresses_id");
  CREATE INDEX "payload_locked_documents_rels_variants_id_idx" ON "payload_locked_documents_rels" USING btree ("variants_id");
  CREATE INDEX "payload_locked_documents_rels_variant_types_id_idx" ON "payload_locked_documents_rels" USING btree ("variant_types_id");
  CREATE INDEX "payload_locked_documents_rels_variant_options_id_idx" ON "payload_locked_documents_rels" USING btree ("variant_options_id");
  CREATE INDEX "payload_locked_documents_rels_products_id_idx" ON "payload_locked_documents_rels" USING btree ("products_id");
  CREATE INDEX "payload_locked_documents_rels_carts_id_idx" ON "payload_locked_documents_rels" USING btree ("carts_id");
  CREATE INDEX "payload_locked_documents_rels_orders_id_idx" ON "payload_locked_documents_rels" USING btree ("orders_id");
  CREATE INDEX "payload_locked_documents_rels_transactions_id_idx" ON "payload_locked_documents_rels" USING btree ("transactions_id");
  CREATE INDEX "payload_preferences_rels_customers_id_idx" ON "payload_preferences_rels" USING btree ("customers_id");`)

  // Fast shop search on large catalogues (words anywhere in the name, SKU or barcode).
  // Optional: skipped quietly when the database does not allow the pg_trgm extension.
  await db.execute(sql`
  DO $$
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_trgm;
    CREATE INDEX IF NOT EXISTS "products_search_text_trgm_idx" ON "products" USING gin ("search_text" gin_trgm_ops);
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Shop search index skipped: %', SQLERRM;
  END
  $$;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`DROP INDEX IF EXISTS "products_search_text_trgm_idx";`)
  await db.execute(sql`
   ALTER TABLE "customers_sessions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "customers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "customers_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_categories_breadcrumbs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_categories" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "brands" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_tags" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "spec_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "spec_attributes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "customer_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "tax_classes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "tax_rates" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_files" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "customer_uploads" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "store_emails" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "order_statuses" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "coupons" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "coupons_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gift_cards_usage" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "gift_cards" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "reward_transactions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shipping_zones_countries" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shipping_zones_methods_weight_rates" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shipping_zones_methods" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "shipping_zones" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_reviews" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "product_reviews_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "stock_movements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "suppliers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "purchase_orders_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "purchase_orders" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "return_requests_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "return_requests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "download_grants" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "addresses" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "variants" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "variants_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_variants_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_variants_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "variant_types" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "variant_options" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_bundle_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_custom_options_choices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_custom_options" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_tier_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_group_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_downloads" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_specs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "products_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_bundle_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_custom_options_choices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_custom_options" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_tier_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_group_prices" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_downloads" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_version_specs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_products_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "carts_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "carts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_coupons" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_gift_cards" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_tax_lines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_refunds" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_notes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "transactions_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "transactions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "store_settings_currencies" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "store_settings_sell_to_countries" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "store_settings" DISABLE ROW LEVEL SECURITY;
  DROP TABLE IF EXISTS "customers_sessions" CASCADE;
  DROP TABLE IF EXISTS "customers" CASCADE;
  DROP TABLE IF EXISTS "customers_rels" CASCADE;
  DROP TABLE IF EXISTS "product_categories_breadcrumbs" CASCADE;
  DROP TABLE IF EXISTS "product_categories" CASCADE;
  DROP TABLE IF EXISTS "brands" CASCADE;
  DROP TABLE IF EXISTS "product_tags" CASCADE;
  DROP TABLE IF EXISTS "spec_groups" CASCADE;
  DROP TABLE IF EXISTS "spec_attributes" CASCADE;
  DROP TABLE IF EXISTS "customer_groups" CASCADE;
  DROP TABLE IF EXISTS "tax_classes" CASCADE;
  DROP TABLE IF EXISTS "tax_rates" CASCADE;
  DROP TABLE IF EXISTS "product_files" CASCADE;
  DROP TABLE IF EXISTS "customer_uploads" CASCADE;
  DROP TABLE IF EXISTS "store_emails" CASCADE;
  DROP TABLE IF EXISTS "order_statuses" CASCADE;
  DROP TABLE IF EXISTS "coupons" CASCADE;
  DROP TABLE IF EXISTS "coupons_rels" CASCADE;
  DROP TABLE IF EXISTS "gift_cards_usage" CASCADE;
  DROP TABLE IF EXISTS "gift_cards" CASCADE;
  DROP TABLE IF EXISTS "reward_transactions" CASCADE;
  DROP TABLE IF EXISTS "shipping_zones_countries" CASCADE;
  DROP TABLE IF EXISTS "shipping_zones_methods_weight_rates" CASCADE;
  DROP TABLE IF EXISTS "shipping_zones_methods" CASCADE;
  DROP TABLE IF EXISTS "shipping_zones" CASCADE;
  DROP TABLE IF EXISTS "product_reviews" CASCADE;
  DROP TABLE IF EXISTS "product_reviews_rels" CASCADE;
  DROP TABLE IF EXISTS "stock_movements" CASCADE;
  DROP TABLE IF EXISTS "suppliers" CASCADE;
  DROP TABLE IF EXISTS "purchase_orders_items" CASCADE;
  DROP TABLE IF EXISTS "purchase_orders" CASCADE;
  DROP TABLE IF EXISTS "return_requests_items" CASCADE;
  DROP TABLE IF EXISTS "return_requests" CASCADE;
  DROP TABLE IF EXISTS "download_grants" CASCADE;
  DROP TABLE IF EXISTS "addresses" CASCADE;
  DROP TABLE IF EXISTS "variants" CASCADE;
  DROP TABLE IF EXISTS "variants_rels" CASCADE;
  DROP TABLE IF EXISTS "_variants_v" CASCADE;
  DROP TABLE IF EXISTS "_variants_v_rels" CASCADE;
  DROP TABLE IF EXISTS "variant_types" CASCADE;
  DROP TABLE IF EXISTS "variant_options" CASCADE;
  DROP TABLE IF EXISTS "products_bundle_items" CASCADE;
  DROP TABLE IF EXISTS "products_custom_options_choices" CASCADE;
  DROP TABLE IF EXISTS "products_custom_options" CASCADE;
  DROP TABLE IF EXISTS "products_tier_prices" CASCADE;
  DROP TABLE IF EXISTS "products_group_prices" CASCADE;
  DROP TABLE IF EXISTS "products_downloads" CASCADE;
  DROP TABLE IF EXISTS "products_specs" CASCADE;
  DROP TABLE IF EXISTS "products" CASCADE;
  DROP TABLE IF EXISTS "products_rels" CASCADE;
  DROP TABLE IF EXISTS "_products_v_version_bundle_items" CASCADE;
  DROP TABLE IF EXISTS "_products_v_version_custom_options_choices" CASCADE;
  DROP TABLE IF EXISTS "_products_v_version_custom_options" CASCADE;
  DROP TABLE IF EXISTS "_products_v_version_tier_prices" CASCADE;
  DROP TABLE IF EXISTS "_products_v_version_group_prices" CASCADE;
  DROP TABLE IF EXISTS "_products_v_version_downloads" CASCADE;
  DROP TABLE IF EXISTS "_products_v_version_specs" CASCADE;
  DROP TABLE IF EXISTS "_products_v" CASCADE;
  DROP TABLE IF EXISTS "_products_v_rels" CASCADE;
  DROP TABLE IF EXISTS "carts_items" CASCADE;
  DROP TABLE IF EXISTS "carts" CASCADE;
  DROP TABLE IF EXISTS "orders_items" CASCADE;
  DROP TABLE IF EXISTS "orders_coupons" CASCADE;
  DROP TABLE IF EXISTS "orders_gift_cards" CASCADE;
  DROP TABLE IF EXISTS "orders_tax_lines" CASCADE;
  DROP TABLE IF EXISTS "orders_refunds" CASCADE;
  DROP TABLE IF EXISTS "orders_notes" CASCADE;
  DROP TABLE IF EXISTS "orders" CASCADE;
  DROP TABLE IF EXISTS "orders_rels" CASCADE;
  DROP TABLE IF EXISTS "transactions_items" CASCADE;
  DROP TABLE IF EXISTS "transactions" CASCADE;
  DROP TABLE IF EXISTS "store_settings_currencies" CASCADE;
  DROP TABLE IF EXISTS "store_settings_sell_to_countries" CASCADE;
  DROP TABLE IF EXISTS "store_settings" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_customers_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_product_categories_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_brands_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_product_tags_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_spec_groups_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_spec_attributes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_customer_groups_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_tax_classes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_tax_rates_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_product_files_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_customer_uploads_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_store_emails_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_order_statuses_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_coupons_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_gift_cards_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_reward_transactions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_shipping_zones_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_product_reviews_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_stock_movements_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_suppliers_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_purchase_orders_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_return_requests_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_download_grants_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_addresses_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_variants_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_variant_types_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_variant_options_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_products_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_carts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_orders_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_transactions_fk";
  
  ALTER TABLE "payload_preferences_rels" DROP CONSTRAINT IF EXISTS "payload_preferences_rels_customers_fk";
  
  DROP INDEX IF EXISTS "payload_locked_documents_rels_customers_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_product_categories_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_brands_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_product_tags_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_spec_groups_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_spec_attributes_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_customer_groups_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_tax_classes_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_tax_rates_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_product_files_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_customer_uploads_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_store_emails_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_order_statuses_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_coupons_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_gift_cards_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_reward_transactions_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_shipping_zones_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_product_reviews_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_stock_movements_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_suppliers_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_purchase_orders_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_return_requests_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_download_grants_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_addresses_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_variants_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_variant_types_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_variant_options_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_products_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_carts_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_orders_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_transactions_id_idx";
  DROP INDEX IF EXISTS "payload_preferences_rels_customers_id_idx";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "products_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "products_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "products_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "products_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "variants_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "variants_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "variants_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "variants_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_categories_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_categories_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_categories_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_categories_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "brands_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "brands_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "brands_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "brands_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_tags_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_tags_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_tags_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_tags_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "coupons_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "coupons_create";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "coupons_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "coupons_delete";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "orders_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "orders_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_reviews_find";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_reviews_update";
  ALTER TABLE "payload_mcp_api_keys" DROP COLUMN IF EXISTS "product_reviews_delete";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "customers_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "product_categories_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "brands_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "product_tags_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "spec_groups_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "spec_attributes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "customer_groups_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "tax_classes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "tax_rates_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "product_files_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "customer_uploads_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "store_emails_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "order_statuses_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "coupons_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "gift_cards_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "reward_transactions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "shipping_zones_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "product_reviews_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "stock_movements_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "suppliers_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "purchase_orders_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "return_requests_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "download_grants_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "addresses_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "variants_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "variant_types_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "variant_options_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "products_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "carts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "orders_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "transactions_id";
  ALTER TABLE "payload_preferences_rels" DROP COLUMN IF EXISTS "customers_id";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "enable_store";
  DROP TYPE IF EXISTS "public"."enum_customer_uploads_kind";
  DROP TYPE IF EXISTS "public"."enum_store_emails_event";
  DROP TYPE IF EXISTS "public"."enum_store_emails_recipient";
  DROP TYPE IF EXISTS "public"."enum_order_statuses_behaves_like";
  DROP TYPE IF EXISTS "public"."enum_coupons_type";
  DROP TYPE IF EXISTS "public"."enum_shipping_zones_countries";
  DROP TYPE IF EXISTS "public"."enum_shipping_zones_methods_type";
  DROP TYPE IF EXISTS "public"."enum_product_reviews_status";
  DROP TYPE IF EXISTS "public"."enum_stock_movements_reason";
  DROP TYPE IF EXISTS "public"."enum_purchase_orders_status";
  DROP TYPE IF EXISTS "public"."enum_return_requests_status";
  DROP TYPE IF EXISTS "public"."enum_addresses_country";
  DROP TYPE IF EXISTS "public"."enum_variants_backorders";
  DROP TYPE IF EXISTS "public"."enum_variants_status";
  DROP TYPE IF EXISTS "public"."enum__variants_v_version_backorders";
  DROP TYPE IF EXISTS "public"."enum__variants_v_version_status";
  DROP TYPE IF EXISTS "public"."enum_variant_types_display";
  DROP TYPE IF EXISTS "public"."enum_products_custom_options_type";
  DROP TYPE IF EXISTS "public"."enum_products_tier_prices_type";
  DROP TYPE IF EXISTS "public"."enum_products_product_type";
  DROP TYPE IF EXISTS "public"."enum_products_backorders";
  DROP TYPE IF EXISTS "public"."enum_products_status";
  DROP TYPE IF EXISTS "public"."enum__products_v_version_custom_options_type";
  DROP TYPE IF EXISTS "public"."enum__products_v_version_tier_prices_type";
  DROP TYPE IF EXISTS "public"."enum__products_v_version_product_type";
  DROP TYPE IF EXISTS "public"."enum__products_v_version_backorders";
  DROP TYPE IF EXISTS "public"."enum__products_v_version_status";
  DROP TYPE IF EXISTS "public"."enum_carts_currency";
  DROP TYPE IF EXISTS "public"."enum_orders_status";
  DROP TYPE IF EXISTS "public"."enum_orders_payment_method";
  DROP TYPE IF EXISTS "public"."enum_orders_payment_status";
  DROP TYPE IF EXISTS "public"."enum_orders_currency";
  DROP TYPE IF EXISTS "public"."enum_orders_created_via";
  DROP TYPE IF EXISTS "public"."enum_transactions_status";
  DROP TYPE IF EXISTS "public"."enum_transactions_currency";
  DROP TYPE IF EXISTS "public"."enum_transactions_payment_method";
  DROP TYPE IF EXISTS "public"."enum_transactions_kind";
  DROP TYPE IF EXISTS "public"."enum_store_settings_currencies_code";
  DROP TYPE IF EXISTS "public"."enum_store_settings_sell_to_countries";
  DROP TYPE IF EXISTS "public"."enum_store_settings_base_currency";
  DROP TYPE IF EXISTS "public"."enum_store_settings_store_country";
  DROP TYPE IF EXISTS "public"."enum_store_settings_weight_unit";
  DROP TYPE IF EXISTS "public"."enum_store_settings_dimension_unit";
  DROP TYPE IF EXISTS "public"."enum_store_settings_display_prices";
  DROP TYPE IF EXISTS "public"."enum_store_settings_tax_based_on";`)
}
