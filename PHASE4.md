# SiteCare interface update

Apply over the Phase 3 source, replacing the default favicon with src/app/icon.svg. There are no new migrations, runtime packages or payment changes. Existing infrastructure and storage setup instructions remain in effect. Manrope is served locally with its license in public/.

The home page example is illustrative. Visitors can switch between three sample periods. The dashboard uses real tenant data and shows the available response measurements from the latest 30 agency checks. Filtering by website narrows that same sample. The site detail page charts the latest 20 site checks. Times on these charts use UTC.

Website search and filtering run on the loaded tenant list. A delayed website is two intervals overdue. The SSL warning filter uses the agency threshold. Sorting by response time places missing measurements last. Deleting a website requires confirmation.

Before release, verify sign-in and data mutations in staging. Browser layout checks used synthetic tenant records. No test workspace routes are shipped. The screenshots in the archive are reference images only. No live changes were deployed.
