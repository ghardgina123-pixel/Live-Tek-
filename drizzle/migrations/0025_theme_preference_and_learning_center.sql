ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS theme_preference text NOT NULL DEFAULT 'system' CHECK (theme_preference IN ('light','dark','system'));

CREATE TABLE public.learning_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 160),
  description text CHECK (description IS NULL OR char_length(description) <= 2000),
  audience text NOT NULL CHECK (audience IN ('clientes','lojistas','entregadores','afiliados','servicos')),
  source_type text NOT NULL CHECK (source_type IN ('youtube','upload')),
  youtube_id text CHECK (youtube_id IS NULL OR youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  storage_path text,
  sort_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((source_type='youtube' AND youtube_id IS NOT NULL) OR (source_type='upload' AND storage_path IS NOT NULL))
);
GRANT SELECT ON public.learning_videos TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_videos TO authenticated;
GRANT ALL ON public.learning_videos TO service_role;
ALTER TABLE public.learning_videos ENABLE ROW LEVEL SECURITY;
CREATE POLICY learning_videos_public_read ON public.learning_videos FOR SELECT TO anon, authenticated USING (is_published);
CREATE POLICY learning_videos_admin_read ON public.learning_videos FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE POLICY learning_videos_admin_insert ON public.learning_videos FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY learning_videos_admin_update ON public.learning_videos FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY learning_videos_admin_delete ON public.learning_videos FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER learning_videos_touch BEFORE UPDATE ON public.learning_videos FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY learning_videos_obj_read ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id='learning-videos' AND EXISTS (SELECT 1 FROM public.learning_videos v WHERE v.storage_path = storage.objects.name AND v.is_published));
CREATE POLICY learning_videos_obj_admin_read ON storage.objects FOR SELECT TO authenticated USING (bucket_id='learning-videos' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY learning_videos_obj_admin_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id='learning-videos' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY learning_videos_obj_admin_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id='learning-videos' AND public.has_role(auth.uid(),'admin'));