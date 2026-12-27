-- مدق — جدول الفواتير (madq_invoices)
-- يتعمل مرة واحدة في Supabase: SQL Editor ← الصق ← Run.
-- من غيره، شاشة الفواتير شغالة على الجهاز بس (الفواتير بتتحفظ في المتصفح
-- ومش بتتزامن مع الحساب). باقي الموقع مش متأثر بيه.

create table if not exists public.madq_invoices (
  user_id    uuid        not null references auth.users (id) on delete cascade,
  inv_key    text        not null,
  doc        jsonb       not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, inv_key)
);

alter table public.madq_invoices enable row level security;

-- كل مستخدم بيشوف ويكتب صفوفه بس
drop policy if exists "madq_invoices own rows" on public.madq_invoices;
create policy "madq_invoices own rows"
  on public.madq_invoices
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists madq_invoices_user_updated
  on public.madq_invoices (user_id, updated_at desc);
