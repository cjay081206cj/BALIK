# BALIK – Campus Lost and Found

BALIK is an Expo app for browsing campus lost-and-found reports, submitting reports and claims, and letting administrators review claims.

## Requirements

- Node.js LTS
- A Supabase project
- Internet access while using the hosted Supabase project
- Expo Go or an Android emulator for mobile testing

## Supabase setup

1. Create a Supabase project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. In the Supabase dashboard, open **SQL Editor** and run the SQL files in `supabase/migrations/` in filename order. These create the tables, signup profile trigger, row-level security policies, chat, report review workflow, notifications, email restriction for students, and archive scheduler. If you already ran earlier migrations, run every newer migration that has not yet been applied. Students must use `@cvsu.edu.ph`; only `admindemo103@gmail.com` is additionally allowed for the designated admin.
3. Keep the project's **Project URL** and **publishable (anon) key** in the root `.env.local` file:

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
   ```

   Replace the example values with the values from your own Supabase project's API settings. The URL must be your project's real `https://<project-ref>.supabase.co` URL, and the key must be its publishable (anon) key; the example values are placeholders and will not connect. `.env.local` is git-ignored. Never put a `service_role` key in an `EXPO_PUBLIC_` variable or in the app.

   For signup confirmation and password reset links, add the app's current web origin and `balik://reset-password` under **Authentication → URL Configuration → Redirect URLs** in Supabase. Sign up the designated admin email once, confirm it, then promote its profile in SQL Editor:

   ```sql
   update public.profiles p
   set role = 'admin'
   from auth.users u
   where p.id = u.id
     and lower(u.email) = 'admindemo103@gmail.com';
   ```

4. For local demo data only, create two student test accounts, the designated admin, three sample reports, and a sample claim conversation using the setup script below. It requires the Supabase `service_role` key and runs only on your computer; do not run it against production if you do not want demo users or generated passwords.

   In PowerShell, from the BALIK project folder:

   ```powershell
   $env:SUPABASE_URL = "https://your-project-id.supabase.co"
   $secureKey = Read-Host "Paste the service_role key" -AsSecureString
   $env:SUPABASE_SERVICE_ROLE_KEY = [System.Net.NetworkCredential]::new("", $secureKey).Password
   try { npm run seed:demo } finally {
     Remove-Item Env:SUPABASE_URL, Env:SUPABASE_SERVICE_ROLE_KEY -ErrorAction SilentlyContinue
     $secureKey.Dispose()
   }
   ```

   Find the `service_role` key in the Supabase dashboard's API settings.    The script creates a reporter account, a claimant account, and the designated admin account `admindemo103@gmail.com` with generated passwords, then prints the credentials once. Save them securely. The reporter and claimant accounts let you test their private conversation; the admin account is for reviewing the claim. Running the script again rotates all demo passwords, including the admin password, and resets the sample reports and conversation.

   Do not share the service-role key or commit it. The script bypasses row-level security and must remain a local setup tool.

## Run BALIK

```powershell
npm install
npx expo start
```

Press `w` to open the app in a browser, or scan the QR code with Expo Go. Restart Expo after changing `.env.local`. The app uses the hosted Supabase project, so login and data operations require an internet connection.

## Android push notifications

BALIK sends Android push notifications for new claim requests and new chat messages. The recipient must have the app installed, be signed in, and allow notifications. The app also stores a corresponding in-app notification.

1. Apply `supabase/migrations/20261206180500_push_notifications.sql` and `supabase/migrations/20261206200600_grant_push_token_service_role.sql` in the Supabase SQL Editor after the earlier migrations.
2. Log in to the Supabase CLI, link this project, and deploy the Edge Function:

   ```bash
   npx supabase login
   npx supabase link --project-ref <your-project-ref>
   npx supabase functions deploy send-push-notification
   ```

   The function uses Supabase's Edge Function environment variables. The service-role key stays on Supabase and must never be added to the app.
3. Configure EAS and Android push credentials:

   ```bash
   npx eas-cli@latest login
   npx eas-cli@latest init
   ```

   Keep the EAS project ID added by `eas init` in `app.json`. Configure an FCM v1 service account for the Android app (`com.balik.lostandfound`) in EAS credentials.
4. Build and install the development version on the Android phone. Remote push notifications do not work in Expo Go for this SDK:

   ```bash
   npx eas-cli@latest build --profile development --platform android
   npx expo start --dev-client
   ```

   Sign in and allow notifications on each device that should receive them. The app registers the device token for the signed-in user and removes it when that user signs out.

5. Apply `supabase/migrations/20261206223000_item_and_chat_photo_uploads.sql` in the Supabase SQL Editor. Item photos use a public bucket because approved reports are public; conversation photos use a private bucket accessible only to the claim's reporter and claimant.

Reports and conversations can attach JPEG, PNG, WebP, or HEIC photos up to 8 MB from the device photo library.

### Standalone APK for sharing

The `preview` profile creates an installable APK that does not need Expo Go, a development server, or the developer's computer. Add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to the EAS `preview` environment in the Expo dashboard; these client-side values are bundled into the app. Never add a Supabase `service_role` key to EAS app variables.

Build from the latest `main` branch and share the EAS install link:

```bash
npx eas-cli@latest build --profile preview --platform android
```

## Behavior

- Anyone can browse reports without signing in.
- Signing in is required to submit an item report or claim.
- Public sign-up creates regular user accounts only.
- Sign-up, sign-in, and password recovery require a `@cvsu.edu.ph` email address.
- An administrator account receives the separate Admin dashboard; its role is granted by the demo setup script, not by public sign-up.
- New reports are private to their reporter and admins until an admin approves them. Rejections include a reason visible to the reporter.
- Admin claim approvals run atomically, close other pending claims for that item, and notify affected users.
- Report and claim decisions create user notifications and admin activity records.
- The reporter of a found item and its claimant have a private, persistent realtime conversation linked to that claim. The reporter is notified when a claim is submitted.
- Found reports still open and without a pending claim are archived 30 days after submission. Supabase Cron checks hourly. Archived reports are hidden from public browsing; admins can view and restore them.
- Reporters can see claims on their found items, and claimants can see the claims they submitted. Only those two participants can read or send messages; admins can review, approve, or reject claims but cannot join the conversation.
- Row-level security policies enforce these permissions in Supabase, not only in the app UI.

## Test the reporter–claimant conversation

1. Sign in as the generated reporter account and open **My Reports → Conversations** to see a claim on the found item.
2. Sign in as the generated claimant account in a separate browser profile or device and open **My Reports → Conversations**.
3. Open the same item conversation from either account and send a message. The admin can review the claim but has no chat access.

## Test archiving without waiting 30 days

In the Supabase SQL Editor, run this against the seeded **Set of keys** report:

```sql
update public.items
set archive_after = now() - interval '31 days'
where id = '20000000-0000-4000-8000-000000000003';

select public.archive_unclaimed_found_items();
```

The report should appear under **Admin → Archived**. Restoring it starts a new 30-day archive period.

## Project structure

- `src/components/`: reusable UI components
- `src/pages/`: app screens, including sign-in and admin dashboard
- `src/context/`: authentication and shared report data
- `src/services/`: Supabase client and item utilities
- `supabase/migrations/`: database schema and access policies
- `scripts/seed-demo.mjs`: creates demo accounts and sample reports
