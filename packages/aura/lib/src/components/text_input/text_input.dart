import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../field/field.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../value_primitives/value_primitives.dart';
import 'text_input_format.dart';

/// The most lines a multiline input shows before it scrolls (text-input.md, Sizes / Dimensions:
/// Multiline).
const int _maxLines = 4;

/// The kind of content, which sets the keyboard, capitals, autocorrect, autofill and the keys
/// allowed (text-input.md, Variants).
enum AuraTextInputContentType {
  /// Free text: comments and notes. The only type with autocorrect; multiline when `maxLines`
  /// is more than 1.
  prose,

  /// A person's name: capital at each word.
  name,

  /// An email address: no whitespace.
  email,

  /// A phone number: digits only; grouping is the host's, through `extraInputFormatters`.
  phone,

  /// A one-time code: digits only; pair with `maxLength`.
  oneTimeCode,

  /// A number with an optional point; `signed` and `fractionDigits` apply.
  amount,

  /// Elapsed time as `H:MM` or decimal hours.
  duration,

  /// A number that identifies something, such as an account: digits only; pair with `secure`
  /// when it is sensitive.
  identifier,

  /// A sign-in name: no whitespace, no suggestions.
  credentialUsername,

  /// A password: hidden, with the eye toggle; no suggestions.
  credentialPassword,
}

/// The typing area inside an [AuraField] (text-input.md).
///
/// It has no box of its own: the Field draws the enclosure, the label, the help and the error,
/// and lights its border while this has focus. Name the kind of content with [contentType] and
/// the keyboard, capitals, autocorrect, autofill and the keys allowed follow. The row is at
/// least 48 tall; at its logical end it holds at most one of a [unit], the eye toggle of a
/// [secure] entry, or a clear button ([showClearButton]).
///
/// It reads the Field through [AuraFieldScope]: the Field's label is its spoken name and the
/// Field's required word its hint, and it greys and goes inert while the Field waits on an
/// earlier answer. It works without a Field too.
class AuraTextInput extends StatefulWidget {
  const AuraTextInput({
    super.key,
    required this.contentType,
    this.controller,
    this.focusNode,
    this.placeholder,
    this.unit,
    this.signed = false,
    this.fractionDigits,
    this.secure = false,
    this.showClearButton = false,
    this.maxLength,
    this.minLines = 1,
    this.maxLines = 1,
    this.onChanged,
    this.onSubmitted,
    this.onEditingComplete,
    this.enabled = true,
    this.autofocus = false,
    this.semanticLabel,
    this.semanticHint,
    this.scrollPadding,
    this.textInputAction,
    this.extraInputFormatters,
    this.revealSemanticLabel,
    this.hideSemanticLabel,
    this.obscureText,
    this.onObscureTextChanged,
    this.clearSemanticLabel,
  }) : assert(maxLines >= 1 && maxLines <= _maxLines, 'maxLines is 1 to 4.'),
       assert(minLines >= 1 && minLines <= maxLines, 'minLines must be between 1 and maxLines.'),
       assert(
         !(secure || contentType == AuraTextInputContentType.credentialPassword) || maxLines == 1,
         'Secure entry is one line.',
       ),
       assert(
         !(secure || contentType == AuraTextInputContentType.credentialPassword) ||
             (revealSemanticLabel != null && hideSemanticLabel != null),
         'Secure entry needs revealSemanticLabel and hideSemanticLabel.',
       ),
       assert(
         (unit != null ? 1 : 0) +
                 (secure || contentType == AuraTextInputContentType.credentialPassword ? 1 : 0) +
                 (showClearButton ? 1 : 0) <=
             1,
         'At most one trailing thing: a unit, the eye toggle or the clear button.',
       ),
       assert(!signed || contentType == AuraTextInputContentType.amount, 'signed is for amount only.'),
       assert(
         fractionDigits == null || (contentType == AuraTextInputContentType.amount && fractionDigits >= 0),
         'fractionDigits is for amount only, and at least 0.',
       ),
       assert(!showClearButton || clearSemanticLabel != null, 'The clear button needs clearSemanticLabel.');

  final AuraTextInputContentType contentType;

  /// The text state. Null: one of its own.
  final TextEditingController? controller;

  /// Null: one of its own.
  final FocusNode? focusNode;

  /// A format specimen (`0.0`, `(555) 555-0100`), shown while empty; never a label or an
  /// instruction. Not spoken.
  final String? placeholder;

  /// The word at the logical end, such as `HOURS`; drawn as written.
  final String? unit;

  /// Amount only: allows one `-` as the first character.
  final bool signed;

  /// Amount only: pads the value to this many decimals on commit.
  final int? fractionDigits;

  /// Hides the value and shows the eye toggle. `credentialPassword` is always secure.
  final bool secure;

  /// A clear button while focused and not empty.
  final bool showClearButton;

  /// A silent cap on the length: no counter is drawn.
  final int? maxLength;

  /// Lines reserved inside the typing area, even when the field is empty.
  final int minLines;

  /// 1 to 4. More than 1 grows with the text, then scrolls; put it in
  /// `AuraField(fixedHeight: false)`.
  final int maxLines;

  /// The text changed: on each edit, on clear (with `''`), and after a commit reshapes it.
  final ValueChanged<String>? onChanged;

  /// Submit, with the text as committed.
  final ValueChanged<String>? onSubmitted;

  /// The keyboard's done. Null: the input lets go of focus.
  final VoidCallback? onEditingComplete;

  /// False: not editable, not focusable, greyed. Pass the same to the Field.
  final bool enabled;

  final bool autofocus;

  /// The spoken name. Null: the Field's label.
  final String? semanticLabel;

  /// The spoken hint. Null: the Field's required word.
  final String? semanticHint;

  /// The room kept round the input when the keyboard scrolls it into view. Null: `s5` all round.
  final EdgeInsets? scrollPadding;

  final TextInputAction? textInputAction;

  /// The host's entry aids, run after the content type's own rule.
  final List<TextInputFormatter>? extraInputFormatters;

  /// The eye toggle's spoken name while the value is hidden. Never drawn.
  final String? revealSemanticLabel;

  /// The eye toggle's spoken name while the value shows. Never drawn.
  final String? hideSemanticLabel;

  /// Whether a secure value is hidden, when the host holds it. Null: the input holds it.
  final bool? obscureText;

  /// The eye toggle asked to hide (true) or show (false) the value.
  final ValueChanged<bool>? onObscureTextChanged;

  /// The clear button's spoken name.
  final String? clearSemanticLabel;

  bool get _secure => secure || contentType == AuraTextInputContentType.credentialPassword;

  @override
  State<AuraTextInput> createState() => _AuraTextInputState();
}

class _AuraTextInputState extends State<AuraTextInput> {
  TextEditingController? _ownController;
  FocusNode? _ownFocus;

  TextEditingController get _controller => widget.controller ?? (_ownController ??= TextEditingController());
  FocusNode get _focus => widget.focusNode ?? (_ownFocus ??= FocusNode(debugLabel: 'AuraTextInput'));

  bool _empty = true;
  bool _focusWithin = false;
  bool _hidden = true;

  bool get _obscured => widget.obscureText ?? _hidden;

  @override
  void initState() {
    super.initState();
    _controller.addListener(_onText);
    _focus.addListener(_onFocus);
    _empty = _controller.text.isEmpty;
    _formatAttachedLater();
  }

  @override
  void didUpdateWidget(AuraTextInput old) {
    super.didUpdateWidget(old);
    // A replaced controller or node of its own is let go after the frame: the text field inside
    // still holds it until it rebuilds.
    if (old.controller != widget.controller) {
      (old.controller ?? _ownController)?.removeListener(_onText);
      final TextEditingController? own = _ownController;
      if (widget.controller != null && own != null) {
        _ownController = null;
        WidgetsBinding.instance.addPostFrameCallback((Duration _) => own.dispose());
      }
      _controller.addListener(_onText);
      _empty = _controller.text.isEmpty;
    }
    if (old.focusNode != widget.focusNode) {
      (old.focusNode ?? _ownFocus)?.removeListener(_onFocus);
      final FocusNode? own = _ownFocus;
      if (widget.focusNode != null && own != null) {
        _ownFocus = null;
        WidgetsBinding.instance.addPostFrameCallback((Duration _) => own.dispose());
      }
      _focus.addListener(_onFocus);
    }
    if (old.controller != widget.controller || old.contentType != widget.contentType) {
      _formatAttachedLater();
    }
  }

  @override
  void dispose() {
    _controller.removeListener(_onText);
    _focus.removeListener(_onFocus);
    _ownController?.dispose();
    _ownFocus?.dispose();
    super.dispose();
  }

  // Four bare digits given to a duration show as `HH:MM`. After the frame: the host may listen
  // to its controller, and must not hear of a change while this is being built.
  void _formatAttachedLater() {
    if (widget.contentType != AuraTextInputContentType.duration) return;
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      if (!mounted || widget.contentType != AuraTextInputContentType.duration) return;
      final String text = _controller.text;
      final String shown = formatAttachedDuration(text);
      if (shown != text) _setText(shown);
    });
  }

  void _onText() {
    final bool empty = _controller.text.isEmpty;
    if (empty != _empty) setState(() => _empty = empty);
  }

  void _onFocus() {
    if (!_focus.hasFocus) _commit();
  }

  // Anything inside, the trailing buttons included: the field keeps a revealed value only while
  // focus stays within it.
  void _onFocusWithin(bool focused) {
    if (focused != _focusWithin) setState(() => _focusWithin = focused);
    if (!focused && widget._secure && !_obscured) _setObscured(true);
  }

  void _setObscured(bool hidden) {
    if (widget.obscureText == null) setState(() => _hidden = hidden);
    widget.onObscureTextChanged?.call(hidden);
  }

  void _setText(String text) {
    _controller.value = TextEditingValue(
      text: text,
      selection: TextSelection.collapsed(offset: text.length),
    );
  }

  /// Reshapes an amount or a duration at a commit point: focus loss, done, submit.
  void _commit() {
    if (!mounted) return;
    final String text = _controller.text;
    final String committed = switch (widget.contentType) {
      AuraTextInputContentType.amount => commitAmount(text, widget.fractionDigits),
      AuraTextInputContentType.duration => commitDuration(text),
      _ => text,
    };
    if (committed == text) return;
    _setText(committed);
    widget.onChanged?.call(committed);
  }

  void _onEditingComplete() {
    _commit();
    widget.onEditingComplete!();
  }

  void _onSubmitted(String _) {
    _commit();
    widget.onSubmitted?.call(_controller.text);
  }

  void _toggleObscured() {
    _setObscured(!_obscured);
    _focus.requestFocus();
  }

  void _clear() {
    _controller.clear();
    widget.onChanged?.call('');
    _focus.requestFocus();
  }

  List<TextInputFormatter> _formatters() {
    final TextInputFormatter? own = switch (widget.contentType) {
      AuraTextInputContentType.prose ||
      AuraTextInputContentType.name ||
      AuraTextInputContentType.credentialPassword => null,
      AuraTextInputContentType.email ||
      AuraTextInputContentType.credentialUsername => FilteringTextInputFormatter.deny(RegExp(r'\s')),
      AuraTextInputContentType.phone ||
      AuraTextInputContentType.oneTimeCode ||
      AuraTextInputContentType.identifier => FilteringTextInputFormatter.digitsOnly,
      AuraTextInputContentType.amount => AmountEntryFormatter(signed: widget.signed),
      AuraTextInputContentType.duration => const DurationEntryFormatter(),
    };
    return <TextInputFormatter>[
      ?own,
      ...?widget.extraInputFormatters,
      if (widget.maxLength != null) LengthLimitingTextInputFormatter(widget.maxLength),
    ];
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final AuraTextInput w = widget;
    final AuraFieldScope? field = AuraFieldScope.maybeOf(context);
    final bool live = w.enabled && !(field?.dependentPending ?? false);
    final bool multiline = w.maxLines > 1;
    final bool focused = _focusWithin || (AuraShownState.maybeOf(context)?.focused ?? false);
    final Color ink = live ? colors.ink.primary : colors.ink.quaternary;
    final Color quiet = live ? colors.ink.secondary : colors.ink.quaternary;
    final _Keys keys = _Keys.of(w.contentType, multiline: multiline, signed: w.signed);
    final TextStyle role = w.contentType == AuraTextInputContentType.prose
        ? aura.typography.body
        : aura.typography.fieldValue;

    final Widget editor = EditableText(
      controller: _controller,
      focusNode: _focus,
      readOnly: !live,
      autofocus: live && w.autofocus,
      obscureText: w._secure && _obscured,
      style: role(color: ink),
      cursorColor: colors.brand.primary,
      backgroundCursorColor: colors.ink.tertiary,
      selectionColor: colors.selection.container,
      keyboardAppearance: aura.brightness,
      minLines: w.minLines,
      maxLines: w.maxLines,
      keyboardType: keys.keyboard,
      textCapitalization: keys.capitals,
      autocorrect: keys.autocorrect,
      enableSuggestions: keys.suggestions,
      autofillHints: keys.autofill,
      textInputAction: w.textInputAction,
      inputFormatters: _formatters(),
      scrollPadding: w.scrollPadding ?? EdgeInsets.all(aura.spacing.s5),
      onChanged: w.onChanged,
      onEditingComplete: w.onEditingComplete == null ? null : _onEditingComplete,
      onSubmitted: _onSubmitted,
    );

    // The placeholder lies behind the typing area, where the first line of text would be.
    final Widget region = Stack(
      alignment: multiline ? AlignmentDirectional.topStart : AlignmentDirectional.centerStart,
      children: <Widget>[
        if (_empty && w.placeholder != null)
          ExcludeSemantics(
            child: IgnorePointer(
              child: AuraPart(
                id: 'placeholder',
                child: Text(
                  w.placeholder!,
                  style: aura.typography.fieldValue(color: quiet),
                  maxLines: w.maxLines,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ),
          ),
        Semantics(
          container: true,
          label: w.semanticLabel ?? field?.label,
          hint: w.semanticHint ?? field?.requiredLabel,
          enabled: live,
          child: AuraPart(
            id: 'editable-region',
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: aura.affordance.touchTarget),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: multiline ? MainAxisAlignment.start : MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[editor],
              ),
            ),
          ),
        ),
      ],
    );

    final Widget? trailing = w.unit != null
        ? _Unit(text: w.unit!, color: quiet)
        : w._secure
        ? AuraPart(
            id: 'eye-toggle',
            child: _TrailingButton(
              icon: _obscured ? AuraIconName.eye : AuraIconName.eyeOff,
              color: quiet,
              semanticLabel: _obscured ? w.revealSemanticLabel! : w.hideSemanticLabel!,
              toggled: !_obscured,
              onTap: live ? _toggleObscured : null,
            ),
          )
        : w.showClearButton && live && focused && !_empty
        ? AuraPart(
            id: 'clear-button',
            child: _TrailingButton(
              icon: AuraIconName.close,
              color: colors.ink.quaternary,
              semanticLabel: w.clearSemanticLabel!,
              onTap: _clear,
            ),
          )
        : null;

    final Widget row = ConstrainedBox(
      constraints: BoxConstraints(minHeight: aura.affordance.standardTapTarget),
      child: Row(
        crossAxisAlignment: multiline ? CrossAxisAlignment.start : CrossAxisAlignment.center,
        children: <Widget>[
          Expanded(child: region),
          if (w.unit != null) SizedBox(width: aura.spacing.s2),
          ?trailing,
        ],
      ),
    );

    return Focus(
      canRequestFocus: false,
      skipTraversal: true,
      includeSemantics: false,
      onFocusChange: _onFocusWithin,
      child: ExcludeFocus(
        excluding: !live,
        child: IgnorePointer(
          ignoring: !live,
          // A tap anywhere in the row focuses the typing area, and does not count as a tap
          // outside it.
          child: TextFieldTapRegion(
            child: MouseRegion(
              cursor: SystemMouseCursors.text,
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                excludeFromSemantics: true,
                onTap: _focus.requestFocus,
                child: row,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// What the content type sets on the keyboard (text-input.md, Variants: the table).
class _Keys {
  const _Keys({
    required this.keyboard,
    required this.capitals,
    required this.autocorrect,
    required this.suggestions,
    required this.autofill,
  });

  factory _Keys.of(AuraTextInputContentType type, {required bool multiline, required bool signed}) {
    const TextInputType numbers = TextInputType.number;
    final (TextInputType keyboard, List<String>? autofill) = switch (type) {
      AuraTextInputContentType.prose => (multiline ? TextInputType.multiline : TextInputType.text, null),
      AuraTextInputContentType.name => (TextInputType.name, const <String>[AutofillHints.name]),
      AuraTextInputContentType.email => (TextInputType.emailAddress, const <String>[AutofillHints.email]),
      AuraTextInputContentType.phone => (TextInputType.phone, const <String>[AutofillHints.telephoneNumber]),
      AuraTextInputContentType.oneTimeCode => (numbers, const <String>[AutofillHints.oneTimeCode]),
      AuraTextInputContentType.amount => (
        TextInputType.numberWithOptions(decimal: true, signed: signed),
        null,
      ),
      AuraTextInputContentType.duration => (TextInputType.datetime, null),
      AuraTextInputContentType.identifier => (numbers, null),
      AuraTextInputContentType.credentialUsername => (
        TextInputType.text,
        const <String>[AutofillHints.username],
      ),
      AuraTextInputContentType.credentialPassword => (
        TextInputType.visiblePassword,
        const <String>[AutofillHints.password],
      ),
    };
    return _Keys(
      keyboard: keyboard,
      capitals: switch (type) {
        AuraTextInputContentType.prose => TextCapitalization.sentences,
        AuraTextInputContentType.name => TextCapitalization.words,
        _ => TextCapitalization.none,
      },
      autocorrect: type == AuraTextInputContentType.prose,
      suggestions:
          type != AuraTextInputContentType.credentialUsername &&
          type != AuraTextInputContentType.credentialPassword,
      autofill: autofill,
    );
  }

  final TextInputType keyboard;
  final TextCapitalization capitals;
  final bool autocorrect;
  final bool suggestions;
  final List<String>? autofill;
}

/// The unit word at the logical end: `metadata`, digits tabular, read as a node of its own
/// (text-input.md, Sizes / Dimensions: Unit type).
class _Unit extends StatelessWidget {
  const _Unit({required this.text, required this.color});

  final String text;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return AuraPart(
      id: 'unit',
      child: Semantics(
        container: true,
        child: Text.rich(
          aura.typography.tabularSpan(text, aura.typography.metadata(color: color)),
          maxLines: 1,
          softWrap: false,
        ),
      ),
    );
  }
}

/// The eye toggle or the clear button: a 20 glyph at the logical end of a 48 x 48 tap area,
/// compressing when pressed, with a ring for keyboard focus (text-input.md, Sizes / Dimensions;
/// Layout & behaviour).
class _TrailingButton extends StatelessWidget {
  const _TrailingButton({
    required this.icon,
    required this.color,
    required this.semanticLabel,
    required this.onTap,
    this.toggled,
  });

  final AuraIconName icon;
  final Color color;
  final String semanticLabel;

  /// Null: unavailable, announced as a disabled button.
  final VoidCallback? onTap;

  /// The eye toggle's state: true while the value shows. Null for the clear button.
  final bool? toggled;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final BorderRadius round = BorderRadius.circular(aura.radii.pill);
    // A focus the gallery holds belongs to the Field, not to this button inside it.
    return AuraShownState(
      child: AuraPressable(
        onTap: onTap,
        disabled: onTap == null,
        treatment: AuraPressTreatment.compress,
        borderRadius: round,
        contentColor: color,
        minTapTargetAlignment: AlignmentDirectional.centerEnd,
        semanticLabel: semanticLabel,
        child: Semantics(
          toggled: toggled,
          child: AuraIcon(name: icon, size: aura.spacing.s5, color: color),
        ),
      ),
    );
  }
}
