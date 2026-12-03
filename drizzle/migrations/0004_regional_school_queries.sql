CREATE OR REPLACE FUNCTION public.schools_in_area(min_lat double precision, max_lat double precision, min_lng double precision, max_lng double precision)
RETURNS TABLE (id text, data jsonb)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT s.id, s.data::jsonb FROM public.schools s
  WHERE (s.data->>'lat') ~ '^-?[0-9]+(\.[0-9]+)?$' AND (s.data->>'lng') ~ '^-?[0-9]+(\.[0-9]+)?$'
    AND (s.data->>'lat')::double precision BETWEEN min_lat AND max_lat
    AND (s.data->>'lng')::double precision BETWEEN min_lng AND max_lng
  LIMIT 5000
$$;
CREATE OR REPLACE FUNCTION public.catalog_state_counts()
RETURNS TABLE (state text, schools bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT s.data->>'state', count(*) FROM public.schools s GROUP BY 1 ORDER BY 1
$$;
CREATE OR REPLACE FUNCTION public.search_schools_by_name(_state text, _query text)
RETURNS TABLE (id text, data jsonb)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT s.id, s.data::jsonb FROM public.schools s
  WHERE s.data->>'state' = _state AND length(trim(_query)) >= 2
    AND s.data->>'name' ILIKE '%' || replace(replace(replace(trim(_query), '\', '\\'), '%', '\%'), '_', '\_') || '%'
  ORDER BY s.data->>'name' LIMIT 40
$$;
GRANT EXECUTE ON FUNCTION public.schools_in_area(double precision, double precision, double precision, double precision) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.catalog_state_counts() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.search_schools_by_name(text, text) TO anon, authenticated, service_role;