
import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/seo";

export const revalidate = 3600;

/**
 * AUREXA RESIN
 * Search Engine + AI Crawler Friendly Robots Configuration
 *
 * Public website, products and images are crawlable.
 * Admin and private API routes are restricted.
 */

const DEFAULT_ROBOTS = `
# All Search Engines
User-agent: *
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# Google Search & Images
User-agent: Googlebot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

User-agent: Googlebot-Image
Allow: /

# Google AI Content Crawler
User-agent: Google-Extended
Allow: /
Disallow: /admin
Disallow: /api/

# Microsoft Bing
User-agent: Bingbot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# ChatGPT Search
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

# OpenAI GPTBot
User-agent: GPTBot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# Perplexity AI
User-agent: PerplexityBot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

# Anthropic Claude
User-agent: ClaudeBot
Allow: /
Allow: /api/media/
Disallow: /admin
Disallow: /api/

User-agent: anthropic-ai
Allow: /
Disallow: /admin
Disallow: /api/

# Other Search Engines & AI Crawlers
User-agent: DuckDuckBot
Allow: /
Disallow: /admin
Disallow: /api/

User-agent: Applebot
Allow: /
Disallow: /admin
Disallow: /api/

User-agent: Amazonbot
Allow: /
Disallow: /admin
Disallow: /api/

User-agent: Meta-ExternalAgent
Allow: /
Disallow: /admin
Disallow: /api/

User-agent: Bytespider
Allow: /
Disallow: /admin
Disallow: /api/

User-agent: cohere-ai
Allow: /
Disallow: /admin
Disallow: /api/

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

  // Load custom robots.txt from database if available
  try {
    const setting = await db.siteSetting.findUnique({
      where: { key: "robotsTxt" },
    });

    if (setting?.value?.trim()) {
      body = setting.value;
    }
  } catch {
    // Use default robots configuration
  }

  const rules = parseRobots(body);

  // Extract all sitemap URLs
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
 * Supports multiple user agents and multiple Allow/Disallow rules.
 */
function parseRobots(body: string): RobotsRule[] {
  const rules: RobotsRule[] = [];

  let agents: string[] = [];
  let current: RobotsRule | null = null;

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
        agents = [];
      }

      agents.push(value);
    } else if (key === "allow" || key === "disallow") {
      if (!current) {
        current = {
          userAgent: agents.length === 1 ? agents[0] : [...agents],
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
