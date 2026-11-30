LEDGERPEER
==========

FIA / ACCA revision website, published with GitHub Pages:
https://luqmanreader.github.io/marikitabelajar/

MAIN PAGES
- index.html              Homepage and sign-in
- profile.html            Student profile
- hub.html                Revision dashboard
- add-exam.html           Import an exam attempt
- view.html               Review and debrief an attempt
- study-planner.html      Study planner
- calendar.html           Calendar
- tymbaflex-bridge.html   TYMBAFlex course bridge (see extension/)

DATA AND SYNC
Work is saved in the browser first, then backed up to the signed-in
Supabase account. If both the device and the cloud have changed, the site
asks which copy to keep and downloads a backup file containing both.

TESTS
Workflows are in .github/workflows. Run a single test with:
  node tests/<file>
Some tests need extra packages; see the matching workflow.

LEFTOVERS
Quiz, AI tutor and FIA study files remain from removed features, including
four notes-*.js data files that the quiz scripts and tests read.
