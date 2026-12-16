# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Copy this outline for each entry:

```markdown
## 2026-11-19: Build the first home sales page

- **Asked:**

  > Read AGENTS.md and docs/data_description_sheet.md first. Replace the placeholder index.html with a simple webpage that shows the median home sale price by city using the provided dataset. Show the results in a bar chart and a table, and format the prices as whole-dollar amounts. Briefly explain how the medians were calculated.

- **Agent produced:** Codex replaced the placeholder with a bar chart and table showing median sale prices for 18 cities. It formatted prices as whole dollars and explained how the medians were calculated using sales of $1,000 or more.
- **Checked or changed:** I opened the downloaded `index.html` in Chrome. The page title and table headers appeared, but the chart and table rows were blank. I asked Codex to fix the display before merging.

## 2026-11-19: Fix the blank chart and table

- **Asked:**

  > I opened the downloaded index.html directly in Chrome. The title and table headers appear, but the chart and table rows are blank. Please make the 18 chart bars and 18 table rows render directly in index.html without relying on JavaScript at page load. Keep the existing design, whole-dollar prices, and the $1,000 cutoff explanation. Verify that the revised file displays all 18 cities when opened directly in a browser.

- **Agent produced:** Codex put the 18 chart bars and 18 table rows directly in the HTML so they could display without JavaScript running at page load.
- **Checked or changed:** I reviewed the updated preview and confirmed that the chart and table showed all 18 cities and that Pittsboro's median displayed as $876,986. I merged PR #1 into `main`. The public site was then checked in an incognito window.

## 2026-11-19: Review the design and update the price rule

- **Asked:** I used ChatGPT to change the page to a light blue color scheme and update the title to “What homes sold for in each city.” I then used Codex Cloud to review the draft and sent this prompt to update the price rule:

  > Update my existing draft PR #2:
  > https://github.com/yanbingleo081501-byte/campustown-home-sales-site/pull/2
  >
  > Read AGENTS.md and docs/data_description_sheet.md first. Use the original CSV to keep only sales of $10,000 or more. Recalculate each city’s median sale price and qualifying sales count, then update both the chart and table. Sort by median price from highest to lowest and display prices rounded to whole dollars.
  >
  > Above the chart, display the number of cities and the total number of qualifying sales. Calculate both from the filtered data. The expected result is 18 cities and 35,402 qualifying sales. If your results differ, check why and report the difference.
  >
  > Add this note above the chart:
  > “Price rule: Sales under $10,000 are excluded. The median for each city is calculated from the remaining sale prices.”
  >
  > Update the methods section to use the same $10,000 cutoff. Keep the light blue design, the current title, and the chart and table rendered directly in HTML. Push the changes to the current branch of PR #2 and leave it as a draft for me to review.

- **Agent produced:** Codex recalculated the city medians and sales counts from the CSV using the $10,000 cutoff. It updated the chart, table, and methods note and added a summary showing 18 cities and 35,402 qualifying sales.
- **Checked or changed:** I previewed the revised page and merged PR #2 into `main`. The merged `index.html` was checked for the new title, the $10,000 price rule, and the total of 35,402 qualifying sales.
```

## 2026-12-15: Add Q1–Q5 market analyses

- **Asked:** "Add Q1–Q5 sections with charts to the existing home-sales website."
- **Agent produced:** Added five static chart-and-table sections, a CSV-based generator for their figures, responsive chart styling, and the requested analysis summaries while retaining the dataset citation and Pages workflow.
- **Correction note:** In earlier work, a shell expanded `$10,000` in a commit message. The malformed message was noticed in Git's output and corrected.
- **Checked or changed:** I noticed in the Q3 preview that some city labels and part of the rank axis were cut off. The written result showed Athens moving from ninth to eleventh. I recorded the display issue in the Insights reflection.

## 2026-12-16: Restore Part 1 overview above the final project

- **Asked:** Keep the original Part 1 overview in `index.html`, then place the Final Project Q1–Q5 sections below it using the same light-blue style.
- **Agent produced:** Restored the original heading, introduction, chart, table, methods note, and citation from `origin/main`; labeled the overview and added a Final Project heading above Q1–Q5. The project Q1 states its inclusive $10,000–$5,000,000 price range.
- **Checked or changed:** I asked to restore the original overview above the project questions and keep the project Q1 price range explicit. The standalone overview chart was later removed during the homepage cleanup.

## 2026-12-16: Remove overview and project section labels

- **Asked:** "In index.html, remove the small “PART 1 OVERVIEW” label above “COLLEGE-TOWN HOUSING.” Also remove both the small uppercase “FINAL PROJECT” label and the large “Final Project” heading above Q1. Let that section begin directly with the Q1 card.

  Keep “COLLEGE-TOWN HOUSING,” the original page heading, and all Q1–Q5 labels, titles, charts, tables, and results. Remove any extra blank space left by the deleted labels and heading.

  Show me the updated preview and leave the changes uncommitted for my review."
- **Agent produced:** Removed the Part 1 Overview label and the Final Project label and heading. Q1 now follows the original Part 1 methods section directly, with Q1–Q5 content retained.
- **Checked or changed:** I asked to remove the Part 1 Overview and Final Project labels and the Final Project heading so that the questions could begin with the Q1 card. The current HTML retains the Q1–Q5 headings.

## 2026-12-16: Add Q6–Q10 analyses and interactive controls

- **Asked:** Add Q6–Q10 to `index.html`: a fixed campus tax-burden analysis and input-driven bedroom, price-range, monthly-sales, and budget-distance analyses, with charts and supporting tables. Keep Q1–Q5 and Part 1 intact and verify filtering and interactive updates.
- **Agent produced:** Added Q6’s static 11-campus chart and table, plus embedded source records and scoped controls that update Q7–Q10 answers, charts, and tables. Added CSV generator and dependency-free interaction verifier.
- **Checked or changed:** Codex checked the current HTML for the Q6 tax-burden section and the Q7–Q10 controls. The Round 3 verification log below records the later interaction checks.

## 2026-12-16: Replace Q8 and Q10 chart types

- **Asked:** Replace Q8’s bar chart with a sorted, tie-highlighted responsive dot plot and Q10’s median-dot chart with a responsive distance histogram and exact median reference line. Preserve the calculations, answers, controls, and summary tables; verify chart updates, plotted medians, and histogram totals.
- **Agent produced:** Added the Q8 city dot plot and Q10 one-mile-bin histogram, with responsive layouts and updated chart checks in the interaction verifier.
- **Checked or changed:** Codex confirmed from the current HTML that Q8 uses a sorted city dot plot and Q10 uses a distance histogram. The verifier checks that changing the inputs updates both charts and that the Q10 bin counts and median line agree with the underlying distances.

## 2026-12-16: Add Insights section with Athens comparison

- **Asked:** Add an Insights section after Q10 with P1 data-quality analysis and P2 coding-agent reflection. Verify Athens’s all-record and inclusive valid-price statistics and mean ranks against the source CSV and Q2/Q3; preserve the supplied draft wording and add a readable comparison table.
- **Agent produced:** Added both requested subsections, a responsive Athens before-and-after table with verified counts, means, medians, and ranks, and mobile-friendly styling.
- **Checked or changed:** Codex cross-checked the published Athens comparison against the Q2 and Q3 text. Q2 and the table report an all-sales mean of $491,376.90, and Q3 and the table show that the mean-price rank moved from 9th to 11th. The table shows that the median stayed at $370,000.

## 2026-12-16: Add Part 3 Explore and compare sales

- **Asked:** Add the responsive “Explore and compare sales” section after the introduction and before Part 1/Q1, with interactive filters, median-coordinate city map, living-area range, garage filter, shareable URL state, independent city comparison, sortable paginated results, light/dark themes, and Data & Methods. Preserve existing content and verify requested interactions and layouts.
- **Agent produced:** Added a self-contained Explore section and embedded dataset generated from the original CSV, responsive city map and legend, filter-driven summaries and chart, synchronized location and area controls, share/reset actions, independent comparison cards, sortable 10-row preview with paginated disclosure, theme toggle, and Data & Methods citation. Added generator and styles/runtime sources under `scripts/`.
- **Checked or changed:** Codex checked the current markup for the filters, city map, independent city comparison, sortable results, and Data & Methods. I later asked to remove the small Part 3 label above the Explore heading.

## 2026-12-16: Part 4 Round 1 — Typography, color palette, and layout ([530a576](https://github.com/yanbingleo081501-byte/campustown-home-sales-site/commit/530a5762619676e8164c9ccdc91ff266ecc6c590))

- **Asked:** Refresh typography, the light-blue palette, answer highlights in Q1/Q7/Q8, shared section spacing, and phone layouts without changing content or behavior.
- **Agent produced:** Added DM Sans with system fallbacks, a unified type and card-spacing scale, refined blue tokens, matching answer accents with quieter non-answer chart marks, and tighter responsive padding.
- **Checked or changed:** Codex checked the current styles for the DM Sans font stack and shared chart typography. The later Round 3 entry documents the browser checks at four screen widths.

## 2026-12-16: Part 4 Round 2 — Homepage title, introduction, navigation, and duplicate-content cleanup ([190d2bb](https://github.com/yanbingleo081501-byte/campustown-home-sales-site/commit/190d2bb6f766e00e31a4c0df27f6e6287e11156c))

- **Asked:** Update the homepage title and introduction, add in-page navigation for Explore, Questions, Insights, and Data & Methods, and remove the obsolete labels, duplicate overview chart, and old medians note.
- **Agent produced:** Updated the browser title, page heading, introduction, and jump links; removed the requested duplicate and obsolete overview content while retaining Q1, Explore, and Data & Methods.
- **Checked or changed:** I asked to remove the Part 3 label above Explore and the duplicate overview chart above Q1 while keeping the Q1 chart. Codex checked that the current HTML has the College-Town Home Sales Explorer heading, the Explore, Questions, Insights, and Data & Methods navigation, and the Q1 chart. Explore also has its own filter-driven median-price chart.

## 2026-12-16: Part 4 Round 3 — Chart readability and interactive controls ([bd3fcc3](https://github.com/yanbingleo081501-byte/campustown-home-sales-site/commit/bd3fcc3d75e1a2eb54f4640ea7c86507c5c00a46))

- **Asked:** Finish chart titles, axis labels, responsive layouts, control hover/focus states, graphical sort indicators, and themed tooltips; complete Q8/Q10 chart updates; regenerate the page while preserving homepage edits; verify desktop, tablet, and phone layouts.
- **Agent produced:** Updated chart and control styles, added responsive chart layouts that retain all city/campus/month labels, completed the Q8 sorted dot plot and Q10 histogram with median reference line, and updated the generators/runtime so regenerated `index.html` retains the approved homepage content.
- **Checked or changed:** Regenerated `index.html` with all three project builders and ran `node scripts/verify_q6_q10.js`. Browser checks covered 1440, 1024, 768, and 390 px widths; Q3/Q5/Q9 category counts; Q8/Q10 input updates; Q10 histogram totals; sort indicators; keyboard focus; and light/dark tooltips. No code checks remain pending; standalone `file://` opening could not be verified in the cloud browser.
