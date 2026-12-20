-- Raise max asset size limit from 5 MB to 15 MB to support crisp presentation PDFs
ALTER TABLE public.assets DROP CONSTRAINT IF EXISTS assets_size_bytes_check;
ALTER TABLE public.assets
  ADD CONSTRAINT assets_size_bytes_check CHECK (size_bytes > 0 AND size_bytes <= 15728640);

UPDATE storage.buckets
SET file_size_limit = 15728640
WHERE id = 'portfolio-public';
