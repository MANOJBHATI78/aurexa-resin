
import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/seo";

export const revalidate = 3600;

/**
 * AUREXA RESIN
 * SEO + AI SEARCH OPTIMIZED ROBOTS.TXT
 *
 * Search Crawlers: ALLOWED
 * AI Training Crawlers: BLOCKED
 * Admin & Private APIs: BLOCKED
 * Public Product Media: ALLOWED
 */

const DEFAULT_ROBOTS = `
# General Search Crawlers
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

interface RobotsRule {
  userAgent: string | string[];
  allow?: string[];
  disallow?: string[];
}

export default async function robots(): Promise<MetadataRoute.Robots> {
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

  const rules = parseRobots(body);

  // Extract sitemap URLs
  const sitemapMatches = Array.from(
    body.matchAll(/^\s*Sitemap:\s*(\S+)/gim),
    (match) => match[1]
  );

  return {
    rules: rules.length
      ? rules
      : [
          {
            userAgent: "*",
            allow: ["/", "/api/media/"],
            disallow: ["/admin", "/api/"],
          },
        ],
    sitemap: sitemapMatches.length
      ? sitemapMatches
      : [`${SITE_URL}/sitemap.xml`],
  };
}

/**
 * Parse robots.txt into Next.js MetadataRoute.Robots rules.
 */
function parseRobots(body: string): RobotsRule[] {
  const rules: RobotsRule[] = [];

  let current: RobotsRule | null = null;
  let agents: string[] = [];

  for (const line of body.split(/\r?\n/)) {
    const clean = line.split("#")[0].trim();

    if (!clean) continue;

    const separator = clean.indexOf(":");
    if (separator === -1) continue;

    const key = clean.slice(0, separator).trim().toLowerCase();
    const value = clean.slice(separator + 1).trim();

    if (!value) continue;

    if (key === "user-agent") {
      if (current) {
        rules.push(current);
        current = null;
      }

      agents.push(value);
    } else if (key === "allow" || key === "disallow") {
      if (!current) {
        current = {
          userAgent:
            agents.length === 1 ? agents[0] : [...agents],
          allow: [],
          disallow: [],
        };

        agents = [];
      }

      if (key === "allow") {
        current.allow!.push(value);
      } else {
        current.disallow!.push(value);
      }
    }
  }

  if (current) {
    rules.push(current);
  }

  return rules;
}
