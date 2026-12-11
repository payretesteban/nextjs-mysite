import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A short address to share: estebanpayret.com/resume opens the PDF (temporary, so it can point elsewhere later)
  async redirects() {
    return [{ source: "/resume", destination: "/resume.pdf", permanent: false }];
  },
  // Open the PDF in the browser, and save it with a readable name when downloaded
  async headers() {
    return [
      {
        source: "/resume.pdf",
        headers: [{ key: "Content-Disposition", value: 'inline; filename="Esteban_Payret_Resume.pdf"' }],
      },
    ];
  },
  experimental: {
    // Put the site's small stylesheet (about 16 KB) straight into the HTML, so phones don't wait for a
    // separate CSS download before showing anything (Lighthouse's "render-blocking requests")
    inlineCss: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.sanity.io',
        port: '',
        pathname: '/**',
      },
    ],
  },
};

export default nextConfig;
