import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// A task with steps, on a page that has slid up over the app: someone sets up how they are paid,
/// and is on the third step of five, the bank account. The step indicator stands at the head of
/// the step, the step's fields scroll under it, and the footer holds Back and Next.
final Scene scene = Scene(
  id: 'set-up-pay',
  name: 'Set up pay',
  slots: const <SceneSlotInfo>[
    (id: 'page', component: 'full-screen-modal'),
    (id: 'steps', component: 'step-indicator'),
    (id: 'footer', component: 'page-footer'),
    (id: 'next', component: 'button'),
  ],
  builder: (BuildContext context) => const _SetUpPay(),
);

void _none() {}

class _SetUpPay extends StatefulWidget {
  const _SetUpPay();

  @override
  State<_SetUpPay> createState() => _SetUpPayState();
}

class _SetUpPayState extends State<_SetUpPay> {
  final TextEditingController _name = TextEditingController(text: 'Dana Ortiz');
  final TextEditingController _routing = TextEditingController();
  final TextEditingController _account = TextEditingController();

  @override
  void dispose() {
    _name.dispose();
    _routing.dispose();
    _account.dispose();
    super.dispose();
  }

  void _changed(String _) {}

  @override
  Widget build(BuildContext context) {
    final AuraSpacing spacing = context.aura.spacing;
    return SceneSlot(
      id: 'page',
      child: AuraFullScreenModal(
        title: 'Set up pay',
        closeSemanticLabel: 'Close',
        onClose: _none,
        body: <Widget>[
          // The step's head: where this is in the task. The room under it is the page's, so
          // whatever stands in the slot keeps it.
          Padding(
            padding: EdgeInsetsDirectional.only(bottom: spacing.s6),
            child: const SceneSlot(
              id: 'steps',
              child: AuraStepIndicator(
                semanticLabel: 'Set-up steps',
                currentIndex: 2,
                steps: <AuraStep>[
                  AuraStep(label: 'Details'),
                  AuraStep(label: 'Tax'),
                  AuraStep(label: 'Bank'),
                  AuraStep(label: 'Documents'),
                  AuraStep(label: 'Review'),
                ],
              ),
            ),
          ),
          Padding(
            padding: EdgeInsetsDirectional.only(bottom: spacing.grouped),
            child: AuraField(
              label: 'Name on the account',
              child: AuraTextInput(
                contentType: AuraTextInputContentType.name,
                controller: _name,
                onChanged: _changed,
              ),
            ),
          ),
          Padding(
            padding: EdgeInsetsDirectional.only(bottom: spacing.grouped),
            child: AuraField(
              label: 'Routing number',
              helpText: 'Nine digits.',
              child: AuraTextInput(
                contentType: AuraTextInputContentType.identifier,
                controller: _routing,
                onChanged: _changed,
              ),
            ),
          ),
          AuraField(
            label: 'Account number',
            child: AuraTextInput(
              contentType: AuraTextInputContentType.identifier,
              controller: _account,
              onChanged: _changed,
            ),
          ),
        ],
        footer: SceneSlot(
          id: 'footer',
          child: AuraPageFooter(
            child: Row(
              children: <Widget>[
                const Expanded(
                  child: AuraButton(label: 'Back', variant: AuraButtonVariant.ghost, full: true, onPressed: _none),
                ),
                SizedBox(width: spacing.s3),
                const Expanded(
                  child: SceneSlot(
                    id: 'next',
                    child: AuraButton(label: 'Next', full: true, onPressed: _none),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
