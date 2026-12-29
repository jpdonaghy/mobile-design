export interface Lesson {
  id: string;
  section: string;
  title: string;
  summary: string;
  duration: number;
  steps: { time: number; text: string }[];
  sample?: { name: string; fields: { name: string; type: string }[]; rows: string[][] };
}

export const courses = {
  'build-schedule': {
    name: 'Build Schedule',
    media: 'schedule',
    scope: 'iPhone and Duo',
    editor: 'Open Schedule in Playground',
    query: '?example=schedule',
    help: 'Choose Start empty once in a fresh Playground tab. Keep it open between lessons. Reloading resets your design.',
  },
  'design-feature': {
    name: 'Design a feature',
    media: 'feature',
    scope: 'Local workspace',
    editor: 'Open Playground',
    query: '?workspace=local',
    help: 'Watch anywhere. To follow along, start your local workspace and unlock it as an author. Lessons 1–9 build Expense claims. Later lessons use separate practice designs.',
  },
};
