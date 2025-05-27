BEGIN;

-- Clean up existing bucket
DELETE FROM storage.objects WHERE bucket_id = 'images';
DELETE FROM storage.buckets WHERE id = 'images';

-- Drop existing policies by name (from the type definitions you provided)
DROP POLICY IF EXISTS "Allow public deletes" ON storage.objects;
DROP POLICY IF EXISTS "Allow public reads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public updates" ON storage.objects;
DROP POLICY IF EXISTS "Allow public uploads" ON storage.objects;

-- Create the images bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'images', 
    'images', 
    true, 
    52428800, -- 50MB
    ARRAY['image/jpeg', 'image/jpg', 'image/png']::text[]
);

-- Create new policies with the exact same names as before but ensure they work
CREATE POLICY "Allow public uploads" ON storage.objects
    FOR INSERT 
    WITH CHECK (bucket_id = 'images');

CREATE POLICY "Allow public reads" ON storage.objects
    FOR SELECT 
    USING (bucket_id = 'images');

CREATE POLICY "Allow public updates" ON storage.objects
    FOR UPDATE 
    USING (bucket_id = 'images')
    WITH CHECK (bucket_id = 'images');

CREATE POLICY "Allow public deletes" ON storage.objects
    FOR DELETE 
    USING (bucket_id = 'images');

COMMIT;