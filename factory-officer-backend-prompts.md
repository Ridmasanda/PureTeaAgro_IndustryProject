# PureTeaAgro: Factory Officer backend prompts

Send one prompt at a time to Copilot (Agent mode), in order. Put this file in the project root and start each message with:
`Read the "Rules" and "Known facts" sections of factory-officer-backend-prompts.md, then do Prompt N only.`

## Rules
- Inspect existing code and schema first. Reuse existing patterns and tables. Never guess a table, column, role or status value.
- The database is Supabase with real data. `npm start` runs `schema.sql` against it, so put schema changes in `schema.sql`.
- `schema.sql` must be additive and safe on every startup: CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS. No DROP, TRUNCATE, DELETE, UPDATE, backfill or column type changes. Give any data fix to me as separate SQL to review.
- Any other change, such as dropping NOT NULL, must be shown to me and approved first.
- Show me schema changes before I run `npm start`. Enable RLS on new tables.
- Automated tests use mocks and never write to Supabase. Give me manual test steps for real database behaviour.
- Do not break Farmer, Leaf Collector, Field Officer or Tea Inspector features. Before changing a shared table or route, list who else uses it.
- Scope by factory_id. A missing factory_id matches nothing. Only approved Factory Officers. Identity and factory come from the logged-in user on the server.
- Take dates in Asia/Colombo.
- Connect the matching mobile screen to the API, remove its mock data and keep the design.
- Finish with tests, changed files and anything not tested. Then stop.

## Known facts (verify them)
- The database already has factories, users.factory_id and green_leaf_collections.factory_id, but the code does not use them.
- green_leaf_collections requires collector_id, vehicle_number, moisture_percentage and collection_code. It also has plucked_date, sector_id and phi_* columns.
- leaf_collections (Field Officer) holds the same physical leaf as green_leaf_collections, one-to-one. No link exists.
- There is no plucking record table.
- field_diaries and field_diary_entries look alike. Neither has visit type, advice or follow-up date.
- There are no tables for chemical orders, stock, production, dispatch or factory reports.

## Prompt 0: Inspect

```
Do not write feature code.

1. Check git status and that startup runs schema.sql.
2. Compare schema.sql with the live database using SELECT only. Add missing existing tables and columns to schema.sql, additively.
3. Check defaults for green_leaf_collections.collection_code and updated_at. Can the Leaf Collector still save a collection?
4. Report role and status values, RLS state, rows without factory_id and existing backend per actor.
```
