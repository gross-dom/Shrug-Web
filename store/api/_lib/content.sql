-- Where what Shrug's team sets in Settings is kept: two tables (README.md, "Settings on the server").
--
-- The server makes these itself the first time anything is saved and finds no table (api/_lib/content.ts,
-- TABLES: the same three statements, and `npm test` holds the two alike). It is here so that it can be read,
-- and run by hand: in Neon's SQL editor, or `psql "$DATABASE_URL" -f api/_lib/content.sql`. Running it again
-- does nothing.
--
-- `content` is what stands now: a row to each piece that can be set, under its name. `changes` is every save
-- there has been, and so every past version: nothing is ever taken out of it. A save is under the name of
-- whoever made it and their row in Members. There is no column for an address, and none is to be added.
--
-- One kind of row in `changes` may hold an address inside what it `became`: a line of History about a row of
-- Airtable's (key noted:products or noted:rows, version 0; api/_lib/noted.ts), which keeps with it what the
-- change wrote over, so that History can put it back (Dom, 11 Dec: "can we please make sure that we can revert
-- accidental changes"). Where the change was to an address itself (a whitelisted address, a dataroom person's
-- email), what it wrote over is that address. It is kept for that alone, is never sent to a browser (History is
-- told only that the line can be put back), and no line's words say an address whole.

CREATE TABLE IF NOT EXISTS content (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  version integer NOT NULL,
  at timestamptz NOT NULL,
  saved_by text NOT NULL
);

CREATE TABLE IF NOT EXISTS changes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL,
  saved_by text NOT NULL,
  member text NOT NULL,
  key text NOT NULL,
  version integer NOT NULL,
  was jsonb NOT NULL,
  became jsonb NOT NULL
);

CREATE INDEX IF NOT EXISTS changes_key ON changes (key, id DESC);
