-- AlterTable
ALTER TABLE "Course" ADD COLUMN "target_audience" TEXT[] DEFAULT ARRAY[]::TEXT[];
