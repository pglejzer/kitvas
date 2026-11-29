import { Heading, Link, Text } from '@kit';

const INVOICES = [
  { id: 'INV-2041', customer: 'Harbor Books', total: '$1,240', status: 'Paid' },
  { id: 'INV-2042', customer: 'Lindqvist Studio', total: '$860', status: 'Due' },
  { id: 'INV-2043', customer: 'Ortega Farms', total: '$3,115', status: 'Overdue' },
];

export function Invoices() {
  return (
    <section className="invoices" aria-labelledby="invoices-title">
      <Heading level={2} id="invoices-title">
        Latest invoices
      </Heading>
      <table className="invoices__table">
        <thead>
          <tr>
            <th scope="col">Invoice</th>
            <th scope="col">Customer</th>
            <th scope="col">Total</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {INVOICES.map((invoice) => (
            <tr key={invoice.id}>
              <td>{invoice.id}</td>
              <td>{invoice.customer}</td>
              <td>{invoice.total}</td>
              <td>
                <span className="invoices__status">{invoice.status}</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <Text tone="muted">
        Totals include tax. <Link href="/invoices">See all invoices</Link>
      </Text>
    </section>
  );
}
