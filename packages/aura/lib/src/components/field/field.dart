import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../banner/banner.dart';
import '../inline_alert/inline_alert.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';

/// The enclosure's border, painted over the fill (field.md, Variants).
const double _borderWidth = 1;

/// Above this text scale the help line wraps instead of ending in an ellipsis (field.md, States:
/// Help).
const double _helpWrapScale = 1.3;

/// What marks a required field, after its label and in a form's legend (field.md, Anatomy 1).
const String _requiredMark = '*';

/// What a Field tells the control inside it (field.md, Layout & behaviour).
///
/// Read only. A control reads it to fold the label, the required word and the error into its own
/// spoken name, and to grey its value while the Field waits on an earlier answer. A control must
/// work without one: [maybeOf] is null outside a Field.
class AuraFieldScope extends InheritedWidget {
  const AuraFieldScope({
    super.key,
    required this.label,
    this.requiredLabel,
    this.helpText,
    this.errorText,
    this.dependentPending = false,
    this.containerless = false,
    this.enclosureLink,
    required super.child,
  });

  /// The spoken label: the Field's `semanticLabel`, else its `label`.
  final String label;

  /// The localized required word, or null.
  final String? requiredLabel;

  final String? helpText;
  final String? errorText;

  /// An earlier answer is pending: the control takes no focus and no pointer.
  final bool dependentPending;

  /// The Field draws no enclosure: the control draws its own chrome.
  final bool containerless;

  /// A link on the enclosure's box, so a menu can hang from it (a select menu). It draws
  /// nothing. Null when the Field has no enclosure.
  final LayerLink? enclosureLink;

  bool get hasError => errorText != null;

  /// The nearest Field's scope, or null.
  static AuraFieldScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuraFieldScope>();

  @override
  bool updateShouldNotify(AuraFieldScope oldWidget) =>
      label != oldWidget.label ||
      requiredLabel != oldWidget.requiredLabel ||
      helpText != oldWidget.helpText ||
      errorText != oldWidget.errorText ||
      dependentPending != oldWidget.dependentPending ||
      containerless != oldWidget.containerless ||
      enclosureLink != oldWidget.enclosureLink;
}

/// The frame a form question sits in: a label, a required mark, the box round the control, and
/// one line below for help or an error (field.md).
///
/// Controlled, not validating: it shows the [helpText] and [errorText] it is given. The control
/// ([child], the tenant) names itself from [AuraFieldScope]. The box lights while any focusable
/// piece of the control holds focus. The Field fills its parent's width, so it needs a bounded
/// one.
class AuraField extends StatefulWidget {
  const AuraField({
    super.key,
    required this.label,
    required this.child,
    this.requiredLabel,
    this.helpText,
    this.errorText,
    this.enabled = true,
    this.dependentPending = false,
    this.fixedHeight = true,
    this.containerless = false,
    this.semanticLabel,
    this.showLabel = true,
    this.collapseEmptyFoot = false,
  });

  /// The label text, drawn as written.
  final String label;

  /// The control.
  final Widget child;

  /// The localized required word. Set, the Field draws an asterisk after the label and the
  /// control speaks the word as its hint; the word itself is not drawn.
  final String? requiredLabel;

  /// One line of help: a fact the answer needs.
  final String? helpText;

  /// The error, verbatim from the host. Replaces the help while it is set.
  final String? errorText;

  /// Draws the box and label as unavailable. The control must be disabled to match: the Field
  /// does not block input.
  final bool enabled;

  /// Greys the box and label, and takes the control out of focus and pointer input, while an
  /// earlier answer it depends on is pending.
  final bool dependentPending;

  /// A floor of `controlH` with the control centred; false grows from the top with 12 above and
  /// below, for a control that grows with its content.
  final bool fixedHeight;

  /// No box: for a control that draws its own chrome.
  final bool containerless;

  /// The label the control speaks, in place of [label].
  final String? semanticLabel;

  /// Draws the label row. Off only where a header above already shows the label.
  final bool showLabel;

  /// Drops the empty line below while there is neither help nor error. Only for a select field.
  final bool collapseEmptyFoot;

  @override
  State<AuraField> createState() => _AuraFieldState();
}

class _AuraFieldState extends State<AuraField> {
  bool _focusWithin = false;
  final LayerLink _enclosureLink = LayerLink();

  // Fires when focus enters or leaves anything inside the control, so a control with several
  // focusable pieces lights the whole box.
  void _onFocusChange(bool focused) {
    if (focused != _focusWithin) setState(() => _focusWithin = focused);
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final AuraField w = widget;
    final bool hasError = w.errorText != null;
    final bool muted = w.dependentPending || !w.enabled;
    final bool focused = _focusWithin || (AuraShownState.maybeOf(context)?.focused ?? false);

    final Widget tenant = AuraFieldScope(
      label: w.semanticLabel ?? w.label,
      requiredLabel: w.requiredLabel,
      helpText: w.helpText,
      errorText: w.errorText,
      dependentPending: w.dependentPending,
      containerless: w.containerless,
      enclosureLink: w.containerless ? null : _enclosureLink,
      child: Focus(
        canRequestFocus: false,
        skipTraversal: true,
        includeSemantics: false,
        descendantsAreFocusable: !w.dependentPending,
        descendantsAreTraversable: !w.dependentPending,
        onFocusChange: _onFocusChange,
        child: IgnorePointer(
          ignoring: w.dependentPending,
          // Draws nothing of its own, and leaves the control's own parts in view.
          child: AuraPart.around(
            id: 'tenant',
            child: w.child,
          ),
        ),
      ),
    );

    final Widget body = w.containerless
        ? ConstrainedBox(
            constraints: BoxConstraints(minHeight: aura.affordance.standardTapTarget),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[tenant],
            ),
          )
        : CompositedTransformTarget(
            link: _enclosureLink,
            child: _Enclosure(
              look: _Look.resolve(colors, muted: muted, error: hasError, focused: focused),
              fixedHeight: w.fixedHeight,
              child: tenant,
            ),
          );

    final bool showFoot = !(w.collapseEmptyFoot && !hasError && w.helpText == null);

    // No name of its own: the control speaks the label, the help and error speak for themselves.
    return Semantics(
      container: true,
      explicitChildNodes: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          if (w.showLabel) ...<Widget>[
            _LabelRow(label: w.label, required: w.requiredLabel != null, muted: muted),
            SizedBox(height: spacing.s1 + spacing.s1 / 2),
          ],
          body,
          if (showFoot) ...<Widget>[
            SizedBox(height: spacing.s1),
            _Foot(helpText: w.helpText, errorText: w.errorText),
          ],
        ],
      ),
    );
  }
}

/// The label and the required mark, baseline to baseline; the label gives way first, the mark
/// never does (field.md, Sizes / Dimensions). Silent: the control speaks both through the scope.
class _LabelRow extends StatelessWidget {
  const _LabelRow({required this.label, required this.required, required this.muted});

  final String label;
  final bool required;
  final bool muted;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color ink = muted ? aura.colors.ink.secondary : aura.colors.ink.primary;
    final TextStyle style = aura.typography.labelSmall(color: ink);
    // Both texts take the label's line, forced: the larger mark cannot make the row taller, so a
    // required field and an optional one stay level, and both stand on one baseline. The strut
    // scales with the text.
    final StrutStyle line = StrutStyle.fromTextStyle(style, forceStrutHeight: true);
    return ExcludeSemantics(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: <Widget>[
          Flexible(
            child: AuraPart(
              id: 'label',
              child: Text(
                label,
                style: style,
                strutStyle: line,
                maxLines: 1,
                softWrap: false,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ),
          if (required) ...<Widget>[
            SizedBox(width: aura.spacing.s1 / 2),
            AuraPart(
              id: 'required-mark',
              child: _Mark(line: line),
            ),
          ],
        ],
      ),
    );
  }
}

/// The asterisk: `requiredMark` in `negative.color` whatever the state, drawn on [line] so it
/// sits on its neighbour's baseline and takes no more height than its neighbour's line (field.md,
/// Sizes / Dimensions; The legend).
class _Mark extends StatelessWidget {
  const _Mark({required this.line});

  final StrutStyle line;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return Text(
      _requiredMark,
      style: aura.typography.requiredMark(color: aura.colors.negative.color),
      strutStyle: line,
      maxLines: 1,
      softWrap: false,
    );
  }
}

/// Says once, at the top of a form, what the required mark means: the mark, a space, the word,
/// as in "* Required" (field.md, The legend).
///
/// A form with a required field starts with it, above its first field, as one more block of the
/// form: it keeps no margin of its own. It is not spoken, since every required field says the
/// word itself. It fills its parent's width, so it needs a bounded one.
class AuraRequiredLegend extends StatelessWidget {
  const AuraRequiredLegend({super.key, required this.label});

  /// The localized word, the same string the form's fields take as `requiredLabel`.
  final String label;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    // `metadata` with proportional figures: the word is not a column of numbers.
    final TextStyle word = aura.typography.metadata.copyWith(
      color: aura.colors.ink.secondary,
      fontFeatures: const <FontFeature>[],
    );
    // Every piece takes the word's line, forced, so the line is the word's whatever the mark.
    final StrutStyle line = StrutStyle.fromTextStyle(word, forceStrutHeight: true);
    return ExcludeSemantics(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: <Widget>[
          AuraPart(
            id: 'legend-mark',
            child: _Mark(line: line),
          ),
          // The space between them is the word's own.
          Text(' ', style: word, strutStyle: line, maxLines: 1, softWrap: false),
          // A long word wraps under itself and is never cut.
          Flexible(
            child: AuraPart(
              id: 'legend-word',
              child: Text(label, style: word, strutStyle: line),
            ),
          ),
        ],
      ),
    );
  }
}

/// The box round the control: fill, a 1 px border over it, `radius.md`, and the control padded
/// `s4` at each side (field.md, Anatomy 3; Sizes / Dimensions). Fill and border ease between
/// states (field.md, Motion).
class _Enclosure extends StatelessWidget {
  const _Enclosure({required this.look, required this.fixedHeight, required this.child});

  final _Look look;
  final bool fixedHeight;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final BorderRadius corners = BorderRadius.circular(aura.radii.md);

    final Widget content = ConstrainedBox(
      constraints: BoxConstraints(minHeight: spacing.controlH),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(
          horizontal: spacing.s4,
          vertical: fixedHeight ? 0 : spacing.s3,
        ),
        // A column so the control takes the full width and is centred in, or grows down from,
        // the floor.
        child: Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: fixedHeight ? MainAxisAlignment.center : MainAxisAlignment.start,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[child],
        ),
      ),
    );

    return TweenAnimationBuilder<_Look>(
      tween: _LookTween(end: look),
      duration: reduceMotion ? Duration.zero : aura.motion.durBase,
      curve: aura.motion.standard,
      child: content,
      builder: (BuildContext context, _Look shown, Widget? padded) => AuraPart.around(
        id: 'enclosure',
        builder: (BuildContext context, bool drawn, Widget inner) => DecoratedBox(
          decoration: drawn ? BoxDecoration(color: shown.fill, borderRadius: corners) : const BoxDecoration(),
          child: DecoratedBox(
            position: DecorationPosition.foreground,
            decoration: drawn
                ? BoxDecoration(
                    border: Border.all(color: shown.border, width: _borderWidth),
                    borderRadius: corners,
                  )
                : const BoxDecoration(),
            child: inner,
          ),
        ),
        child: padded!,
      ),
    );
  }
}

/// The one line below the box: help, the error as an inline alert, or a blank line that keeps
/// its height (field.md, Anatomy 5; States).
class _Foot extends StatelessWidget {
  const _Foot({required this.helpText, required this.errorText});

  final String? helpText;
  final String? errorText;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final TextStyle help = aura.typography.bodySmall(color: aura.colors.ink.secondary);
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    final double size = help.fontSize!;
    final double scaledSize = scaler.scale(size);
    // The help line's height, scaled: one line, empty or not, help or a short error.
    final double line = scaledSize * help.height!;
    final bool wraps = scaledSize / size > _helpWrapScale;

    final Widget content;
    if (errorText != null) {
      content = AuraInlineAlert(message: errorText!, tone: AuraBannerTone.danger);
    } else if (helpText != null) {
      // Read once, as a polite live region, not again as visible text.
      content = Semantics(
        container: true,
        liveRegion: true,
        label: helpText,
        child: ExcludeSemantics(
          child: Text(
            helpText!,
            style: help,
            maxLines: wraps ? null : 1,
            softWrap: wraps,
            overflow: wraps ? TextOverflow.clip : TextOverflow.ellipsis,
          ),
        ),
      );
    } else {
      content = const SizedBox.shrink();
    }

    // A one-line error sits centred in the help line, so the form does not move; a longer one
    // grows the Field.
    return AuraPart(
      id: 'foot',
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: line),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[content],
        ),
      ),
    );
  }
}

/// The enclosure's fill and border in one state (field.md, Variants: first match wins).
@immutable
class _Look {
  const _Look({required this.fill, required this.border});

  final Color fill;
  final Color border;

  static _Look resolve(AuraColors colors, {required bool muted, required bool error, required bool focused}) {
    if (muted) return _Look(fill: colors.surfaces.surface2, border: colors.hairlines.line);
    if (error) return _Look(fill: colors.surfaces.surface, border: colors.negative.color);
    if (focused) return _Look(fill: colors.surfaces.surface, border: colors.brand.primary);
    return _Look(fill: colors.surfaces.surface, border: colors.hairlines.lineControl);
  }

  static _Look lerp(_Look a, _Look b, double t) =>
      _Look(fill: Color.lerp(a.fill, b.fill, t)!, border: Color.lerp(a.border, b.border, t)!);

  @override
  bool operator ==(Object other) => other is _Look && other.fill == fill && other.border == border;

  @override
  int get hashCode => Object.hash(fill, border);
}

class _LookTween extends Tween<_Look> {
  _LookTween({super.end});

  @override
  _Look lerp(double t) => _Look.lerp(begin!, end!, t);
}
