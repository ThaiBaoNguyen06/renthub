CREATE TYPE "public"."viewing_status" AS ENUM('pending', 'proposed', 'confirmed', 'declined', 'cancelled');--> statement-breakpoint
CREATE TABLE "viewings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"enquiry_id" uuid NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"status" "viewing_status" DEFAULT 'pending' NOT NULL,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "viewings_decline_reason" CHECK ("viewings"."status" <> 'declined' or coalesce(length(trim("viewings"."reason")), 0) > 0)
);
--> statement-breakpoint
ALTER TABLE "viewings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "viewings" ADD CONSTRAINT "viewings_enquiry_id_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "public"."enquiries"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "viewings_enquiry_idx" ON "viewings" USING btree ("enquiry_id");--> statement-breakpoint
CREATE INDEX "viewings_status_starts_idx" ON "viewings" USING btree ("status","starts_at");