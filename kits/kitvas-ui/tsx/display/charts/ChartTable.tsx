/** The values of a chart for assistive technology: a table nobody sees. */
export function ChartTable({
  label,
  rows,
}: {
  label: string;
  rows: { label: string; value: string }[];
}) {
  return (
    <div className="kit-visually-hidden">
      <table>
        <caption>{label}</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
