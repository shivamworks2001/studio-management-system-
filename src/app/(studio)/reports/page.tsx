import { requireUser } from "@/lib/auth";
import { dashboard } from "@/lib/dashboard";
import { RevenueChart } from "@/components/charts";
import { money } from "@/lib/format";
import { analytics } from "@/lib/analytics";
import { ReportTables } from "@/components/report-tables";
export default async function Page() {
  const u = await requireUser();
  if (!["STUDIO_OWNER", "ACCOUNTANT"].includes(u.role))
    return <h1>Access restricted</h1>;
  const d = await dashboard(u);
  if (!d.financial) return <h1>Access restricted</h1>;
  const details = await analytics(u);
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">THE BIG PICTURE</div>
          <h1>Reports & insights</h1>
          <p>
            Revenue is based on received payments. Expenses are recorded on
            their transaction dates.
          </p>
        </div>
      </div>
      <div className="stats-grid">
        {[
          ["Collected revenue", d.totalRevenue],
          ["Recorded expenses", d.totalExpenses],
          ["Cash-basis profit", d.totalRevenue - d.totalExpenses],
          ["Outstanding invoices", d.pending],
        ].map(([k, v]) => (
          <div className="stat-card" key={k}>
            <span>{k}</span>
            <strong>{money(v)}</strong>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-heading">
            <h3>Revenue & expenses</h3>
          </div>
          <RevenueChart data={d.monthly} />
        </div>
        <div className="panel">
          <div className="panel-heading">
            <h3>Booking volume</h3>
          </div>
          <RevenueChart data={d.monthly} bookings />
        </div>
      </div>
      <ReportTables data={details} />
    </>
  );
}
