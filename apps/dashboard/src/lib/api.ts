// Central place to prefix client API calls. fetch() is not basePath-aware, so
// if you serve the dashboard under a Next `basePath` (e.g. proxied at
// yoursite.com/admin), return `/admin${path}` here and every call site follows.
export function api(path: string): string {
  return path;
}
