This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Outbound scraping

Both external data fetches — the Steam inventory (`steamcommunity.com`) and the
csfloat price list (`csfloat.com/api/v1/listings/price-list`) — go through
[Firecrawl.dev](https://firecrawl.dev) rather than a direct `fetch`. Requests
made straight from Vercel's infrastructure get blocked by csfloat on IP
reputation; routing through Firecrawl fetches them reliably. Steam uses the
same path proactively, since it is exposed to the same class of blocking.

Set `FIRECRAWL_API_KEY` locally in `.env.local` and in the Vercel production
environment. Each scrape costs 1 credit and the nightly cron makes two, so
roughly **60 credits/month**.
