// A fictional exercise. Everything here can be authored with the same
// palette, inspector and Data dialog as a blank document.
import { layer as part, type Layer, type Value } from './catalog.ts';
import type { Design } from './model.ts';

function step(
  id: string,
  label: string,
  ask: string,
  body: Layer[],
  action: string,
  options: { first?: boolean; submit?: boolean; help?: string; showIf?: string; equals?: string } = {},
) {
  const { first, submit, ...props } = options;
  return part('step', id, { label, ask, ...props }, [
    ...body,
    part('page-footer', id + '-foot', { direction: 'row', gap: 'close' }, [
      // Keep the primary action in the first slot of a new step's footer.
      part('button', id + '-next', {
        label: action,
        action: submit ? 'submit' : 'next',
        icon: submit ? 'check' : 'arrow',
        guard: true,
      }),
      ...(!first
        ? [part('button', id + '-back', { label: 'Back', action: 'back', variant: 'ghost', full: false })]
        : []),
    ]),
  ]);
}
const field = (id: string, label: string, props: Record<string, Value>) =>
  part('question', id, { label, ...props });
const fact = (id: string, label: string, answer: string, value: string) =>
  part('definition-row', id, { label, port: label, answer, value });
const form = (id: string, label: string, toast: string, steps: Layer[]) =>
  part('modal', id, { label, toast }, [part('steps', id + '-steps', { label: label + ' steps' }, steps)]);

export function payExample(): Design {
  const deposit = form('deposit', 'Direct deposit', 'Deposit updated in Preview', [
    step(
      'account',
      'Account',
      'Where should we send your pay?',
      [
        field('bank', 'Sample account', {
          kind: 'select',
          source: 'accounts',
          option: 'name',
          prompt: 'Choose a demo account',
        }),
        field('type', 'Account type', { options: 'Checking | Savings', initial: 'Checking' }),
      ],
      'Continue',
      { first: true, help: 'Use one of the fictional accounts below.' },
    ),
    step(
      'allocation',
      'Allocation',
      'How much goes here?',
      [
        field('split-pay', 'Deposit', { options: 'All | Percent', initial: 'All' }),
        field('share', 'Share of pay', {
          kind: 'number',
          format: 'percent',
          minimum: '1',
          maximum: '99',
          prompt: '1 to 99',
          showIf: 'split-pay',
          equals: 'Percent',
          help: 'The rest goes to your current account.',
        }),
      ],
      'Review',
    ),
    step(
      'deposit-review',
      'Review',
      'Check your deposit',
      [
        part('card', 'receipt', { label: 'Payment summary', gap: 'none', reusable: true }, [
          fact('account-fact', 'Account', 'bank', 'Choose an account'),
          fact('type-fact', 'Type', 'type', '—'),
          fact('share-fact', 'Allocation', 'share', 'Full paycheck'),
        ]),
      ],
      'Apply',
      { submit: true, help: 'Changes last until you leave Preview.' },
    ),
  ]);
  const taxSummary = (id: string, summary = false) =>
    part(
      'instance',
      id,
      {
        label: 'Withholding summary',
        template: 'receipt',
        ...(summary ? { showIf: 'filing', elevation: 'flat' } : {}),
      },
      [
        part('argument', id + '-status', {
          input: 'account-fact',
          label: 'Filing status',
          answer: 'filing',
          value: 'Choose a status',
        }),
        part('argument', id + '-adjust', { input: 'type-fact', label: 'Extra withholding', answer: 'adjust' }),
        part('argument', id + '-extra', {
          input: 'share-fact',
          label: 'Per paycheck',
          answer: 'extra',
          value: '$0.00',
        }),
      ],
    );
  const withholding = form('withholding', 'Federal withholding', 'Withholding updated in Preview', [
    step(
      'status',
      'Filing status',
      'Choose a filing status',
      [
        field('filing', 'Sample filing status', {
          kind: 'select',
          source: 'statuses',
          option: 'status-label',
          prompt: 'Choose a status',
        }),
      ],
      'Continue',
      { first: true, help: 'A practice scenario only. This is not a tax form.' },
    ),
    step(
      'adjustments',
      'Adjustments',
      'Withhold an extra amount?',
      [field('adjust', 'Extra withholding', { initial: 'No' })],
      'Continue',
    ),
    step(
      'amount',
      'Amount',
      'How much each payday?',
      [
        field('extra', 'Extra amount in dollars', {
          kind: 'number',
          format: 'usd',
          minimum: '0.01',
          prompt: '0.00',
          help: 'Use a sample amount, such as 25.00.',
        }),
      ],
      'Review',
      { showIf: 'adjust', equals: 'Yes' },
    ),
    step('tax-review', 'Review', 'Check your withholding', [taxSummary('tax-facts')], 'Apply', {
      submit: true,
      help: 'Nothing will be filed or sent.',
    }),
  ]);
  const home = part('board', 'main', { label: 'Pay' }, [
    part('top-nav', 'pay-title', { label: 'Pay', filter: false, showTools: false }),
    part('section-header', 'pay-heading', { label: 'Pay preferences' }),
    part('action-row', 'deposit-link', {
      label: 'Direct deposit',
      sub: 'Choose an account and split your pay.',
      cta: 'Set up',
      art: 'chart',
      variant: 'card',
      target: 'deposit',
    }),
    part('instance', 'account-result', {
      label: 'Deposit summary',
      template: 'receipt',
      showIf: 'bank',
      elevation: 'flat',
    }),
    part('action-row', 'withholding-link', {
      label: 'Federal withholding',
      sub: 'Review your filing status and extra amount.',
      cta: 'Edit',
      art: 'calendar',
      variant: 'card',
      target: 'withholding',
    }),
    taxSummary('tax-result', true),
    part('text', 'pay-note', {
      label: 'Sample data only. Changes stay in Preview and never reach payroll.',
      style: 'small',
      muted: true,
    }),
    part('nav-pill', 'pay-navigation', { active: 'pay' }),
  ]);
  return {
    layers: [home, deposit, withholding],
    selected: 'main',
    tables: [
      {
        id: 'accounts',
        name: 'Sample accounts',
        fields: [{ id: 'name', name: 'Account', type: 'text' }],
        rows: ['Fern Bank •• 0428', 'Harbor CU •• 3916', 'North Bank •• 8570'].map((name) => ({ name })),
      },
      {
        id: 'statuses',
        name: 'Filing statuses',
        fields: [{ id: 'status-label', name: 'Status', type: 'text' }],
        rows: [
          'Single or married filing separately',
          'Married filing jointly or qualifying surviving spouse',
          'Head of household',
        ].map((status) => ({ 'status-label': status })),
      },
    ],
  };
}
