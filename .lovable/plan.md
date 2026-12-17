# Used-machine store ("السوق") for Kahwaty

## What gets built

Pages
- `/souk` store list, as mockup 1: tabs (الكل / ماكينات القهوة / طحانات), filters (city defaulting to the visitor's saved city, brand, price range, condition, seller type), newest first, cards with photo count, badges, price, city, seller name and badge, "شوف الحساب", WhatsApp button, the "طلب فحص من تقني قبل ما تشري" button on non-technician listings, and the red "+ زيد إعلان" button.
- `/souk/$id` detail, as mockup 3: gallery, badges, price, city and date, spec table, description, seller card, "علاش تشري من قهوتي؟", "بلّغ على هاد الإعلان", sticky "تواصل مع البائع فالواتساب".
- `/souk/new` (signed-in only), as mockup 2. The same form edits an existing listing through `/souk/new?edit=<id>`.
- `/souk/seller/$id`: name, seller badge, city, trust badge for professionals, active listings. No phone number.
- `/account`: a "الإعلانات ديالي" section with edit, "تباعت" and delete.
- `/admin/moderation`: a "السوق" tab with all listings, edit (photos included), hide / unhide, delete with a reason, and the reports list.
- `/admin/settings`: a new on/off switch for "new listing" and "new report" alerts.

Site visibility
- Homepage: "آخر الماكينات المستعملة" right under the top banner, 4 to 6 latest listings, hidden while the store is empty; "السوق" added to the top menu, mobile menu and footer.
- `/tech`: the line "بيع الماكينات المستعملة ديالك فقهوتي بلاش" under the main title, linking to `/souk`.
- Sitemap: `/souk` plus every active listing page, each with its own title, description and share image. Sold, hidden and seller pages stay out of search engines.
- Analytics: only the two events `souk_listing_created` and `souk_whatsapp_click`.

## Rules the store enforces (on the server, not only in the form)

- Seller type comes from the account: technician account → تقني, owner → صاحب مشروع, anything else → مستخدم. It is recomputed live, so it follows the account if the profile changes.
- Warranty can only be saved by a technician; for other sellers it is rejected even if someone bypasses the form.
- 1 to 6 photos, price a whole number in MAD, groups only for machines, description up to 600 characters.
- At most 20 active listings per account and 5 new listings per day.
- Sold listings stay visible 7 days with the red "تباعت" ribbon and no WhatsApp button, then drop out of the list.
- Only the owner can add, edit or delete their listings; admins can do everything. A seller cannot un-hide a listing an admin hid.
- Reports: one per member per listing, readable by admins only.

## Phone privacy

- No phone number is stored on a listing or exposed in any public list.
- Pressing WhatsApp fetches that one seller's number for a signed-in member, with a cap of 20 different sellers per day (counted separately from the 20 talent numbers). Guests get "سجّل باش تتواصل" and come back to the same listing after signing in.

## Things I found that need your decision

1. Sellers without a phone number. Today 82 accounts have no account type (they would be "مستخدم") and only 18 of them have a phone; 2 of the 12 owner accounts have none. A listing with no number cannot be contacted, so the form will ask for the WhatsApp number when the profile has none and save it to the profile. Mockup 2 already shows the number as "taken from the profile".
2. Talents who hid their number. Your current rule says a hidden number cannot be requested by anyone. My default: a seller with a hidden number sees a clear notice in the form that buyers of this listing will be able to get the number, and must tick to accept; the number stays hidden everywhere else. Tell me if you prefer to block them from listing instead.
3. Names of owners and plain users are not public anywhere today. Following the mockups, the store shows a shortened name for every seller ("يوسف ب.").
4. Wording in the mockups I would not copy as is, because the platform cannot back it:
   - "تقني مؤكد" → "تقني" (nobody verifies technicians today).
   - In "علاش تشري من قهوتي؟": "التقنيين المؤكدين كيراجعو الماكينة قبل البيع" → "تقدر تطلب فحص من تقني قبل ما تشري".
   - Sticky button and bottom bar follow your written text ("تواصل مع البائع فالواتساب", الكفاءات / السوق), not the mockup labels (التقني, التقنيين / المتجر).
5. Mockup items not in your written list: the heart (favourites) and the neighbourhood under the city are left out; the search box (brand / model) and the share button (existing share buttons) are included. Say if you want favourites or neighbourhoods.
6. Mobile bottom bar. The language toolbar is at the top, so no conflict there. At the bottom there are three conflicts, which I would solve this way:
   - The floating "سجّل مجاناً" button stays where it is (it already sits high), but is hidden on `/souk` pages, where "+ زيد إعلان" takes the same corner and already leads guests to sign-up. This is the only change to that button.
   - On the detail page the sticky WhatsApp button replaces the bottom bar.
   - The cookie banner covers the bar until the visitor answers it once.
   The bar shows on phones only, on the public pages (home, talents, jobs, store, account), not on `/auth`, `/tech`, the listing form or admin pages. "حسابي" sends guests to sign-in.
7. "طلب فحص من تقني": opens the talents page on the technicians group. Passing the listing's city needs one small addition to the talents page (reading a city from the link). You asked not to touch that page beyond links, so I will only do it if you agree; otherwise the visitor's saved city applies.
8. The header, mobile menu and footer exist only on the homepage today (other pages have their own small headers), so "السوق" is added there and in the new bottom bar.

## Risks

- Scams are the main risk of any classifieds section: listings go live with no approval. Mitigations in this plan are the admin alert on each listing, reports, hide / delete with a reason, and the daily limits. They reduce spam but do not stop a determined scammer with several accounts.
- The warranty is the seller's word only; the disclaimer is shown in the form, on the card badge context and on the detail page.
- Photos use storage space: up to 6 photos of about 200 to 400 KB per listing after resizing.
- The store only appears on kahwaty.online after you publish.

## Build order

1. Database: listings, reports, number-request log, limits, admin alerts and switches, photo storage.
2. Photo upload and the public photo route.
3. Store list and detail page with WhatsApp contact.
4. Listing form (create and edit) and "الإعلانات ديالي".
5. Seller page.
6. Admin tab, reasons, reports, settings switch.
7. Homepage section, menus, bottom bar, `/tech` line, sitemap and page titles, analytics events.
8. Tests for the rules above, then a check on a phone-sized screen: create, edit, mark sold, report, admin hide, guest and member contact.

## Technical details

Database (one migration, additive only)
- `souk_listings`: owner_id, kind (machine / grinder), brand, model, groups (1 to 4, null for grinders), condition, description, warranty_months (null, 1, 3, 6), city, price_mad, photos text[], status (active / sold / hidden_by_admin), sold_at, hidden_reason, timestamps. Indexes on (status, created_at desc), (owner_id, created_at desc), city.
- RLS: `anon` and `authenticated` read rows that are active or sold within 7 days; owner insert / update / delete on own rows; admin all, using `(select has_role((select auth.uid()), 'admin'))` merged into the authenticated policies.
- Validation trigger (not CHECK, since it depends on time and on the profile): warranty only when the owner's profile is a technician, 20 active / 5 per day limits under an advisory lock, owner cannot leave `hidden_by_admin`, `sold_at` stamped server-side, photo paths must start with the owner's id.
- `souk_sellers` view: id, shortened name, seller type computed from `profiles.account_type` and profession, city, for accounts with at least one visible listing. No phone.
- `souk_phone_reveals` + `reveal_listing_phone(_listing_id)`: security definer, sign-in required, listing must be active, 20 distinct sellers per day (Africa/Casablanca), execute revoked from `anon`.
- `souk_reports`: listing_id, reporter_id, reason, note, unique (listing_id, reporter_id); insert own, select admin.
- `admin_moderate_listing(_id, _action, _reason)`: security definer, checks admin, hides / unhides / deletes and writes the seller's notification row with a fixed title and the chosen reason.
- Triggers `notify_admins_new_listing` and `notify_admins_new_report`, gated by a new `site_settings.notify_new_listing` column (default on), linking to `/admin/moderation`.
- Private bucket `souk-photos` (image/*, 5 MB), paths `<owner_id>/<listing_id>/photo-<uuid>.jpg`; storage policies: owner on own folder, admin on all.

Code
- `src/lib/souk.ts` (types, labels, brand lists built from `machineGroups`, seller-type and visibility helpers), `souk-photos.ts` (reusing `prepareProfileAvatar`), `souk-contact.ts` (same result shape as `seeker-contact.ts`), `SellerBadge`, `ListingCard`, `ListingContact`, `ListingForm`, `BottomNav`.
- `src/routes/api/public/media/souk-photo.ts`: rechecks with the visitor-level client that the listing is publicly visible and that the path is in its photos before streaming, like `product-photo.ts`.
- Routes `souk.index.tsx`, `souk.$id.tsx`, `souk.seller.$id.tsx`, `_authenticated/souk.new.tsx`; filters and tab kept in the URL; loaders with error and not-found states.
- Sitemap: `staticData.sitemap` on `/souk`, plus a paginated query of active listings in `sitemap[.]xml.ts` with `updated_at` as lastmod.
- Tests: seller type derivation, warranty rule, 7-day sold window, limits, reveal refusal messages, photo path validation.
- Project notes: one line in AGENTS.md for the store's privacy and seller-type rules, and a memory entry for the store rules you stated (limits, 7 days, warranty wording).
