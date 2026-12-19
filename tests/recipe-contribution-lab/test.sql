-- Only synthetic test data; all assertions use ordinary API roles.
CREATE FUNCTION public.lab_assert(ok boolean, msg text) RETURNS void LANGUAGE plpgsql AS $$BEGIN IF ok IS DISTINCT FROM true THEN RAISE EXCEPTION 'FAILED: %',msg; END IF; END$$;
CREATE FUNCTION public.lab_denied(sql text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 BEGIN EXECUTE sql; EXCEPTION WHEN OTHERS THEN RETURN; END;
 RAISE EXCEPTION 'Unexpected success: %',sql;
END$$;
CREATE FUNCTION public.lab_recipe(title text,with_photos boolean) RETURNS jsonb LANGUAGE sql AS $$
 SELECT jsonb_build_object('name',title,'author','Cocinera Mallorca','category','Comida','difficulty','Fácil','origin','Mallorca','servings',4,'minutes',25,'ingredients',jsonb_build_array(jsonb_build_array('garbanzos',200,'g')),'steps',E'Escurre bien los garbanzos en el colador.\nCalienta en la sartén durante cinco minutos.','photo',CASE WHEN with_photos THEN 'data:image/jpeg;base64,'||encode(decode('ffd801ffd9','hex'),'base64') ELSE '' END,'stepPhotos',CASE WHEN with_photos THEN jsonb_build_array(jsonb_build_object('step',0,'text','Escurre bien los garbanzos en el colador.','image','data:image/jpeg;base64,'||encode(decode('ffd802ffd9','hex'),'base64')),jsonb_build_object('step',1,'text','Calienta en la sartén durante cinco minutos.','image','data:image/jpeg;base64,'||encode(decode('ffd803ffd9','hex'),'base64'))) ELSE '[]'::jsonb END)
$$;
SELECT public.lab_assert((SELECT count(*) FROM kitchen_recipe_private.catalog_titles)>=310,'catalog seed');
SELECT public.lab_assert(kitchen_recipe_private.quality(public.lab_recipe('Prueba',true))=350,'full tier');
SELECT public.lab_assert(kitchen_recipe_private.quality(public.lab_recipe('Prueba',false))=200,'basic tier');
SELECT public.lab_assert(kitchen_recipe_private.quality(public.lab_recipe('Prueba',true)||'{"points":9999}'::jsonb)=0,'forged points rejected');
SELECT public.lab_assert(kitchen_recipe_private.quality(public.lab_recipe('Prueba',false)||'{"photo":"data:image/svg+xml;base64,abc"}'::jsonb)=0,'non-JPEG rejected');
SELECT public.lab_assert(kitchen_recipe_private.quality(public.lab_recipe('Prueba',false)||'{"author":"email@example.com"}'::jsonb)=0,'email alias rejected');
SET ROLE anon;
SELECT public.lab_assert(public.kitchen_recipe_catalog(0)='[]'::jsonb,'empty public catalog');
SELECT public.lab_denied('SELECT public.kitchen_recipe_submit(public.lab_recipe(''Prueba'',true),true)');
SELECT public.lab_denied('SELECT * FROM kitchen_recipe_private.submissions');
RESET ROLE;
SET ROLE authenticated;
SELECT set_config('app.uid','00000000-0000-0000-0000-000000000001',false),set_config('app.sid','00000000-0000-0000-0000-000000000001',false);
SELECT public.lab_denied('SELECT public.kitchen_recipe_submit(public.lab_recipe(''Nueva receta de laboratorio'',true),false)');
SELECT public.kitchen_recipe_submit(public.lab_recipe('Nueva receta de laboratorio',true),true) AS id \gset
SELECT set_config('app.rid',:'id',false);
SELECT public.lab_assert(public.kitchen_recipe_earned()=0,'no points pending');
SELECT public.lab_assert(public.kitchen_recipe_detail(:'id') IS NULL,'pending recipe hidden');
SELECT public.lab_denied('SELECT public.kitchen_recipe_submit(public.lab_recipe(''Otra denominación'',true),true)');
SELECT public.lab_denied('SELECT public.kitchen_recipe_review(current_setting(''app.rid'')::uuid,true)');
SELECT public.lab_denied('SELECT public.kitchen_recipe_queue()');
SELECT public.lab_denied('UPDATE kitchen_recipe_private.submissions SET points=350');
SELECT public.lab_denied('INSERT INTO public.kitchen_reward_redemptions(reward_code) VALUES (''reward450'')');
SELECT set_config('app.uid','00000000-0000-0000-0000-000000000003',false),set_config('app.sid','00000000-0000-0000-0000-000000000003',false);
SELECT public.lab_assert(public.kitchen_recipe_mine()='[]'::jsonb,'other account isolated');
SELECT public.lab_assert(NOT public.kitchen_recipe_withdraw(:'id'),'other cannot withdraw');
SELECT public.lab_denied('SELECT public.kitchen_recipe_review_detail(current_setting(''app.rid'')::uuid)');
SELECT set_config('app.uid','00000000-0000-0000-0000-000000000002',false),set_config('app.sid','00000000-0000-0000-0000-000000000002',false);
SELECT public.lab_assert(jsonb_array_length(public.kitchen_recipe_queue())=1,'moderation queue');
SELECT public.lab_assert(public.kitchen_recipe_review_detail(:'id')->>'author'='Cocinera Mallorca','moderator sees recipe');
SELECT public.lab_assert(public.kitchen_recipe_review(:'id',true)=350,'one approval');
SELECT public.lab_denied('SELECT public.kitchen_recipe_review(current_setting(''app.rid'')::uuid,true)');
SELECT set_config('app.uid','00000000-0000-0000-0000-000000000001',false),set_config('app.sid','00000000-0000-0000-0000-000000000001',false);
SELECT public.lab_assert(public.kitchen_recipe_earned()=350,'points awarded');
SELECT public.lab_assert((SELECT total FROM public.kitchen_leaderboard_scores WHERE nickname='Autor')=450,'combined photo and recipe rank');
INSERT INTO public.kitchen_reward_redemptions(reward_code) VALUES ('reward450');
SELECT public.lab_denied('INSERT INTO public.kitchen_reward_redemptions(reward_code) VALUES (''extra'')');
RESET ROLE;
SET ROLE anon;
SELECT public.lab_assert(public.kitchen_recipe_detail(:'id')->>'author'='Cocinera Mallorca','public alias');
SELECT public.lab_assert(NOT (public.kitchen_recipe_detail(:'id') ? 'user_id'),'no public identity');
SELECT public.lab_assert(jsonb_array_length(public.kitchen_recipe_catalog(0))=1,'published catalog');
RESET ROLE;
SET ROLE authenticated;
SELECT public.lab_assert(public.kitchen_recipe_withdraw(:'id'),'owner withdrawal');
SELECT public.lab_assert(public.kitchen_recipe_detail(:'id') IS NULL,'withdrawal hides detail');
SELECT public.lab_assert(public.kitchen_recipe_catalog(0)='[]'::jsonb,'withdrawal hides listing');
SELECT public.lab_assert(public.kitchen_recipe_earned()=350,'earned points retained');
SELECT public.lab_denied('SELECT public.kitchen_recipe_submit(public.lab_recipe(''Nueva receta de laboratorio'',true),true)');
SELECT set_config('app.sid','00000000-0000-0000-0000-000000000003',false);
SELECT public.lab_denied('SELECT public.kitchen_recipe_mine()');
RESET ROLE;
SELECT public.lab_assert((SELECT payload IS NULL FROM kitchen_recipe_private.submissions WHERE id=:'id'),'withdrawal erases photos and alias');
SELECT 'PASS recipe contribution laboratory' AS result;
