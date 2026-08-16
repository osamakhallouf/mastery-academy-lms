-- Add a free-form program outline without removing legacy LMS fields
ALTER TABLE "Course" ADD COLUMN "program_outline" TEXT;
