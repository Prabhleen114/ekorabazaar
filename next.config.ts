import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Only block streaming metadata for link-preview/legacy crawlers; allow Googlebot/modern crawlers to stream SSR.
  htmlLimitedBots: /(?:facebookexternalhit|Twitterbot|WhatsApp|LinkedInBot|Slackbot|Discordbot|TelegramBot|Applebot|Pinterest)/i,
  cacheMaxMemorySize: 10 * 1024 * 1024, // 10 MB cap for in-memory ISR/fetch cache (default 50 MB)
  experimental: {
    // Limit Sharp/libvips threads & disable its internal C++ operation cache to keep native RSS flat
    imgOptConcurrency: 1,
    imgOptOperationCache: false,
    imgOptSequentialRead: true,
    imgOptMaxInputPixels: 25_000_000,
    imgOptTimeoutInSeconds: 7,
  },
  outputFileTracingIncludes: {
    '*': ['./src/lib/data/products.json', './src/lib/data/product-seo-metadata.json'],
  },
  outputFileTracingExcludes: {
    '*': [
      './EKORA BAZAAR CATALOGUES/**/*',
      './docs/**/*',
      './scripts/**/*',
      './tests/**/*',
      './**/*.pdf',
      './**/*.csv',
    ],
  },
  images: {
    formats: ['image/webp'],
    qualities: [75, 80, 85, 90, 95],
    minimumCacheTTL: 2592000, // 30 days (default 4h causes repeated Sharp re-encodes)
    deviceSizes: [640, 828, 1200],
    imageSizes: [64, 128, 256, 384],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "jindeal.com" },
      { protocol: "https", hostname: "*.jindeal.com" },
      { protocol: "https", hostname: "cdn.shopify.com" },
      { protocol: "https", hostname: "*.myshopify.com" },
      { protocol: "https", hostname: "ekorabazaar.in" },
      { protocol: "https", hostname: "www.ekorabazaar.in" },
      { protocol: "https", hostname: "firebasestorage.googleapis.com" },
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "naumenterprises.com" },
      { protocol: "https", hostname: "soapytwist.com" },
      { protocol: "https", hostname: "*.soapytwist.com" },
      { protocol: "https", hostname: "*.imimg.com" },
      { protocol: "https", hostname: "5.imimg.com" },
      { protocol: "https", hostname: "matinimpex.com" },
      { protocol: "https", hostname: "*.matinimpex.com" },
      { protocol: "https", hostname: "*.cloudfront.net" },
      { protocol: "https", hostname: "*.media-amazon.com" },
      { protocol: "https", hostname: "m.media-amazon.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-XSS-Protection", value: "1; mode=block" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          {
            key: "Content-Security-Policy-Report-Only",
            value:
              "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://checkout.razorpay.com https://www.googletagmanager.com https://www.google-analytics.com https://va.vercel-scripts.com https://www.clarity.ms https://*.clarity.ms; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https://*.supabase.co https://firebasestorage.googleapis.com https://www.google-analytics.com https://www.clarity.ms https://*.clarity.ms https://ekorabazaar.in https://www.ekorabazaar.in https://images.unsplash.com https://cdn.shopify.com https://*.myshopify.com https://*.cloudfront.net https://*.media-amazon.com https://m.media-amazon.com https://*.imimg.com https://5.imimg.com https://naumenterprises.com https://soapytwist.com https://*.soapytwist.com https://matinimpex.com https://*.matinimpex.com https://jindeal.com https://*.jindeal.com; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://*.supabase.co https://firebasestorage.googleapis.com https://www.google-analytics.com https://region1.google-analytics.com https://www.clarity.ms https://*.clarity.ms https://vitals.vercel-insights.com; frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com; object-src 'none'; base-uri 'self'; form-action 'self' https://api.razorpay.com;",
          },
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      {
        source: "/videos/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=604800, stale-while-revalidate=2592000",
          },
        ],
      },
      {
        source: "/og-image.jpg",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: "/images/:path*.png",
        destination: "/images/:path*.webp",
      },
      {
        source: "/admin/leads/:id",
        destination: "/admin/leads/detail?id=:id",
      },
      {
        source: "/admin/orders/:id",
        destination: "/admin/orders/detail?id=:id",
      },
      {
        source: "/seller/dashboard/products/:id/edit",
        destination: "/seller/dashboard/products/edit-product?id=:id",
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.ekorabazaar.in" }],
        destination: "https://ekorabazaar.in/:path*",
        permanent: true,
      },
      {
        source: "/sitemap.xml",
        destination: "/sitemap_index.xml",
        permanent: true,
      },
      {
        source: "/terms-and-conditions",
        destination: "/terms",
        permanent: true,
      },
      {
        source: "/terms-of-service",
        destination: "/terms",
        permanent: true,
      },
      // Confirmed duplicate product redirects to canonical SKUs
      { source: "/products/399", destination: "/products/375", permanent: true },
      { source: "/products/2383", destination: "/products/854", permanent: true },
      { source: "/products/2385", destination: "/products/857", permanent: true },
      { source: "/products/2390", destination: "/products/862", permanent: true },
      { source: "/products/2388", destination: "/products/932", permanent: true },
      { source: "/products/2401", destination: "/products/1262", permanent: true },
      { source: "/products/2399", destination: "/products/1283", permanent: true },
      { source: "/products/2403", destination: "/products/1285", permanent: true },
      // Renamed / consolidated wholesale categories
      { source: "/wholesale/diffuser-bottles-accessories", destination: "/wholesale/diffuser-bottles-reed-sticks", permanent: true },
      { source: "/wholesale/lids-caps-closures", destination: "/wholesale/cosmetic-jars-bottles", permanent: true },
      { source: "/wholesale/dried-botanicals-additives", destination: "/wholesale/dry-flowers-and-clays", permanent: true },
    ];
  }
};

export default nextConfig;
