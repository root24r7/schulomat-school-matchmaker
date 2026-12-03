CREATE TABLE public.geocoding_request_guard (
 id integer PRIMARY KEY CHECK (id = 1),
 token uuid,
 busy_until timestamptz NOT NULL DEFAULT '-infinity',
 next_allowed_at timestamptz NOT NULL DEFAULT '-infinity'
);
GRANT ALL ON public.geocoding_request_guard TO service_role;
ALTER TABLE public.geocoding_request_guard ENABLE ROW LEVEL SECURITY;
INSERT INTO public.geocoding_request_guard(id) VALUES (1);
CREATE FUNCTION public.claim_geocoding_request() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE acquired uuid;
BEGIN
 UPDATE public.geocoding_request_guard SET token = gen_random_uuid(), busy_until = clock_timestamp() + interval '30 seconds'
 WHERE id = 1 AND busy_until <= clock_timestamp() AND next_allowed_at <= clock_timestamp()
 RETURNING token INTO acquired;
 RETURN acquired;
END; $$;
REVOKE ALL ON FUNCTION public.claim_geocoding_request() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_geocoding_request() TO service_role;
CREATE FUNCTION public.release_geocoding_request(request_token uuid, pause_ms integer DEFAULT 1100) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
 UPDATE public.geocoding_request_guard
 SET token = NULL, busy_until = '-infinity', next_allowed_at = clock_timestamp() + make_interval(secs => greatest(1100, least(pause_ms, 15000)) / 1000.0)
 WHERE id = 1 AND token = request_token;
$$;
REVOKE ALL ON FUNCTION public.release_geocoding_request(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_geocoding_request(uuid, integer) TO service_role;
CREATE FUNCTION public.save_school_geocoding(school_id text, school_address text, latitude double precision, longitude double precision, matched boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE changed integer;
BEGIN
 IF matched AND (latitude IS NULL OR longitude IS NULL OR latitude NOT BETWEEN 47 AND 56 OR longitude NOT BETWEEN 5 AND 16) THEN
  RAISE EXCEPTION 'Invalid school coordinates';
 END IF;
 UPDATE public.schools SET data = data || jsonb_build_object(
 'geocode_status', CASE WHEN matched THEN 'street' ELSE 'not_found' END,
 'geocoded_address', school_address,
 'geocode_checked_at', clock_timestamp()
 ) || CASE WHEN matched THEN jsonb_build_object('lat', latitude, 'lng', longitude) ELSE '{}'::jsonb END
 WHERE id = school_id AND btrim(data->>'adresse') = school_address;
 GET DIAGNOSTICS changed = ROW_COUNT;
 RETURN changed = 1;
END; $$;
REVOKE ALL ON FUNCTION public.save_school_geocoding(text,text,double precision,double precision,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_school_geocoding(text,text,double precision,double precision,boolean) TO service_role;