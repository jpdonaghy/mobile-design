[Aura wiki](./index.md)

# Run and verify Aura

A design system: its specification, a Flutter reference implementation, and a gallery and
documentation site that shows every component live.

| | |
|---|---|
| `specs/` | The specification: foundations, primitives and components. `npm run board` prints every spec and the counts. Start at [Specifications](reference/specs.md) |
| `packages/aura/` | [Flutter reference implementation](reference/flutter.md) |
| `packages/aura_gallery/` | [Live gallery](reference/gallery.md) with one specimen per component |
| `site/` | [Gallery and docs](reference/site.md) built with Astro |
| `chrome/` | The gallery's own glass material and controls: [Glass chrome](chrome/overview.md) |
| `features/` | [Feature pages and designs](guides/features.md) |
| `tools/` | Generators, checks, screenshot and measuring scripts |

## Run it

Use Node 22.23 or newer and a local Chrome installation for browser checks. Run these commands at the repository root.

```sh
npm install                 # the site and the checks
(cd tools && npm install)   # the screenshot and measuring scripts (Playwright); tools/node_modules is git-ignored
npm run gallery             # builds the Flutter bundle the site embeds, into site/public/flutter
ASTRO_TELEMETRY_DISABLED=1 npm run dev
```

The gallery build needs Flutter 3.50.2 or later. `tools/flutter.sh` uses the SDK pinned in
`./.flutter` when there is one, and the Flutter on your path otherwise. Without the bundle the
site runs, but its live components do not draw.

Open <http://localhost:4321/sub/path/index.html>. The site is served under a sub-path on
purpose: it is hosted that way.

### Run the local Playground workspace

After installing both sets of packages and building the Gallery above, choose one way to run the [workspace service](../tools/workspace/start.mjs) in place of `npm run dev`.

- **Local Docker** · Run `npm run workspace:local` with a local Unix socket and the `postgres:17-alpine` image already installed. The [runner](../tools/workspace/local-database.mjs) uses a loopback port, the persistent volume `aura-playground-pg17` and a generated password in `~/.local/share/aura-playground/pg17.password`. Keep that file with the machine that owns the volume. Ctrl+C stops the temporary container and retains the data. Start again with the same command.
- **Native PostgreSQL** · Set `AURA_PG_PASSWORD` in your shell and run `npm run workspace`. Use a dedicated local database with permission to create the `aura_workspace` schema. The [store](../tools/workspace-store.ts) applies migrations on startup. It connects to `127.0.0.1` with defaults `AURA_PG_PORT=55432`, `AURA_PG_DATABASE=aura` and `AURA_PG_USER=aura`. Adjust those variables to match your installation. Ctrl+C leaves your database running.

Open [Playground on this machine](http://127.0.0.1:4330/sub/path/playground/index.html) or the printed address. Set `AURA_WORKSPACE_PORT` to choose another port. Use the same address and browser profile when returning to a draft.

In a second terminal, run `npm run workspace:key -- author`. Paste the key into **Feature designs → Local access key**. To test read-only access, open a separate browser profile and use `npm run workspace:key -- reviewer`. Choose **Lock this tab** in the folder when finished. See [saving and recovery](reference/gallery.md#persistence-and-sharing).

The [local identity adapter](../tools/workspace/access.mjs) generates `author.key` and `reviewer.key` in `~/.local/share/aura-playground/`. Keep both files private and outside the checkout. Changing the author key makes pending browser drafts unreadable. The terminal commands print the requested key. Keep keys out of links, screenshots, logs and commits. For isolated tests, pass two distinct randomly generated keys through `AURA_WORKSPACE_AUTHOR_KEY` and `AURA_WORKSPACE_REVIEWER_KEY` in the same shell as the service. Use 32 random bytes encoded as base64url.

These are local test identities. A person with access to the same operating system account can obtain both keys. Use fictional records. The [migration](../tools/workspace/002.sql) preserves earlier designs and assigns the original local author and the reviewer access to confirmed work throughout this database. The [history migration](../tools/workspace/003.sql) keeps existing revisions available and starts recording checkpoint names, brief versions and renderer fingerprints on new saves. Once upgraded, use a checkout that includes this migration.

## Check it

See [verification by task](guides/verification.md) for a shorter feedback loop.

```sh
npm run verify                  # every gate, in one run
node tools/gates.mjs --fast     # all but the slow gates
node tools/gates.mjs guard site # only the gates named
node tools/gates.mjs --list     # the gates and what each one runs
```

Each gate prints one line. A gate that fails prints the end of its output, and the others still
run, so one run shows everything that is wrong. The Flutter gates need the SDK above.

## Status

In progress. Every spec carries a `status` in its front matter (`spec`, `built`, `review`,
`certified`), and a component counts as done when it has been certified in the gallery.
How the work is organised is in [Project workflow](workflow.md).

## Typeface

The type family is a theme input. The site and the gallery use a licensed typeface when its
files are present locally (`site/fonts`, git-ignored) and the system's font otherwise.
