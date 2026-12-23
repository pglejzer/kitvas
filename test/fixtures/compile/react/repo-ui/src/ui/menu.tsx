import { Button } from './button';

export { Button };

export function Menu({ items }: { items: string[] }) {
  return (
    <ul>
      {items.map((item) => (
        <li key={item}>
          <Button label={item} />
        </li>
      ))}
    </ul>
  );
}
