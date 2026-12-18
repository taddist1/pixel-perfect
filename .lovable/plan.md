# Notices, profile reminders, review requests and store rules

Four small additions that reuse what exists: the notifications list, the member bell, the profile-completeness rule and the admin hide action. No new admin pages, no emails, WhatsApp or SMS.

## 1. Bell where members are

- The member bell is added, for signed-in members only, to:
  - the homepage header (next to "حسابي" on desktop, next to the menu button on phones);
  - the green store header, so it shows on the store list, listing, seller and add-listing pages;
  - the top of "حسابي".
- Guests see no bell in these three places. The guest bell stays only on the jobs page and "جديد هاد الأسبوع", unchanged.
- Pressing a notice marks that one notice as read, then opens its link. "تمت القراءة" keeps marking all.

## 2. Automatic "الملف ديالك باقي ناقص" reminder

- When a signed-in member opens the site, the app asks the database once per visit to check that member's own profile. The check takes no input, so a member can only trigger it for their own account.
- A notice is added only when all of these hold:
  - the toggle is on;
  - the member is not an admin (the saved rule that admins get no incomplete-profile messages);
  - the account is at least 1 day old;
  - something is missing;
  - fewer than 3 reminders were sent, and the last one is older than 7 days.
- Notice text, as you wrote it:
  - title: `الملف ديالك باقي ناقص`
  - body: `خاصك تزيد: {missing fields}. الملف الكامل كيبان للناس وكيجيب ليك فرص أكثر.`
  - link: `/account`
- Missing-field names are the ones already used on "حسابي": نوع الحساب، الاسم، رقم الهاتف، المدينة, and for non-owner accounts المهنة، سنوات الخبرة، المهارات، الصورة الشخصية.
- Source of truth (my call): the database decides and writes the reminder, because the count, the dates and the text must not come from the browser. The existing rule in the app stays for the instant message on "حسابي" and the admin registrations list. A test runs the same sample profiles through both and fails if they ever disagree.
- New toggle "تذكير الملف الناقص" in the admin settings, on by default, beside the other notification toggles.
- No schedule is used; a member who never returns gets no reminder.

One thing to confirm in the first build step: whether new notices are also delivered as phone notifications to the members who turned those on. If they are, the reminder will follow the same path as every other notice unless you want it bell-only.

## 3. Hidden listing: fix and send back for review

- In "الإعلانات ديالي", a listing hidden by the admin shows the reason (already there), then:
  - the line `عدّل الإعلان على حساب السبب، ومن بعد صيفطو للمراجعة`
  - the button `صيفط للمراجعة`
- The button works only for the owner, only on their own hidden listing, once per 24 hours per listing. It records the request and notifies admins (title `طلب مراجعة إعلان فالسوق`, link `/admin/moderation`) when the existing new-listing toggle is on. The listing stays hidden until an admin shows it again; the existing "الإعلان ديالك رجع ظاهر فالسوق" notice is untouched.
- After sending, the button is replaced by a short status line. You gave no wording for it, so I propose: `تصيفط الطلب للإدارة. غادي يوصلك إشعار ملي يرجع الإعلان ظاهر.` and, when 24 hours have not passed: `صيفطتي طلب المراجعة. تقدر تعاود من بعد 24 ساعة.` Tell me if you want other words.
- In the "السوق" tab of moderation, listings with a pending request show a small badge `طلب المراجعة`. It clears when the admin shows the listing or hides it again.

## 4. Store rules

- Add and edit listing form: a box `قواعد السوق` above the photos, with your four lines as written.
- Store list: under the title, one line `الإعلانات كتراجعها إدارة قهوتي` with a link `قواعد السوق` that opens the same four rules in a small dialog.
- Price under 300 MAD: a soft warning under the price field, `واش الثمن صحيح؟ الإعلانات بثمن ماشي حقيقي كتخبّى.` It does not block posting.

## Not changed

Sign-up flows, `/tech`, the jobs and talents pages, phone privacy, analytics, the existing hide and delete notices, and the profile message already shown on "حسابي".

## Technical details

Database (one migration, additive only):
- `site_settings.notify_profile_reminders boolean not null default true`.
- `profile_reminders (user_id uuid primary key references auth.users on delete cascade, sent_count int not null default 0, last_sent_at timestamptz)`, RLS on with no client policies. A separate table rather than two columns on `profiles`, because members can update their own profile row and must not be able to reset the counter.
- `ensure_profile_reminder()` returns boolean, `SECURITY DEFINER`, `search_path = public`, execute for `authenticated` only. Uses `auth.uid()`, takes a per-user advisory lock, applies the conditions above, builds the missing list in SQL with the same labels and order as `missingRegistrationFields`, inserts into `notifications` and upserts the counter.
- `souk_review_requests (listing_id uuid primary key references souk_listings on delete cascade, requested_at timestamptz not null, pending boolean not null default true)`. RLS: the listing owner and admins can read; no client writes. A separate table so the owner-editable listing row and its guard trigger stay untouched.
- `request_listing_review(_id uuid)` returns text, `SECURITY DEFINER`: checks owner, `hidden_by_admin` status and the 24-hour gap, upserts the request as pending, notifies admins when `notify_new_listing` is on.
- `admin_moderate_listing`: same body plus `pending = false` on hide and unhide; delete clears through the cascade.

App:
- `JobAlerts.tsx`: export a `MemberBell` (renders `AccountBell` for a signed-in user, nothing otherwise); per-notice read on click, internal links through the router.
- `SoukHeader.tsx`, `index.tsx`, `account.tsx`: place `MemberBell`.
- `__root.tsx`: call `ensure_profile_reminder` once per browser session after sign-in is known, fail silent, then refresh the notifications query.
- `admin.settings.tsx`: the new toggle.
- `MyListings.tsx`, `SoukAdmin.tsx`: review request line, button, status and badge.
- New `SoukRules` component used by `souk.new.tsx` and a dialog on `souk.index.tsx`; price warning in `souk.new.tsx`.

Checks:
- SQL rule file beside the existing ones: reminder conditions (admin, toggle off, account under 1 day, complete profile, 7-day gap, cap of 3), review request (not owner, not hidden, second request within 24 hours, listing stays hidden, badge cleared on hide and unhide).
- Unit tests: parity of missing fields between app and database samples, per-notice read, price warning threshold.
- Phone-size browser check of the bell in the three places, the rules box and dialog, and the review button.

## Optional ideas

- A count of pending review requests on the "السوق" tab label.
