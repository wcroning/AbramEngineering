CREATE TYPE "public"."candidate_decision" AS ENUM('pending', 'accepted', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."checklist_result" AS ENUM('pass', 'fail', 'na');--> statement-breakpoint
CREATE TYPE "public"."flag_status" AS ENUM('open', 'cleared');--> statement-breakpoint
CREATE TYPE "public"."job_status" AS ENUM('new', 'scheduled', 'in_progress', 'in_review', 'confirmed', 'closed');--> statement-breakpoint
CREATE TYPE "public"."suggestion" AS ENUM('meets', 'does_not_meet', 'check', 'no_evidence');--> statement-breakpoint
CREATE TYPE "public"."unit_role" AS ENUM('prime_mover', 'rigid_truck', 'trailer', 'dolly');--> statement-breakpoint
CREATE TYPE "public"."value_status" AS ENUM('not_checked', 'confirmed', 'changed');--> statement-breakpoint
CREATE SEQUENCE "public"."job_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "app_session" (
	"id" serial PRIMARY KEY NOT NULL,
	"token_hash" text NOT NULL,
	"email" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_session_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "audit_event" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "compliance_item" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"run_at" timestamp with time zone NOT NULL,
	"requirement_kind" text NOT NULL,
	"ref" text NOT NULL,
	"required" text,
	"recorded" text,
	"source_ids" jsonb,
	"suggestion" "suggestion" NOT NULL,
	"decision" "suggestion",
	"comment" text,
	"accepted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "customer" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"abn" text,
	"contact_name" text,
	"email" text,
	"phone" text,
	"billing_address" text,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer_match_key" (
	"id" serial PRIMARY KEY NOT NULL,
	"customer_id" integer NOT NULL,
	"kind" text NOT NULL,
	"value" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drawing_template" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"configuration" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drawing_template_rev" (
	"id" serial PRIMARY KEY NOT NULL,
	"template_id" integer NOT NULL,
	"revision" text NOT NULL,
	"definition" jsonb,
	"field_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "email" (
	"id" serial PRIMARY KEY NOT NULL,
	"gmail_message_id" text NOT NULL,
	"gmail_thread_id" text,
	"forwarded_by" text,
	"original_from" text,
	"original_from_name" text,
	"original_date" timestamp with time zone,
	"subject" text,
	"body_text" text,
	"kind" text DEFAULT 'unknown' NOT NULL,
	"job_ids" jsonb,
	"match_rule" text,
	"match_confidence" real,
	"processed_label_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_gmail_message_id_unique" UNIQUE("gmail_message_id")
);
--> statement-breakpoint
CREATE TABLE "email_sent" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"to" text NOT NULL,
	"subject" text NOT NULL,
	"body" text NOT NULL,
	"files" jsonb,
	"gmail_message_id" text,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "field_candidate" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"field_key" text NOT NULL,
	"value" text,
	"raw_text" text,
	"raw_unit" text,
	"confidence" real,
	"source_id" integer,
	"reason" text NOT NULL,
	"decision" "candidate_decision" DEFAULT 'pending' NOT NULL,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "field_value" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"key" text NOT NULL,
	"value" text,
	"unit" text,
	"status" "value_status" DEFAULT 'not_checked' NOT NULL,
	"original_value" text,
	"source_id" integer,
	"version" integer DEFAULT 1 NOT NULL,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "file" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text,
	"drive_file_id" text,
	"folder" text,
	"name" text NOT NULL,
	"original_name" text,
	"mime" text,
	"sha256" text,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "flag" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text,
	"email_id" integer,
	"type" text NOT NULL,
	"payload" jsonb,
	"blocking" boolean DEFAULT false NOT NULL,
	"status" "flag_status" DEFAULT 'open' NOT NULL,
	"cleared_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "google_credential" (
	"id" serial PRIMARY KEY NOT NULL,
	"account" text NOT NULL,
	"scopes" jsonb NOT NULL,
	"refresh_token_enc" text NOT NULL,
	"granted_by" text NOT NULL,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text,
	CONSTRAINT "google_credential_account_unique" UNIQUE("account")
);
--> statement-breakpoint
CREATE TABLE "job" (
	"id" text PRIMARY KEY NOT NULL,
	"seq" integer NOT NULL,
	"status" "job_status" DEFAULT 'new' NOT NULL,
	"inspection_type" text DEFAULT 'PBS Part B' NOT NULL,
	"customer_id" integer,
	"part_b_form_rev_id" integer,
	"drawing_template_rev_id" integer,
	"inspection_date" date,
	"inspection_time" text,
	"site_address" text,
	"site_lat" double precision,
	"site_lng" double precision,
	"address_confirmed_at" timestamp with time zone,
	"site_contact" text,
	"preferred_date_text" text,
	"location_comments" text,
	"drive_folder_id" text,
	"drive_folder_name" text,
	"group_id" text,
	"received_at" timestamp with time zone,
	"started_at" timestamp with time zone,
	"in_review_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_seq_unique" UNIQUE("seq")
);
--> statement-breakpoint
CREATE TABLE "nhvim_result" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"vehicle_unit_id" integer,
	"checklist" text NOT NULL,
	"item_no" integer NOT NULL,
	"result" "checklist_result" NOT NULL,
	"reason_ref" text,
	"note" text,
	"photo_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_state" (
	"state" text PRIMARY KEY NOT NULL,
	"purpose" text NOT NULL,
	"email" text,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "part_b_form" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "part_b_form_rev" (
	"id" serial PRIMARY KEY NOT NULL,
	"form_id" integer NOT NULL,
	"revision" text NOT NULL,
	"revision_date" date,
	"drive_file_id" text,
	"row_map" jsonb,
	"photo_checklist" jsonb,
	"field_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "part_b_version" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"n" integer NOT NULL,
	"drive_file_id" text,
	"name" text NOT NULL,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"snapshot" jsonb,
	"sha256" text,
	"last_seen_drive_md5" text,
	"changes_since_previous" jsonb,
	"source_of_change" text DEFAULT 'app' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "photo" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"checklist_item" text,
	"custom_label" text,
	"seq" integer NOT NULL,
	"file_id" integer,
	"original_filename" text,
	"taken_at" timestamp with time zone,
	"gps" jsonb,
	"origin" text NOT NULL,
	"date_mismatch" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "schedule_recommendation" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"other_job_id" text NOT NULL,
	"date" date NOT NULL,
	"distance_km" real NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "source" (
	"id" serial PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"file_id" integer,
	"page" integer,
	"quote" text,
	"bbox" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "variation_entry" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"revision" text NOT NULL,
	"description" text NOT NULL,
	"date" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vehicle_unit" (
	"id" serial PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"role" "unit_role",
	"make" text,
	"model" text,
	"vin" text,
	"rego" text,
	"date_of_manufacture" text,
	"configuration" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "word_edit" (
	"id" serial PRIMARY KEY NOT NULL,
	"part_b_version_id" integer NOT NULL,
	"row_or_field" text NOT NULL,
	"app_value" text,
	"file_value" text,
	"decision" "candidate_decision" DEFAULT 'pending' NOT NULL,
	"reason" text,
	"variation_entry_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "compliance_item" ADD CONSTRAINT "compliance_item_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_match_key" ADD CONSTRAINT "customer_match_key_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drawing_template_rev" ADD CONSTRAINT "drawing_template_rev_template_id_drawing_template_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."drawing_template"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_sent" ADD CONSTRAINT "email_sent_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_candidate" ADD CONSTRAINT "field_candidate_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_candidate" ADD CONSTRAINT "field_candidate_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_value" ADD CONSTRAINT "field_value_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "field_value" ADD CONSTRAINT "field_value_source_id_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."source"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "file" ADD CONSTRAINT "file_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "flag" ADD CONSTRAINT "flag_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job" ADD CONSTRAINT "job_customer_id_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customer"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job" ADD CONSTRAINT "job_part_b_form_rev_id_part_b_form_rev_id_fk" FOREIGN KEY ("part_b_form_rev_id") REFERENCES "public"."part_b_form_rev"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job" ADD CONSTRAINT "job_drawing_template_rev_id_drawing_template_rev_id_fk" FOREIGN KEY ("drawing_template_rev_id") REFERENCES "public"."drawing_template_rev"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nhvim_result" ADD CONSTRAINT "nhvim_result_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nhvim_result" ADD CONSTRAINT "nhvim_result_vehicle_unit_id_vehicle_unit_id_fk" FOREIGN KEY ("vehicle_unit_id") REFERENCES "public"."vehicle_unit"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nhvim_result" ADD CONSTRAINT "nhvim_result_photo_id_photo_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."photo"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_b_form_rev" ADD CONSTRAINT "part_b_form_rev_form_id_part_b_form_id_fk" FOREIGN KEY ("form_id") REFERENCES "public"."part_b_form"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "part_b_version" ADD CONSTRAINT "part_b_version_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photo" ADD CONSTRAINT "photo_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "photo" ADD CONSTRAINT "photo_file_id_file_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."file"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_recommendation" ADD CONSTRAINT "schedule_recommendation_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "schedule_recommendation" ADD CONSTRAINT "schedule_recommendation_other_job_id_job_id_fk" FOREIGN KEY ("other_job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "variation_entry" ADD CONSTRAINT "variation_entry_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_unit" ADD CONSTRAINT "vehicle_unit_job_id_job_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."job"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_edit" ADD CONSTRAINT "word_edit_part_b_version_id_part_b_version_id_fk" FOREIGN KEY ("part_b_version_id") REFERENCES "public"."part_b_version"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "word_edit" ADD CONSTRAINT "word_edit_variation_entry_id_variation_entry_id_fk" FOREIGN KEY ("variation_entry_id") REFERENCES "public"."variation_entry"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_job_idx" ON "audit_event" USING btree ("job_id");--> statement-breakpoint
CREATE UNIQUE INDEX "customer_match_key_kind_value" ON "customer_match_key" USING btree ("kind","value");--> statement-breakpoint
CREATE UNIQUE INDEX "field_value_job_key" ON "field_value" USING btree ("job_id","key");--> statement-breakpoint
CREATE INDEX "flag_job_idx" ON "flag" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "flag_status_idx" ON "flag" USING btree ("status");--> statement-breakpoint
CREATE INDEX "job_status_idx" ON "job" USING btree ("status");--> statement-breakpoint
CREATE INDEX "job_inspection_date_idx" ON "job" USING btree ("inspection_date");--> statement-breakpoint
CREATE UNIQUE INDEX "part_b_version_job_n" ON "part_b_version" USING btree ("job_id","n");--> statement-breakpoint
CREATE INDEX "vehicle_unit_job_idx" ON "vehicle_unit" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "vehicle_unit_vin_idx" ON "vehicle_unit" USING btree ("vin");