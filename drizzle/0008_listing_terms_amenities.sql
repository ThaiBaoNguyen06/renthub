CREATE TYPE "public"."furnishing" AS ENUM('full', 'basic', 'none');--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "deposit_months" smallint;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "min_lease_months" smallint;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "furnishing" "furnishing";--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "available_from" date;--> statement-breakpoint
ALTER TABLE "listings" ADD COLUMN "amenities" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_deposit_months_range" CHECK ("listings"."deposit_months" between 0 and 12);--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_min_lease_months_range" CHECK ("listings"."min_lease_months" between 1 and 60);--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_amenities_known" CHECK ("listings"."amenities" <@ ARRAY['wifi', 'air_conditioning', 'washing_machine', 'fridge', 'kitchen', 'water_heater', 'balcony', 'elevator', 'parking', 'security', 'pets_allowed']::text[]);