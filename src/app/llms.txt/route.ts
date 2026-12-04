import { db } from "@/lib/db";
import { SITE_URL } from "@/lib/seo";

export const revalidate = 3600;

/**
 * llms.txt — Markdown site summary for AI agents (llmstxt.org convention).
 * Lists the key pages and the current product catalogue so agents can index
 * the site cheaply instead of parsing HTML.
 */

const MAIN_PAGES: Array<[string, string]> = [
  ["/", "Homepage — company overview and featured resin products"],
  ["/about", "About Aurexa Resin"],
  ["/products", "Complete resin product catalogue"],
  ["/applications", "Industries and applications served"],
  ["/resin", "Resin types overview"],
  ["/sale", "Current sale and offers"],
  ["/blog", "Blog articles and guides"],
  ["/contact", "Contact details"],
  ["/inquiry", "Product enquiry form"],
];

export async function GET() {
  const lines: string[] = [
    "# Aurexa Resin",
    "",
    "Aurexa Resin manufactures and supplies epoxy resin products — coating,",
    "casting and related resin grades — for industrial and creative",
    "applications. Key pages and the current product catalogue are listed",
    "below. All links point to live pages on this site.",
    "",
    "Any page can also be fetched with `Accept: text/markdown` to receive a",
    "Markdown version instead of HTML.",
    "",
    "## Key Pages",
    "",
    ...MAIN_PAGES.map(
      ([path, desc]) => `- [${desc}](${SITE_URL}${path})`
    ),
    "",
  ];

  try {
    const [products, pages] = await Promise.all([
      db.product.findMany({
        where: { published: true },
        select: { name: true, slug: true, shortDesc: true },
        orderBy: { name: "asc" },
        take: 60,
      }),
      db.page.findMany({
        where: { published: true },
        select: { title: true, slug: true },
        orderBy: { sortOrder: "asc" },
        take: 30,
      }),
    ]);

    if (products.length) {
      lines.push("## Products", "");
      for (const p of products) {
        const desc = p.shortDesc ? ` — ${p.shortDesc}` : "";
        lines.push(`- [${p.name}](${SITE_URL}/products/${p.slug})${desc}`);
      }
      lines.push("");
    }

    if (pages.length) {
      lines.push("## Information Pages", "");
      for (const pg of pages) {
        lines.push(`- [${pg.title}](${SITE_URL}/${pg.slug})`);
      }
      lines.push("");
    }
  } catch {
    // Database unavailable — serve the static page list only
  }

  lines.push(
    "## Machine-Readable Index",
    "",
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    `- [Product search API](${SITE_URL}/api/search?q=query)`,
    ""
  );

  return new Response(lines.join("\n"), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
    },
  });
}
