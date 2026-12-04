import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/seo";

export const revalidate = 3600;

/**
 * AUREXA RESIN
 * SEO + AI SEARCH OPTIMIZED ROBOTS.TXT
 *
 * Content-Signal: global declaration for AI crawlers
 * Search Crawlers: ALLOWED
 * AI Training Crawlers: BLOCKED (per-bot rules below)
 * Admin & Private APIs: BLOCKED
 * Public Product Media: ALLOWED
 */

const CONTENT_SIGNAL = "Content-Signal: search=yes, ai-train=no";

const DEFAULT_ROBOTS = `# General Search Crawlers
User-agent: *
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# Google Search
User-agent: Googlebot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# Google Images
User-agent: Googlebot-Image
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# Google AI Training / Non-Search Uses
User-agent: Google-Extended
Disallow: /

# Google Other Crawler
User-agent: GoogleOther
Disallow: /

# Bing Search
User-agent: Bingbot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# OpenAI ChatGPT Search
User-agent: OAI-SearchBot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# ChatGPT User Browsing
User-agent: ChatGPT-User
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# OpenAI Model Training BLOCKED
User-agent: GPTBot
Disallow: /

# Perplexity Search
User-agent: PerplexityBot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# Anthropic Claude Search
User-agent: Claude-SearchBot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# Claude User Browsing
User-agent: Claude-User
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# Anthropic Model Training BLOCKED
User-agent: ClaudeBot
Disallow: /

User-agent: anthropic-ai
Disallow: /

# DuckDuckGo Search
User-agent: DuckDuckBot
Allow: /
Disallow: /admin
Disallow: /api/

# Apple Search
User-agent: Applebot
Allow: /
Disallow: /admin
Disallow: /api/

# Amazon Crawler BLOCKED
User-agent: Amazonbot
Disallow: /

# Meta AI Crawler BLOCKED
User-agent: Meta-ExternalAgent
Disallow: /

# ByteDance Crawler BLOCKED
User-agent: Bytespider
Disallow: /

# Cohere AI Crawler BLOCKED
User-agent: cohere-ai
Disallow: /

# You.com Search
User-agent: YouBot
Allow: /
Disallow: /admin
Disallow: /api/

Sitemap: ${SITE_URL}/sitemap.xml
`;

export async function GET() {
  let body = DEFAULT_ROBOTS;

  // Load custom robots.txt from database
  try {
    const setting = await db.siteSetting.findUnique({
      where: { key: "robotsTxt" },
    });

    if (setting?.value?.trim()) {
      body = setting.value;
    }
  } catch {
    // Use default configuration if database fails
  }

  // Declare content signals for AI crawlers unless custom robots already has one
  if (!/^content-signal:/im.test(body)) {
    body = `${CONTENT_SIGNAL}\n\n${body.trimStart()}`;
  }

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
    },
  });
}
