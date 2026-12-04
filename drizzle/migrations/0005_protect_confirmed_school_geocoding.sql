CREATE OR REPLACE FUNCTION public.save_school_geocoding(school_id text, school_address text, latitude double precision, longitude double precision, matched boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE changed integer;
BEGIN
 IF matched AND (latitude IS NULL OR longitude IS NULL OR latitude NOT BETWEEN 47 AND 56 OR longitude NOT BETWEEN 5 AND 16) THEN RAISE EXCEPTION 'Invalid school coordinates'; END IF;
 UPDATE public.schools SET data = data || jsonb_build_object('geocode_status', CASE WHEN matched THEN 'street' ELSE 'not_found' END, 'geocoded_address', school_address, 'geocode_checked_at', clock_timestamp()) || CASE WHEN matched THEN jsonb_build_object('lat', latitude, 'lng', longitude) ELSE '{}'::jsonb END
 WHERE id = school_id AND btrim(data->>'adresse') = school_address
 AND NOT (COALESCE(data->>'geocode_status','') IN ('street','manual') AND COALESCE(data->>'geocoded_address','') = school_address AND data->>'lat' IS NOT NULL AND data->>'lng' IS NOT NULL);
 GET DIAGNOSTICS changed = ROW_COUNT;
 RETURN changed = 1;
END; $function$;