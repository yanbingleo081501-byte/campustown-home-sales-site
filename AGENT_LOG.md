# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Copy this outline for each entry:

```markdown
## YYYY-MM-DD: What you worked on

- **Asked:** "Paste your prompt here."
- **Agent produced:** What it made or changed.
- **Checked or changed:** How you checked it, and what you fixed.
```

## 2026-12-15: Add Q1–Q5 market analyses

- **Asked:** "Add Q1–Q5 sections with charts to the existing home-sales website."
- **Agent produced:** Added five static chart-and-table sections, a CSV-based generator for their figures, responsive chart styling, and the requested analysis summaries while retaining the dataset citation and Pages workflow.
- **Correction note:** In earlier work, a shell expanded `$10,000` in a commit message. The malformed message was noticed in Git's output and corrected.
- **Checked or changed:** I reviewed the chart previews and noticed that some Q3 city labels and rank ticks were clipped and that Q5 campus labels were cut off at narrow widths. I asked Codex to adjust the layout.

## 2026-12-16: Restore Part 1 overview above the final project

- **Asked:** Keep the original Part 1 overview in `index.html`, then place the Final Project Q1–Q5 sections below it using the same light-blue style.
- **Agent produced:** Restored the original heading, introduction, chart, table, methods note, and citation from `origin/main`; labeled the overview and added a Final Project heading above Q1–Q5. The project Q1 states its inclusive $10,000–$5,000,000 price range.
- **Checked or changed:** I reviewed the original overview and clarified that it should remain above the new questions on the same page.

## 2026-12-16: Remove overview and project section labels

- **Asked:** "In index.html, remove the small “PART 1 OVERVIEW” label above “COLLEGE-TOWN HOUSING.” Also remove both the small uppercase “FINAL PROJECT” label and the large “Final Project” heading above Q1. Let that section begin directly with the Q1 card.

  Keep “COLLEGE-TOWN HOUSING,” the original page heading, and all Q1–Q5 labels, titles, charts, tables, and results. Remove any extra blank space left by the deleted labels and heading.

  Show me the updated preview and leave the changes uncommitted for my review."
- **Agent produced:** Removed the Part 1 Overview label and the Final Project label and heading. Q1 now follows the original Part 1 methods section directly, with Q1–Q5 content retained.
- **Checked or changed:** I spotted the extra Part 1 Overview label and the repeated Final Project headings in the preview. I asked Codex to remove them and keep the Q1 heading.

## 2026-12-16: Add Q6–Q10 analyses and interactive controls

- **Asked:** Add Q6–Q10 to `index.html`: a fixed campus tax-burden analysis and input-driven bedroom, price-range, monthly-sales, and budget-distance analyses, with charts and supporting tables. Keep Q1–Q5 and Part 1 intact and verify filtering and interactive updates.
- **Agent produced:** Added Q6’s static 11-campus chart and table, plus embedded source records and scoped controls that update Q7–Q10 answers, charts, and tables. Added CSV generator and dependency-free interaction verifier.
- **Checked or changed:** I reviewed the Q10 budget control in the preview and changed the budget to $50,000. The page displayed eight matching sales and a median distance of 4.10 miles for Purdue University with at least three bedrooms.

## 2026-12-16: Replace Q8 and Q10 chart types

- **Asked:** Replace Q8’s bar chart with a sorted, tie-highlighted responsive dot plot and Q10’s median-dot chart with a responsive distance histogram and exact median reference line. Preserve the calculations, answers, controls, and summary tables; verify chart updates, plotted medians, and histogram totals.
- **Agent produced:** Added the Q8 city dot plot and Q10 one-mile-bin histogram, with responsive layouts and updated chart checks in the interaction verifier.
- **Checked or changed:** I compared the chart types across the ten questions and asked Codex to use a sorted dot plot for Q8 and a distance histogram with a median reference line for Q10. Codex later checked that both respond to input changes and that the histogram totals match.

## 2026-12-16: Add Insights section with Athens comparison

- **Asked:** Add an Insights section after Q10 with P1 data-quality analysis and P2 coding-agent reflection. Verify Athens’s all-record and inclusive valid-price statistics and mean ranks against the source CSV and Q2/Q3; preserve the supplied draft wording and add a readable comparison table.
- **Agent produced:** Added both requested subsections, a responsive Athens before-and-after table with verified counts, means, medians, and ranks, and mobile-friendly styling.
- **Checked or changed:** I chose unusual sale prices from Issue 3 of the data description sheet and asked Codex to tie the Athens comparison back to the ranking changes shown in Q3.

## 2026-12-16: Add Part 3 Explore and compare sales

- **Asked:** Add the responsive “Explore and compare sales” section after the introduction and before Part 1/Q1, with interactive filters, median-coordinate city map, living-area range, garage filter, shareable URL state, independent city comparison, sortable paginated results, light/dark themes, and Data & Methods. Preserve existing content and verify requested interactions and layouts.
- **Agent produced:** Added a self-contained Explore section and embedded dataset generated from the original CSV, responsive city map and legend, filter-driven summaries and chart, synchronized location and area controls, share/reset actions, independent comparison cards, sortable 10-row preview with paginated disclosure, theme toggle, and Data & Methods citation. Added generator and styles/runtime sources under `scripts/`.
- **Checked or changed:** The public page was checked after PR #3 deployed. Explore, P1, and P2 were visible, and Filtered Results initially showed 10 sales. The PR also records Codex’s checks of filtering, URL restoration, and pagination.

## 2026-12-16: Part 4 Round 1 — Typography, color palette, and layout ([530a576](https://github.com/yanbingleo081501-byte/campustown-home-sales-site/commit/530a5762619676e8164c9ccdc91ff266ecc6c590))

- **Asked:** Refresh typography, the light-blue palette, answer highlights in Q1/Q7/Q8, shared section spacing, and phone layouts without changing content or behavior.
- **Agent produced:** Added DM Sans with system fallbacks, a unified type and card-spacing scale, refined blue tokens, matching answer accents with quieter non-answer chart marks, and tighter responsive padding.
- **Checked or changed:** Codex ran `git diff --cached --check` before committing the typography, palette, and spacing updates.

## 2026-12-16: Part 4 Round 2 — Homepage title, introduction, navigation, and duplicate-content cleanup ([190d2bb](https://github.com/yanbingleo081501-byte/campustown-home-sales-site/commit/190d2bb6f766e00e31a4c0df27f6e6287e11156c))

- **Asked:** Update the homepage title and introduction, add in-page navigation for Explore, Questions, Insights, and Data & Methods, and remove the obsolete labels, duplicate overview chart, and old medians note.
- **Agent produced:** Updated the browser title, page heading, introduction, and jump links; removed the requested duplicate and obsolete overview content while retaining Q1, Explore, and Data & Methods.
- **Checked or changed:** I reviewed the homepage title and introduction and asked Codex to add jump links and remove the duplicate overview chart and its old methods note.

## 2026-12-16: Part 4 Round 3 — Chart readability and interactive controls ([bd3fcc3](https://github.com/yanbingleo081501-byte/campustown-home-sales-site/commit/bd3fcc3d75e1a2eb54f4640ea7c86507c5c00a46))

- **Asked:** Finish chart titles, axis labels, responsive layouts, control hover/focus states, graphical sort indicators, and themed tooltips; complete Q8/Q10 chart updates; regenerate the page while preserving homepage edits; verify desktop, tablet, and phone layouts.
- **Agent produced:** Updated chart and control styles, added responsive chart layouts that retain all city/campus/month labels, completed the Q8 sorted dot plot and Q10 histogram with median reference line, and updated the generators/runtime so regenerated `index.html` retains the approved homepage content.
- **Checked or changed:** Regenerated `index.html` with all three project builders and ran `node scripts/verify_q6_q10.js`. Browser checks covered 1440, 1024, 768, and 390 px widths; Q3/Q5/Q9 category counts; Q8/Q10 input updates; Q10 histogram totals; sort indicators; keyboard focus; and light/dark tooltips. No code checks remain pending; standalone `file://` opening could not be verified in the cloud browser.
