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

Use the repository root as the Vercel project root and `pnpm build` as the build command. The build script generates Prisma Client before running `next build`; the `postinstall` script also generates it after dependency installation.

Configure `DATABASE_URL` and `DIRECT_URL` in the Vercel environment for each deployment target. Prisma reads both while generating the client. Configure the authentication, email, and Uploadcare environment variables used by the features you enable as well; do not commit their values.

Order receipt emails require `RESEND_API_KEY` and `EMAIL_FROM`. In production, `EMAIL_FROM` must be an address on a verified Resend domain; `onboarding@resend.dev` is only suitable for development/testing. Run `pnpm exec prisma migrate deploy` to apply pending Prisma migrations (including order receipt email tracking) before deploying the application.

See the [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
