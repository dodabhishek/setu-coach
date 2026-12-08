const pillars = [
  ["Live cohorts", "Keep the next class, schedule, resources, and accountability in one place."],
  ["Practice that proves", "Automated quizzes and safe Python exercises make progress measurable."],
  ["Human coaching", "Coaches and TAs can intervene early with context and clear audit history."],
];

export default function Home() {
  return (
    <main className="shell">
      <section className="hero">
        <span className="eyebrow">SetuCoach · inaugural cohort</span>
        <h1>Learn with structure. Finish with confidence.</h1>
        <p>
          SetuCoach brings live coaching, self-paced review, verified practice, and accountability
          together for every learner in the cohort.
        </p>
        <div className="grid">
          {pillars.map(([title, copy]) => (
            <article className="card" key={title}>
              <h2>{title}</h2>
              <p>{copy}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
