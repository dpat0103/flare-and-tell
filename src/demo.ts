import type { Journal } from './records'

const savedAt = '2026-11-16T12:00:00.000Z'

export const demoJournal: Journal = {
  products: [{ id: 'demo-cream', name: 'Meadow Hand Cream' }],
  events: [
    {
      id: 'demo-start', category: 'product', productId: 'demo-cream', action: 'started',
      observedDate: { precision: 'month', value: '2026-10' }, whereUsed: 'Hands', savedAt,
    },
    {
      id: 'demo-routine', category: 'environment', title: 'Changed gloves at work', recurrence: 'recurring',
      observedDate: { precision: 'day', value: '2026-11-04' }, notes: 'Used the new gloves during weekday shifts.', savedAt,
    },
    {
      id: 'demo-skin', category: 'skin', title: 'Noticed dry, itchy patches', bodyArea: 'Hands',
      sleepImpact: 'Woke up once during the night.', observedDate: { precision: 'day', value: '2026-11-13' }, savedAt,
    },
    {
      id: 'demo-stop', category: 'product', productId: 'demo-cream', action: 'stopped',
      observedDate: { precision: 'unknown' }, savedAt,
    },
  ],
  questions: [
    { id: 'demo-question', text: 'Which changes should I keep recording before my next visit?', editedAt: savedAt },
  ],
}
