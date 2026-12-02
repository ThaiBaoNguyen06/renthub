CREATE TYPE "public"."admin_action" AS ENUM('create_agent', 'edit_agent', 'lock', 'unlock', 'handover', 'reset_link', 'take_down');--> statement-breakpoint
CREATE TABLE "admin_actions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid NOT NULL,
	"action" "admin_action" NOT NULL,
	"user_id" uuid NOT NULL,
	"to_user_id" uuid,
	"item_count" integer,
	"listing_id" uuid,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_actions_reason_length" CHECK (char_length("admin_actions"."reason") <= 500),
	CONSTRAINT "admin_actions_reason_required" CHECK ("admin_actions"."action" not in ('lock', 'unlock', 'handover', 'take_down') or coalesce(length(trim("admin_actions"."reason")), 0) > 0)
);
--> statement-breakpoint
ALTER TABLE "admin_actions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "property_requests" ADD COLUMN "commission_agent_id" uuid;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "agent_id" uuid;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "admin_note" text;--> statement-breakpoint
ALTER TABLE "reports" ADD COLUMN "outcome" text;--> statement-breakpoint
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_to_user_id_users_id_fk" FOREIGN KEY ("to_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_actions" ADD CONSTRAINT "admin_actions_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_actions_created_idx" ON "admin_actions" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "admin_actions_user_idx" ON "admin_actions" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "property_requests" ADD CONSTRAINT "property_requests_commission_agent_id_users_id_fk" FOREIGN KEY ("commission_agent_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_agent_id_users_id_fk" FOREIGN KEY ("agent_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reports_agent_idx" ON "reports" USING btree ("agent_id");--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_admin_note_length" CHECK (char_length("reports"."admin_note") <= 2000);--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_outcome_length" CHECK (char_length("reports"."outcome") <= 1000);--> statement-breakpoint
-- Reports sent before this column existed: the Agent managing the listing now.
UPDATE "reports" SET "agent_id" = r."assigned_agent_id" FROM "listings" l JOIN "property_requests" r ON r."id" = l."property_request_id" WHERE l."id" = "reports"."listing_id";
