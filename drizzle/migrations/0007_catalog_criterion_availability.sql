CREATE FUNCTION public.catalog_criterion_availability()
RETURNS TABLE(state text, level text, criterion text, entries bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public
AS $$
 SELECT s.data->>'state',
   CASE WHEN s.data->>'schulstufe' = 'grundschule' THEN 'primary' ELSE 'secondary' END,
   feature.key, count(*)
 FROM public.schools s
 CROSS JOIN LATERAL jsonb_each(CASE WHEN jsonb_typeof(s.data->'features') = 'object' THEN s.data->'features' ELSE '{}'::jsonb END) feature
 WHERE feature.value IN ('0'::jsonb, '1'::jsonb, '2'::jsonb)
 GROUP BY 1, 2, 3
$$;
REVOKE ALL ON FUNCTION public.catalog_criterion_availability() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.catalog_criterion_availability() TO anon, authenticated, service_role;
COMMENT ON FUNCTION public.catalog_criterion_availability() IS 'Public aggregate of explicit criterion values by state and school level; no missing or inferred ratings.';