import { Avatar, Button, Island, Text } from '@kit';

const TEAMS = [
  { name: 'Billing', people: ['Ana Ruiz', 'Tom Hale'] },
  { name: 'Support', people: ['Lea Park'] },
];

const STEPS = ['Draft the invoice', 'Send it to the customer', 'Mark it paid'];

export function Team() {
  return (
    <section className="team">
      <Island title="Who handles billing" actions={<Button variant="outline">Invite</Button>}>
        <ul className="team__groups">
          {TEAMS.map((team) => (
            <li key={team.name} className="team__group">
              <Text weight="medium">{team.name}</Text>
              <ul className="team__people">
                {team.people.map((person) => (
                  <li key={person} className="team__person">
                    <Avatar name={person} />
                    <Text as="span">{person}</Text>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <Text tone="muted">How an invoice gets out</Text>

        <ol className="team__steps">
          {Array.from(STEPS, (step, index) => (
            <li key={step}>
              <Text as="span">{`${index + 1}. ${step}`}</Text>
            </li>
          ))}
        </ol>
      </Island>
    </section>
  );
}
