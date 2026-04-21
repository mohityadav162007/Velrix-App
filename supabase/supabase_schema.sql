-- ============================================================
-- Velrix System — Supabase Database Schema
-- Run this in the Supabase SQL Editor to set up the database.
-- ============================================================

-- 1. USERS TABLE
-- Supabase Auth handles auth.users; this is the public profiles table.
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('founder', 'closer', 'social')),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. LEADS TABLE
CREATE TABLE IF NOT EXISTS public.leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT,
  phone_or_instagram TEXT,
  email TEXT,
  niche TEXT,
  website TEXT,
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'Contacted', 'Follow-up', 'Closed', 'Lost')),
  assigned_to UUID REFERENCES public.users(id),
  source UUID REFERENCES public.users(id),
  notes TEXT,
  deal_value NUMERIC DEFAULT 0,
  assigned_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. EARNINGS TABLE
CREATE TABLE IF NOT EXISTS public.earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID REFERENCES public.leads(id) ON DELETE CASCADE,
  closer_id UUID REFERENCES public.users(id),
  social_id UUID REFERENCES public.users(id),
  deal_value NUMERIC NOT NULL DEFAULT 0,
  closer_amount NUMERIC NOT NULL DEFAULT 0,
  social_amount NUMERIC NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. CONTENT TABLE
CREATE TABLE IF NOT EXISTS public.content (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (category IN ('scripts', 'pricing', 'context', 'examples')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.earnings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content ENABLE ROW LEVEL SECURITY;

-- ---------- USERS POLICIES ----------

-- Everyone can read their own profile
CREATE POLICY "Users can read own profile"
  ON public.users FOR SELECT
  USING (auth.uid() = id);

-- Founders can read all users
CREATE POLICY "Founders can read all users"
  ON public.users FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'founder')
  );

-- ---------- LEADS POLICIES ----------

-- Founders: full access to leads
CREATE POLICY "Founders full access to leads"
  ON public.leads FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'founder')
  );

-- Closers: can only SELECT leads assigned to them
CREATE POLICY "Closers can view assigned leads"
  ON public.leads FOR SELECT
  USING (
    assigned_to = auth.uid()
    AND EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'closer')
  );

-- Closers: can UPDATE status + notes on their assigned leads
CREATE POLICY "Closers can update assigned leads"
  ON public.leads FOR UPDATE
  USING (
    assigned_to = auth.uid()
    AND EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'closer')
  )
  WITH CHECK (
    assigned_to = auth.uid()
  );

-- Social: can view leads they submitted
CREATE POLICY "Social can view submitted leads"
  ON public.leads FOR SELECT
  USING (
    source = auth.uid()
    AND EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'social')
  );

-- Social: can INSERT new leads (submit)
CREATE POLICY "Social can submit leads"
  ON public.leads FOR INSERT
  WITH CHECK (
    source = auth.uid()
    AND EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'social')
  );

-- ---------- EARNINGS POLICIES ----------

-- Founders: full access
CREATE POLICY "Founders full access to earnings"
  ON public.earnings FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'founder')
  );

-- Closers: view own earnings
CREATE POLICY "Closers can view own earnings"
  ON public.earnings FOR SELECT
  USING (closer_id = auth.uid());

-- Social: view own earnings
CREATE POLICY "Social can view own earnings"
  ON public.earnings FOR SELECT
  USING (social_id = auth.uid());

-- ---------- CONTENT POLICIES ----------

-- Social + Founders can read content
CREATE POLICY "Social and founders can read content"
  ON public.content FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.users
      WHERE id = auth.uid() AND role IN ('social', 'founder')
    )
  );

-- Founders can manage content
CREATE POLICY "Founders can manage content"
  ON public.content FOR ALL
  USING (
    EXISTS (SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'founder')
  );

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_leads_assigned_to ON public.leads(assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_source ON public.leads(source);
CREATE INDEX IF NOT EXISTS idx_leads_status ON public.leads(status);
CREATE INDEX IF NOT EXISTS idx_earnings_closer ON public.earnings(closer_id);
CREATE INDEX IF NOT EXISTS idx_earnings_social ON public.earnings(social_id);

-- ============================================================
-- SEED DATA (Optional — for testing)
-- ============================================================
-- INSERT INTO public.content (category, title, body) VALUES
--   ('scripts', 'Cold DM Script v1', 'Hey {name}, I noticed your brand...'),
--   ('scripts', 'Follow-up Script', 'Just following up on our last conversation...'),
--   ('pricing', 'Standard Package', 'Monthly retainer: $2,000/mo\nIncludes: ...'),
--   ('pricing', 'Premium Package', 'Monthly retainer: $5,000/mo\nIncludes: ...'),
--   ('context', 'Agency Overview', 'Velrix is a digital marketing agency...'),
--   ('examples', 'Case Study: Brand X', 'We grew Brand X from 0 to 100k...');
