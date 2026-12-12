import Link from "next/link";
import {
  CalendarDays,
  IndianRupee,
  FolderOpen,
  Clock,
  Plus,
  ArrowUpRight,
  Camera,
  CheckCircle2,
  MapPin,
  Aperture,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { dashboard } from "@/lib/dashboard";
import { RevenueChart } from "@/components/charts";
import { Badge } from "@/components/ui";
import { money } from "@/lib/format";
export default async function Page() {
  const u = await requireUser();
  const d = await dashboard(u);
  const date = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const stages = [
    "BOOKED",
    "PLANNING",
    "SHOOTING",
    "UPLOADING",
    "EDITING",
    "REVIEW",
    "DELIVERY",
    "COMPLETED",
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">{date}</div>
          <h1>
            A little clarity. A lot of creativity
            <span className="accent">.</span>
          </h1>
          <p>
            Welcome back, {u.name.split(" ")[0]}. Here’s what’s happening at
            your studio.
          </p>
        </div>
        {["STUDIO_OWNER", "STUDIO_ADMIN"].includes(u.role) && (
          <Link href="/bookings" className="btn">
            <Plus size={17} />
            New booking
          </Link>
        )}
      </div>
      <div className="studio-banner">
        <div>
          <span className="banner-tag">
            <span /> YOUR STUDIO AT A GLANCE
          </span>
          <h2>Make room for your next great story.</h2>
          <p>
            {d.today
              ? `${d.today} shoot${d.today === 1 ? "" : "s"} on your schedule today.`
              : "A clear schedule is a little room to create."}{" "}
            {d.activeProjects} projects are moving toward their final frame.
          </p>
          <Link href="/calendar">
            View shoot calendar <CalendarDays size={15} />
          </Link>
        </div>
        <div className="banner-art" aria-hidden="true">
          <div className="film-frame frame-one">
            <Camera size={42} />
            <small>CAPTURE THE MOMENT</small>
          </div>
          <div className="film-frame frame-two">
            <Aperture size={68} />
            <span>FOCUS ON WHAT MATTERS</span>
          </div>
          <div className="art-spark">✦</div>
        </div>
      </div>
      <div className="stats-grid">
        {[
          {
            label: d.financial ? "Total revenue" : "Total bookings",
            value: d.financial ? money(d.totalRevenue) : d.bookingCount,
            note: d.financial
              ? `${money(d.monthlyRevenue)} this month`
              : "Across your studio",
            icon: IndianRupee,
            color: "green",
          },
          {
            label: "Active bookings",
            value: d.activeBookingCount,
            note: `${d.today} shoots today`,
            icon: CalendarDays,
            color: "purple",
          },
          {
            label: "Projects in progress",
            value: d.activeProjects,
            note: `${d.pendingEditing} tasks awaiting completion`,
            icon: FolderOpen,
            color: "orange",
          },
          {
            label: d.financial ? "Pending payments" : "Pending deliveries",
            value: d.financial ? money(d.pending) : d.pendingDelivery,
            note: d.financial
              ? "Across issued invoices"
              : "Ready for the final frame",
            icon: Clock,
            color: "pink",
          },
        ].map((s) => (
          <div className="stat-card" key={s.label}>
            <div>
              <span>{s.label}</span>
              <span className={"stat-icon " + s.color}>
                <s.icon size={18} />
              </span>
            </div>
            <strong>{s.value}</strong>
            <small>{s.note}</small>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel revenue-panel">
          <div className="panel-heading">
            <div>
              <h3>{d.financial ? "Revenue overview" : "Booking overview"}</h3>
              <p>
                {d.financial
                  ? "A clearer picture of your studio’s growth"
                  : "Your creative calendar over time"}
              </p>
            </div>
            <span className="period-label">Last 6 months</span>
          </div>
          {d.financial && (
            <div className="chart-summary">
              <strong>{money(d.monthlyRevenue)}</strong>
              <span>this month</span>
              <div className="legend">
                <i />
                Revenue <i className="light" />
                Expenses
              </div>
            </div>
          )}
          <RevenueChart data={d.monthly} bookings={!d.financial} />
        </section>
        <section className="panel shoots-panel">
          <div className="panel-heading">
            <div>
              <h3>Upcoming shoots</h3>
              <p>The moments on your horizon</p>
            </div>
            <Link href="/calendar" className="text-btn">
              View all
            </Link>
          </div>
          <div className="shoot-list">
            {d.upcoming.length ? (
              d.upcoming.map((b) => (
                <Link href="/bookings" className="shoot-item" key={b.id}>
                  <div className="date-tile">
                    <small>
                      {b.startsAt.toLocaleDateString("en-GB", {
                        month: "short",
                      })}
                    </small>
                    <strong>{b.startsAt.getDate()}</strong>
                  </div>
                  <div>
                    <h4>{b.name}</h4>
                    <span>{b.client.name}</span>
                    <small>
                      <MapPin size={12} />
                      {b.location}
                    </small>
                  </div>
                  <Badge value={b.status} />
                </Link>
              ))
            ) : (
              <div className="empty compact">
                <CalendarDays />
                <p>Your next great shoot starts here.</p>
                <Link href="/bookings" className="text-btn">
                  Plan a booking
                </Link>
              </div>
            )}
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>Projects in motion</h3>
              <p>From first capture to final delivery</p>
            </div>
            <Link href="/projects" className="text-btn">
              All projects
            </Link>
          </div>
          <div className="project-list">
            {d.projects.length ? (
              d.projects.map((p, i) => (
                <Link href="/projects" className="project-item" key={p.id}>
                  <span className={"project-symbol tone-" + i}>
                    <Camera size={20} />
                  </span>
                  <div>
                    <h4>{p.name}</h4>
                    <small>
                      Due{" "}
                      {p.dueAt.toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })}
                    </small>
                  </div>
                  <div className="project-progress">
                    <Badge value={p.status} />
                    <div className="progress-track">
                      <span
                        style={{
                          width:
                            ((stages.indexOf(p.status) + 1) / 8) * 100 + "%",
                        }}
                      />
                    </div>
                  </div>
                </Link>
              ))
            ) : (
              <div className="empty compact">
                <FolderOpen />
                <p>Confirmed bookings become your next projects.</p>
              </div>
            )}
          </div>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h3>The people behind the lens</h3>
              <p>Your studio team</p>
            </div>
            <Link href="/employees" className="text-btn">
              View team
            </Link>
          </div>
          <div className="team-list">
            {d.employees.length ? (
              d.employees.map((e, i) => (
                <div className="team-item" key={e.id}>
                  <span className={"record-avatar tone-" + (i % 4)}>
                    {e.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </span>
                  <div>
                    <h4>{e.name}</h4>
                    <small>{e.designation}</small>
                  </div>
                  <Link href="/assignments" className="text-btn">
                    Schedule
                  </Link>
                </div>
              ))
            ) : (
              <div className="empty compact">
                <p>Assigned work is always available in your projects.</p>
              </div>
            )}
          </div>
        </section>
      </div>
      <section className="panel activity-panel">
        <div className="panel-heading">
          <h3>Recent studio activity</h3>
          <span className="muted">Your studio’s latest updates</span>
        </div>
        {d.activities.length ? (
          <div className="activity-list">
            {d.activities.map((a) => (
              <div key={a.id}>
                <span className="activity-dot">
                  <CheckCircle2 size={16} />
                </span>
                <p>
                  <b>{a.entity.replaceAll("-", " ")}</b>{" "}
                  {a.action.toLowerCase()}
                  <small>{a.createdAt.toLocaleString("en-GB")}</small>
                </p>
              </div>
            ))}
          </div>
        ) : (
          <p className="dialog-copy muted">
            Your studio activity will appear here as work moves forward.
          </p>
        )}
      </section>
    </>
  );
}
