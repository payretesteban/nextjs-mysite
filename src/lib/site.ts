/**
 * The site's canonical address, without a trailing slash.
 * estebanpayret.com redirects to www, so www is what search engines should see.
 */
export const SITE_ORIGIN = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.estebanpayret.com").replace(/\/+$/, "");

/**
 * The resume PDF (public/resume.pdf). Share it from outside the site as estebanpayret.com/resume
 * (redirects here, see next.config.ts) or this address. To update it, replace the file and redeploy.
 */
export const RESUME_PATH = "/resume.pdf";
