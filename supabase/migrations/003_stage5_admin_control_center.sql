-- ============================================================================
-- MIGRATION 003: Stage 05 Private Admin Control Center
-- Extends Stage 04 schema cleanly — ZERO duplicate tables.
-- Supports roles: owner | admin | editor | moderator
-- ============================================================================

-- 1. Upgrade admin_profiles role constraint & updated_at
ALTER TABLE public.admin_profiles
  DROP CONSTRAINT IF EXISTS admin_profiles_role_check;

ALTER TABLE public.admin_profiles
  ADD CONSTRAINT admin_profiles_role_check
  CHECK (role IN ('owner', 'admin', 'editor', 'moderator'));

ALTER TABLE public.admin_profiles
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

DROP TRIGGER IF EXISTS trg_admin_profiles_updated_at ON public.admin_profiles;
CREATE TRIGGER trg_admin_profiles_updated_at
  BEFORE UPDATE ON public.admin_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Role Permission Matrix (Server-enforced, never browser-trusted)
CREATE TABLE IF NOT EXISTS public.admin_permissions (
  role       TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'editor', 'moderator')),
  permission TEXT NOT NULL,
  PRIMARY KEY (role, permission)
);

INSERT INTO public.admin_permissions (role, permission) VALUES
  -- OWNER: full control
  ('owner','overview.view'), ('owner','content.read'), ('owner','content.write'),
  ('owner','content.publish'), ('owner','content.delete'), ('owner','uploads.manage'),
  ('owner','categories.manage'), ('owner','comments.moderate'), ('owner','visitors.manage'),
  ('owner','homepage.manage'), ('owner','featured.manage'), ('owner','downloads.manage'),
  ('owner','storage.manage'), ('owner','settings.manage'), ('owner','admins.manage'),
  ('owner','audit.view'), ('owner','backup.manage'),
  -- ADMIN: broad operational control (cannot mutate owner/admins)
  ('admin','overview.view'), ('admin','content.read'), ('admin','content.write'),
  ('admin','content.publish'), ('admin','content.delete'), ('admin','uploads.manage'),
  ('admin','categories.manage'), ('admin','comments.moderate'), ('admin','visitors.manage'),
  ('admin','homepage.manage'), ('admin','featured.manage'), ('admin','downloads.manage'),
  ('admin','storage.manage'), ('admin','settings.manage'), ('admin','audit.view'),
  -- EDITOR: create/edit/upload drafts (publishing restricted)
  ('editor','overview.view'), ('editor','content.read'), ('editor','content.write'),
  ('editor','uploads.manage'), ('editor','featured.manage'),
  -- MODERATOR: comments & visitor safety
  ('moderator','overview.view'), ('moderator','comments.moderate'), ('moderator','visitors.manage')
ON CONFLICT DO NOTHING;

-- Trusted SECURITY DEFINER helper checking active role + explicit permission
CREATE OR REPLACE FUNCTION public.has_admin_permission(req_perm TEXT)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles ap
    JOIN public.admin_permissions perm ON perm.role = ap.role
    WHERE ap.user_id = auth.uid()
      AND ap.is_active = true
      AND perm.permission = req_perm
  );
$$;

REVOKE ALL ON FUNCTION public.has_admin_permission(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(TEXT) TO authenticated;

-- Trusted helper for owner-only actions
CREATE OR REPLACE FUNCTION public.is_active_owner()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE user_id = auth.uid() AND is_active = true AND role = 'owner'
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_owner() TO authenticated;

-- Update is_active_admin() to recognize all 4 active admin roles
CREATE OR REPLACE FUNCTION public.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles ap
    WHERE ap.user_id = auth.uid()
      AND ap.is_active = true
      AND ap.role IN ('owner', 'admin', 'editor', 'moderator')
  );
$$;

-- 3. Unified Platform Content (Websites, 3D Models, Web Games)
-- Reuses existing public.animations for animations (no duplication).
CREATE TABLE IF NOT EXISTS public.platform_content (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type      TEXT NOT NULL CHECK (content_type IN ('website', 'model', 'game')),
  title             TEXT NOT NULL,
  slug              TEXT NOT NULL,
  short_description TEXT NOT NULL DEFAULT '',
  description       TEXT NOT NULL DEFAULT '',
  category_id       UUID REFERENCES public.animation_categories(id) ON DELETE SET NULL,
  thumbnail_path    TEXT,
  preview_path      TEXT,
  preview_url       TEXT,
  package_path      TEXT,
  instructions      TEXT,
  model_metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
  technologies      TEXT[] NOT NULL DEFAULT '{}',
  tags              TEXT[] NOT NULL DEFAULT '{}',
  file_size_bytes   BIGINT DEFAULT 0,
  is_featured       BOOLEAN NOT NULL DEFAULT false,
  is_published      BOOLEAN NOT NULL DEFAULT false,
  is_archived       BOOLEAN NOT NULL DEFAULT false,
  is_downloadable   BOOLEAN NOT NULL DEFAULT false,
  sort_order        INTEGER NOT NULL DEFAULT 0,
  download_count    INTEGER NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at      TIMESTAMPTZ,
  CONSTRAINT uq_platform_content_slug UNIQUE (content_type, slug)
);

CREATE TRIGGER trg_platform_content_updated_at
  BEFORE UPDATE ON public.platform_content
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_platform_content_type_pub
  ON public.platform_content (content_type, is_published, is_archived, sort_order);

-- Add archive column to animations cleanly
ALTER TABLE public.animations
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false;

-- 4. Homepage Editor Content (Safe structured fields only — no raw JS injection)
CREATE TABLE IF NOT EXISTS public.homepage_content (
  key          TEXT PRIMARY KEY,
  section_name TEXT NOT NULL,
  draft_data   JSONB NOT NULL DEFAULT '{}'::jsonb,
  pub_data     JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT false,
  updated_by   UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_homepage_content_updated_at
  BEFORE UPDATE ON public.homepage_content
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.homepage_content (key, section_name, draft_data, pub_data, is_published)
VALUES
  ('hero', 'Scene 01 — Awakening Hero',
   '{"headline":"CREATE BEYOND IMAGINATION.","subtitle":"Explore a universe of animations, websites, 3D creations and interactive experiences.","primaryCta":"EXPLORE THE UNIVERSE","secondaryCta":"DISCOVER OUR WORLD"}',
   '{"headline":"CREATE BEYOND IMAGINATION.","subtitle":"Explore a universe of animations, websites, 3D creations and interactive experiences.","primaryCta":"EXPLORE THE UNIVERSE","secondaryCta":"DISCOVER OUR WORLD"}', true),
  ('community', 'Scene 04 — Community',
   '{"headline":"BE PART OF THE CREATIVE JOURNEY.","youtubeUrl":"","instagramUrl":""}',
   '{"headline":"BE PART OF THE CREATIVE JOURNEY.","youtubeUrl":"","instagramUrl":""}', true),
  ('portal', 'Scene 05 — Final Portal',
   '{"headline":"YOUR CREATIVE JOURNEY STARTS HERE.","description":"Step inside and discover something extraordinary.","cta":"CONTINUE"}',
   '{"headline":"YOUR CREATIVE JOURNEY STARTS HERE.","description":"Step inside and discover something extraordinary.","cta":"CONTINUE"}', true)
ON CONFLICT (key) DO NOTHING;

-- 5. Website Settings
CREATE TABLE IF NOT EXISTS public.site_settings (
  key         TEXT PRIMARY KEY,
  category    TEXT NOT NULL CHECK (category IN ('general','social','appearance','content','maintenance','security')),
  value_json  JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_public   BOOLEAN NOT NULL DEFAULT false,
  updated_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.site_settings (key, category, value_json, is_public) VALUES
  ('general',     'general',     '{"brandName":"RICHU UNIVERSE","siteTitle":"RICHU UNIVERSE — Where Creativity Has No Limits","contactEmail":""}', true),
  ('social',      'social',      '{"youtube":"","instagram":""}', true),
  ('appearance',  'appearance',  '{"defaultTheme":"dark","accentViolet":"#7657E8","accentBlue":"#3985FF","accentCyan":"#54D6E8"}', true),
  ('content',     'content',     '{"pageSize":6,"commentsEnabled":true,"downloadsEnabled":true}', true),
  ('maintenance', 'maintenance', '{"enabled":false,"message":"We are refining the universe. Back shortly."}', true),
  ('security',    'security',    '{"maxUploadMb":50,"allowedBuckets":["animation-thumbnails","animation-previews","animation-source","animation-downloads","website-packages","model-files","game-packages","general-assets"]}', false)
ON CONFLICT (key) DO NOTHING;

-- 6. Visitor Restrictions (Anonymous abuse control — no fake user accounts)
CREATE TABLE IF NOT EXISTS public.visitor_restrictions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_id  TEXT NOT NULL UNIQUE CHECK (char_length(visitor_id) BETWEEN 8 AND 128),
  reason      TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'flagged' CHECK (status IN ('flagged', 'restricted')),
  created_by  UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_visitor_restrictions_updated_at
  BEFORE UPDATE ON public.visitor_restrictions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Storage Asset Metadata Registry
CREATE TABLE IF NOT EXISTS public.storage_asset_metadata (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id       TEXT NOT NULL,
  object_path     TEXT NOT NULL,
  filename        TEXT NOT NULL,
  mime_type       TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes      BIGINT NOT NULL DEFAULT 0,
  content_kind    TEXT NOT NULL DEFAULT 'general',
  linked_ref_id   UUID,
  uploaded_by     UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_storage_asset_path UNIQUE (bucket_id, object_path)
);

-- 8. Admin Notifications (Real events only)
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  severity   TEXT NOT NULL DEFAULT 'info' CHECK (severity IN ('info','warning','error')),
  title      TEXT NOT NULL,
  message    TEXT NOT NULL,
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Immutable Admin Audit Logs (No client UPDATE/DELETE — append via RPC)
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id      UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action        TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id   TEXT,
  metadata      JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.admin_audit_logs (created_at DESC);

CREATE OR REPLACE FUNCTION public.log_admin_event(
  p_action TEXT,
  p_resource_type TEXT,
  p_resource_id TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_active_admin() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;
  INSERT INTO public.admin_audit_logs (actor_id, action, resource_type, resource_id, metadata)
  VALUES (auth.uid(), left(p_action, 80), left(p_resource_type, 80), left(p_resource_id, 128), COALESCE(p_metadata, '{}'::jsonb));
END;
$$;

REVOKE ALL ON FUNCTION public.log_admin_event(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.log_admin_event(TEXT, TEXT, TEXT, JSONB) TO authenticated;

-- ----------------------------------------------------------------------------
-- ENABLE RLS & POLICIES FOR ALL STAGE 05 TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.admin_permissions      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_content       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_content       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visitor_restrictions   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_asset_metadata ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notifications    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs       ENABLE ROW LEVEL SECURITY;

-- admin_permissions
CREATE POLICY "Admins read permissions" ON public.admin_permissions
  FOR SELECT TO authenticated USING (public.is_active_admin());

-- admin_profiles owner management (never allows removing owner role from self)
CREATE POLICY "Owner reads all admin profiles" ON public.admin_profiles
  FOR SELECT TO authenticated USING (public.is_active_owner());

CREATE POLICY "Owner updates non-owner admin profiles" ON public.admin_profiles
  FOR UPDATE TO authenticated
  USING (public.is_active_owner() AND role <> 'owner')
  WITH CHECK (public.is_active_owner() AND role IN ('admin','editor','moderator'));

-- platform_content
CREATE POLICY "Public reads published platform content" ON public.platform_content
  FOR SELECT TO anon, authenticated
  USING ((is_published = true AND is_archived = false) OR public.has_admin_permission('content.read'));

CREATE POLICY "Authorized writes platform content" ON public.platform_content
  FOR INSERT TO authenticated WITH CHECK (public.has_admin_permission('content.write'));

CREATE POLICY "Authorized updates platform content" ON public.platform_content
  FOR UPDATE TO authenticated
  USING (public.has_admin_permission('content.write'))
  WITH CHECK (public.has_admin_permission('content.write'));

CREATE POLICY "Authorized deletes platform content" ON public.platform_content
  FOR DELETE TO authenticated USING (public.has_admin_permission('content.delete'));

-- homepage_content
CREATE POLICY "Public reads published homepage content" ON public.homepage_content
  FOR SELECT TO anon, authenticated
  USING (is_published = true OR public.has_admin_permission('homepage.manage'));

CREATE POLICY "Authorized updates homepage content" ON public.homepage_content
  FOR UPDATE TO authenticated
  USING (public.has_admin_permission('homepage.manage'))
  WITH CHECK (public.has_admin_permission('homepage.manage'));

-- site_settings
CREATE POLICY "Public reads public site settings" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (is_public = true OR public.has_admin_permission('settings.manage'));

CREATE POLICY "Authorized updates site settings" ON public.site_settings
  FOR UPDATE TO authenticated
  USING (public.has_admin_permission('settings.manage'))
  WITH CHECK (public.has_admin_permission('settings.manage'));

-- visitor_restrictions
CREATE POLICY "Moderators manage visitor restrictions" ON public.visitor_restrictions
  FOR ALL TO authenticated
  USING (public.has_admin_permission('visitors.manage'))
  WITH CHECK (public.has_admin_permission('visitors.manage'));

-- storage_asset_metadata
CREATE POLICY "Admins read storage metadata" ON public.storage_asset_metadata
  FOR SELECT TO authenticated USING (public.has_admin_permission('uploads.manage') OR public.has_admin_permission('storage.manage'));

CREATE POLICY "Admins write storage metadata" ON public.storage_asset_metadata
  FOR INSERT TO authenticated WITH CHECK (public.has_admin_permission('uploads.manage'));

CREATE POLICY "Admins delete storage metadata" ON public.storage_asset_metadata
  FOR DELETE TO authenticated USING (public.has_admin_permission('storage.manage'));

-- admin_notifications
CREATE POLICY "Admins read notifications" ON public.admin_notifications
  FOR SELECT TO authenticated USING (public.is_active_admin());

CREATE POLICY "Admins mark notifications read" ON public.admin_notifications
  FOR UPDATE TO authenticated USING (public.is_active_admin()) WITH CHECK (public.is_active_admin());

-- admin_audit_logs (read-only for authorized roles; append via RPC only)
CREATE POLICY "Authorized views audit logs" ON public.admin_audit_logs
  FOR SELECT TO authenticated USING (public.has_admin_permission('audit.view'));

-- ----------------------------------------------------------------------------
-- ADDITIONAL STAGE 05 STORAGE BUCKETS
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('website-packages',  'website-packages',  false, 52428800, ARRAY['application/zip','application/x-zip-compressed','text/html','text/css','text/javascript']),
  ('website-previews',  'website-previews',  true,  20971520, ARRAY['image/png','image/jpeg','image/webp','image/gif','text/html']),
  ('model-files',       'model-files',       false, 52428800, ARRAY['model/gltf-binary','model/gltf+json','application/zip','application/octet-stream']),
  ('model-textures',    'model-textures',    false, 20971520, ARRAY['image/png','image/jpeg','image/webp']),
  ('model-thumbnails',  'model-thumbnails',  true,  5242880,  ARRAY['image/png','image/jpeg','image/webp']),
  ('game-packages',     'game-packages',     false, 52428800, ARRAY['application/zip','application/x-zip-compressed','text/html','text/css','text/javascript']),
  ('game-previews',     'game-previews',     true,  20971520, ARRAY['image/png','image/jpeg','image/webp','video/mp4','video/webm']),
  ('general-assets',    'general-assets',    false, 20971520, ARRAY['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm','image/svg+xml','application/pdf']),
  ('brand-assets',      'brand-assets',      true,  5242880,  ARRAY['image/png','image/jpeg','image/webp','image/svg+xml','image/x-icon'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Admins manage stage5 storage"
  ON storage.objects FOR ALL
  TO authenticated
  USING (
    bucket_id IN ('website-packages','website-previews','model-files','model-textures','model-thumbnails','game-packages','game-previews','general-assets','brand-assets')
    AND public.has_admin_permission('uploads.manage')
  )
  WITH CHECK (
    bucket_id IN ('website-packages','website-previews','model-files','model-textures','model-thumbnails','game-packages','game-previews','general-assets','brand-assets')
    AND public.has_admin_permission('uploads.manage')
  );
