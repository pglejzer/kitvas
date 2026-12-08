import { Heading } from '@kit';
import { RosterRow } from './roster/RosterRow.tsx';

const MEMBERS = [
  { id: 'm-1', name: 'Ines Varga', role: 'Owner' },
  { id: 'm-2', name: 'Otto Brandt', role: 'Reviewer' },
  { id: 'm-3', name: 'Mira Holm', role: 'Clerk' },
];

export function Roster() {
  return (
    <section className="roster" aria-labelledby="roster-title">
      <Heading level={2} id="roster-title">
        Who signs off
      </Heading>
      <ul className="roster__list">
        {MEMBERS.map((member) => (
          <RosterRow key={member.id} member={member} dense={false} onPick={() => undefined} />
        ))}
      </ul>
    </section>
  );
}
