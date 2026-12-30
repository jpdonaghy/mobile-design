[Aura wiki](index.md) · [Source map](sources.md) · [Log](log.md)

# Maintaining the Aura wiki

Aura adapts [Andrej Karpathy’s LLM Wiki](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) to a working repository. A contributor supplies the source or decision. The agent connects it to existing knowledge and makes the result easy for the next reader to find.

## Where knowledge lives

1. **Sources.** Read the [source map](sources.md) and [catalog](catalog.md). Specs, code, test fixtures, review records and approved decisions stay at their original paths. A wiki update treats them as read-only. A change to the product follows the [project workflow](workflow.md). Keep private material, licensed assets and raw customer evidence outside the repository.
2. **Wiki.** Project documentation lives under `wiki/`. Put repeatable tasks in `guides/`, detailed contracts in `reference/`, design choices in `decisions/` and historical explorations in `studies/` or `chrome/`. A topic has one canonical explanation. Link to it from related pages. Keep tool entry points at the repository root short.
3. **Schema.** This file defines the practices for both people and agents. Keep it linked from the project entry points. Change it when the workflow changes.

## Ingest a change

- For a framework change, include [downstream adoption guidance](workflow.md#downstream-adoption) in the consumer documentation in the same change.
- Start with [the index](index.md). Read the changed source and the pages that cite it. Identify what changed for a contributor, which previous claims no longer hold and what remains uncertain.
- Update the smallest useful set of pages. Include a worked example or check, cite specific source files with relative Markdown links, and connect related pages in both directions. Summarize a new source in [the source map](sources.md) or a linked topic if it introduces a new area. Record durable decisions with date, reason, scope and evidence.
- Keep the historical record intact. If a study and production disagree, label which behavior shipped. If implementation and specification disagree, cite both and raise the discrepancy for review. Never infer certification from a passing test.
- List each new page with a one-line description in `index.md`. Give each page a link back to the index. Use lowercase hyphenated filenames and ordinary relative links so a checkout works offline.
- Run `npm run wiki:sync` when a catalog source changes. It rewrites only `catalog.md`. Append a log entry and run `npm run wiki:check`. Commit the wiki and the corresponding behavior change together when a commit is requested.

## Answer a question

Read the index, then the most relevant pages. Use `npm run wiki -- "search phrase"` for a text search. Verify current behavior against the linked source before answering. Cite the relevant wiki section and primary evidence. File reusable findings in the existing guide, cross-link and log them. A routine lookup needs no new page.

## Lint

Run `npm run wiki:check`. It checks the source catalog, local links and headings, index coverage, return links and log headings. The same check runs in `npm run verify`. Read changed instructions against the code as well. Look for obsolete commands, conflicting statements, missing references, uncited conclusions and topics that deserve a guide. Exercise the relevant example in [Verification](guides/verification.md). The local check cannot validate external websites or the meaning of a claim.

## Record an operation

Append to [the log](log.md) in chronological order. Use `## [YYYY-MM-DD] ingest | Subject` with the operation `ingest`, `decision`, `query` or `lint`. Link the affected pages and record the useful outcome. Correct a past entry by appending a clarification.
