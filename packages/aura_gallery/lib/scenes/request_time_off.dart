import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// A task page that has slid up over the app: someone asks for time off. It covers the app, so
/// there is no navigation bar. The page's own header closes it, the form scrolls, and the
/// footer holds the one button that sends the request.
final Scene scene = Scene(
  id: 'request-time-off',
  name: 'Request time off',
  slots: const <SceneSlotInfo>[
    (id: 'page', component: 'full-screen-modal'),
    (id: 'kind', component: 'select-field'),
    (id: 'dates-field', component: 'field'),
    (id: 'full-day', component: 'binary-choice'),
    (id: 'balance', component: 'inline-alert'),
    (id: 'note', component: 'text-input'),
    (id: 'footer', component: 'page-footer'),
    (id: 'send', component: 'button'),
  ],
  builder: (BuildContext context) => const _RequestTimeOff(),
);

void _none() {}

void _answer(bool? _) {}

class _RequestTimeOff extends StatefulWidget {
  const _RequestTimeOff();

  @override
  State<_RequestTimeOff> createState() => _RequestTimeOffState();
}

class _RequestTimeOffState extends State<_RequestTimeOff> {
  final TextEditingController _dates = TextEditingController(text: 'Dec 22 to Dec 24');
  final TextEditingController _note = TextEditingController(text: 'Visiting family over the holiday.');

  @override
  void dispose() {
    _dates.dispose();
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SceneSlot(
    id: 'page',
    child: AuraFullScreenModal(
      title: 'Request time off',
      closeSemanticLabel: 'Close',
      onClose: _none,
      body: <Widget>[
        // The form has required fields, so it starts by saying what the asterisk means; one more
        // block, `grouped` above the first field.
        Padding(
          padding: EdgeInsetsDirectional.only(bottom: context.aura.spacing.grouped),
          child: const AuraRequiredLegend(label: 'Required'),
        ),
        // One field is `grouped` from the next, whatever stands in the slot: a field has no air of
        // its own under its message line.
        Padding(
          padding: EdgeInsetsDirectional.only(bottom: context.aura.spacing.grouped),
          child: SceneSlot(
            id: 'kind',
            child: AuraField(
              label: 'Kind of leave',
              requiredLabel: 'Required',
              child: AuraSelectField<String>(
                placeholder: 'Choose a kind',
                selectedOption: const AuraSelectOption<String>(value: 'vacation', label: 'Vacation'),
                onPressed: _none,
              ),
            ),
          ),
        ),
        SceneSlot(
          id: 'dates-field',
          child: AuraField(
            label: 'Dates',
            requiredLabel: 'Required',
            helpText: 'First and last day away.',
            child: AuraTextInput(
              contentType: AuraTextInputContentType.prose,
              controller: _dates,
              onChanged: _changed,
            ),
          ),
        ),
        const SceneSlot(
          id: 'full-day',
          child: AuraBinaryChoice<bool>(
            question: 'A full day?',
            firstOption: AuraBinaryChoiceOption<bool>(value: true, label: 'Yes'),
            secondOption: AuraBinaryChoiceOption<bool>(value: false, label: 'No'),
            selectedValue: true,
            onChanged: _answer,
          ),
        ).fullBleed(),
        Padding(
          padding: EdgeInsets.symmetric(vertical: context.aura.spacing.s3),
          child: const SceneSlot(
            id: 'balance',
            child: AuraInlineAlert(
              message: 'This leaves you 5 vacation days.',
              actionLabel: 'See balances',
              onAction: _none,
            ),
          ),
        ),
        SceneSlot(
          id: 'note',
          child: AuraField(
            label: 'Note for your manager',
            fixedHeight: false,
            child: AuraTextInput(
              contentType: AuraTextInputContentType.prose,
              controller: _note,
              maxLines: 4,
              onChanged: _changed,
            ),
          ),
        ),
      ],
      footer: const SceneSlot(
        id: 'footer',
        child: AuraPageFooter(
          child: SceneSlot(
            id: 'send',
            child: AuraButton(label: 'Send request', full: true, onPressed: _none),
          ),
        ),
      ),
    ),
  );

  void _changed(String _) {}
}
