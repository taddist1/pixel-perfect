# Roadmap

Used-machine store (السوق)
- [x] Database, photo storage and limits
- [x] Store list, detail page, WhatsApp contact
- [x] Listing form (create/edit) and "الإعلانات ديالي" in the account
- [x] Seller page
- [x] Admin "السوق" tab, reports, settings switch
- [x] Homepage section, menus, bottom bar, /tech line, sitemap, analytics events
- [x] Inspection button opens technicians in the listing's city
- [x] Tests and phone-size check
- [ ] Admin "السوق" tab tried in a browser by an admin account (waits on the owner; my sign-in is not an admin)

Current request
- [x] Add an admin-only delete control on the listing detail, with a reason and confirmation
- [x] Show the selling account name before posting
- [x] Verify detail controls on a phone-sized browser (real non-admin session; simulated admin UI) and pass 20 tests; no real listing deleted
- [x] Resolve seller display: full profile name, profession and profile city across cards, detail, seller page and posting form; phone stays behind protected WhatsApp
- [x] Check full profile name, profession and city on store cards, listing detail and seller page in a phone-sized browser; all four database checks and 20 store tests pass

Emergency without an account, homepage doors, share links
- [x] Guest emergency request, limits, private tracking page, technician open list without phones
- [x] Homepage three doors, emergency link, city badge, national heading, no zero while loading
- [x] Shared site URL, per-video share links, default share image, og:url on main pages
- [x] Tests, database rule checks, phone-size check (acceptance simulated on a test row)
- [ ] Real technician accepting a guest request on a phone (waits on the owner; no technician sign-in here)

Notices, profile reminders, review requests, store rules
- [x] Bell for signed-in members on the homepage, store pages and account; one press marks one notice read
- [x] Automatic incomplete-profile reminder decided by the database, with the admin switch
- [x] "صيفط للمراجعة" for hidden listings, admin badge "طلب المراجعة"
- [x] Store rules box, rules dialog on the store list, soft warning under 300 MAD
- [x] Tests (203), database rule checks, phone-size check (hidden listing and review reply simulated; profile check call stubbed so no real reminder was spent)
- [ ] Admin side tried by an admin account: the new switch and the badge in the "السوق" tab (waits on the owner; my sign-in is not an admin)


New machines section (تبويب "جديد")
- [x] Companies, new-machine listings, admin-only rules, 10 active per company, subscription window, private counters
- [x] "مستعمل" / "جديد" tabs, card, detail page, "طلب عرض ثمن" to WhatsApp, sitemap
- [x] Admin tab "آلات جديدة" in moderation (companies, listings, counters)
- [x] Tests, database rule checks, phone-size check as a visitor (temporary test rows, removed)
- [ ] Admin tab tried by an admin account, with a real photo upload (waits on the owner; my sign-in is not an admin)

Souk marketplace gateway
- [x] Single store registry with used, new, coffee, parts, equipment and software
- [x] Portal cards, public numeric counters, old section URLs and back links
- [x] Homepage market card and sitemap entries
- [x] Browser checks for guest, café owner, distributor, technician and admin visibility (role responses simulated; no account data changed)
