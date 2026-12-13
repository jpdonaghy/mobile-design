import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The Time off feature's request, taken as steps down a page that covers the app: the dates and
/// the kind of leave are answered, the third step asks how much of each day, and two are to
/// come. A list of steps cannot hold a form between two of its steps, so the open step's
/// answers stand under the list, and Continue at the foot takes the one chosen.
final Scene scene = Scene(
  id: 'time-off-request',
  name: 'Time off, a request',
  slots: const <SceneSlotInfo>[
    (id: 'page', component: 'full-screen-modal'),
    (id: 'steps', component: 'step-indicator'),
    (id: 'duration', component: 'field'),
    (id: 'choices', component: 'choice-group'),
    (id: 'footer', component: 'page-footer'),
    (id: 'continue', component: 'button'),
  ],
  builder: (BuildContext context) => const _Request(),
);

void _none() {}

void _chose(String? _) {}

class _Request extends StatelessWidget {
  const _Request();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return SceneSlot(
      id: 'page',
      child: AuraFullScreenModal(
        title: 'Request time off',
        subtitle: 'Duration',
        closeSemanticLabel: 'Close',
        onClose: _none,
        body: <Widget>[
          const SceneSlot(
            id: 'steps',
            child: AuraStepIndicator(
              layout: AuraStepLayout.list,
              semanticLabel: 'Request steps',
              announce: false,
              currentIndex: 2,
              steps: <AuraStep>[
                AuraStep(label: 'Dates', status: 'Dec 21, 2026'),
                AuraStep(label: 'Request type', status: 'Vacation'),
                AuraStep(label: 'How much of each day?', status: 'Choose how it applies to each day.'),
                AuraStep(label: 'Comment'),
                AuraStep(label: 'Confirm'),
              ],
            ),
          ),
          // The open step's answers. The list cannot hold them under their step, so they follow it.
          SizedBox(height: aura.spacing.grouped),
          SceneSlot(
            id: 'duration',
            child: AuraField(
              label: 'Duration',
              requiredLabel: 'Required',
              fixedHeight: false,
              child: SceneSlot(
                id: 'choices',
                child: AuraChoiceGroup<String>(
                  options: const <AuraSelectionOption<String>>[
                    AuraSelectionOption<String>(value: 'full', label: 'Full day'),
                    AuraSelectionOption<String>(value: 'half', label: 'Half day'),
                    AuraSelectionOption<String>(value: 'hours', label: 'Hours'),
                  ],
                  value: 'full',
                  onChanged: _chose,
                  contained: true,
                ),
              ),
            ),
          ),
        ],
        footer: const SceneSlot(
          id: 'footer',
          child: AuraPageFooter(
            child: SceneSlot(
              id: 'continue',
              child: AuraButton(label: 'Continue', full: true, onPressed: _none),
            ),
          ),
        ),
      ),
    );
  }
}
