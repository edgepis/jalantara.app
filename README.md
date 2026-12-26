# Jalantara

Jalantara is a responsive road-damage reporting and follow-up app built with Next.js, Firebase Authentication, Cloud Firestore, private Supabase Storage, and OpenStreetMap.

## Run locally

1. Copy `.env.example` to `.env.local` and fill in the Firebase Web App and Supabase public settings.
2. Set `GOOGLE_APPLICATION_CREDENTIALS` to the local path of a Firebase service-account JSON file, or set `FIREBASE_ADMIN_CREDENTIALS` to the service-account JSON value.
3. Keep the Firebase service-account file and Supabase service-role key private. Never commit `.env.local`.
4. Run:

```powershell
npm.cmd install
npm.cmd run firebase:seed-regions
npm.cmd run dev
```

Untuk pengujian otomatis aturan bisnis & validasi:

```powershell
npm.cmd test
```

Jika ingin mengimpor data dari SQLite lama (`.data/jalantara.sqlite`), gunakan `npm.cmd run firebase:migrate`. Untuk menghapus laporan uji beserta seluruh foto terkait di Supabase Storage, gunakan `npm.cmd run firebase:delete-report -- <reportId>` atau tombol hapus di halaman detail admin.

Open `http://localhost:3000`. To test from phones on the same Wi-Fi, run `npm.cmd run dev -- --hostname 0.0.0.0` and open `http://<laptop-ip>:3000`. This is a local development server, not a public deployment.

## Backend setup

### Firebase

1. Enable **Authentication → Sign-in method → Email/Password** in Firebase Console.
2. Create the Firestore database.
3. Apply [`firestore.rules`](./firestore.rules), which denies direct browser access. The app reads and writes Firestore through its server-side Firebase Admin SDK.
4. Generate a service-account key under **Project settings → Service accounts**. Use it only in local environment variables or the deployment platform's secret settings.
5. After creating your account in the app, grant the trusted admin claim from a local terminal:

```powershell
npm.cmd run firebase:set-admin -- your-admin-email@example.com
```

Sign out and back in for the new claim to take effect. Never grant the admin claim from a client or user-submitted form.

### Supabase Storage

Create a private bucket named `jalantara-media`. The app requests short-lived signed upload and download URLs; the service-role key stays server-side.

## Environment variables

Set these in `.env.local` for local development and in the deployment platform for production:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_FIREBASE_APP_ID=
FIREBASE_ADMIN_CREDENTIALS=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=jalantara-media
```

For local use, `GOOGLE_APPLICATION_CREDENTIALS` may point to a service-account JSON file instead of `FIREBASE_ADMIN_CREDENTIALS`. On Vercel, use `FIREBASE_ADMIN_CREDENTIALS`; do not use a local file path. Set the private service-role key without a `NEXT_PUBLIC_` prefix.

The migration command imports region setup only by default. Local report records can be imported with `npm.cmd run firebase:migrate -- --include-local-data`, but local accounts/passwords are never copied and legacy report ownership is not mapped to Firebase accounts. Review that data and ownership before opting in.

## Deploy a public site with Vercel

Deployment requires your own Vercel account and a private GitHub repository connected to Vercel. This workspace is not currently a Git repository; do not commit `.env.local`, service-account JSON, or any secret.

1. Put the source in a private repository you control and import it into Vercel.
2. In Vercel **Project → Settings → Environment Variables**, add all variables listed above. For `FIREBASE_ADMIN_CREDENTIALS`, use the complete service-account JSON as a single JSON value. Never use the service-role key in a `NEXT_PUBLIC_` variable.
3. Enable Email/Password in Firebase Auth and confirm your Vercel domain is an authorized Firebase Auth domain.
4. Deploy and test registration, login, report creation with photos, admin review, and report status updates on the production URL.

Do not publish the app for real public reporting until you have configured a trusted admin, verified Firebase/Supabase permissions and quotas, added the correct pilot regions, and tested the production workflows. Email notifications and real PIC contacts are not configured.
