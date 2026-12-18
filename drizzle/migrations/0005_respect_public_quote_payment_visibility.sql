CREATE OR REPLACE FUNCTION public.get_public_quote(_token uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE q public.app_quotes%ROWTYPE; effective_terms jsonb; s record; merged_company jsonb; atts jsonb;
BEGIN
 SELECT * INTO q FROM public.app_quotes WHERE public_token=_token LIMIT 1;
 IF NOT FOUND THEN RETURN NULL; END IF;
 effective_terms := q.payment_terms;
 SELECT default_payment_terms, logo_url, payment_iban, payment_mbway, company_name, company_nif, company_email, company_phone, company_address, brand_color_primary, brand_color_accent, show_iban, show_mbway, payment_holder, payment_other, payment_reference_required INTO s FROM public.app_user_settings WHERE user_id=q.user_id LIMIT 1;
 IF effective_terms IS NULL THEN effective_terms:=s.default_payment_terms; END IF;
 merged_company := COALESCE(q.company_snapshot,'{}'::jsonb) || jsonb_strip_nulls(jsonb_build_object(
 'logo_path',s.logo_url,
 'iban',COALESCE(NULLIF(q.company_snapshot->>'iban',''),NULLIF(q.company_snapshot->>'payment_iban',''),s.payment_iban),
 'mbway',COALESCE(NULLIF(q.company_snapshot->>'mbway',''),NULLIF(q.company_snapshot->>'payment_mbway',''),s.payment_mbway),
 'name',COALESCE(NULLIF(q.company_snapshot->>'name',''),s.company_name),
 'nif',COALESCE(NULLIF(q.company_snapshot->>'nif',''),s.company_nif),
 'email',COALESCE(NULLIF(q.company_snapshot->>'email',''),s.company_email),
 'phone',COALESCE(NULLIF(q.company_snapshot->>'phone',''),s.company_phone),
 'address',COALESCE(NULLIF(q.company_snapshot->>'address',''),s.company_address),
 'payment_holder',COALESCE(q.company_snapshot->>'payment_holder',s.payment_holder),
 'payment_other',COALESCE(q.company_snapshot->>'payment_other',s.payment_other),
 'payment_reference_required',COALESCE((q.company_snapshot->>'payment_reference_required')::boolean,s.payment_reference_required,false)));
 IF s.show_iban IS FALSE OR (q.company_snapshot->>'show_iban')='false' THEN merged_company:=(merged_company-'iban'-'payment_iban') || '{"show_iban":false}'::jsonb; END IF;
 IF s.show_mbway IS FALSE OR (q.company_snapshot->>'show_mbway')='false' THEN merged_company:=(merged_company-'mbway'-'payment_mbway') || '{"show_mbway":false}'::jsonb; END IF;
 SELECT COALESCE(jsonb_agg(jsonb_build_object('id',a.id,'type',a.type,'caption',a.caption) ORDER BY a.sort_order),'[]'::jsonb) INTO atts FROM public.quote_attachments a WHERE a.quote_id=q.id;
 RETURN jsonb_build_object('id',q.id,'title',q.title,'status',q.status,'company_snapshot',merged_company,'client_snapshot',q.client_snapshot,'services',q.services,'subtotal',q.subtotal,'iva',q.iva,'total',q.total,'notes',q.notes,'sent_at',q.sent_at,'viewed_at',q.viewed_at,'responded_at',q.responded_at,'expires_at',q.expires_at,'created_at',q.created_at,'payment_terms',effective_terms,'attachments',atts);
END; $function$;