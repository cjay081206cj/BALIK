# BALIK – Campus Lost and Found

BALIK is an Expo app for browsing campus lost-and-found reports, submitting reports and claims, and letting administrators review claims.

## Requirements

- Node.js LTS
- A Supabase project
- Internet access while using the hosted Supabase project
- Expo Go or an Android emulator for mobile testing

## Supabase setup

1. Create a Supabase project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. In the Supabase dashboard, open **SQL Editor** and run the SQL files in `supabase/migrations/` in filename order. These create the tables, signup profile trigger, row-level security policies, chat, and archive scheduler. If you already ran the initial schema and service-role grants, run only `20261122000002_chat_and_archiving.sql`.
3. Keep the project's **Project URL** and **publishable (anon) key** in the root `.env.local` file:

   ```dotenv
   EXPO_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
   ```

   The provided project values are already in the local `.env.local`. That file is git-ignored. Never put a `service_role` key in an `EXPO_PUBLIC_` variable or in the app.

4. Create the demo accounts, three sample reports, and a sample claim conversation using the setup script below. It requires the Supabase `service_role` key and runs only on your computer.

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

   Find the `service_role` key in the Supabase dashboard's API settings.    The script creates two regular demo users and an admin demo user with generated passwords, then prints the credentials once. Save them securely. The claimant account and sample claim let you test chat with the admin. Running the script again rotates all demo passwords and resets the sample reports and chat.

   Do not share the service-role key or commit it. The script bypasses row-level security and must remain a local setup tool.

## Run BALIK

```powershell
npm install
npx expo start
```

Press `w` to open the app in a browser, or scan the QR code with Expo Go. Restart Expo after changing `.env.local`. The app uses the hosted Supabase project, so login and data operations require an internet connection.

## Behavior

- Anyone can browse reports without signing in.
- Signing in is required to submit an item report or claim.
- Public sign-up creates regular user accounts only.
- An administrator account receives the separate Admin dashboard; its role is granted by the demo setup script, not by public sign-up.
- Claimants and admins have a private, persistent realtime chat for each claim.
- Found reports still open and without a pending claim are archived 30 days after submission. Supabase Cron checks hourly. Archived reports are hidden from public browsing; admins can view and restore them.
- Users can see their own reports and claims. Admins can review claims, chat with claimants, approve or reject claims, and update report statuses.
- Row-level security policies enforce these permissions in Supabase, not only in the app UI.

## Test the claim chat

1. Sign in as the generated claimant account and open **My Reports → My claim chats**.
2. Sign in as the generated admin account in a separate browser profile or device, open **Admin → Claim conversations**, and choose the same claim.
3. Send a message from either side. Messages are stored in Supabase and delivered over Supabase Realtime.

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
