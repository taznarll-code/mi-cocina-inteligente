-- Disposable database ONLY. Conservative foreign key protection.
BEGIN;
CREATE SCHEMA deletion_lab;
CREATE TABLE deletion_lab.users(id integer PRIMARY KEY);
CREATE TABLE deletion_lab.households(id integer PRIMARY KEY,owner_id integer NOT NULL REFERENCES deletion_lab.users(id) ON DELETE RESTRICT, pantry jsonb NOT NULL);
CREATE TABLE deletion_lab.members(household_id integer REFERENCES deletion_lab.households(id) ON DELETE CASCADE,user_id integer REFERENCES deletion_lab.users(id) ON DELETE CASCADE,PRIMARY KEY(household_id,user_id));
CREATE TABLE deletion_lab.personal(user_id integer PRIMARY KEY REFERENCES deletion_lab.users(id) ON DELETE CASCADE);
INSERT INTO deletion_lab.users VALUES (1),(2),(3),(4);
INSERT INTO deletion_lab.households VALUES (10,1,'["rice"]'),(20,3,'["milk"]');
INSERT INTO deletion_lab.members VALUES (10,2);
INSERT INTO deletion_lab.personal VALUES (1),(2),(3),(4);
DO $$
BEGIN
 BEGIN
  DELETE FROM deletion_lab.users WHERE id=1;
  RAISE EXCEPTION 'Owner deletion unexpectedly allowed';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;
 IF NOT EXISTS(SELECT 1 FROM deletion_lab.households WHERE id=10 AND owner_id=1 AND pantry='["rice"]') OR NOT EXISTS(SELECT 1 FROM deletion_lab.members WHERE household_id=10 AND user_id=2) OR NOT EXISTS(SELECT 1 FROM deletion_lab.personal WHERE user_id=1) THEN RAISE EXCEPTION 'Failed deletion changed data'; END IF;
 BEGIN
  DELETE FROM deletion_lab.users WHERE id=3;
  RAISE EXCEPTION 'Sole owner deletion unexpectedly allowed';
 EXCEPTION WHEN foreign_key_violation THEN NULL;
 END;
 DELETE FROM deletion_lab.users WHERE id=4;
 IF EXISTS(SELECT 1 FROM deletion_lab.personal WHERE user_id=4) THEN RAISE EXCEPTION 'Personal cascade failed'; END IF;
 -- Explicit authorized transfer is modeled here, not implemented by this test.
 UPDATE deletion_lab.households SET owner_id=2 WHERE id=10;
 DELETE FROM deletion_lab.users WHERE id=1;
 IF NOT EXISTS(SELECT 1 FROM deletion_lab.households WHERE id=10 AND owner_id=2 AND pantry='["rice"]') THEN RAISE EXCEPTION 'Transferred household lost'; END IF;
 IF EXISTS(SELECT 1 FROM deletion_lab.personal WHERE user_id=1) THEN RAISE EXCEPTION 'Former owner personal data retained'; END IF;
END $$;
ROLLBACK;
