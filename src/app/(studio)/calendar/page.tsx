import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { authorize, scope } from "@/lib/service";
import { Badge } from "@/components/ui";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const u = await requireUser();
  try {
    await authorize(u, "bookings");
  } catch {
    return <h1>Access restricted</h1>;
  }
  const query = (await searchParams).month;
  const selected =
    query && /^\d{4}-\d{2}$/.test(query)
      ? new Date(query + "-01T00:00:00")
      : new Date();
  const year = selected.getFullYear(),
    month = selected.getMonth();
  const start = new Date(year, month, 1),
    end = new Date(year, month + 1, 1);
  const bookings = await db.booking.findMany({
    where: {
      ...(await scope(u, "bookings")),
      startsAt: { gte: start, lt: end },
    },
    orderBy: { startsAt: "asc" },
  });
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">PLAN YOUR NEXT FRAME</div>
          <h1>Shoot calendar</h1>
          <p>One shared view of your studio’s upcoming moments.</p>
        </div>
        <Link href="/bookings" className="btn">
          Manage bookings
        </Link>
      </div>
      <div className="panel">
        <div className="panel-heading">
          <Link
            className="btn secondary"
            href={"?month=" + fmt(new Date(year, month - 1, 1))}
          >
            Previous
          </Link>
          <h2>
            {start.toLocaleDateString("en-GB", {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <Link className="btn secondary" href={"?month=" + fmt(end)}>
            Next
          </Link>
        </div>
        <div className="calendar-grid">
          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
            <div className="calendar-day-label" key={d}>
              {d}
            </div>
          ))}
          {Array.from({ length: (start.getDay() + 6) % 7 }, (_, i) => (
            <div className="calendar-cell muted" key={"empty" + i} />
          ))}
          {Array.from(
            { length: new Date(year, month + 1, 0).getDate() },
            (_, i) => (
              <div className="calendar-cell" key={i}>
                <span>{i + 1}</span>
                {bookings
                  .filter((b) => b.startsAt.getDate() === i + 1)
                  .map((b) => (
                    <Link
                      href="/bookings"
                      className="calendar-event"
                      key={b.id}
                    >
                      <b>{b.name}</b>
                      <small>
                        {b.startsAt.toLocaleTimeString("en-GB", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </small>
                    </Link>
                  ))}
              </div>
            ),
          )}
        </div>
      </div>
    </>
  );
}
