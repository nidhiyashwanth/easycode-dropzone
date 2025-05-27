BEGIN;

-- First, clean up any existing bucket and policies
DELETE FROM storage.objects WHERE bucket_id = 'images';
DELETE FROM storage.buckets WHERE id = 'images';

-- Drop existing policies safely
DO $$ 
BEGIN
    -- Drop storage.objects policies
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Allow public uploads') THEN
        DROP POLICY "Allow public uploads" ON storage.objects;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Allow public reads') THEN
        DROP POLICY "Allow public reads" ON storage.objects;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Allow public deletes') THEN
        DROP POLICY "Allow public deletes" ON storage.objects;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Allow public updates') THEN
        DROP POLICY "Allow public updates" ON storage.objects;
    END IF;

    -- Drop any custom named policies
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Anyone can upload images') THEN
        DROP POLICY "Anyone can upload images" ON storage.objects;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Anyone can view images') THEN
        DROP POLICY "Anyone can view images" ON storage.objects;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Anyone can update images') THEN
        DROP POLICY "Anyone can update images" ON storage.objects;
    END IF;
    
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'objects' AND policyname = 'Anyone can delete images') THEN
        DROP POLICY "Anyone can delete images" ON storage.objects;
    END IF;
    
    -- Drop bucket policies
    IF EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'buckets' AND policyname = 'Anyone can view image bucket') THEN
        DROP POLICY "Anyone can view image bucket" ON storage.buckets;
    END IF;
END $$;

-- Create the images bucket
INSERT INTO storage.buckets (id, name, public) 
VALUES ('images', 'images', true);

-- Create simple policies for storage.objects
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