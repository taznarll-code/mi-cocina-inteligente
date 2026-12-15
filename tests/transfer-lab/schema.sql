-- Isolated PostgreSQL laboratory ONLY. Not a Supabase migration.
CREATE SCHEMA transfer_lab;
REVOKE ALL ON SCHEMA transfer_lab FROM PUBLIC;
CREATE TABLE transfer_lab.requests (
 id uuid PRIMARY KEY,
 household_id uuid NOT NULL,
 owner_id uuid NOT NULL,
 recipient_id uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 expires_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'pending',
 CHECK (owner_id <> recipient_id),
 CHECK (expires_at > created_at),
 CHECK (status IN ('pending','accepted','cancelled','expired'))
);
ALTER TABLE transfer_lab.requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE transfer_lab.requests FROM PUBLIC;
CREATE UNIQUE INDEX one_pending_per_household ON transfer_lab.requests(household_id) WHERE status='pending';
-- Only a trusted backend transaction may perform these transitions.
-- Expire old pending requests before inserting a replacement, under the same household lock.
