import Link from "next/link";
import {
  Aperture,
  ArrowUpRight,
  CalendarDays,
  Images,
  Users,
  Wallet,
  Camera,
  ShieldCheck,
} from "lucide-react";
import styles from "./landing.module.css";
export const metadata = {
  title: "StudioFlow · More creating. Less coordinating.",
  description:
    "One workspace for photography and video studios. Manage clients, shoots, teams, invoices and private galleries.",
};
const features = [
  [
    CalendarDays,
    "Every shoot, in sync",
    "Bring inquiries, packages and bookings together. Keep dates clear and avoid equipment overlaps.",
  ],
  [
    Users,
    "A connected creative team",
    "Assign photographers and editors, organize tasks and track projects through delivery.",
  ],
  [
    Wallet,
    "A clearer view of business",
    "Create quotations and invoices, record partial payments and track studio expenses.",
  ],
  [
    Images,
    "A thoughtful client experience",
    "Share private galleries, collect photo selections and feedback, and confirm final delivery.",
  ],
] as const;
export default function Page() {
  return (
    <div className={styles.site}>
      <header className={styles.nav}>
        <Link href="/" className={styles.logo}>
          <Aperture />
          StudioFlow.
        </Link>
        <nav aria-label="Main navigation">
          <a href="#features">Features</a>
          <a href="#workflow">How it works</a>
          <Link href="/login">Studio login</Link>
          <Link href="/register" className={styles.primary}>
            Start free trial <ArrowUpRight size={16} />
          </Link>
        </nav>
      </header>
      <main>
        <section className={styles.hero}>
          <div>
            <p className={styles.eyebrow}>FOR THE PEOPLE BEHIND THE LENS</p>
            <h1>
              Your creativity.
              <br />
              Your business.
              <br />
              <em>Beautifully in sync.</em>
            </h1>
            <p className={styles.intro}>
              From the first inquiry to the final frame. One organized workspace
              for your clients, shoots, team and deliveries.
            </p>
            <div className={styles.actions}>
              <Link href="/register" className={styles.primary}>
                Create your studio <ArrowUpRight size={18} />
              </Link>
              <a href="#workflow" className={styles.secondary}>
                Explore the workflow
              </a>
            </div>
            <p className={styles.note}>
              14-day trial · Your own studio workspace
            </p>
          </div>
          <div
            className={styles.preview}
            aria-label="Illustrative studio workflow"
          >
            <div className={styles.previewTop}>
              <Aperture size={20} />
              <b>Your studio, in focus</b>
              <small>WORKFLOW PREVIEW</small>
            </div>
            <div className={styles.art}>
              <Camera size={76} strokeWidth={1} />
              <span>
                MAKE SPACE FOR
                <br />
                <b>your next great story.</b>
              </span>
            </div>
            <div className={styles.project}>
              <p className={styles.eyebrow}>FROM BOOKING TO DELIVERY</p>
              <h2>The wedding collection</h2>
              <p>A little structure. More room for the moments.</p>
              <div className={styles.steps}>
                {["Booked", "Shoot", "Edit", "Deliver"].map((s, i) => (
                  <span key={s}>
                    <b>{i + 1}</b>
                    {s}
                  </span>
                ))}
              </div>
            </div>
            <div className={styles.previewBottom}>
              <ShieldCheck size={17} />
              Private galleries. Connected teams.
            </div>
          </div>
        </section>
        <div className={styles.audience}>
          <span>ONE HOME FOR YOUR CRAFT</span>
          <b>Wedding studios</b>
          <b>Photographers</b>
          <b>Filmmakers</b>
          <b>Creative teams</b>
        </div>
        <section id="features" className={styles.section}>
          <p className={styles.eyebrow}>LESS ADMIN. MORE CREATING.</p>
          <h2>
            Everything around the shoot.
            <br />
            Finally, in one place.
          </h2>
          <div className={styles.features}>
            {features.map(([Icon, title, body]) => (
              <article key={title}>
                <div className={styles.icon}>
                  <Icon size={24} />
                </div>
                <h3>{title}</h3>
                <p>{body}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="workflow" className={styles.workflow}>
          <div>
            <p className={styles.eyebrow}>A CLEAR PATH FOR EVERY PROJECT</p>
            <h2>
              From “let’s book”
              <br />
              to “we love them.”
            </h2>
            <p>
              Keep the creative work moving, with a shared view of what happens
              next.
            </p>
          </div>
          <ol>
            {[
              [
                "Set up your studio",
                "Create your workspace, add your team and build your packages.",
              ],
              [
                "Bring the shoot together",
                "Add your client, confirm the booking and assign people and equipment.",
              ],
              [
                "Deliver something memorable",
                "Track edits, share a private gallery and collect client feedback.",
              ],
            ].map(([title, body]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{body}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className={styles.cta}>
          <Aperture size={34} />
          <h2>Your next chapter starts here.</h2>
          <p>
            Give your studio a little more clarity. And your creativity a little
            more space.
          </p>
          <Link href="/register" className={styles.primary}>
            Start your 14-day trial <ArrowUpRight size={18} />
          </Link>
        </section>
      </main>
      <footer className={styles.footer}>
        <Link href="/" className={styles.logo}>
          <Aperture />
          StudioFlow.
        </Link>
        <span>Made for the moments that matter.</span>
        <nav aria-label="Footer navigation">
          <Link href="/login">Studio login</Link>
          <Link href="/admin/login">Platform admin</Link>
        </nav>
      </footer>
    </div>
  );
}
