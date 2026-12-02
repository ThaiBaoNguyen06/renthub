CREATE TYPE "public"."water_unit" AS ENUM('m3', 'person');--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "electricity_price" integer;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "water_price" integer;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "water_unit" "water_unit" DEFAULT 'm3' NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "management_fee" integer;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_electricity_price_range" CHECK ("listings"."electricity_price" between 0 and 100000);--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_water_price_range" CHECK ("listings"."water_price" between 0 and 1000000);--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_management_fee_range" CHECK ("listings"."management_fee" between 0 and 100000000);