ALTER TABLE "property_requests" ADD COLUMN "deposit_months" smallint;--> statement-breakpoint
ALTER TABLE "property_requests" ADD COLUMN "min_lease_months" smallint;--> statement-breakpoint
ALTER TABLE "property_requests" ADD COLUMN "furnishing" "furnishing";--> statement-breakpoint
ALTER TABLE "property_requests" ADD COLUMN "available_from" date;--> statement-breakpoint
ALTER TABLE "property_requests" ADD COLUMN "amenities" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "property_requests" ADD COLUMN "commission_offer_percent" smallint;--> statement-breakpoint
ALTER TABLE "property_requests" ADD CONSTRAINT "property_requests_deposit_months_range" CHECK ("property_requests"."deposit_months" between 0 and 12);--> statement-breakpoint
ALTER TABLE "property_requests" ADD CONSTRAINT "property_requests_min_lease_months_range" CHECK ("property_requests"."min_lease_months" between 1 and 60);--> statement-breakpoint
ALTER TABLE "property_requests" ADD CONSTRAINT "property_requests_amenities_known" CHECK ("property_requests"."amenities" <@ ARRAY['wifi', 'air_conditioning', 'washing_machine', 'fridge', 'kitchen', 'water_heater', 'balcony', 'elevator', 'parking', 'security', 'pets_allowed']::text[]);--> statement-breakpoint
ALTER TABLE "property_requests" ADD CONSTRAINT "property_requests_commission_offer_range" CHECK ("property_requests"."commission_offer_percent" between 1 and 200);