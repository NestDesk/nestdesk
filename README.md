This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Android APK (Capacitor)

Run **NestDesk: Create signed Android APK** from VS Code's **Tasks: Run Task**, or run
`npm run android:apk` from the project root. Both sync the Capacitor project and write
the signed [NestDesk.apk](./build/NestDesk.apk). Copy **only the APK** to an Android
8.0+ phone, open it in Files and follow the install prompts. Keep Android System WebView updated.

- The [local launcher](./mobile/launch.js) opens [NestDesk](https://www.nestdesk.in/login)
  using Capacitor's [InAppBrowser](https://capacitorjs.com/docs/v8/apis/inappbrowser).
  It needs internet. Next.js, authentication and payments remain on the hosted site.
  Deploy website changes normally; regenerate the APK for launcher or native changes.
- Deploy [assetlinks.json](./public/.well-known/assetlinks.json) with the site for
  invitation and password-reset links to open in the app. Verify that
  [the public endpoint](https://www.nestdesk.in/.well-known/assetlinks.json) serves
  the JSON directly with HTTP 200. Normal APK launch does not require this step.
- **Back up the signing files securely**: `~/.android/nestdesk/release.p12` and
  `~/.android/nestdesk/password.txt`. Never commit or distribute them. Use the same
  key for updates and increment `versionCode` in [app/build.gradle](./android/app/build.gradle).
- On another machine, restore the signing files, install Node.js 22+, JDK 21 and Android SDK
  Platform 36 with Build Tools 35.0.0, set `JAVA_HOME` and `ANDROID_HOME`, then run `npm ci`.
  To inspect the native project with Android Studio, use `npm run android:open`.
- Before sharing with users, test owner and tenant sign-in, relaunch, Back, password reset,
  uploads, receipt downloads and Razorpay/UPI in test mode on Android. For browser-only
  features, press Back to the launcher and choose **Open in browser** (separate sign-in).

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

## Environment Variables

Create `.env.local` (or update existing) with:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
SUPABASE_SERVICE_ROLE_KEY=...
MSG91_AUTH_KEY=...
MSG91_ENABLED=true
MSG91_BASE_URL=https://control.msg91.com
MSG91_INTEGRATED_NUMBER=917081335246
MSG91_WHATSAPP_NOTICE_TEMPLATE_ID=...
MSG91_WHATSAPP_NOTICE_TEMPLATE_NAME=notices
MSG91_WHATSAPP_LANGUAGE_CODE=en

NEXT_PUBLIC_RAZORPAY_KEY_ID=...
RAZORPAY_KEY_ID=...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...
```

Important:

1. Never expose `RAZORPAY_KEY_SECRET` in client-side code.
2. Use `NEXT_PUBLIC_RAZORPAY_KEY_ID` only for checkout initialization.
3. Set `RAZORPAY_WEBHOOK_SECRET` for Razorpay webhook verification.

## Razorpay Standard Checkout Integration

Owner subscription payment flow uses:

1. `POST /api/create-order` to create Razorpay orders.
2. Razorpay checkout modal on owner Subscriptions and Usage page.
3. `POST /api/verify-payment` to verify payment signature.

On successful verification:

1. A subscription row is inserted for the owner.
2. Existing active owner subscriptions are expired.
3. `owners.plan` is updated to the purchased plan.

## Manual Test Steps (Subscriptions)

1. Run `npm run dev`.
2. Sign in as an owner account.
3. Open dashboard and navigate to Subscriptions and Usage.
4. Click Buy Plan on any paid plan.
5. Complete Razorpay checkout with test payment details.
6. Confirm current plan updates in:
   - Topbar avatar dropdown
   - Dashboard subscription overview card
   - Subscriptions and Usage page

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
