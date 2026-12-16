# Family Finance Manager

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

## Family categories (Supabase)

Only family category names are stored; transactions, CSV review, budgets, and dashboard charts remain demos. Family members can add and rename categories and subcategories. Existing demo transactions and temporary classification rules are not renamed automatically.

1. In Supabase, create a project. In its SQL Editor, run the contents of `supabase/migrations/20261215150000_family_categories.sql` once. The migration enables row-level security and does not create family members automatically.
2. In Google Cloud, create a Web OAuth client and configure the consent screen and permitted test users. Add `http://localhost:3000` (and `http://127.0.0.1:3000` if used) as authorized JavaScript origins. Add the Supabase callback URL shown on the Supabase Google provider page as an authorized redirect URI. Enter the Google client ID and secret in Supabase Authentication > Sign In / Providers > Google; never put the Google secret in this repository.
3. In Supabase Authentication > URL Configuration, add `http://localhost:3000/categories` and, if used, `http://127.0.0.1:3000/categories` to the redirect allow list. Set the appropriate Site URL for your environment. For production, configure the actual HTTPS origin and exact callback path.
4. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_PUBLISHABLE_KEY` to its **publishable** key from the project's Connect/API Keys page. This key is exposed to the browser. Never use a Supabase secret or `service_role` key in a `VITE_` variable, source control, or chat.
5. Start the app, open **카테고리**, and sign in with Google. An administrator must then register the family and each signed-in user manually using the Supabase SQL Editor. Obtain each user UUID from Authentication > Users. Run the first statement once, copy the returned family UUID, then run the second for each approved user:

   ```sql
   insert into public.families (name) values ('우리 가족') returning id;
   insert into public.family_members (family_id, user_id)
     values ('FAMILY_UUID', 'USER_UUID');
   ```

   Replace the placeholders locally in the SQL Editor. Do not post user IDs or credentials in chat. Reload the category page after registration. Never grant membership through client-side code.

For local Windows UI development, use PowerShell:

```powershell
pnpm install
$env:NODE_ENV = "development"
pnpm exec tsx watch server\_core\index.ts
```

Changing `.env.local` requires restarting the development server. Test family isolation with `pnpm exec vitest run server\familyCategories.test.ts`; this uses local embedded PostgreSQL and does not connect to your Supabase project. Verify Google login, database policies, and two-family isolation on the configured project before using real data.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.
