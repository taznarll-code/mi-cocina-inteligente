-- REVIEW ONLY. Requires encrypted production recovery acceptance, live-schema parity,
-- HTTP acceptance and explicit activation. Do not execute against production yet.
BEGIN;
CREATE SCHEMA kitchen_recipe_private;
REVOKE ALL ON SCHEMA kitchen_recipe_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA kitchen_recipe_private TO authenticated, anon;

CREATE FUNCTION kitchen_recipe_private.title_key(t text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path='' AS $$
 SELECT trim(regexp_replace(translate(lower(t),'áéíóúü','aeiouu'),'[^[:alnum:]]+',' ','g'))
$$;
CREATE TABLE kitchen_recipe_private.catalog_titles (title_key text PRIMARY KEY);
CREATE TABLE kitchen_recipe_private.submissions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 title_key text NOT NULL, fingerprint text NOT NULL,
 payload jsonb, status text NOT NULL DEFAULT 'pending'
   CHECK(status IN ('pending','approved','rejected','withdrawn')),
 potential integer NOT NULL CHECK(potential IN (200,350)),
 points integer NOT NULL DEFAULT 0 CHECK(points IN (0,200,350)),
 created_at timestamptz NOT NULL DEFAULT now(), reviewed_at timestamptz,
 consented_at timestamptz NOT NULL DEFAULT now(),
 CHECK ((status IN ('pending','approved')) = (payload IS NOT NULL)),
 CHECK ((points>0) = (status='approved' OR (status='withdrawn' AND reviewed_at IS NOT NULL))),
 CHECK (points=0 OR points=potential)
);
CREATE UNIQUE INDEX recipe_submission_title_live ON kitchen_recipe_private.submissions(title_key)
 WHERE status IN ('pending','approved') OR points>0;
CREATE UNIQUE INDEX recipe_submission_fingerprint_live ON kitchen_recipe_private.submissions(fingerprint)
 WHERE status IN ('pending','approved') OR points>0;
CREATE INDEX recipe_submission_owner ON kitchen_recipe_private.submissions(user_id,created_at DESC);
CREATE INDEX recipe_submission_status ON kitchen_recipe_private.submissions(status,created_at);
ALTER TABLE kitchen_recipe_private.catalog_titles ENABLE ROW LEVEL SECURITY;
ALTER TABLE kitchen_recipe_private.submissions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA kitchen_recipe_private FROM PUBLIC, anon, authenticated, service_role;
-- Catalog titles from all 317 effective recipes. Generated and checked by lab fixture below.
INSERT INTO kitchen_recipe_private.catalog_titles(title_key) SELECT DISTINCT kitchen_recipe_private.title_key(t) FROM (VALUES
('Tortilla de patatas'),
('Ensalada de garbanzos'),
('Arroz con verduras'),
('Ensalada de tomate y atún'),
('Lentejas con verduras'),
('Pasta mediterránea'),
('Revuelto de espinacas'),
('Merluza con patatas'),
('Salteado de calabacín'),
('Calabacín al horno'),
('Crema de calabacín'),
('Tortilla de calabacín'),
('Arroz con calabacín'),
('Pasta con calabacín'),
('Ensalada templada de calabacín'),
('Salteado de berenjena'),
('Berenjena al horno'),
('Crema de berenjena'),
('Tortilla de berenjena'),
('Arroz con berenjena'),
('Pasta con berenjena'),
('Ensalada templada de berenjena'),
('Salteado de brócoli'),
('Brócoli al horno'),
('Crema de brócoli'),
('Tortilla de brócoli'),
('Arroz con brócoli'),
('Pasta con brócoli'),
('Ensalada templada de brócoli'),
('Salteado de espinacas'),
('Espinacas al horno'),
('Crema de espinacas'),
('Tortilla de espinacas'),
('Arroz con espinacas'),
('Pasta con espinacas'),
('Salteado de champiñones'),
('Champiñones al horno'),
('Crema de champiñones'),
('Tortilla de champiñones'),
('Arroz con champiñones'),
('Pasta con champiñones'),
('Salteado de pimientos'),
('Pimientos al horno'),
('Crema de pimientos'),
('Tortilla de pimientos'),
('Arroz con pimientos'),
('Pasta con pimientos'),
('Ensalada templada de pimientos'),
('Salteado de judías verdes'),
('Judías verdes al horno'),
('Crema de judías verdes'),
('Tortilla de judías verdes'),
('Arroz con judías verdes'),
('Pasta con judías verdes'),
('Ensalada templada de judías verdes'),
('Salteado de alcachofas'),
('Alcachofas al horno'),
('Crema de alcachofas'),
('Tortilla de alcachofas'),
('Arroz con alcachofas'),
('Pasta con alcachofas'),
('Ensalada templada de alcachofas'),
('Salteado de coliflor'),
('Coliflor al horno'),
('Crema de coliflor'),
('Tortilla de coliflor'),
('Arroz con coliflor'),
('Pasta con coliflor'),
('Ensalada templada de coliflor'),
('Salteado de zanahorias'),
('Zanahorias al horno'),
('Crema de zanahorias'),
('Tortilla de zanahorias'),
('Arroz con zanahorias'),
('Pasta con zanahorias'),
('Ensalada templada de zanahorias'),
('Salteado de puerro'),
('Puerro al horno'),
('Crema de puerro'),
('Tortilla de puerro'),
('Arroz con puerro'),
('Pasta con puerro'),
('Salteado de calabaza'),
('Calabaza al horno'),
('Crema de calabaza'),
('Tortilla de calabaza'),
('Arroz con calabaza'),
('Pasta con calabaza'),
('Pollo con calabacín al horno'),
('Pollo con berenjena al horno'),
('Pollo con brócoli al horno'),
('Pollo con espinacas al horno'),
('Pollo con champiñones al horno'),
('Pollo con pimientos al horno'),
('Pollo con judías verdes al horno'),
('Pollo con alcachofas al horno'),
('Pollo con coliflor al horno'),
('Pollo con zanahorias al horno'),
('Pavo con calabacín al horno'),
('Pavo con berenjena al horno'),
('Pavo con brócoli al horno'),
('Pavo con espinacas al horno'),
('Pavo con champiñones al horno'),
('Pavo con pimientos al horno'),
('Pavo con judías verdes al horno'),
('Pavo con alcachofas al horno'),
('Pavo con coliflor al horno'),
('Pavo con zanahorias al horno'),
('Merluza con calabacín al horno'),
('Merluza con berenjena al horno'),
('Merluza con brócoli al horno'),
('Merluza con espinacas al horno'),
('Merluza con champiñones al horno'),
('Merluza con pimientos al horno'),
('Merluza con judías verdes al horno'),
('Merluza con alcachofas al horno'),
('Merluza con coliflor al horno'),
('Merluza con zanahorias al horno'),
('Salmón con calabacín al horno'),
('Salmón con berenjena al horno'),
('Salmón con brócoli al horno'),
('Salmón con espinacas al horno'),
('Salmón con champiñones al horno'),
('Salmón con pimientos al horno'),
('Salmón con judías verdes al horno'),
('Salmón con alcachofas al horno'),
('Salmón con coliflor al horno'),
('Salmón con zanahorias al horno'),
('Tofu con calabacín al horno'),
('Tofu con berenjena al horno'),
('Tofu con brócoli al horno'),
('Tofu con espinacas al horno'),
('Tofu con champiñones al horno'),
('Tofu con pimientos al horno'),
('Tofu con judías verdes al horno'),
('Tofu con alcachofas al horno'),
('Tofu con coliflor al horno'),
('Tofu con zanahorias al horno'),
('Guiso de garbanzos con calabacín'),
('Guiso de garbanzos con berenjena'),
('Guiso de garbanzos con brócoli'),
('Guiso de garbanzos con espinacas'),
('Guiso de garbanzos con champiñones'),
('Guiso de garbanzos con pimientos'),
('Guiso de garbanzos con judías verdes'),
('Guiso de garbanzos con alcachofas'),
('Guiso de garbanzos con coliflor'),
('Guiso de garbanzos con zanahorias'),
('Guiso de garbanzos con puerro'),
('Guiso de garbanzos con calabaza'),
('Guiso de lentejas con calabacín'),
('Guiso de lentejas con berenjena'),
('Guiso de lentejas con brócoli'),
('Guiso de lentejas con espinacas'),
('Guiso de lentejas con champiñones'),
('Guiso de lentejas con pimientos'),
('Guiso de lentejas con judías verdes'),
('Guiso de lentejas con alcachofas'),
('Guiso de lentejas con coliflor'),
('Guiso de lentejas con zanahorias'),
('Guiso de lentejas con puerro'),
('Guiso de lentejas con calabaza'),
('Guiso de alubias con calabacín'),
('Guiso de alubias con berenjena'),
('Guiso de alubias con brócoli'),
('Guiso de alubias con espinacas'),
('Guiso de alubias con champiñones'),
('Guiso de alubias con pimientos'),
('Guiso de alubias con judías verdes'),
('Guiso de alubias con alcachofas'),
('Guiso de alubias con coliflor'),
('Guiso de alubias con zanahorias'),
('Guiso de alubias con puerro'),
('Guiso de alubias con calabaza'),
('Yogur con manzana y avena'),
('Tostada con manzana y queso fresco'),
('Yogur con pera y avena'),
('Tostada con pera y queso fresco'),
('Yogur con plátano y avena'),
('Tostada con plátano y queso fresco'),
('Yogur con fresas y avena'),
('Tostada con fresas y queso fresco'),
('Yogur con naranja y avena'),
('Tostada con naranja y queso fresco'),
('Yogur con melocotón y avena'),
('Tostada con melocotón y queso fresco'),
('Pollo guisado con patatas'),
('Huevos al plato con tomate'),
('Gratin dauphinois sencillo'),
('Omelette aux fines herbes'),
('Pollo al curry de tomate'),
('Aloo masala'),
('Chana masala'),
('Huevos salteados con tomate'),
('Pollo salteado con zanahoria'),
('Arroz frito con huevo'),
('Shakshuka'),
('Frittata de patata y cebolla'),
('Ensalada de patata y atún'),
('Patatas a lo pobre'),
('Crema de zanahoria y patata'),
('Pollo al pimentón con patatas'),
('Puré de patatas casero'),
('Sopa de tomate y cebolla'),
('Patatas con huevos al horno'),
('Pollo con tomate estilo cacciatora'),
('Huevos rellenos de atún'),
('Sopa china de huevo y tomate'),
('Aloo tamatar'),
('Tajín sencillo de pollo y zanahoria'),
('Menemen'),
('Tacos de pollo'),
('Oyakodon sencillo'),
('Garbanzos con tomate y patata'),
('Patatas al tomate estilo griego'),
('Pisto con huevo'),
('Patatas a la riojana'),
('Sopa de cebolla sencilla'),
('Ratatouille'),
('Pasta al pomodoro'),
('Risotto de zanahoria'),
('Dal de lentejas sencillo'),
('Bhaji de cebolla y patata'),
('Arroz salteado con zanahoria y huevo'),
('Tofu salteado con verduras'),
('Burrito de alubias'),
('Revuelto de patata y cebolla'),
('Briam de verduras'),
('Sopa de lentejas roja estilo turco'),
('Tortitas de patata'),
('Tortilla de tomate y queso'),
('Garbanzos especiados con zanahoria'),
('Pasta con atún y tomate'),
('Sopa de patata y puerro'),
('Arroz con tomate y huevo'),
('Estofado de ternera con patatas'),
('Potaje de garbanzos y espinacas'),
('Boeuf bourguignon sencillo'),
('Goulash de ternera'),
('Irish stew de cordero'),
('Tajín de garbanzos y verduras'),
('Chana masala casero'),
('Nikujaga de ternera y patata'),
('Hong shao rou sencillo'),
('Frijoles guisados'),
('Feijoada sencilla'),
('Carbonada criolla sencilla'),
('Marmitako de atún'),
('Moqueca de pescado sencilla'),
('Fasolada'),
('Cocido sencillo de garbanzos y pollo'),
('Lentejas con chorizo'),
('Fabada asturiana'),
('Cocido madrileño casero'),
('Tumbet mallorquín'),
('Albóndigas en salsa de tomate'),
('Arroz con leche'),
('Gazpacho andaluz'),
('Hummus de garbanzos'),
('Falafel de garbanzos'),
('Pasta al pesto'),
('Bibimbap de verduras y huevo'),
('Japchae de verduras'),
('Pad thai de tofu'),
('Curry rojo tailandés de pollo'),
('Gỏi cuốn de gambas'),
('Phở gà casero'),
('Lomo saltado casero'),
('Ají de gallina casero'),
('Arepa de queso'),
('Ajiaco santafereño casero'),
('Nasi goreng casero'),
('Gado-gado casero'),
('Adobo filipino de pollo'),
('Pancit bihon casero'),
('Koshari casero'),
('Ful medames casero'),
('Frit mallorquí de cordero'),
('Arròs brut mallorquín casero'),
('Sopes mallorquines'),
('Coca de trempó'),
('Trempó mallorquín'),
('Pa amb oli con sobrasada'),
('Salmorejo cordobés'),
('Escalivada'),
('Papas arrugadas con mojo rojo'),
('Flan de huevo'),
('Crema catalana'),
('Ensaïmada sencilla'),
('Gató de almendra'),
('Natillas de vainilla'),
('Brownie de chocolate'),
('Panna cotta'),
('Tiramisú sin huevo'),
('Mousse de chocolate sin huevo'),
('Manzana asada'),
('Crumble de manzana'),
('Tarta de queso al horno'),
('Fresas con yogur'),
('Macedonia de frutas'),
('Crêpes dulces'),
('Bizcocho de yogur'),
('Limonada casera'),
('Batido de plátano y cacao'),
('Batido de fresa y yogur'),
('Té frío con limón'),
('Salsa de tomate casera'),
('Salsa de yogur y limón'),
('Pesto de albahaca'),
('Bechamel casera'),
('Pan casero de trigo'),
('Focaccia de romero'),
('Pan plano de yogur'),
('Tostada de aguacate y tomate'),
('Ensalada de naranja e hinojo'),
('Polvorones de almendra'),
('Sorbete de mango')
) AS titles(t);
-- Validated real account/session; no user-controlled metadata authorizes any operation.
CREATE FUNCTION kitchen_recipe_private.require_uid() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
BEGIN
 IF u IS NULL OR coalesce(auth.jwt()->>'role','')<>'authenticated'
 OR coalesce(auth.jwt()->>'aal','') NOT IN ('aal1','aal2')
 OR coalesce(auth.jwt()->>'is_anonymous','false')<>'false'
 OR sid IS NULL OR NOT EXISTS(
  SELECT 1 FROM auth.users a JOIN auth.sessions s ON s.user_id=a.id
  WHERE a.id=u AND s.id::text=sid AND a.deleted_at IS NULL
  AND a.is_anonymous IS NOT TRUE AND a.email_confirmed_at IS NOT NULL
  AND (a.banned_until IS NULL OR a.banned_until<=now())
  AND (s.not_after IS NULL OR s.not_after>now())
 ) THEN RAISE EXCEPTION 'Verified active session required' USING ERRCODE='42501'; END IF;
 RETURN u;
END $$;
CREATE FUNCTION kitchen_recipe_private.valid_photo(v text,max_len int) RETURNS boolean
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE b bytea;
BEGIN
 IF v IS NULL OR length(v)>max_len OR v !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$' THEN RETURN false; END IF;
 b:=decode(substr(v,24),'base64');
 RETURN length(b)>=4 AND substring(b from 1 for 2)=decode('ffd8','hex')
   AND substring(b from length(b)-1 for 2)=decode('ffd9','hex');
EXCEPTION WHEN invalid_parameter_value OR data_exception THEN RETURN false;
END $$;
CREATE FUNCTION kitchen_recipe_private.quality(r jsonb) RETURNS integer
LANGUAGE plpgsql IMMUTABLE SET search_path='' AS $$
DECLARE n jsonb; p jsonb; st text; steps text[]; photos text[]:=ARRAY[]::text[]; indices int[]:=ARRAY[]::int[]; idx int;
BEGIN
 IF jsonb_typeof(r) IS DISTINCT FROM 'object' OR octet_length(r::text)>900000 OR
    (r - ARRAY['name','author','category','difficulty','origin','servings','minutes','ingredients','steps','photo','stepPhotos'])<>'{}'::jsonb
 THEN RETURN 0; END IF;
 IF EXISTS(SELECT 1 FROM unnest(ARRAY['name','author','category','difficulty','origin']) k WHERE jsonb_typeof(r->k) IS DISTINCT FROM 'string')
 OR coalesce(r->>'author','') !~ '^[[:alnum:] _.-]{2,40}$'
 OR length(trim(coalesce(r->>'name',''))) NOT BETWEEN 2 AND 120
 OR coalesce(r->>'category','') NOT IN ('Desayuno','Comida','Cena','Postre','Merienda','Otra')
 OR coalesce(r->>'difficulty','') NOT IN ('Fácil','Media','Alta')
 OR length(trim(coalesce(r->>'origin',''))) NOT BETWEEN 1 AND 80
 OR jsonb_typeof(r->'servings') IS DISTINCT FROM 'number'
 OR jsonb_typeof(r->'minutes') IS DISTINCT FROM 'number'
 OR (r->>'servings') !~ '^[0-9]+$' OR (r->>'minutes') !~ '^[0-9]+$'
 OR (r->>'servings')::numeric NOT BETWEEN 1 AND 100 OR (r->>'minutes')::numeric NOT BETWEEN 1 AND 1440
 OR jsonb_typeof(r->'ingredients') IS DISTINCT FROM 'array'
 OR jsonb_typeof(r->'steps') IS DISTINCT FROM 'string' OR length(r->>'steps')>10000
 OR jsonb_typeof(r->'stepPhotos') IS DISTINCT FROM 'array'
 OR jsonb_typeof(r->'photo') IS DISTINCT FROM 'string' THEN RETURN 0; END IF;
 IF jsonb_array_length(r->'ingredients') NOT BETWEEN 1 AND 100 OR jsonb_array_length(r->'stepPhotos')>12 THEN RETURN 0; END IF;
 FOR n IN SELECT value FROM jsonb_array_elements(r->'ingredients') LOOP
  IF jsonb_typeof(n) IS DISTINCT FROM 'array' OR jsonb_array_length(n)<>3
  OR jsonb_typeof(n->0) IS DISTINCT FROM 'string' OR length(trim(n->>0)) NOT BETWEEN 1 AND 100
  OR jsonb_typeof(n->1) IS DISTINCT FROM 'number' OR (n->>1)::numeric<=0 OR (n->>1)::numeric>100000
  OR coalesce(n->>2,'') NOT IN ('g','kg','ml','l','ud') THEN RETURN 0; END IF;
 END LOOP;
 SELECT array_agg(trim(s) ORDER BY i) INTO steps FROM regexp_split_to_table(r->>'steps',E'\\n+') WITH ORDINALITY AS lines(s,i) WHERE trim(s)<>'';
 IF coalesce(cardinality(steps),0)<2 OR EXISTS(SELECT 1 FROM unnest(steps) s WHERE length(s)<20)
 OR (SELECT count(DISTINCT lower(s)) FROM unnest(steps) s)<>cardinality(steps) THEN RETURN 0; END IF;
 IF r->>'photo'<>'' AND NOT kitchen_recipe_private.valid_photo(r->>'photo',120000) THEN RETURN 0; END IF;
 FOR p IN SELECT value FROM jsonb_array_elements(r->'stepPhotos') LOOP
  IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR (p-ARRAY['step','text','image'])<>'{}'::jsonb
  OR jsonb_typeof(p->'step') IS DISTINCT FROM 'number' OR (p->>'step') !~ '^[0-9]{1,2}$'
  OR jsonb_typeof(p->'text') IS DISTINCT FROM 'string' OR jsonb_typeof(p->'image') IS DISTINCT FROM 'string' THEN RETURN 0; END IF;
  idx:=(p->>'step')::int;
  IF idx>=12 OR idx>=cardinality(steps) OR idx=ANY(indices) OR p->>'text'<>steps[idx+1]
  OR NOT kitchen_recipe_private.valid_photo(p->>'image',55000) THEN RETURN 0; END IF;
  indices:=array_append(indices,idx);photos:=array_append(photos,p->>'image');
 END LOOP;
 IF r->>'photo'<>'' AND cardinality(steps)<=12 AND cardinality(indices)=cardinality(steps)
 AND (SELECT count(DISTINCT i) FROM unnest(photos) i)=cardinality(steps) THEN RETURN 350; END IF;
 RETURN 200;
EXCEPTION WHEN data_exception THEN RETURN 0;
END $$;
CREATE FUNCTION kitchen_recipe_private.submit(r jsonb, consent boolean) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=kitchen_recipe_private.require_uid(); q int; k text; f text; rid uuid;
BEGIN
 IF consent IS DISTINCT FROM true THEN RAISE EXCEPTION 'Explicit publication consent required'; END IF;
 q:=kitchen_recipe_private.quality(r); IF q=0 THEN RAISE EXCEPTION 'Incomplete or invalid recipe'; END IF;
 k:=md5(kitchen_recipe_private.title_key(r->>'name'));
 f:=md5(lower(regexp_replace((r->'ingredients')::text||'|'||(r->>'steps'),'[[:space:]]+',' ','g')));
 PERFORM pg_advisory_xact_lock(91760401);
 IF kitchen_recipe_private.title_key(r->>'name')='' OR EXISTS(SELECT 1 FROM kitchen_recipe_private.catalog_titles WHERE md5(title_key)=k)
 OR EXISTS(SELECT 1 FROM public.kitchen_mission_catalog WHERE md5(kitchen_recipe_private.title_key(recipe))=k) THEN RAISE EXCEPTION 'Existing catalog recipe'; END IF;
 IF (SELECT count(*) FROM kitchen_recipe_private.submissions WHERE user_id=u AND status='pending')>=5 THEN RAISE EXCEPTION 'Maximum five pending recipes'; END IF;
 IF (SELECT count(*) FROM kitchen_recipe_private.submissions)>=1000 OR
 (SELECT coalesce(sum(octet_length(payload::text)),0) FROM kitchen_recipe_private.submissions)+octet_length(r::text)>24000000
 THEN RAISE EXCEPTION 'Community capacity reached'; END IF;
 INSERT INTO kitchen_recipe_private.submissions(user_id,title_key,fingerprint,payload,potential)
 VALUES(u,k,f,r,q) RETURNING id INTO rid;
 RETURN rid;
END $$;
CREATE FUNCTION kitchen_recipe_private.review(rid uuid, approve boolean) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=kitchen_recipe_private.require_uid(); entry kitchen_recipe_private.submissions%ROWTYPE; p int;
BEGIN
 IF approve IS NULL OR NOT EXISTS(SELECT 1 FROM public.kitchen_mission_moderators WHERE user_id=u) THEN RAISE EXCEPTION 'Review denied' USING ERRCODE='42501'; END IF;
 PERFORM pg_advisory_xact_lock(91760401);
 SELECT * INTO entry FROM kitchen_recipe_private.submissions WHERE id=rid FOR UPDATE;
 IF NOT FOUND OR entry.user_id=u OR entry.status<>'pending' THEN RAISE EXCEPTION 'Review denied' USING ERRCODE='42501'; END IF;
 IF approve AND (EXISTS(SELECT 1 FROM kitchen_recipe_private.catalog_titles WHERE md5(title_key)=entry.title_key) OR EXISTS(SELECT 1 FROM public.kitchen_mission_catalog WHERE md5(kitchen_recipe_private.title_key(recipe))=entry.title_key)) THEN RAISE EXCEPTION 'Existing catalog recipe'; END IF;
 p:=CASE WHEN approve THEN kitchen_recipe_private.quality(entry.payload) ELSE 0 END;
 IF approve AND p<>entry.potential THEN RAISE EXCEPTION 'Quality changed'; END IF;
 UPDATE kitchen_recipe_private.submissions SET status=CASE WHEN approve THEN 'approved' ELSE 'rejected' END,
 points=p,reviewed_at=now(),payload=CASE WHEN approve THEN payload ELSE NULL END WHERE id=rid;
 RETURN p;
END $$;
CREATE FUNCTION kitchen_recipe_private.withdraw(rid uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=kitchen_recipe_private.require_uid();
BEGIN
 PERFORM pg_advisory_xact_lock(91760401);
 UPDATE kitchen_recipe_private.submissions SET status='withdrawn',payload=NULL
 WHERE id=rid AND user_id=u AND status IN ('pending','approved');
 RETURN FOUND;
END $$;
-- Previously awarded points survive withdrawal; title/fingerprint tombstone prevents re-award.
-- Rejected/withdrawn drafts erase alias, ingredients, steps and photos immediately.
CREATE FUNCTION kitchen_recipe_private.mine() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=kitchen_recipe_private.require_uid();
BEGIN
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',payload->>'name','status',status,'points',points,'potential',potential,'created_at',created_at) ORDER BY created_at DESC)
 FROM kitchen_recipe_private.submissions WHERE user_id=u),'[]'::jsonb);
END $$;
CREATE FUNCTION kitchen_recipe_private.queue() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=kitchen_recipe_private.require_uid();
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.kitchen_mission_moderators WHERE user_id=u) THEN RAISE EXCEPTION 'Review denied' USING ERRCODE='42501'; END IF;
 RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'name',payload->>'name','author',payload->>'author','potential',potential,'created_at',created_at) ORDER BY created_at)
 FROM (SELECT * FROM kitchen_recipe_private.submissions WHERE status='pending' AND user_id<>u ORDER BY created_at LIMIT 50) s),'[]'::jsonb);
END $$;
CREATE FUNCTION kitchen_recipe_private.review_detail(rid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=kitchen_recipe_private.require_uid();
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.kitchen_mission_moderators WHERE user_id=u) THEN RAISE EXCEPTION 'Review denied' USING ERRCODE='42501'; END IF;
 RETURN (SELECT payload FROM kitchen_recipe_private.submissions WHERE id=rid AND status='pending' AND user_id<>u);
END $$;
CREATE FUNCTION kitchen_recipe_private.catalog_page(page_no integer) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',payload->>'name','author',payload->>'author','category',payload->>'category','minutes',payload->'minutes','servings',payload->'servings') ORDER BY reviewed_at DESC,id),'[]'::jsonb)
 FROM (SELECT * FROM kitchen_recipe_private.submissions WHERE status='approved' ORDER BY reviewed_at DESC,id LIMIT 20 OFFSET (greatest(0,least(coalesce(page_no,0),100))*20)) s
$$;
CREATE FUNCTION kitchen_recipe_private.published_detail(rid uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT payload FROM kitchen_recipe_private.submissions WHERE id=rid AND status='approved'
$$;
CREATE FUNCTION kitchen_recipe_private.earned() RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=kitchen_recipe_private.require_uid();
BEGIN RETURN coalesce((SELECT sum(points) FROM kitchen_recipe_private.submissions WHERE user_id=u),0); END $$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA kitchen_recipe_private FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION kitchen_recipe_private.submit(jsonb,boolean),kitchen_recipe_private.review(uuid,boolean),kitchen_recipe_private.withdraw(uuid),kitchen_recipe_private.mine(),kitchen_recipe_private.queue(),kitchen_recipe_private.review_detail(uuid),kitchen_recipe_private.earned() TO authenticated;
GRANT EXECUTE ON FUNCTION kitchen_recipe_private.catalog_page(integer),kitchen_recipe_private.published_detail(uuid) TO anon,authenticated;
-- Public wrappers are invoker functions; only private guarded functions elevate.
CREATE FUNCTION public.kitchen_recipe_submit(recipe jsonb,consent boolean) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kitchen_recipe_private.submit(recipe,consent) $$;
CREATE FUNCTION public.kitchen_recipe_review(rid uuid,approve boolean) RETURNS int LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kitchen_recipe_private.review(rid,approve) $$;
CREATE FUNCTION public.kitchen_recipe_withdraw(rid uuid) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kitchen_recipe_private.withdraw(rid) $$;
CREATE FUNCTION public.kitchen_recipe_mine() RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kitchen_recipe_private.mine() $$;
CREATE FUNCTION public.kitchen_recipe_queue() RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kitchen_recipe_private.queue() $$;
CREATE FUNCTION public.kitchen_recipe_review_detail(rid uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kitchen_recipe_private.review_detail(rid) $$;
CREATE FUNCTION public.kitchen_recipe_earned() RETURNS bigint LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kitchen_recipe_private.earned() $$;
CREATE FUNCTION public.kitchen_recipe_catalog(page_no integer) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kitchen_recipe_private.catalog_page(page_no) $$;
CREATE FUNCTION public.kitchen_recipe_detail(rid uuid) RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT kitchen_recipe_private.published_detail(rid) $$;
REVOKE ALL ON FUNCTION public.kitchen_recipe_submit(jsonb,boolean),public.kitchen_recipe_review(uuid,boolean),public.kitchen_recipe_withdraw(uuid),public.kitchen_recipe_mine(),public.kitchen_recipe_queue(),public.kitchen_recipe_review_detail(uuid),public.kitchen_recipe_earned(),public.kitchen_recipe_catalog(integer),public.kitchen_recipe_detail(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.kitchen_recipe_submit(jsonb,boolean),public.kitchen_recipe_review(uuid,boolean),public.kitchen_recipe_withdraw(uuid),public.kitchen_recipe_mine(),public.kitchen_recipe_queue(),public.kitchen_recipe_review_detail(uuid),public.kitchen_recipe_earned() TO authenticated;
GRANT EXECUTE ON FUNCTION public.kitchen_recipe_catalog(integer),public.kitchen_recipe_detail(uuid) TO anon,authenticated;

-- Integrate existing reward redemption and leaderboard, keeping old photo points.
-- Existing redeem trigger remains SECURITY INVOKER; earned() validates ownership.
CREATE OR REPLACE FUNCTION kitchen_mission_private.guard_reward_redemption()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE earned bigint; spent bigint; price integer;
BEGIN
 IF auth.uid() IS NULL OR new.user_id<>auth.uid() THEN RAISE EXCEPTION 'Redemption denied'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text,3));
 SELECT cost INTO price FROM public.kitchen_reward_catalog WHERE code=new.reward_code AND active;
 IF price IS NULL THEN RAISE EXCEPTION 'Reward unavailable'; END IF;
 SELECT coalesce(sum(points),0) INTO earned FROM public.kitchen_photo_contributions WHERE user_id=new.user_id AND status='approved';
 earned:=earned+kitchen_recipe_private.earned();
 SELECT coalesce(sum(cost),0) INTO spent FROM public.kitchen_reward_redemptions WHERE user_id=new.user_id;
 IF earned-spent<price THEN RAISE EXCEPTION 'Insufficient points'; END IF;
 new.cost=price;RETURN new;
END $$;
CREATE OR REPLACE FUNCTION kitchen_mission_private.refresh_leaderboard()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid; nick text; w date; m date;
BEGIN
 uid:=CASE WHEN TG_OP='DELETE' THEN old.user_id ELSE new.user_id END;
 IF auth.uid() IS NOT NULL AND auth.uid()<>uid AND NOT EXISTS(SELECT 1 FROM public.kitchen_mission_moderators WHERE user_id=auth.uid()) THEN RAISE EXCEPTION 'Score refresh denied'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(uid::text,2));
 SELECT nickname INTO nick FROM public.kitchen_leaderboard_profiles WHERE user_id=uid;
 IF nick IS NULL THEN RETURN NULL; END IF;
 w:=date_trunc('week',now() at time zone 'UTC')::date; m:=date_trunc('month',now() at time zone 'UTC')::date;
 INSERT INTO public.kitchen_leaderboard_scores(nickname,week_start,month_start,weekly,monthly,total,approved)
 SELECT nick,w,m,coalesce(sum(points) FILTER(WHERE reviewed_at>=w::timestamp at time zone 'UTC'),0),
 coalesce(sum(points) FILTER(WHERE reviewed_at>=m::timestamp at time zone 'UTC'),0),coalesce(sum(points),0),count(*)
 FROM (SELECT points,reviewed_at FROM public.kitchen_photo_contributions WHERE user_id=uid AND status='approved'
 UNION ALL SELECT points,reviewed_at FROM kitchen_recipe_private.submissions WHERE user_id=uid AND points>0) contributions
 ON CONFLICT(nickname) DO UPDATE SET week_start=excluded.week_start,month_start=excluded.month_start,weekly=excluded.weekly,monthly=excluded.monthly,total=excluded.total,approved=excluded.approved;
 RETURN NULL;
END $$;
CREATE TRIGGER recipe_leaderboard_refresh AFTER INSERT OR UPDATE OR DELETE ON kitchen_recipe_private.submissions
 FOR EACH ROW EXECUTE FUNCTION kitchen_mission_private.refresh_leaderboard();
COMMIT;
