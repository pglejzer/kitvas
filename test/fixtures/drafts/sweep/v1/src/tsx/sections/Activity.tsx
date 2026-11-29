import { Badge, Button, Heading, Text } from '@kit';

type Props = { state: string };

const ENTRIES = [
  { id: 'paid-2041', time: '09:12', text: 'Harbor Books paid INV-2041' },
  { id: 'sent-2043', time: '08:40', text: 'INV-2043 went to Ortega Farms' },
  { id: 'late-2039', time: 'Yesterday', text: 'INV-2039 is 14 days late' },
];

export function Activity({ state }: Props) {
  return (
    <section className="activity" aria-labelledby="activity-title">
      <div className="activity__head">
        <Heading level={2} id="activity-title">
          Activity
        </Heading>
        <Badge tone="good">Live</Badge>
      </div>
      <Text tone="muted">
        {state === 'loading' ? 'Loading the latest events' : 'Updated 5 minutes ago'}
      </Text>
      <ol className="activity__list">
        {ENTRIES.map((entry) => (
          <li key={entry.id} className="activity__item">
            <Text as="span" mono>
              {entry.time}
            </Text>
            <Text as="span">{entry.text}</Text>
          </li>
        ))}
      </ol>
      <Button variant="plain">Show all activity</Button>
    </section>
  );
}
