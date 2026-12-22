DROP POLICY IF EXISTS "Public read school_criteria" ON public.school_criteria;
CREATE POLICY "Public read confirmed school_criteria"
  ON public.school_criteria
  FOR SELECT
  TO anon, authenticated
  USING (status = 'bestaetigt');