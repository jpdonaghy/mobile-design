[Aura wiki](../index.md)

# Feature designs

For a live feature page, start with [Develop a feature](../guides/features.md). The optional design bench below is for exploring a flow before implementing its screens.

Use [Playground](gallery.md#review-a-domain-binding) for the editable incoming request and [domain provenance](../decisions/design-provenance.md) for its evidence and unresolved rules. This page covers the full reference bench.

A feature design works a flow out before anything is built: who does what, on which screen,
from which data, under which rules. It is written as data, drawn as wires on phones, and
checked. Real scenes of Aura components come after the flow is agreed.

The raw material a design is worked out from (requirements, captures, the existing app's
screens) stays outside the repository. Only what was distilled from it comes in, in our own
words, and `node tools/guard.mjs` holds for these files as for any other. A fact has a name of
ours (`request.replyBy`). The name its source gives it is kept beside the catalog in
`catalog.local.json`, which is local and git-ignored, as the guard's list is.

## A design is a folder

`features/<feature>/<id>/`, listed in [the design registry](../../features/index.ts). Its page is
`site/pages/features/<feature>/<id>/`.

| File | Holds |
|---|---|
| `requirements.json` | What the flow must do, one entry per requirement, each with how far today's data supports it |
| `catalog.ts` | The facts a screen may draw (`mapped`), the plumbing it may not (`internal`), and the `gaps`: what the design needs that the data does not give yet, each with its fallback |
| `rules.ts` | What lets a control show: the role's permissions, what the server offers on a thing, the server's limits |
| `model.ts` | The story: the people, a request's life, and what each of them may do at each point. Pure, no page |
| `screens.ts` | The design. Each screen is a function of the world and of whose phone it is, written in the wire vocabulary (`features/kit.ts`). `frames` lists every screen worth seeing still |
| `decisions.ts` | What the owner has to decide, with the option the screens are drawn with |

## Three things every part of a screen says

- **Where it comes from** (`bind`): a mapped fact, a value worked out from mapped facts, a gap,
  or nothing from the data (words of ours, the state of the screen).
- **What lets it show** (`gate`): the rules it stands behind. A control follows what the server
  offers, never a status.
- **Which requirements it answers** (`fr`), and, where it departs from what exists, `why`.

While a gap is open the screen draws its fallback. So a design can be seen as meant and as it
could be built today, and the difference is the work to ask for.

A screen also says what is being kept off it (`withheld`), since a part that is gone leaves
nothing to point at. A rule may keep it off, or a gap: something that cannot be offered until
the data it rests on can be read.

## What a screen is made of

The wire vocabulary is small on purpose, and each piece stands for an Aura component: text,
badges, notes, rows, pairs, cards, groups, fields, buttons, a choice. A few of them carry what
words alone would bury, or stand for a gesture:

| Piece | Shows |
|---|---|
| `steps` | A shift's parts in order: its start, meal, breaks and end |
| `days` | A strip of weeks: the days worked, the one given up, the one taken, where there is something to have |
| `figures` | A few counts side by side, each with what it is now; one under the other when a count is a range |
| `track` | How far a request has come, and where it stopped |
| `links` | Quick links: shortcuts in a row at the head of a page, each with a count of what waits there |

A shift is drawn at its real size: its parts and where its hours are charged, each bound like
anything else.

A main page is drawn under the top nav and over the nav pill, as every main page of the app
stands.

Screens stack as the system's own do. A sheet opens over a main page: a record, with what may
be done about it at its foot, the main button over the quiet one. Nothing opens over a sheet
but a second sheet, and the first stands back behind it. What must be confirmed after a choice
in a sheet waits for the sheet to close. A task is a full page with a close mark, and over it nothing opens but a
picker for one of its fields and the dialog that asks before discarding: a second step is the
same page again.

## The bench

`site/lib/wire.ts` draws a screen on a phone. `site/lib/bench.ts` puts one phone up for each
person, all on one world: what is done on one shows on the others. At its side are the
conditions (permissions, what the server offers and answers, each gap) and an inspector that
says what any part is bound to. Under it: every frame, what each flow waits on, and the
decisions.

Every part that stands behind a rule carries a numbered flag in the screen's margin, round for
the role and square for how the service is set up. Beside the phone each number names its
rules, a rule can be turned off there, and what is hidden is listed under them, with the rule
or the missing data that hides it.

## Checks

```sh
node tools/designs.mjs           # what the screens reach, and what they do not
node tools/designs.mjs --check   # the gate: every screen draws; every binding, rule and
                                 # requirement it names is real
```

The gate runs in `npm run verify`. The report counts reference frames and requirement citations per path. A Cover requirement mentioned only by Swap frames appears separately. A citation records what the author intended to illustrate. Use the [Playground handoff exercise](gallery.md#review-a-domain-binding) and [regression tests](../../tools/playground-documents.test.mjs) to check what actually happens. Unresolved draft references remain repairable in the editor.
