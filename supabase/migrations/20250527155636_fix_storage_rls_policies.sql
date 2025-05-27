BEGIN;

-- Drop existing policies
DROP POLICY IF EXISTS "Allow public uploads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public reads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public deletes" ON storage.objects;

-- Create proper RLS policies for storage.objects
CREATE POLICY "Allow public uploads" ON storage.objects 
FOR INSERT 
TO public 
WITH CHECK (bucket_id = 'images');

CREATE POLICY "Allow public reads" ON storage.objects 
FOR SELECT 
TO public 
USING (bucket_id = 'images');

CREATE POLICY "Allow public deletes" ON storage.objects 
FOR DELETE 
TO public 
USING (bucket_id = 'images');

CREATE POLICY "Allow public updates" ON storage.objects 
FOR UPDATE 
TO public 
USING (bucket_id = 'images')
WITH CHECK (bucket_id = 'images');

-- Also ensure the bucket exists and is public
INSERT INTO storage.buckets (id, name, public)
VALUES ('images', 'images', true)
ON CONFLICT (id) DO UPDATE SET
  public = true;

COMMIT;