CREATE TABLE public.schools (id text PRIMARY KEY, data jsonb NOT NULL);
GRANT SELECT ON public.schools TO anon, authenticated;
GRANT ALL ON public.schools TO service_role;
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public school catalog" ON public.schools FOR SELECT TO anon, authenticated USING (true);
