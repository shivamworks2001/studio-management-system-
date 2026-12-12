import { money } from "@/lib/format";
export function ReportTables({
  data,
}: {
  data: {
    packageCounts: Record<string, number>;
    profitability: {
      name: string;
      revenue: number;
      expenses: number;
      profit: number;
    }[];
    utilization: { name: string; hours: number }[];
    leads: { status: string; _count: number }[];
    cancelled: number;
    completed: number;
  };
}) {
  return (
    <>
      <div className="panel">
        <div className="panel-heading">
          <div>
            <h3>Project profitability</h3>
            <p>
              Collected payments less recorded project expenses. Cash basis,
              including tax.
            </p>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Project</th>
                <th>Received</th>
                <th>Expenses</th>
                <th>Cash surplus</th>
              </tr>
            </thead>
            <tbody>
              {data.profitability.map((p) => (
                <tr key={p.name}>
                  <td>{p.name}</td>
                  <td>{money(p.revenue)}</td>
                  <td>{money(p.expenses)}</td>
                  <td>{money(p.profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="dashboard-grid" style={{ marginTop: 24 }}>
        <div className="panel">
          <div className="panel-heading">
            <h3>Popular packages</h3>
          </div>
          <table>
            <thead>
              <tr>
                <th>Package</th>
                <th>Bookings</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(data.packageCounts)
                .sort((a, b) => b[1] - a[1])
                .map(([name, n]) => (
                  <tr key={name}>
                    <td>{name}</td>
                    <td>{n}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h3>Equipment usage · last 30 days</h3>
          </div>
          <table>
            <thead>
              <tr>
                <th>Equipment</th>
                <th>Allocated hours</th>
              </tr>
            </thead>
            <tbody>
              {data.utilization.map((e) => (
                <tr key={e.name}>
                  <td>{e.name}</td>
                  <td>{e.hours}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h3>Lead conversion</h3>
          </div>
          <table>
            <thead>
              <tr>
                <th>Stage</th>
                <th>Leads</th>
              </tr>
            </thead>
            <tbody>
              {data.leads.map((l) => (
                <tr key={l.status}>
                  <td>{l.status}</td>
                  <td>{l._count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel settings-form">
          <h3>Booking outcomes</h3>
          <p style={{ marginTop: 20 }}>
            {data.completed} completed · {data.cancelled} cancelled
          </p>
        </div>
      </div>
    </>
  );
}
