-- Where the site's events are kept: one table, a row to an event (README.md, "The events store").
--
-- The server makes this itself the first time an event arrives and finds no table (api/_lib/events.ts, TABLE:
-- the same two statements, and `npm test` holds the two alike). It is here so that it can be read, and run by
-- hand: in Neon's SQL editor, or `psql "$DATABASE_URL" -f api/_lib/events.sql`. Running it again does nothing.
--
-- A row says what was done, when, at what level of access and on which layout, and the few things that event
-- may say (shared/events.ts). It never says who: there is no column for an address, an IP, a user agent or a
-- cookie, and none is to be added.

CREATE TABLE IF NOT EXISTS events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL,
  event text NOT NULL,
  level text NOT NULL,
  layout text NOT NULL,
  props jsonb NOT NULL DEFAULT '{}'::jsonb
);

-- Every question the Dashboard asks is "what happened between then and now": a walk along `at`.
CREATE INDEX IF NOT EXISTS events_at ON events (at);
