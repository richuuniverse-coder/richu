/**
 * ADMIN-CONFIG.JS — Role Permission Matrix, Navigation Registry & Upload Rules
 * Mirror of server-side public.admin_permissions (UX filtering ONLY —
 * actual authorization is ALWAYS enforced by Supabase RLS & RPCs!).
 */

export const ROLE_PERMISSIONS = Object.freeze({
  owner: [
    'overview.view', 'content.read', 'content.write', 'content.publish', 'content.delete',
    'uploads.manage', 'categories.manage', 'comments.moderate', 'visitors.manage',
    'homepage.manage', 'featured.manage', 'downloads.manage', 'storage.manage',
    'settings.manage', 'admins.manage', 'audit.view', 'backup.manage',
  ],
  admin: [
    'overview.view', 'content.read', 'content.write', 'content.publish', 'content.delete',
    'uploads.manage', 'categories.manage', 'comments.moderate', 'visitors.manage',
    'homepage.manage', 'featured.manage', 'downloads.manage', 'storage.manage',
    'settings.manage', 'audit.view',
  ],
  editor: ['overview.view', 'content.read', 'content.write', 'uploads.manage', 'featured.manage'],
  moderator: ['overview.view', 'comments.moderate', 'visitors.manage'],
});

export function can(role, permission) {
  return (ROLE_PERMISSIONS[role] || []).includes(permission);
}

export const ADMIN_NAV_GROUPS = Object.freeze([
  {
    label: 'Control',
    items: [
      { id: 'overview', label: 'Overview', perm: 'overview.view' },
      { id: 'content', label: 'Content Manager', perm: 'content.read' },
      { id: 'uploads', label: 'Upload Centre', perm: 'uploads.manage' },
    ],
  },
  {
    label: 'Dimensions',
    items: [
      { id: 'animations', label: 'Animations', perm: 'content.read' },
      { id: 'websites', label: 'Websites', perm: 'content.read' },
      { id: 'models', label: '3D Models', perm: 'content.read' },
      { id: 'games', label: 'Web Games', perm: 'content.read' },
      { id: 'categories', label: 'Categories', perm: 'categories.manage' },
    ],
  },
  {
    label: 'Community & Safety',
    items: [
      { id: 'comments', label: 'Comments & Mod', perm: 'comments.moderate' },
      { id: 'activity', label: 'Visitor Activity', perm: 'visitors.manage' },
    ],
  },
  {
    label: 'Publishing & Assets',
    items: [
      { id: 'homepage', label: 'Homepage Editor', perm: 'homepage.manage' },
      { id: 'featured', label: 'Featured Content', perm: 'featured.manage' },
      { id: 'downloads', label: 'Downloads', perm: 'downloads.manage' },
      { id: 'storage', label: 'Storage Manager', perm: 'storage.manage' },
    ],
  },
  {
    label: 'System',
    items: [
      { id: 'settings', label: 'Website Settings', perm: 'settings.manage' },
      { id: 'administrators', label: 'Admin Management', perm: 'admins.manage' },
      { id: 'audit-logs', label: 'Audit Logs', perm: 'audit.view' },
      { id: 'backup', label: 'Backup & Restore', perm: 'backup.manage' },
    ],
  },
]);

/**
 * Central Upload Validation Rules (MIME + Extension + Size + Count).
 * Never relies on filename extension alone.
 */
export const UPLOAD_PROFILES = Object.freeze({
  animations: {
    label: 'Animations',
    bucket: 'animation-downloads',
    previewBucket: 'animation-previews',
    maxFiles: 12,
    maxSizeMb: 50,
    extensions: ['html', 'css', 'js', 'zip', 'png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'webm'],
    mimes: [
      'text/html', 'text/css', 'text/javascript', 'application/javascript',
      'application/zip', 'application/x-zip-compressed',
      'image/png', 'image/jpeg', 'image/webp', 'image/gif',
      'video/mp4', 'video/webm',
    ],
  },
  websites: {
    label: 'Websites',
    bucket: 'website-packages',
    previewBucket: 'website-previews',
    maxFiles: 12,
    maxSizeMb: 50,
    extensions: ['zip', 'html', 'css', 'js', 'png', 'jpg', 'jpeg', 'webp'],
    mimes: [
      'application/zip', 'application/x-zip-compressed',
      'text/html', 'text/css', 'text/javascript', 'application/javascript',
      'image/png', 'image/jpeg', 'image/webp',
    ],
  },
  models: {
    label: '3D Models',
    bucket: 'model-files',
    previewBucket: 'model-thumbnails',
    maxFiles: 10,
    maxSizeMb: 50,
    extensions: ['glb', 'gltf', 'zip', 'png', 'jpg', 'jpeg', 'webp'],
    mimes: [
      'model/gltf-binary', 'model/gltf+json', 'application/octet-stream',
      'application/zip', 'application/x-zip-compressed',
      'image/png', 'image/jpeg', 'image/webp',
    ],
  },
  games: {
    label: 'Web Games',
    bucket: 'game-packages',
    previewBucket: 'game-previews',
    maxFiles: 12,
    maxSizeMb: 50,
    extensions: ['zip', 'html', 'css', 'js', 'png', 'jpg', 'jpeg', 'webp', 'mp4', 'webm'],
    mimes: [
      'application/zip', 'application/x-zip-compressed',
      'text/html', 'text/css', 'text/javascript', 'application/javascript',
      'image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm',
    ],
  },
  media: {
    label: 'General Media',
    bucket: 'general-assets',
    previewBucket: 'general-assets',
    maxFiles: 20,
    maxSizeMb: 20,
    extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'mp4', 'webm', 'pdf'],
    mimes: [
      'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml',
      'video/mp4', 'video/webm', 'application/pdf',
    ],
  },
});
