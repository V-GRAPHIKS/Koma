ALTER TYPE "public"."media_source" ADD VALUE 'openlibrary';--> statement-breakpoint
ALTER TYPE "public"."media_type" ADD VALUE 'book';--> statement-breakpoint
ALTER TABLE "media_items" ADD COLUMN "author" text;