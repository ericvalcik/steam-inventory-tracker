import Firecrawl, { SdkError } from "firecrawl";

export type FirecrawlFailureKind = "blocked" | "upstream" | "firecrawl";

export class FirecrawlFetchError extends Error {
  constructor(
    readonly kind: FirecrawlFailureKind,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "FirecrawlFetchError";
  }
}

let client: Firecrawl | undefined;

function getClient(): Firecrawl {
  if (!client) {
    const apiKey = process.env.FIRECRAWL_API_KEY;
    if (!apiKey)
      throw new FirecrawlFetchError("firecrawl", "FIRECRAWL_API_KEY is not set");
    client = new Firecrawl({ apiKey, maxRetries: 2 });
  }
  return client;
}

/**
 * Fetch a JSON endpoint through Firecrawl instead of a direct request.
 *
 * Firecrawl detects an `application/json` response and returns the body
 * verbatim in `rawHtml` without routing it through a headless browser, so
 * `JSON.parse` works directly on it.
 */
export async function scrapeJson<T>(url: string, label: string): Promise<T> {
  let doc;
  try {
    doc = await getClient().scrape(url, {
      formats: ["rawHtml"], // JSON bodies come back verbatim, unrendered
      maxAge: 0, // default is a 2-day cache — must bypass
      storeInCache: false,
      // Well under the route's 60s maxDuration, so a hung scrape still
      // leaves time for the catch below to classify and return the failure.
      timeout: 25_000,
    });
  } catch (err) {
    if (err instanceof SdkError) {
      throw new FirecrawlFetchError(
        "firecrawl",
        `[${label}] Firecrawl API ${err.status ?? "?"} ${err.code ?? ""}: ${err.message}`,
        { cause: err },
      );
    }
    throw err;
  }

  const meta = doc.metadata ?? {};
  console.log(
    `[firecrawl:${label}] status=${meta.statusCode} type=${meta.contentType} ` +
      `proxy=${meta.proxyUsed} credits=${meta.creditsUsed} scrapeId=${meta.scrapeId}`,
  );

  const status = meta.statusCode ?? 0;
  if (status === 403 || status === 429 || status === 503) {
    throw new FirecrawlFetchError(
      "blocked",
      `[${label}] upstream blocked with HTTP ${status} (scrapeId=${meta.scrapeId})`,
    );
  }
  if (status < 200 || status >= 300) {
    throw new FirecrawlFetchError(
      "upstream",
      `[${label}] upstream HTTP ${status}: ${meta.error ?? "no detail"}`,
    );
  }

  const raw = doc.rawHtml ?? "";
  try {
    return JSON.parse(raw) as T;
  } catch {
    throw new FirecrawlFetchError(
      "blocked",
      `[${label}] body was not JSON (contentType=${meta.contentType}, ${raw.length} bytes) — ` +
        `likely a challenge page: ${raw.slice(0, 300)}`,
    );
  }
}
