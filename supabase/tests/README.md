# Local SQL integration test (not executed here)
Use a disposable local/staging Supabase database only. Apply three migrations, then seed.sql. Create **three separate test users** using Supabase Auth Admin in that environment (owner, operator and outsider); copy their UUIDs. No production accounts. Run psql with a privileged database connection:
```sh
psql "$DEV_DB_URL" -v owner_id="<owner uuid>" -v operator_id="<operator uuid>" -v outsider_id="<outsider uuid>" -f supabase/tests/feeding_rls.sql
```
The script uses temporary memberships and JWT claims inside one rollback transaction. It expects the demo opening stock 300kg and no prior feed log. Tests prove reference posting only; do concurrent tests with two sessions and complete PRD test matrix during implementation. Do not run on production. Verify exact Supabase roles and auth.uid() behavior in local stack.
