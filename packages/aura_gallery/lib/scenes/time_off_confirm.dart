import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';

/// The Time off feature's request at its last step: every step answered, the request read back
/// in a card under the open step, and the foot's two ways on, another request or sending this one.
/// A still of where the scene `time-off-request` ends up. The day and the leave are the persona's.
final Scene scene = Scene(
  id: 'time-off-confirm',
  name: 'Time off, confirm',
  slots: const <SceneSlotInfo>[
    (id: 'page', component: 'full-screen-modal'),
    (id: 'steps', component: 'step-indicator'),
    (id: 'summary', component: 'card'),
    (id: 'fact', component: 'definition-row'),
    (id: 'footer', component: 'page-footer'),
    (id: 'another', component: 'button'),
    (id: 'submit', component: 'button'),
  ],
  builder: (BuildContext context) => const _Confirm(),
);

void _none() {}

class _Confirm extends StatelessWidget {
  const _Confirm();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return SceneSlot(
      id: 'page',
      child: AuraFullScreenModal(
        title: 'Request time off',
        subtitle: 'Confirm',
        closeSemanticLabel: 'Close',
        onClose: _none,
        body: <Widget>[
          SceneSlot(
            id: 'steps',
            child: AuraStepIndicator(
              layout: AuraStepLayout.list,
              semanticLabel: 'Request steps',
              announce: false,
              currentIndex: 4,
              steps: <AuraStep>[
                AuraStep(label: 'Dates', status: Persona.dated(Persona.away)),
                const AuraStep(label: 'Request type', status: Persona.awayKind),
                const AuraStep(label: 'Duration', status: 'Full day'),
                const AuraStep(label: 'Comment', status: 'Skipped'),
                // The request is read back under the open step (decision `request-step-form`).
                const AuraStep(
                  label: 'Confirm your request',
                  status: 'Read it through before you submit.',
                  body: SceneSlot(id: 'summary', child: _Summary()),
                ),
              ],
            ),
          ),
        ],
        footer: SceneSlot(
          id: 'footer',
          child: AuraPageFooter(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: aura.spacing.s3,
              children: const <Widget>[
                SceneSlot(
                  id: 'another',
                  child: AuraButton(
                    label: 'Add another request',
                    variant: AuraButtonVariant.ghost,
                    full: true,
                    onPressed: _none,
                  ),
                ),
                SceneSlot(
                  id: 'submit',
                  child: AuraButton(label: 'Submit request', full: true, onPressed: _none),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The request read back: one fact a row.
class _Summary extends StatelessWidget {
  const _Summary();

  @override
  Widget build(BuildContext context) => AuraCard(
    semanticLabel: 'Your request',
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        SceneSlot(
          id: 'fact',
          child: AuraDefinitionRow(term: 'Start date', value: Persona.dated(Persona.away), contained: true),
        ),
        AuraDefinitionRow(term: 'End date', value: Persona.dated(Persona.away), contained: true),
        const AuraDefinitionRow(term: 'Request type', value: Persona.awayKind, contained: true),
        const AuraDefinitionRow(term: 'Duration', value: 'Full day', contained: true, last: true),
      ],
    ),
  );
}
