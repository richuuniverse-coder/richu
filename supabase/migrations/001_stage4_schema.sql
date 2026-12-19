-- ============================================================================
-- MIGRATION 001: Stage 04 Animation Library Schema
-- Platform: Creative Digital Universe (NO public signup — Admin login only)
-- ============================================================================

-- Required for UUID generation and fast ILIKE / trigram search indexing
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ----------------------------------------------------------------------------
-- SHARED UPDATED_AT TRIGGER FUNCTION
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- TABLE: admin_profiles
-- Provisioned ONLY by project owner via Supabase Dashboard / SQL Editor.
-- Public visitors CANNOT insert or update records here.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('owner', 'admin')),
  is_active  BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Trusted server-side authorization helper (NEVER trusts browser role claims)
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
      AND ap.role IN ('owner', 'admin')
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_admin() TO authenticated, anon;

-- ----------------------------------------------------------------------------
-- TABLE: animation_categories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.animation_categories (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT NOT NULL,
  slug        TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  icon        TEXT NOT NULL DEFAULT 'sparkles',
  is_active   BOOLEAN NOT NULL DEFAULT true,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_anim_categories_active_order
  ON public.animation_categories (is_active, sort_order);

-- ----------------------------------------------------------------------------
-- TABLE: animations
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.animations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title            TEXT NOT NULL,
  slug             TEXT NOT NULL UNIQUE,
  short_description TEXT NOT NULL DEFAULT '',
  description      TEXT NOT NULL DEFAULT '',
  category_id      UUID REFERENCES public.animation_categories(id) ON DELETE SET NULL,
  thumbnail_path   TEXT,
  preview_type     TEXT NOT NULL DEFAULT 'html'
                     CHECK (preview_type IN ('image', 'video', 'html', '3d')),
  preview_path     TEXT,
  html_source_path TEXT,
  css_source_path  TEXT,
  js_source_path   TEXT,
  download_path    TEXT,
  -- Optional inline public source flags (only served when explicitly public)
  is_source_public BOOLEAN NOT NULL DEFAULT true,
  technologies     TEXT[] NOT NULL DEFAULT '{}',
  tags             TEXT[] NOT NULL DEFAULT '{}',
  is_featured      BOOLEAN NOT NULL DEFAULT false,
  is_published     BOOLEAN NOT NULL DEFAULT false,
  is_downloadable  BOOLEAN NOT NULL DEFAULT true,
  sort_order       INTEGER NOT NULL DEFAULT 0,
  like_count       INTEGER NOT NULL DEFAULT 0 CHECK (like_count >= 0),
  download_count   INTEGER NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at     TIMESTAMPTZ
);

CREATE TRIGGER trg_animations_updated_at
  BEFORE UPDATE ON public.animations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Query performance indexes
CREATE INDEX IF NOT EXISTS idx_animations_published_sort
  ON public.animations (is_published, is_featured DESC, sort_order ASC, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_animations_category
  ON public.animations (category_id, is_published);
CREATE INDEX IF NOT EXISTS idx_animations_tags_gin
  ON public.animations USING GIN (tags);
CREATE INDEX IF NOT EXISTS idx_animations_tech_gin
  ON public.animations USING GIN (technologies);
CREATE INDEX IF NOT EXISTS idx_animations_title_trgm
  ON public.animations USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_animations_desc_trgm
  ON public.animations USING GIN (short_description gin_trgm_ops);

-- ----------------------------------------------------------------------------
-- TABLE: animation_likes (Anonymous visitor_id — no public signup)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.animation_likes (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  animation_id UUID NOT NULL REFERENCES public.animations(id) ON DELETE CASCADE,
  visitor_id   TEXT NOT NULL CHECK (char_length(visitor_id) BETWEEN 8 AND 128),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_animation_like_visitor UNIQUE (animation_id, visitor_id)
);

CREATE INDEX IF NOT EXISTS idx_animation_likes_anim
  ON public.animation_likes (animation_id);

-- ----------------------------------------------------------------------------
-- TABLE: animation_comments (Moderated before appearing publicly)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.animation_comments (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  animation_id      UUID NOT NULL REFERENCES public.animations(id) ON DELETE CASCADE,
  display_name      TEXT NOT NULL DEFAULT 'Anonymous' CHECK (char_length(trim(display_name)) BETWEEN 1 AND 48),
  comment_text      TEXT NOT NULL CHECK (char_length(trim(comment_text)) BETWEEN 4 AND 800),
  moderation_status TEXT NOT NULL DEFAULT 'pending'
                      CHECK (moderation_status IN ('pending', 'approved', 'rejected')),
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_animation_comments_updated_at
  BEFORE UPDATE ON public.animation_comments
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_animation_comments_public
  ON public.animation_comments (animation_id, moderation_status, created_at DESC);

-- ----------------------------------------------------------------------------
-- TABLE: animation_downloads
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.animation_downloads (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  animation_id UUID NOT NULL REFERENCES public.animations(id) ON DELETE CASCADE,
  visitor_id   TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_animation_downloads_anim
  ON public.animation_downloads (animation_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- SEED DEFAULT ACTIVE CATEGORIES (Dynamic — manageable via /admin)
-- ----------------------------------------------------------------------------
INSERT INTO public.animation_categories (name, slug, description, icon, is_active, sort_order)
VALUES
  ('CSS Animations',          'css-animations',   'Keyframes, transitions, and pure stylesheet motion.', 'layers',   true, 1),
  ('HTML Experiments',        'html-experiments', 'Creative semantic structures and micro-layouts.',     'code',     true, 2),
  ('JavaScript Animations',   'javascript',       'Canvas, SVG, and procedural physics motion.',         'zap',      true, 3),
  ('3D Animations',           '3d-animations',    'Spatial CSS 3D and Three.js experiments.',            'box',      true, 4),
  ('Particle Effects',        'particles',        'Constellations, fields, and luminous motes.',         'sparkles', true, 5),
  ('Liquid Effects',          'liquid',           'Morphing blobs, fluid ribbons, and organic motion.',  'droplet',  true, 6),
  ('Text Effects',            'text-effects',     'Kinetic typography, reveals, and shimmer titles.',    'type',     true, 7),
  ('Buttons & Interactions',  'interactions',     'Magnetic buttons, borders, and tactile UI physics.',  'cursor',   true, 8),
  ('Background Effects',      'backgrounds',      'Atmospheric aurora, grids, and subtle ambience.',     'grid',     true, 9),
  ('Experimental',            'experimental',     'Avant-garde creative code studies.',                  'flask',    true, 10)
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- OWNER PROVISIONING NOTE (Run manually in Supabase SQL Editor — NEVER in frontend):
-- 1. Create an admin user in Supabase Dashboard -> Authentication -> Users (disable public signups!)
-- 2. Insert their UUID into admin_profiles:
--    INSERT INTO public.admin_profiles (user_id, role, is_active)
--    VALUES ('<AUTH_USER_UUID>', 'owner', true);
-- ----------------------------------------------------------------------------
