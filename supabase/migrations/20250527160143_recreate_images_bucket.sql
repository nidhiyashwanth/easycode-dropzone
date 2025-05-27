BEGIN;

-- First, remove any existing bucket and policies
DELETE FROM storage.objects WHERE bucket_id = 'images';
DELETE FROM storage.buckets WHERE id = 'images';

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Allow public uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public reads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public deletes" ON storage.objects;
DROP POLICY IF EXISTS "Allow public updates" ON storage.objects;

-- Create the images bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('images', 'images', true, 52428800, ARRAY['image/jpeg', 'image/png']::text[]);

-- Create proper RLS policies for storage.objects
CREATE POLICY "Allow public uploads" ON storage.objects 
FOR INSERT 
WITH CHECK (bucket_id = 'images');

CREATE POLICY "Allow public reads" ON storage.objects 
FOR SELECT 
USING (bucket_id = 'images');

CREATE POLICY "Allow public deletes" ON storage.objects 
FOR DELETE 
USING (bucket_id = 'images');

CREATE POLICY "Allow public updates" ON storage.objects 
FOR UPDATE 
USING (bucket_id = 'images')
WITH CHECK (bucket_id = 'images');

COMMIT;