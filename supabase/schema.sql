-- ============================================================================
-- دعوة — مرحلة 4: إعداد قاعدة بيانات Supabase (لوحة التحكم)
-- Interactive Invitation Builder — Stage 4 SQL
--
-- تعليمات الاستخدام:
--  1. افتح مشروعك في لوحة تحكم Supabase → محرر SQL (SQL Editor).
--  2. الصق محتوى هذا الملف ونفّذه (Run).
--  3. ضع عناوين مشروعك الحقيقية في js/config.js (SUPABASE_URL / SUPABASE_ANON_KEY).
-- ============================================================================

-- ------------------------------------------------------------
-- 1. جدول الدعوات (invitations)
-- ------------------------------------------------------------
create table if not exists public.invitations (
  id text primary key,
  slug text unique not null,
  owner_key text not null,
  template_type text not null check (template_type in ('wedding', 'birthday', 'graduation', 'event')),
  theme_color text not null default '#4f46e5',
  font_family text not null default 'Cairo',
  title text not null,
  subtitle text,
  hosts text,
  event_date date,
  event_time time,
  venue_name text,
  map_url text,
  cover_image_url text,
  show_countdown boolean not null default true,
  media_url text,
  allow_post_event_photos boolean not null default false,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 2. جدول تأكيدات الحضور (rsvps)
-- ------------------------------------------------------------
create table if not exists public.rsvps (
  id text primary key,
  invitation_id text not null references public.invitations(id) on delete cascade,
  guest_name text not null,
  status text not null check (status in ('attending', 'declining')),
  guests_count integer not null default 1 check (guests_count >= 0 and guests_count <= 20),
  congrats_message text,
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- 3. فهارس (Indexes) لتحسين استعلامات لوحة التحكم والضيوف
-- ------------------------------------------------------------
create index if not exists idx_invitations_slug on public.invitations(slug);
create index if not exists idx_invitations_owner_key on public.invitations(owner_key);
create index if not exists idx_rsvps_invitation_id on public.rsvps(invitation_id);
create index if not exists idx_rsvps_created_at on public.rsvps(invitation_id, created_at desc);

-- ------------------------------------------------------------
-- 4. أمان مستوى الصفوف (Row Level Security — RLS)
-- ------------------------------------------------------------
alter table public.invitations enable row level security;
alter table public.rsvps enable row level security;

-- القراءة العامة للدعوات (مخصصة للضيوف عبر الرابط المختصر slug في مرحلة التشغيل الأولي MVP)
create policy "invitations: public select (MVP)"
on public.invitations
for select
to anon, authenticated
using (true);

-- الكتابة العامة للدعوات تتيح لمصمم الدعوات (builder.html) الحفظ عبر المفتاح العمومي (anon key) في MVP.
-- ملاحظة للإنتاج: يجب تقييد هذه السياسة لاحقًا لتقتصر على المضيف الموثّق فقط
-- (مثلاً عبر دالة الحافة Edge Function التي تتحقّق من owner_key أو تتطلب تسجيل الدخول).
create policy "invitations: public insert (MVP)"
on public.invitations
for insert
to anon, authenticated
with check (true);

-- قراءة ردود الحضور بشكل عام (لعرضها في لوحة التحكم والبطاقة العامة)
create policy "rsvps: public select (MVP)"
on public.rsvps
for select
to anon, authenticated
using (true);

-- إرسال رد حضور جديد من صفحة الضيف (invite.html)
create policy "rsvps: public insert (MVP)"
on public.rsvps
for insert
to anon, authenticated
with check (true);

-- ==========================================
-- SUPABASE TABLE PERMISSIONS
-- ==========================================

-- Allow access to public schema
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Invitations permissions
GRANT SELECT, INSERT
ON TABLE public.invitations
TO anon, authenticated;

-- RSVP permissions
GRANT SELECT, INSERT
ON TABLE public.rsvps
TO anon, authenticated;

-- ------------------------------------------------------------
-- ملاحظات حول تشديد السياسات لاحقًا (للإنتاج)
-- ------------------------------------------------------------
-- 1. استبدل سياسة "invitations: public insert" بسياسة تتحقّق من هوية المضيف
--    الموثّق (مثلاً عبر Edge Function تتحقّق من owner_key أو تتطلب jwtAuthenticated).
-- 2. أضف سياسات update/delete على الدعوات تقتصر على السجلات التي يطابق فيها
--    owner_key مفتاح المضيف الموثّق.
-- 3. في الإنتاج يُستحسن تقييد تعديل ردود الحضور (rsvps) عبر مفتاح المضيف فقط،
--    ومنع الضيف من تعديل ردّ تم إرساله بعد انتهاء مهلة التعديل.
-- 4. يمكن تفعيل Realtime على جدول rsvps لعرض الردود مباشرة في لوحة التحكم.

-- ============================================================================
-- نهاية السكربت
-- ============================================================================
