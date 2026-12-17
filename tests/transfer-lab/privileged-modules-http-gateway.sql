-- LOCAL ONLY. Install after all three hardened review files.
CREATE FUNCTION public.lab_module_call(action text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 CASE action
 WHEN 'can_manage' THEN RETURN to_jsonb(kitchen_diagnostics_private.can_manage());
 WHEN 'read_incidents' THEN RETURN kitchen_diagnostics_private.read_incidents();
 WHEN 'change_incident' THEN RETURN to_jsonb(kitchen_diagnostics_private.change_incident('fixture','1.0.0','web','investigating',null));
 WHEN 'my_entitlement' THEN RETURN kitchen_premium_private.my_entitlement();
 WHEN 'shopping_preview' THEN RETURN kitchen_premium_private.shopping_preview();
 WHEN 'shopping_basket_preview' THEN RETURN kitchen_premium_private.shopping_basket_preview('[{"name":"Fixture","costs":[100,120]}]'::jsonb,'[{"name":"A","travel_cents":0},{"name":"B","travel_cents":0}]'::jsonb);
 WHEN 'admin_summary' THEN RETURN kitchen_referrals_private.admin_summary();
 WHEN 'my_cycle' THEN RETURN kitchen_referrals_private.my_cycle();
 WHEN 'my_totals' THEN RETURN kitchen_referrals_private.my_totals();
 ELSE RAISE EXCEPTION 'Unknown test action' USING ERRCODE='22023';
 END CASE;
END $$;
REVOKE ALL ON FUNCTION public.lab_module_call(text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.lab_module_call(text) TO authenticated;
REVOKE ALL ON SCHEMA kitchen_diagnostics_private,kitchen_premium_private,kitchen_referrals_private FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA kitchen_diagnostics_private,kitchen_premium_private,kitchen_referrals_private FROM PUBLIC,anon,authenticated,service_role;
NOTIFY pgrst,'reload schema';
