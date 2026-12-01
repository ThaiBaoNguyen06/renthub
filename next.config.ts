import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const onHttps = process.env.VERCEL === "1"; // previews and production on Vercel are always HTTPS
const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "https://*.supabase.co";

/**
 * Content Security Policy (architecture §5). Scripts allow 'unsafe-inline' because Next's
 * bootstrap scripts are inline; the strict alternative (per-request nonces) would make every
 * page dynamic and lose the prerendering/caching from Phase 5. Everything else is locked down.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: ${supabase} https://images.unsplash.com`,
  "font-src 'self'",
  `connect-src 'self' ${supabase}${isDev ? " ws: wss:" : ""}`, // photo uploads PUT to Supabase Storage
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(onHttps ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Browsers ignore HSTS over plain http, so it is harmless locally. No "preload" until the real domain is chosen.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  poweredByHeader: false,
  images: {
    remotePatterns: [
      // Decorative "browse by type" covers on the homepage (src/lib/type-covers.ts)
      { protocol: "https", hostname: "images.unsplash.com" },
      // Listing photos in Supabase Storage (public bucket)
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
  partialPrefetching: true,
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
