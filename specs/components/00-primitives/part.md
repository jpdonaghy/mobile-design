---
id: part
kind: primitive
family: primitives
name: "AuraPart"
summary: "Names one piece of a component, so the gallery can pull the pieces apart and measure them."
status: built
size: S
logic: false
deps: []
---
# AuraPart

> Names one piece of a component, so the gallery can pull the pieces apart and measure them.

| | |
|---|---|
| Category | Primitives |
| Tier | Internal primitive |

## Purpose
A component is made of pieces: a container, a label, an icon, a press layer, a focus ring. Each spec lists them under Anatomy. `AuraPart` puts that name on the piece in code. In an app it does nothing. In the gallery it lets one piece be drawn alone, and lets the page find where each piece is.

**Use when**
- You are building a component whose spec lists pieces under Anatomy. Name each piece that draws something.

**Don't use when**
- You are writing app code. Apps never need it.
- The piece draws nothing, such as a hit area or a gap.

## Anatomy
None of its own. It draws its child and nothing else.

## Layout & behaviour

Three widgets, all in the widgets layer (no Material import).

**`AuraPart`** wraps a piece that has no other named piece inside it: a label, an icon, a spinner, a grabber.
- With no `AuraPartScope` above it, `build` returns `child`. No extra layout, paint, hit testing or semantics.
- Under a scope, it reports its render box to the scope under its `id`.
- Under a scope with a filter, a part the filter leaves out is laid out as usual and is not painted and not hit. Its size and place do not change, so every other piece stays where it was.

**`AuraPart.around`** wraps a piece that draws round other pieces: a container with a label inside it. It takes a `builder(context, drawn, child)`. The builder draws the piece's own paint only when `drawn` is true, and always returns the child inside it with the same layout. So a container can be left out while its label still draws, and the other way round. A piece with no paint of its own, a region that only groups other pieces, gives no builder.

```dart
AuraPart.around(
  id: 'container',
  builder: (context, drawn, child) => DecoratedBox(
    decoration: drawn ? decoration : const BoxDecoration(),
    child: child,
  ),
  child: Padding(
    padding: padding,
    child: AuraPart(id: 'label', child: Text(label)),
  ),
)
```

**`AuraPartScope`** is what the gallery puts above a component.
- `only`: a set of ids. Null draws everything. A set draws those pieces and no others.
- `registry`: an `AuraPartRegistry` the parts report to. It answers `ids` (in paint order, first drawn first) and `rectOf(id, {RenderObject? ancestor})`, and is a `Listenable` that fires after a frame in which a part appeared, left or moved.
- Scopes do not nest in meaning: the nearest one wins.

Rules for ids:
- The id is the Anatomy name in lower case with hyphens: `container`, `label`, `end-icon`, `press-layer`, `focus-ring`.
- Ids are unique within one component. A component that repeats a piece (rows in a list) names the piece once; the registry keeps the first.
- A piece owned by another component keeps that component's ids. A button inside a sheet footer reports `container` and `label` under the footer's scope only if the gallery asks for the button itself.
- A leaf part never has a named part of the same component inside it. If it needs one, it is an `around` part.
- A leaf seals what is under it. A component used inside a piece (an icon in `end-icon`, a button in `actions`) keeps its own part names to itself: under the outer component's scope they are neither reported nor filtered, and the outer piece draws whole. So a component placed inside another always sits inside one of the outer component's leaf parts.

A piece that is not shown in the current state (a spinner when nothing is loading) is not in the tree and is not reported.

Rules the build settled:
- Paint order is tree order: a parent before its children, children in order. Overlays and other routes are outside a scope.
- The registry fires when a piece's rectangle changes relative to its scope, so moving the whole component is not news. While anything listens it looks again after each frame; an idle view costs nothing.
- An `around` builder returns the same widget structure whether `drawn` is true or false. A different structure would rebuild the child from nothing.
- Paint inside an `around` part that carries no name of its own shows in every layer. Decoration that belongs to a container goes in that container's builder.
- A repeated id: the first in paint order gives the rectangle; every copy draws in that id's layer.
- An `around` part that is left out answers taps only where the pieces inside it do, never over its own area.
- Adding or removing a scope above a component rebuilds it from nothing. The gallery keeps the scope in place and changes only what it holds.

## API

```dart
class AuraPart extends StatelessWidget {
  const AuraPart({super.key, required this.id, required this.child});
  const factory AuraPart.around({
    Key? key,
    required String id,
    Widget Function(BuildContext context, bool drawn, Widget child)? builder,
    required Widget child,
  });
  final String id;
  final Widget child;
}

class AuraPartScope extends StatelessWidget {
  const AuraPartScope({super.key, this.only, this.registry, required this.child});
  final Set<String>? only;
  final AuraPartRegistry? registry;
  final Widget child;
  static AuraPartScope? maybeOf(BuildContext context);
}

class AuraPartRegistry extends ChangeNotifier {
  List<String> get ids;
  Rect? rectOf(String id, {RenderObject? ancestor});
}
```

## Accessibility
No effect. A part adds nothing to the semantics tree, in an app or in the gallery. A part the filter leaves out is also left out of hit testing, so a schematic never fires the component's actions by accident.

## What the gallery does with it
One drawing: an exploded view, and a stage for the piece that is chosen.
- **Apart.** It draws the component once for each id, each copy filtered to that one piece, and sets the copies apart along one axis, back to front. A piece is drawn whole and as itself, with nothing added round it. Each is labelled with its Anatomy name and can be selected.
- **Measured.** A chosen piece comes out to a still, flat stage, magnified, where the gallery reads its rectangle and its neighbours' to draw its sizes, insets, gaps and corners exactly.
- **Together.** One control runs from together and face-on to fully apart.

## Related
Every component spec's Anatomy section is the list of its parts.
