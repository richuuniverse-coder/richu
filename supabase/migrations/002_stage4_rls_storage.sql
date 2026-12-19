-- ============================================================================
-- MIGRATION 002: Row Level Security (RLS) & Storage Bucket Policies
-- Zero public writes to content tables; privileged mutations via Edge Functions
-- or verified active administrators only.
-- ============================================================================

-- Enable RLS on EVERY application table
ALTER TABLE public.admin_profiles      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animation_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animations          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animation_likes     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animation_comments  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.animation_downloads ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. admin_profiles — Strict admin self-read; owner-only writes via SQL
-- ----------------------------------------------------------------------------
CREATE POLICY "Admins read own profile"
  ON public.admin_profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id AND is_active = true);

-- Explicitly deny public/authenticated INSERT/UPDATE/DELETE (no self-promotion!)
-- (No INSERT/UPDATE/DELETE policy means RLS denies them by default.)

-- ----------------------------------------------------------------------------
-- 2. animation_categories — Public reads active only; Admin manages all
-- ----------------------------------------------------------------------------
CREATE POLICY "Public reads active categories"
  ON public.animation_categories FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_active_admin());

CREATE POLICY "Admins insert categories"
  ON public.animation_categories FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin());

CREATE POLICY "Admins update categories"
  ON public.animation_categories FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "Admins delete categories"
  ON public.animation_categories FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- ----------------------------------------------------------------------------
-- 3. animations — Public reads published only; Admin manages all
-- ----------------------------------------------------------------------------
CREATE POLICY "Public reads published animations"
  ON public.animations FOR SELECT
  TO anon, authenticated
  USING (is_published = true OR public.is_active_admin());

CREATE POLICY "Admins insert animations"
  ON public.animations FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_admin());

CREATE POLICY "Admins update animations"
  ON public.animations FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "Admins delete animations"
  ON public.animations FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- ----------------------------------------------------------------------------
-- 4. animation_likes — Accessed via protected Edge Function (service role)
--    Admins may read for analytics; direct public mutations are blocked.
-- ----------------------------------------------------------------------------
CREATE POLICY "Admins read likes"
  ON public.animation_likes FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

-- ----------------------------------------------------------------------------
-- 5. animation_comments — Public reads APPROVED only; Admin moderates all
--    Public submissions MUST go through submit-comment Edge Function
--    which forces moderation_status = 'pending' and applies validation.
-- ----------------------------------------------------------------------------
CREATE POLICY "Public reads approved comments"
  ON public.animation_comments FOR SELECT
  TO anon, authenticated
  USING (moderation_status = 'approved' OR public.is_active_admin());

CREATE POLICY "Admins update comments"
  ON public.animation_comments FOR UPDATE
  TO authenticated
  USING (public.is_active_admin())
  WITH CHECK (public.is_active_admin());

CREATE POLICY "Admins delete comments"
  ON public.animation_comments FOR DELETE
  TO authenticated
  USING (public.is_active_admin());

-- ----------------------------------------------------------------------------
-- 6. animation_downloads — Recorded via Edge Function; Admin reads analytics
-- ----------------------------------------------------------------------------
CREATE POLICY "Admins read downloads"
  ON public.animation_downloads FOR SELECT
  TO authenticated
  USING (public.is_active_admin());

-- ----------------------------------------------------------------------------
-- STORAGE BUCKETS & POLICIES
-- Public buckets: animation-thumbnails, animation-previews
-- Private buckets: animation-source, animation-downloads, animation-assets
--   (private buckets are served via signed URLs after publish/download checks)
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('animation-thumbnails', 'animation-thumbnails', true,  5242880,   ARRAY['image/png','image/jpeg','image/webp','image/svg+xml']),
  ('animation-previews',   'animation-previews',   true,  20971520,  ARRAY['image/png','image/jpeg','image/webp','video/mp4','video/webm','text/html']),
  ('animation-source',     'animation-source',     false, 2097152,   ARRAY['text/html','text/css','text/javascript','application/javascript','text/plain']),
  ('animation-downloads',  'animation-downloads',  false, 52428800,  ARRAY['application/zip','application/x-zip-compressed','text/html','text/css','text/javascript']),
  ('animation-assets',     'animation-assets',     false, 20971520,  ARRAY['image/png','image/jpeg','image/webp','model/gltf-binary','model/gltf+json','application/octet-stream'])
ON CONFLICT (id) DO NOTHING;

-- Public read access ONLY for explicitly public visual buckets
CREATE POLICY "Public read thumbnails and previews"
  ON storage.objects FOR SELECT
  TO anon, authenticated
  USING (bucket_id IN ('animation-thumbnails', 'animation-previews'));

-- Admin full access across all animation buckets
CREATE POLICY "Admins read all animation storage"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id IN ('animation-thumbnails','animation-previews','animation-source','animation-downloads','animation-assets')
    AND public.is_active_admin()
  );

CREATE POLICY "Admins upload animation storage"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id IN ('animation-thumbnails','animation-previews','animation-source','animation-downloads','animation-assets')
    AND public.is_active_admin()
  );

CREATE POLICY "Admins update animation storage"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id IN ('animation-thumbnails','animation-previews','animation-source','animation-downloads','animation-assets')
    AND public.is_active_admin()
  )
  WITH CHECK (
    bucket_id IN ('animation-thumbnails','animation-previews','animation-source','animation-downloads','animation-assets')
    AND public.is_active_admin()
  );

CREATE POLICY "Admins delete animation storage"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id IN ('animation-thumbnails','animation-previews','animation-source','animation-downloads','animation-assets')
    AND public.is_active_admin()
  );
