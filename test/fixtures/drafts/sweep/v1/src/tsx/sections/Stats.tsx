import { Badge, Card, Grid, Text } from '@kit';

type Tone = 'good' | 'review' | 'fix';

type Stat = {
  id: string;
  label: string;
  value: string;
  tone: Tone;
  trend: string;
  points: string;
};

const STATS: Stat[] = [
  {
    id: 'paid',
    label: 'Paid this month',
    value: '$48,210',
    tone: 'good',
    trend: '12% more',
    points: '0,18 16,12 32,14 48,6 64,4',
  },
  {
    id: 'due',
    label: 'Due in 30 days',
    value: '$12,940',
    tone: 'review',
    trend: '3% less',
    points: '0,8 16,10 32,6 48,12 64,10',
  },
  {
    id: 'overdue',
    label: 'Overdue',
    value: '$3,115',
    tone: 'fix',
    trend: '2 invoices',
    points: '0,20 16,16 32,18 48,10 64,12',
  },
];

function Trend({ tone, label }: { tone: Tone; label: string }) {
  return (
    <div className="stats__trend">
      <Badge tone={tone}>{label}</Badge>
      <span className="stats__sr">compared with last month</span>
    </div>
  );
}

function Spark({ points }: { points: string }) {
  return (
    <svg className="stats__spark" viewBox="0 0 64 24" aria-hidden="true">
      <polygon className="stats__area" points={`0,24 ${points} 64,24`} />
      <polyline className="stats__line" points={points} />
    </svg>
  );
}

export function Stats() {
  return (
    <section className="stats" aria-label="This month">
      <Grid columns={3} gap="16">
        {STATS.map((stat) => (
          <Card key={stat.id} className="stats__card">
            <Text tone="muted">{stat.label}</Text>
            <Text size="2xl" weight="bold">
              {stat.value}
            </Text>
            <Trend tone={stat.tone} label={stat.trend} />
            <Spark points={stat.points} />
          </Card>
        ))}
      </Grid>
    </section>
  );
}
