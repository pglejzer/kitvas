import { Avatar, Button, Text } from '@kit';

type Member = { id: string; name: string; role: string };

type Props = { member: Member; dense: boolean; onPick: (id: string) => void };

export function RosterRow({ member, dense, onPick }: Props) {
  const label = `${member.name}, ${member.role}`;
  return (
    <li className="roster__row">
      <Avatar name={label} size={dense ? 'sm' : 'md'} />
      <Text as="span">{member.role}</Text>
      <Button variant="plain" onClick={() => onPick(member.id)}>
        Pick
      </Button>
    </li>
  );
}
