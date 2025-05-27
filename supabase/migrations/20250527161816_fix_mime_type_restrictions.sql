BEGIN;

-- Update the images bucket to remove MIME type restrictions
-- and increase file size limit
UPDATE storage.buckets 
SET 
  allowed_mime_types = NULL,
  file_size_limit = NULL
WHERE id = 'images';

COMMIT;