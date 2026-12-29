-- وصف المادة في صفحة الكورس. فاضي = النص الافتراضي في lib/courses
ALTER TABLE subjects
  ADD COLUMN summary  text CHECK (length(summary) <= 400),
  ADD COLUMN outcomes text CHECK (length(outcomes) <= 1500);   -- سطر لكل نقطة
