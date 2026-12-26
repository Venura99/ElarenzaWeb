import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Next's own optimizer needs Cloudflare's Images binding, which this
    // Worker does not have — without it `/_next/image` handed back every
    // source file at full size whatever width was requested. The custom
    // loader pushes resizing to Cloudinary (which already hosts the product
    // photos) and to pre-built WebP for the images we ship ourselves, so that
    // endpoint is bypassed entirely.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
    // Next's own ladder starts at 640, so an image drawn 260px wide in a grid
    // could never ask for less than 640 — which on this catalogue is a 53KB
    // download where 25KB covers it, with no visible difference because the
    // extra pixels are thrown away by the browser on the way to the screen.
    //
    // These widths come from what the layout actually draws: grid cards at
    // about 261 and 355 CSS px inside a 1152px container, the product page
    // image at 532, and the hero full-bleed. 2048 and 3840 are dropped —
    // nothing here is ever drawn that large, and an unused entry is dead
    // weight in the srcset of every single image on the page.
    deviceSizes: [320, 384, 448, 576, 768, 1024, 1440, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256],
  },
  experimental: {
    serverActions: {
      // Image uploads (customer feedback photos, admin product photos) go
      // through server actions, whose default body cap is 1MB — too small
      // even for a compressed phone photo.
      bodySizeLimit: "8mb",
    },
  },
};

export default nextConfig;
