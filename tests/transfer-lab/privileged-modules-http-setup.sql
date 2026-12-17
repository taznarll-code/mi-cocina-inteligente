-- DISPOSABLE LOCAL AUTH ONLY. Simplified synthetic tables; never deploy.
CREATE SCHEMA kitchen_diagnostics_private;
CREATE SCHEMA kitchen_premium_private;
CREATE SCHEMA kitchen_referrals_private;
CREATE TABLE kitchen_diagnostics_private.maintainers(user_id uuid PRIMARY KEY);
CREATE TABLE public.kitchen_diagnostic_events(code text,app_version text,platform text,created_at timestamptz);
CREATE TABLE kitchen_diagnostics_private.incidents(code text,app_version text,platform text,state text,fixed_at timestamptz,fixed_version text,updated_at timestamptz,PRIMARY KEY(code,app_version,platform));
CREATE VIEW kitchen_diagnostics_private.incident_priority AS SELECT code,app_version,platform,1 AS occurrences,1 AS affected_accounts,updated_at AS first_seen,updated_at AS last_seen,state,fixed_version,'high'::text AS severity FROM kitchen_diagnostics_private.incidents;
CREATE TABLE kitchen_premium_private.entitlements(user_id uuid,granted_at timestamptz,revoked_at timestamptz);
CREATE TABLE kitchen_referrals_private.attributions(inviter_id uuid,invitee_id uuid,counted boolean,processed_at timestamptz);
CREATE TABLE kitchen_referrals_private.reward_cycles(inviter_id uuid,ends_at timestamptz);
CREATE TABLE kitchen_referrals_private.burst_signals(last_detected timestamptz,peak_hourly_count integer);
INSERT INTO public.kitchen_diagnostic_events VALUES ('fixture','1.0.0','web',now());
CREATE FUNCTION public.lab_seed_module_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
 IF NEW.email='modules-owner@example.com' THEN
 INSERT INTO kitchen_diagnostics_private.maintainers VALUES(NEW.id);
 INSERT INTO kitchen_premium_private.entitlements VALUES(NEW.id,now(),null);
 ELSIF NEW.email='modules-member@example.com' THEN
 INSERT INTO kitchen_referrals_private.attributions SELECT id,NEW.id,true,now() FROM auth.users WHERE email='modules-owner@example.com';
 END IF;
 RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.lab_seed_module_user() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER lab_seed_modules AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.lab_seed_module_user();
CREATE OR REPLACE FUNCTION kitchen_diagnostics_private.change_incident(p_code text, p_version text, p_platform text, p_state text, p_fixed_version text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not kitchen_diagnostics_private.can_manage() then return false; end if;
 if p_state is null or p_state not in ('pending','investigating','fixed') then return false; end if;
 if p_state='fixed' and (p_fixed_version is null or p_fixed_version !~ '^[0-9]{1,3}([.][0-9]{1,3}){2,4}$') then return false; end if;
 if not exists(select 1 from public.kitchen_diagnostic_events where code=p_code and app_version=p_version and platform=p_platform and created_at>=now()-interval '30 days') then return false; end if;
 insert into kitchen_diagnostics_private.incidents(code,app_version,platform,state,fixed_at,fixed_version,updated_at)
 values(p_code,p_version,p_platform,p_state,case when p_state='fixed' then now() end,case when p_state='fixed' then p_fixed_version end,now())
 on conflict(code,app_version,platform) do update set state=excluded.state,fixed_at=excluded.fixed_at,fixed_version=excluded.fixed_version,updated_at=excluded.updated_at;
 return true;
end $function$;
CREATE OR REPLACE FUNCTION kitchen_diagnostics_private.read_incidents()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$begin if not kitchen_diagnostics_private.can_manage() then return jsonb_build_object('authorized',false,'items','[]'::jsonb); end if; return jsonb_build_object('authorized',true,'items',coalesce((select jsonb_agg(to_jsonb(t)) from (select code,app_version,platform,occurrences,affected_accounts,first_seen,last_seen,state,fixed_version,severity from kitchen_diagnostics_private.incident_priority order by case severity when 'critical' then 1 when 'high' then 2 when 'medium' then 3 else 4 end,last_seen desc limit 200)t),'[]'::jsonb));end$function$;
CREATE OR REPLACE FUNCTION kitchen_premium_private.shopping_basket_preview(p_items jsonb, p_stores jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform kitchen_premium_private.my_entitlement();
 if not exists(select 1 from auth.users where id=auth.uid() and lower(email)='modules-owner@example.com' and email_confirmed_at is not null) then raise exception 'Preview unavailable' using errcode='42501';end if;
 return kitchen_premium_private.shopping_scenarios_core(p_items,p_stores)||jsonb_build_object('environment','basket_preview','commercialAccess',false);
end;$function$;
CREATE OR REPLACE FUNCTION kitchen_premium_private.shopping_preview()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform kitchen_premium_private.my_entitlement();
 if not exists(select 1 from auth.users where id=auth.uid() and lower(email)='modules-owner@example.com' and email_confirmed_at is not null) then raise exception 'Preview unavailable' using errcode='42501';end if;
 return kitchen_premium_private.shopping_scenarios_core('[{"name":"Arroz","costs":[200,100,180]},{"name":"Leche","costs":[100,300,120]},{"name":"Fruta","costs":[350,280,250]}]'::jsonb,'[{"name":"Tienda A","travel_cents":0},{"name":"Tienda B","travel_cents":30},{"name":"Tienda C","travel_cents":40}]'::jsonb)||jsonb_build_object('environment','demo','commercialAccess',false);
end;$function$;
CREATE OR REPLACE FUNCTION kitchen_premium_private.shopping_scenarios_core(p_items jsonb, p_stores jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare n int; m int; mask int; i int; j int; k int; goods bigint; travel bigint; best bigint; cost bigint; chosen int; used int; stops int; item jsonb; store jsonb; vals jsonb; result jsonb:='[]'; bests jsonb[]; plans jsonb; candidate jsonb; names text[]; fees bigint[]; valid boolean;
begin
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_typeof(p_stores) is distinct from 'array' then raise exception 'Invalid input' using errcode='22023'; end if;
 n:=jsonb_array_length(p_items);m:=jsonb_array_length(p_stores);
 if n not between 1 and 60 or m not between 1 and 8 or octet_length(p_items::text)>50000 or octet_length(p_stores::text)>10000 then raise exception 'Input limits' using errcode='22023';end if;
 names:=array[]::text[];fees:=array[]::bigint[];bests:=array_fill(null::jsonb,array[m]);
 for j in 0..m-1 loop
 store:=p_stores->j;
 if jsonb_typeof(store) is distinct from 'object' or jsonb_typeof(store->'name') is distinct from 'string' or length(store->>'name') not between 1 and 60 or (store->>'name')=any(names) or jsonb_typeof(store->'travel_cents') is distinct from 'number' or (store->>'travel_cents') !~ '^[0-9]{1,6}$' then raise exception 'Invalid store' using errcode='22023';end if;
 names:=array_append(names,store->>'name');fees:=array_append(fees,(store->>'travel_cents')::bigint);
 end loop;
 for i in 0..n-1 loop
 item:=p_items->i; vals:=item->'costs';
 if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'name') is distinct from 'string' or length(item->>'name') not between 1 and 100 or jsonb_typeof(vals) is distinct from 'array' then raise exception 'Invalid item' using errcode='22023';end if;
 if jsonb_array_length(vals)<>m then raise exception 'Invalid costs' using errcode='22023';end if;
 for j in 0..m-1 loop
 if vals->j<>'null'::jsonb and (jsonb_typeof(vals->j) is distinct from 'number' or (vals->>j) !~ '^[0-9]{1,7}$') then raise exception 'Invalid cost' using errcode='22023';end if;
 end loop;
 end loop;
 for mask in 1..((1<<m)-1) loop
 goods:=0;used:=0;plans:='[]';valid:=true;
 for i in 0..n-1 loop
 item:=p_items->i;vals:=item->'costs';best:=null;chosen:=null;
 for j in 0..m-1 loop
 if (mask & (1<<j))<>0 and vals->j<>'null'::jsonb then cost:=(vals->>j)::bigint;
 if best is null or cost<best then best:=cost;chosen:=j;end if;end if;
 end loop;
 if chosen is null then valid:=false;exit;end if;
 goods:=goods+best;used:=used | (1<<chosen);plans:=plans||jsonb_build_array(jsonb_build_object('item',item->>'name','store',names[chosen+1],'cost_cents',best));
 end loop;
 if not valid then continue;end if;
 travel:=0;stops:=0;
 for j in 0..m-1 loop if (used & (1<<j))<>0 then travel:=travel+fees[j+1];stops:=stops+1;end if;end loop;
 candidate:=jsonb_build_object('stops',stops,'goods_cents',goods,'travel_cents',travel,'total_cents',goods+travel,'items',plans);
 if bests[stops] is null or goods+travel<(bests[stops]->>'total_cents')::bigint then bests[stops]:=candidate;end if;
 end loop;
 for k in 1..m loop if bests[k] is not null then result:=result||jsonb_build_array(bests[k]);end if;end loop;
 return jsonb_build_object('scenarios',result,'items',n,'assumptions','Independent travel per store; input prices not independently verified');
end;$function$;

-- End fixture; hardened review functions installed in subsequent step.
