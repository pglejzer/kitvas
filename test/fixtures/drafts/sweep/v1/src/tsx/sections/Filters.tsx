import { Stack, Heading, SegmentedControl, Text, Button, Badge } from '@kit';
import { useState } from 'react';
import type { SetShared, Shared } from '../shared.ts';

type Props = { state: string; shared: Shared; setShared: SetShared };

const RANGES = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
];

export function Filters({ shared, setShared }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <section className="filters" aria-label="Filters">
      <Heading level={1}>Billing</Heading>
      <SegmentedControl
        label="Period"
        options={RANGES}
        value={shared.range}
        onChange={(value: string) => setShared({ range: value })}
      />
      <Stack direction="row" gap="8" align="center">
        {open && <Text tone="muted">Paid and overdue invoices only</Text>}
        <Button variant="outline" onClick={() => setOpen(!open)}>
          {open ? 'Hide filters' : 'More filters'}
        </Button>
        {open ? <Badge tone="review">2 filters</Badge> : <Badge>No filters</Badge>}
      </Stack>
    </section>
  );
}
