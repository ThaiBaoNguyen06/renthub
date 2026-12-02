ALTER TABLE "property_requests" ADD COLUMN "commission_amount" bigint;--> statement-breakpoint
ALTER TABLE "property_requests" ADD COLUMN "commission_received_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "property_requests" ADD CONSTRAINT "property_requests_commission_not_negative" CHECK ("property_requests"."commission_amount" >= 0);--> statement-breakpoint
ALTER TABLE "property_requests" ADD CONSTRAINT "property_requests_commission_received_has_amount" CHECK ("property_requests"."commission_received_at" is null or "property_requests"."commission_amount" is not null);