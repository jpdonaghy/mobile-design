import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pinned_host/pinned_host.dart';

/// The fewest and the most steps (step-indicator.md, Sizes / Dimensions: Steps).
const int _minSteps = 3;
const int _maxSteps = 7;

/// A segment's height is `s1 + s1/2` and its corners are half of it (Sizes / Dimensions).
double _segmentHeight(AuraSpacing s) => s.s1 + s.s1 / 2;

/// The node is `s6`; its ring is `s1/2`; the not-started edge of a segment is 1 (States).
const double _segmentEdge = 1;

/// The glyph in a node is 16 (Sizes / Dimensions: Glyph in a node).
const double _glyph = 16;

/// The connector's dash: 4 on and 4 off, from the top (States).
const double _dash = 4;

/// The connector stays 2 clear of both nodes, and is 2 wide with corners 1 (Sizes / Dimensions).
double _connectorInset(AuraSpacing s) => s.s1 / 2;

/// The two layouts (Variants).
enum AuraStepLayout {
  /// The position label, the step's name, then one segment for each step.
  segments,

  /// Every step on its own row, with its state in words.
  list,
}

/// One step of the task.
@immutable
class AuraStep {
  const AuraStep({required this.label, this.error = false, this.status, this.body});

  /// The step's name.
  final String label;

  /// The step needs attention, wherever it stands.
  final bool error;

  /// Words in place of the state's own, in the `list` layout.
  final String? status;

  /// A widget of the screen's own under the step's words in the `list` layout, such as the open
  /// step's answers. Not drawn in `segments`.
  final Widget? body;
}

enum _StepState { complete, current, notStarted, error }

/// Where someone is in a task with steps (step-indicator.md). Not interactive.
class AuraStepIndicator extends StatefulWidget {
  const AuraStepIndicator({
    super.key,
    required this.steps,
    required this.currentIndex,
    required this.semanticLabel,
    this.layout = AuraStepLayout.segments,
    this.showPosition = true,
    this.progressLabelBuilder,
    this.announce = true,
    this.completeLabel = 'Complete',
    this.currentLabel = 'Current',
    this.errorLabel = 'Needs attention',
    this.notStartedLabel = 'Not started',
  });

  final List<AuraStep> steps;

  /// The current step, counted from 0. In `list`, -1 means all steps are upcoming
  /// and the number of steps means every step is complete.
  final int currentIndex;

  /// The spoken name of the set, such as "Set-up steps".
  final String semanticLabel;

  final AuraStepLayout layout;

  /// Show the position above the title in `segments`. It is always spoken.
  final bool showPosition;

  /// The position label, shown and spoken, counted from 1. Defaults to "Step 3 of 5".
  final String Function(int current, int total)? progressLabelBuilder;

  /// Announce the new position when [currentIndex] changes.
  final bool announce;

  final String completeLabel;
  final String currentLabel;
  final String errorLabel;

  /// Spoken only.
  final String notStartedLabel;

  @override
  State<AuraStepIndicator> createState() => _AuraStepIndicatorState();
}

class _AuraStepIndicatorState extends State<AuraStepIndicator> with SingleTickerProviderStateMixin {
  // The list's one clock (Motion): `list` goes from how it was to how it is on it. The "from"
  // side is kept for each step until the clock ends; at rest only the "to" side is drawn.
  late final AnimationController _clock = AnimationController(vsync: this);
  Curve _curve = Curves.linear;
  List<_StepState> _fromState = const <_StepState>[];
  List<String?> _fromWords = const <String?>[];
  List<String> _fromLabel = const <String>[];
  List<double> _fromFold = const <double>[];
  List<double> _fromFade = const <double>[];
  List<bool> _hasBody = const <bool>[];
  // A body taken away is kept, as last given, until it has closed.
  List<Widget?> _held = const <Widget?>[];

  @override
  void initState() {
    super.initState();
    _rest(widget);
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  void _rest(AuraStepIndicator w) {
    final int n = w.steps.length;
    _fromState = <_StepState>[for (int i = 0; i < n; i++) _stateIn(w, i)];
    _fromWords = <String?>[for (int i = 0; i < n; i++) _wordsIn(w, i, _stateIn(w, i))];
    _fromLabel = <String>[for (final AuraStep step in w.steps) step.label];
    _hasBody = <bool>[for (final AuraStep step in w.steps) step.body != null];
    _fromFold = <double>[for (final bool b in _hasBody) b ? 1 : 0];
    _fromFade = List<double>.of(_fromFold);
    _held = <Widget?>[for (final AuraStep step in w.steps) step.body];
  }

  bool get _moving => _clock.isAnimating;

  /// The eased progress of the clock; 1 at rest.
  double get _progress => _moving ? _curve.transform(_clock.value) : 1;

  _StepState _stateIn(AuraStepIndicator w, int i) {
    if (w.steps[i].error) return _StepState.error;
    if (i < w.currentIndex) return _StepState.complete;
    if (i == w.currentIndex) return _StepState.current;
    return _StepState.notStarted;
  }

  String _labelOf(AuraStepIndicator w, _StepState state) => switch (state) {
    _StepState.complete => w.completeLabel,
    _StepState.current => w.currentLabel,
    _StepState.error => w.errorLabel,
    _StepState.notStarted => w.notStartedLabel,
  };

  /// A step not started has no words of its state's; it shows its own when given some.
  String? _wordsIn(AuraStepIndicator w, int i, _StepState state) =>
      state == _StepState.notStarted ? w.steps[i].status : (w.steps[i].status ?? _labelOf(w, state));

  String _position(int oneBased) =>
      (widget.progressLabelBuilder ?? (int c, int t) => 'Step $c of $t')(oneBased, widget.steps.length);

  _StepState _stateOf(int i) => _stateIn(widget, i);

  String _wordsOf(_StepState state) => _labelOf(widget, state);

  String _spoken(int i) =>
      '${_position(i + 1)}, ${widget.steps[i].label}, ${_wordsOf(_stateOf(i)).toLowerCase()}';

  /// How far a body's content shows now: it fades in over the second half of the clock and out
  /// over the first (Motion).
  double _fadeOf(int i) {
    final double t = _moving ? _clock.value : 1;
    final double to = _hasBody[i] ? 1 : 0;
    final double k = to == 1 ? ((t - 0.5) * 2).clamp(0.0, 1.0) : (t * 2).clamp(0.0, 1.0);
    return _fromFade[i] + (to - _fromFade[i]) * k;
  }

  double _foldOf(int i) => _fromFold[i] + ((_hasBody[i] ? 1.0 : 0.0) - _fromFold[i]) * _progress;

  /// Starts the clock from where the list stands now, toward [widget] (Motion).
  void _move(AuraStepIndicator old) {
    final int n = widget.steps.length;
    final bool same = n == old.steps.length && n == _fromState.length;
    final AuraMotion motion = context.aura.motion;
    final bool still = MediaQuery.disableAnimationsOf(context);
    bool changed = false;
    if (same) {
      for (int i = 0; i < n; i++) {
        if (_stateIn(widget, i) != _stateIn(old, i) || (widget.steps[i].body != null) != _hasBody[i]) changed = true;
      }
    }
    if (!same || still || widget.layout != AuraStepLayout.list || old.layout != AuraStepLayout.list) {
      _clock.stop();
      _rest(widget);
      return;
    }
    if (!changed) {
      // Nothing to move; a body swapped for another changes at once.
      for (int i = 0; i < n; i++) {
        if (widget.steps[i].body != null) _held[i] = widget.steps[i].body;
      }
      return;
    }
    final double p = _progress;
    final bool lateHalf = _moving && p >= 0.5;
    final List<_StepState> fromState = <_StepState>[];
    final List<String?> fromWords = <String?>[];
    final List<String> fromLabel = <String>[];
    final List<double> fromFold = <double>[];
    final List<double> fromFade = <double>[];
    final List<Widget?> held = <Widget?>[];
    for (int i = 0; i < n; i++) {
      // A colour cannot start part way, so it starts from the nearer end of the move it was in.
      final _StepState before = _stateIn(old, i);
      fromState.add(_moving && !lateHalf ? _fromState[i] : before);
      fromWords.add(_moving && !lateHalf ? _fromWords[i] : _wordsIn(old, i, before));
      fromLabel.add(_moving && !lateHalf ? _fromLabel[i] : old.steps[i].label);
      fromFold.add(_moving ? _foldOf(i) : (_hasBody[i] ? 1.0 : 0.0));
      fromFade.add(_moving ? _fadeOf(i) : (_hasBody[i] ? 1.0 : 0.0));
      held.add(widget.steps[i].body ?? (fromFold[i] > 0 ? _held[i] : null));
    }
    _fromState = fromState;
    _fromWords = fromWords;
    _fromLabel = fromLabel;
    _fromFold = fromFold;
    _fromFade = fromFade;
    _held = held;
    _hasBody = <bool>[for (final AuraStep step in widget.steps) step.body != null];
    _curve = motion.standard;
    _clock
      ..duration = motion.durSlow
      ..forward(from: 0);
  }

  @override
  void didUpdateWidget(AuraStepIndicator old) {
    super.didUpdateWidget(old);
    _move(old);
    if (!widget.announce || widget.currentIndex == old.currentIndex) return;
    // A plan before it starts or after it ends has no position to announce.
    if (widget.currentIndex < 0 || widget.currentIndex >= widget.steps.length) return;
    final String message = '${_position(widget.currentIndex + 1)}, ${widget.steps[widget.currentIndex].label}';
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      SemanticsService.sendAnnouncement(View.of(context), message, Directionality.of(context));
    });
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final int count = widget.steps.length;
    // In build, not the constructor, so a const indicator is still possible.
    assert(count >= _minSteps && count <= _maxSteps, 'A step indicator has 3 to 7 steps');
    assert(
      widget.layout == AuraStepLayout.list
          ? widget.currentIndex >= -1 && widget.currentIndex <= count
          : widget.currentIndex >= 0 && widget.currentIndex < count,
      'currentIndex is outside the steps',
    );
    return switch (widget.layout) {
      AuraStepLayout.segments => _buildSegments(aura, count),
      AuraStepLayout.list => _buildList(aura, count),
    };
  }

  Widget _buildSegments(AuraThemeData aura, int count) {
    final AuraStep current = widget.steps[widget.currentIndex];
    final String position = _position(widget.currentIndex + 1);
    final double height = _segmentHeight(aura.spacing);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        Semantics(
          container: true,
          excludeSemantics: true,
          label: '$position, ${current.label}',
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              if (widget.showPosition) ...<Widget>[
                AuraPart(
                  id: 'position-label',
                  child: Text(position, style: aura.typography.kicker.copyWith(color: aura.colors.ink.secondary)),
                ),
                SizedBox(height: aura.spacing.s1 / 2),
              ],
              AuraPart(
                id: 'step-name',
                child: Text(current.label, style: aura.typography.title.copyWith(color: aura.colors.ink.primary)),
              ),
            ],
          ),
        ),
        SizedBox(height: aura.spacing.s2 + aura.spacing.s1 / 2),
        Semantics(
          container: true,
          explicitChildNodes: true,
          label: widget.semanticLabel,
          child: AuraPart.around(
            id: 'track',
            child: SizedBox(
              height: height,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  for (int i = 0; i < count; i++) ...<Widget>[
                    if (i > 0) SizedBox(width: aura.spacing.s1),
                    Expanded(
                      child: Semantics(
                        container: true,
                        excludeSemantics: true,
                        label: _spoken(i),
                        child: AuraPart(id: 'segment', child: _segment(aura, _stateOf(i), height)),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _segment(AuraThemeData aura, _StepState state, double height) {
    final BorderRadius radius = BorderRadius.circular(height / 2);
    return switch (state) {
      _StepState.notStarted => DecoratedBox(
        decoration: BoxDecoration(
          color: aura.colors.surfaces.surface,
          borderRadius: radius,
          border: Border.all(color: aura.colors.hairlines.lineStrong, width: _segmentEdge),
        ),
      ),
      _ => DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: radius,
          color: switch (state) {
            _StepState.complete => aura.colors.progress.stepComplete,
            _StepState.error => aura.colors.negative.color,
            _ => aura.colors.brand.primary,
          },
        ),
      ),
    };
  }

  Widget _buildList(AuraThemeData aura, int count) {
    return Semantics(
      role: SemanticsRole.list,
      container: true,
      explicitChildNodes: true,
      label: widget.semanticLabel,
      // The clock only repaints the rows; their bodies are the same widgets throughout.
      child: AnimatedBuilder(
        animation: _clock,
        builder: (BuildContext context, Widget? _) => Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            for (int i = 0; i < count; i++) _row(aura, i, last: i == count - 1),
          ],
        ),
      ),
    );
  }

  Widget _row(AuraThemeData aura, int i, {required bool last}) {
    final AuraStep step = widget.steps[i];
    final _StepState state = _stateOf(i);
    final AuraSpacing s = aura.spacing;
    final double node = s.s6;
    final double inset = _connectorInset(s);
    final bool moving = _moving;
    final double p = _progress;
    final _StepState from = moving ? _fromState[i] : state;
    final String? words = _wordsIn(widget, i, state);
    final String? fromWords = moving ? _fromWords[i] : words;
    final bool fades = from != state;

    Widget connector(_StepState of) => CustomPaint(
      size: Size(s.s1 / 2, double.infinity),
      painter: _Connector(
        color: of == _StepState.complete ? aura.colors.brand.primary : aura.colors.hairlines.lineStrong,
        dashed: of == _StepState.current || of == _StepState.error,
      ),
    );

    final Widget rail = SizedBox(
      width: node,
      child: Column(
        children: <Widget>[
          AuraPart(
            id: 'node',
            child: _crossfade(
              p,
              fades,
              from: _Node(state: from, number: i + 1),
              to: _Node(state: state, number: i + 1),
            ),
          ),
          if (!last)
            Expanded(
              child: Padding(
                padding: EdgeInsets.symmetric(vertical: inset),
                child: AuraPart(id: 'connector', child: _crossfade(p, fades, from: connector(from), to: connector(state))),
              ),
            ),
        ],
      ),
    );

    Color nameInk(_StepState of) => of == _StepState.notStarted ? aura.colors.ink.secondary : aura.colors.ink.primary;
    Color wordsInk(_StepState of) => of == _StepState.error ? aura.colors.negative.color : aura.colors.ink.secondary;
    Widget status(String? text, Color ink, {bool part = false}) {
      if (text == null) return const SizedBox.shrink();
      final Widget line = Text(text, style: aura.typography.bodySmall.copyWith(color: ink));
      return Padding(
        padding: EdgeInsetsDirectional.only(top: s.s1 / 2),
        child: part ? AuraPart(id: 'status', child: line) : line,
      );
    }

    TextStyle nameStyle(Color ink) => aura.typography.label.copyWith(color: ink);
    final String? fromLabel = moving ? _fromLabel[i] : null;
    final bool renamed = fromLabel != null && fromLabel != step.label;
    final Widget nameText = Text(
      step.label,
      style: nameStyle(fades ? Color.lerp(nameInk(from), nameInk(state), p)! : nameInk(state)),
    );
    final Widget name = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        if (renamed)
          // New words for a new state: the old fade out, the new in, the height between them.
          _Swap(
            t: p,
            from: Text(fromLabel, style: nameStyle(nameInk(from))),
            to: nameText,
            part: 'name',
          )
        else
          AuraPart(id: 'name', child: nameText),
        if (!fades || (fromWords == words && wordsInk(from) == wordsInk(state)))
          status(words, wordsInk(state), part: true)
        else
          _Swap(
            t: p,
            from: status(fromWords, wordsInk(from)),
            to: status(words, wordsInk(state)),
            part: words != null ? 'status' : null,
          ),
      ],
    );

    // The step is one node; its body is read after it, as its own content, and keeps its focus.
    final Widget? held = _held[i];
    final double fold = _foldOf(i);
    final bool shown = held != null && (fold > 0 || _hasBody[i]);
    final bool closing = shown && !_hasBody[i];
    Widget? body;
    if (shown) {
      final double fade = _fadeOf(i);
      body = AuraFold(
        factor: fold,
        child: ExcludeFocus(
          excluding: closing,
          child: ExcludeSemantics(
            excluding: closing,
            child: IgnorePointer(
              ignoring: closing,
              child: Padding(
                padding: EdgeInsetsDirectional.only(top: s.s3),
                child: AuraPart(
                  id: 'body',
                  // Always there while the body is shown, so what it holds is never rebuilt from nothing.
                  child: Opacity(opacity: fade, child: held),
                ),
              ),
            ),
          ),
        ),
      );
    }
    // The rail fills a row as tall as its words and body, so the body is never asked how tall it
    // would like to be.
    return Semantics(
      container: true,
      explicitChildNodes: true,
      child: Stack(
        children: <Widget>[
          PositionedDirectional(
            start: 0,
            top: 0,
            bottom: 0,
            width: node,
            child: ExcludeSemantics(child: rail),
          ),
          Padding(
            padding: EdgeInsetsDirectional.only(
              start: node + s.s3,
              top: s.s1 / 2,
              bottom: last ? 0 : s.s4,
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                Semantics(container: true, excludeSemantics: true, label: _spoken(i), child: name),
                ?body,
              ],
            ),
          ),
        ],
      ),
    );
  }

  /// The new look under, the old one over it and fading out: one circle that never goes thin.
  Widget _crossfade(double p, bool fades, {required Widget from, required Widget to}) {
    if (!fades) return to;
    return Stack(children: <Widget>[to, Opacity(opacity: 1 - p, child: from)]);
  }
}

/// Status words that change: the old fade out and the new in, and the height travels between
/// them, so the rows beneath move with it (Motion). A [part] names the new words.
class _Swap extends StatelessWidget {
  const _Swap({required this.t, required this.from, required this.to, this.part});

  final double t;
  final Widget from;
  final Widget to;
  final String? part;

  @override
  Widget build(BuildContext context) {
    // Two folds give the height `from * (1 - t) + to * t`; what is drawn stands over them.
    final Widget newer = part == null ? to : AuraPart(id: part!, child: to);
    return Stack(
      children: <Widget>[
        ExcludeSemantics(
          child: Opacity(
            opacity: 0,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                AuraFold(factor: 1 - t, child: from),
                AuraFold(factor: t, child: to),
              ],
            ),
          ),
        ),
        // Never both in full: the old words are gone by half way, and the new come after.
        PositionedDirectional(
          start: 0,
          top: 0,
          end: 0,
          child: Opacity(opacity: (1 - t * 2).clamp(0.0, 1.0), child: from),
        ),
        PositionedDirectional(
          start: 0,
          top: 0,
          end: 0,
          child: Opacity(opacity: (t * 2 - 1).clamp(0.0, 1.0), child: newer),
        ),
      ],
    );
  }
}

/// The 24 circle that shows a step's state; it does not follow density or text size.
class _Node extends StatelessWidget {
  const _Node({required this.state, required this.number});

  final _StepState state;
  final int number;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraColors c = aura.colors;
    final double size = aura.spacing.s6;
    final double ring = aura.spacing.s1 / 2;

    final (Color fill, Border? border, Widget mark) = switch (state) {
      _StepState.complete => (
        c.brand.primary,
        null,
        AuraIcon(name: AuraIconName.check, size: _glyph, color: c.brand.ink),
      ),
      _StepState.error => (
        c.negative.color,
        null,
        AuraIcon(name: AuraIconName.exclamation, size: _glyph, color: c.surfaces.surface),
      ),
      _StepState.current => (
        c.surfaces.surface,
        Border.all(color: c.brand.primary, width: ring),
        DecoratedBox(
          decoration: BoxDecoration(color: c.brand.primary, shape: BoxShape.circle),
          child: SizedBox.square(dimension: aura.spacing.s2 + aura.spacing.s1 / 2),
        ),
      ),
      _StepState.notStarted => (
        c.surfaces.surface,
        Border.all(color: c.hairlines.lineStrong, width: ring),
        Text(
          '$number',
          textScaler: TextScaler.noScaling,
          style: aura.typography.metadataStrong.copyWith(color: c.ink.secondary),
        ),
      ),
    };
    return SizedBox.square(
      dimension: size,
      child: DecoratedBox(
        decoration: BoxDecoration(color: fill, shape: BoxShape.circle, border: border),
        child: Center(child: mark),
      ),
    );
  }
}

/// A line 2 wide with corners 1: solid, or 4 on and 4 off from the top.
class _Connector extends CustomPainter {
  const _Connector({required this.color, required this.dashed});

  final Color color;
  final bool dashed;

  @override
  void paint(Canvas canvas, Size size) {
    final Paint paint = Paint()..color = color;
    final Radius corner = Radius.circular(size.width / 2);
    if (!dashed) {
      canvas.drawRRect(RRect.fromRectAndRadius(Offset.zero & size, corner), paint);
      return;
    }
    for (double y = 0; y < size.height; y += _dash * 2) {
      final double end = y + _dash > size.height ? size.height : y + _dash;
      canvas.drawRRect(RRect.fromLTRBR(0, y, size.width, end, corner), paint);
    }
  }

  @override
  bool shouldRepaint(_Connector old) => old.color != color || old.dashed != dashed;
}
