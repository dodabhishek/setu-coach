import Link from "next/link";
import Image from "next/image";
import { getCurrentUser } from "@/lib/auth/request";
import { safeReturnPath } from "@/lib/auth/client-session";
import { redirect } from "next/navigation";
import LogoutButton from "./logout-button";
import AuthModal from "./auth-modal";

const pillars = [
  {
    number: "01",
    title: "Live cohorts",
    copy: "Stay close to the next class, the right resource, and the people who keep momentum moving.",
  },
  {
    number: "02",
    title: "Practice that proves",
    copy: "Turn concepts into confidence with scored quizzes, coding practice, and clear next steps.",
  },
  {
    number: "03",
    title: "Human coaching",
    copy: "Give coaches the context to intervene early, celebrate progress, and keep every learner seen.",
  },
];

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ auth?: string; next?: string | string[] }>;
}) {
  let user = null;
  try {
    user = await getCurrentUser();
  } catch {
    /* Public content stays available during DB outages. */
  }
  const workspaceHref = user?.role === "STUDENT" ? "/dashboard" : "/admin";
  if (user) redirect(workspaceHref);
  const params = await searchParams;
  const returnTo = Array.isArray(params.next) ? null : safeReturnPath(params.next);
  const openLogin = params.auth === "login";

  return (
    <div className="home-page">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <Link className="site-logo" href="/" aria-label="SetuCoach home">
          <Image
            className="logo-image"
            src="/setucoach-logo.png"
            alt=""
            width={190}
            height={120}
          />
        </Link>
        <nav className="site-nav" aria-label="Main navigation">
          <a href="#method">The method</a>
          <a href="#outcomes">Why SetuCoach</a>
          <a href="#join">Get started</a>
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <Link className="button button-quiet" href={workspaceHref}>
                Workspace
              </Link>
              <LogoutButton />
            </>
          ) : (
            <>
              <AuthModal
                openOnMount={openLogin}
                returnTo={returnTo}
                trigger={<button className="button button-quiet">Log in</button>}
              />
              <AuthModal
                initialMode="signup"
                trigger={<button className="button button-dark">Sign up</button>}
              />
            </>
          )}
        </div>
      </header>

      <main id="main-content">
        <section className="home-hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <span className="eyebrow">Cohort learning, made human</span>
            <h1 id="hero-title">
              Learn with structure. <em>Finish with confidence.</em>
            </h1>
            <p className="hero-lede">
              SetuCoach brings live coaching, self-paced review, verified practice, and
              accountability together for every learner in the cohort.
            </p>
            <div className="hero-actions">
              <a className="button button-accent" href="#join">
                Join the next cohort <span aria-hidden="true">↗</span>
              </a>
              <a className="text-link" href="#method">
                See how it works <span aria-hidden="true">↓</span>
              </a>
            </div>
            <div className="hero-proof" aria-label="SetuCoach benefits">
              <span>
                <strong>01</strong> guided path
              </span>
              <span>
                <strong>02</strong> live touchpoints
              </span>
              <span>
                <strong>03</strong> visible progress
              </span>
            </div>
          </div>
          <div className="hero-visual" aria-label="A preview of the SetuCoach learning workspace">
            <div className="visual-orbit orbit-one" />
            <div className="visual-orbit orbit-two" />
            <div className="floating-card schedule-card">
              <div className="floating-card-top">
                <span className="status-dot" /> Up next
              </div>
              <strong>Live Python lab</strong>
              <span>Today · 6:30 PM</span>
              <div className="mini-avatars">
                <span>AN</span>
                <span>RK</span>
                <span>+12</span>
              </div>
            </div>
            <div className="floating-card progress-card">
              <div className="floating-card-top">
                <span>Learning momentum</span>
                <strong>82%</strong>
              </div>
              <div className="momentum-track">
                <span />
              </div>
              <span>+14% this week</span>
            </div>
            <div className="floating-card coach-card">
              <span className="coach-avatar">M</span>
              <span>
                <strong>Coach Maya</strong>
                <small>Left feedback on your quiz</small>
              </span>
              <span className="coach-check" aria-hidden="true">
                ✓
              </span>
            </div>
            <div className="hero-spark spark-one" aria-hidden="true">
              ✦
            </div>
            <div className="hero-spark spark-two" aria-hidden="true">
              ✦
            </div>
          </div>
        </section>

        <section className="trust-bar" aria-label="SetuCoach promise">
          <span>Built for the moments between the lessons.</span>
          <div>
            <span>LIVE COHORTS</span>
            <span>VERIFIED PRACTICE</span>
            <span>HUMAN FEEDBACK</span>
          </div>
        </section>

        <section className="home-section" id="method" aria-labelledby="method-title">
          <div className="section-intro">
            <span className="eyebrow">A better learning loop</span>
            <h2 id="method-title">Progress feels different when it is visible.</h2>
            <p>
              Every SetuCoach touchpoint is designed to turn good intentions into a rhythm learners
              can actually sustain.
            </p>
          </div>
          <div className="pillar-grid">
            {pillars.map((pillar) => (
              <article className="pillar-card" key={pillar.number}>
                <span className="pillar-number">{pillar.number}</span>
                <h3>{pillar.title}</h3>
                <p>{pillar.copy}</p>
                <span className="pillar-arrow" aria-hidden="true">
                  ↗
                </span>
              </article>
            ))}
          </div>
        </section>

        <section className="outcomes-section" id="outcomes" aria-labelledby="outcomes-title">
          <div className="outcomes-copy">
            <span className="eyebrow">Designed around the learner</span>
            <h2 id="outcomes-title">Less tab switching. More meaningful progress.</h2>
            <p>
              One calm home for schedules, resources, assignments, feedback, and the small wins that
              make a big goal feel possible.
            </p>
            <AuthModal
              trigger={
                <button className="text-link">
                  Explore the workspace <span aria-hidden="true">↗</span>
                </button>
              }
            />
          </div>
          <div className="outcomes-list">
            <div>
              <strong>01</strong>
              <span>
                <b>Know what matters next</b>
                <small>
                  Prioritized sessions and assignments keep attention on the next useful step.
                </small>
              </span>
            </div>
            <div>
              <strong>02</strong>
              <span>
                <b>See the whole picture</b>
                <small>Progress signals make strengths, gaps, and momentum easier to act on.</small>
              </span>
            </div>
            <div>
              <strong>03</strong>
              <span>
                <b>Never learn alone</b>
                <small>Coaches and peers are part of the experience, not an afterthought.</small>
              </span>
            </div>
          </div>
        </section>

        <section className="join-section" id="join" aria-labelledby="join-title">
          <span className="eyebrow">Your next chapter starts here</span>
          <h2 id="join-title">Ready to make learning stick?</h2>
          <p>
            SetuCoach cohorts are intentionally small so every learner gets the structure and
            support they came for.
          </p>
          <a
            className="button button-light"
            href="mailto:hello@setucoach.com?subject=SetuCoach%20cohort%20access"
          >
            Sign up for cohort access <span aria-hidden="true">↗</span>
          </a>
          <small>
            Enrollment is currently cohort-based. We will reply with the next available start date.
          </small>
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-brand">
          <Image
            className="footer-logo-image"
            src="/setucoach-logo.png"
            alt=""
            width={190}
            height={120}
          />
        </div>
        <p>Learning with structure, finishing with confidence.</p>
        <div className="footer-links">
          <a href="#method">Method</a>
          <a href="#outcomes">Outcomes</a>
          <a href="mailto:hello@setucoach.com">Contact</a>
        </div>
        <span className="footer-legal">© {new Date().getFullYear()} SetuCoach</span>
      </footer>
    </div>
  );
}
