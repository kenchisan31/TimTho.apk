ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS job_completed boolean NOT NULL DEFAULT false;

UPDATE public.messages
SET job_completed = true
WHERE offer IS NOT NULL
  AND offer::jsonb->>'st' = 'done';
