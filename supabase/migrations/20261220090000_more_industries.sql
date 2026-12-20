-- =============================================================================
-- Migration: more industries and agent templates
--
-- Widens two CHECK constraints. Every previously allowed value stays allowed,
-- so no existing row changes or becomes invalid.
-- Destructive: NO
--
-- Keep in sync with INDUSTRIES (src/lib/org/validation.ts) and TEMPLATES
-- (src/lib/agents/templates.ts). tests/integration/agents.test.ts checks this.
-- =============================================================================

alter table public.organizations
  drop constraint organizations_industry_check,
  add constraint organizations_industry_check check (industry in (
    'automotive', 'cleaning', 'ecommerce', 'education', 'electrical',
    'events', 'fitness', 'home_services', 'hotel', 'hvac', 'landscaping',
    'pet_services', 'plumbing', 'professional_services', 'real_estate',
    'restaurant', 'salon_spa', 'other'));

alter table public.agents
  drop constraint agents_use_case_check,
  add constraint agents_use_case_check check (use_case in (
    'automotive', 'cleaning', 'ecommerce', 'education', 'electrical',
    'events', 'fitness', 'home_services', 'hotel', 'hvac', 'landscaping',
    'pet_services', 'plumbing', 'professional_services', 'real_estate',
    'restaurant', 'salon_spa', 'blank'));
