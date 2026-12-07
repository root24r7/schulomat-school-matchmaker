CREATE OR REPLACE FUNCTION public.catalog_criterion_availability()
 RETURNS TABLE(state text, level text, criterion text, entries bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
 SELECT s.data->>'state',
   CASE WHEN s.data->>'schulstufe' = 'grundschule' THEN 'primary' ELSE 'secondary' END,
   feature.key, count(*)
 FROM public.schools s
 CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(s.data->'features') = 'object' THEN s.data->'features' ELSE '{}'::jsonb END) feature
 WHERE feature.value IN ('1'::jsonb, '2'::jsonb)
 GROUP BY 1, 2, 3
$function$;