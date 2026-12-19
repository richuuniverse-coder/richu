-- ============================================================================
-- MIGRATION 004: Safe Branding Update for Existing Databases
-- Run this ONLY if migrations 001–003 were already executed previously.
-- Safely replaces legacy VERDANT seed values with RICHU UNIVERSE defaults
-- without overwriting custom real social URLs you may have already configured.
-- ============================================================================

UPDATE public.site_settings
SET value_json = jsonb_set(
      jsonb_set(value_json, '{brandName}', '"RICHU UNIVERSE"', true),
      '{siteTitle}', '"RICHU UNIVERSE — Where Creativity Has No Limits"', true
    )
WHERE key = 'general'
  AND (value_json->>'brandName' ILIKE '%verdant%' OR value_json->>'brandName' IS NULL);

UPDATE public.site_settings
SET value_json = jsonb_set(
      jsonb_set(
        value_json,
        '{youtube}',
        CASE WHEN value_json->>'youtube' ILIKE '%verdant%' THEN '""'::jsonb ELSE COALESCE(value_json->'youtube', '""'::jsonb) END,
        true
      ),
      '{instagram}',
      CASE WHEN value_json->>'instagram' ILIKE '%verdant%' THEN '""'::jsonb ELSE COALESCE(value_json->'instagram', '""'::jsonb) END,
      true
    )
WHERE key = 'social';

UPDATE public.homepage_content
SET
  draft_data = jsonb_set(
    jsonb_set(
      draft_data,
      '{youtubeUrl}',
      CASE WHEN draft_data->>'youtubeUrl' ILIKE '%verdant%' THEN '""'::jsonb ELSE COALESCE(draft_data->'youtubeUrl', '""'::jsonb) END,
      true
    ),
    '{instagramUrl}',
    CASE WHEN draft_data->>'instagramUrl' ILIKE '%verdant%' THEN '""'::jsonb ELSE COALESCE(draft_data->'instagramUrl', '""'::jsonb) END,
    true
  ),
  pub_data = jsonb_set(
    jsonb_set(
      pub_data,
      '{youtubeUrl}',
      CASE WHEN pub_data->>'youtubeUrl' ILIKE '%verdant%' THEN '""'::jsonb ELSE COALESCE(pub_data->'youtubeUrl', '""'::jsonb) END,
      true
    ),
    '{instagramUrl}',
    CASE WHEN pub_data->>'instagramUrl' ILIKE '%verdant%' THEN '""'::jsonb ELSE COALESCE(pub_data->'instagramUrl', '""'::jsonb) END,
    true
  )
WHERE key = 'community';

-- Ensure anonymous default comments constraint supports blank -> 'Anonymous'
ALTER TABLE public.animation_comments
  ALTER COLUMN display_name SET DEFAULT 'Anonymous';

ALTER TABLE public.animation_comments
  DROP CONSTRAINT IF EXISTS animation_comments_display_name_check;

ALTER TABLE public.animation_comments
  ADD CONSTRAINT animation_comments_display_name_check
  CHECK (char_length(trim(display_name)) BETWEEN 1 AND 48);
