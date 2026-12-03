CREATE TYPE "public"."notification_kind" AS ENUM('message', 'enquiry_new', 'viewing_booked', 'viewing_accepted', 'viewing_confirmed', 'viewing_proposed', 'viewing_declined', 'viewing_cancelled', 'request_new', 'request_resubmitted', 'request_cancelled', 'request_accepted', 'request_needs_changes', 'request_approved', 'request_rejected', 'listing_published', 'handover', 'report_new', 'report_resolved');--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" "notification_kind" NOT NULL,
	"target_id" uuid NOT NULL,
	"subject" text,
	"count" integer DEFAULT 1 NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notifications_user_created_idx" ON "notifications" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_unread_unique" ON "notifications" USING btree ("user_id","kind","target_id") WHERE "notifications"."read_at" is null;