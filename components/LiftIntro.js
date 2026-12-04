import { Info } from "lucide-react";

/** Short "what is this?" explainer shown at the top of each lift page. */
export default function LiftIntro({ about }) {
  return (
    <section className="brut mb-8 p-5 sm:p-6">
      <h2 className="display text-2xl sm:text-3xl">{about.question}</h2>
      <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-body">{about.what}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {about.points.map((p) => (
          <div key={p.title} className="brut-flat bg-panel-2 p-3">
            <h3 className="label-mono font-bold text-ink">{p.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-body">{p.text}</p>
          </div>
        ))}
      </div>
      {about.note && (
        <p className="brut-sm mt-5 flex items-start gap-2 bg-[var(--cat-time)] px-3 py-2 text-sm font-medium text-ink">
          <Info size={16} className="mt-0.5 shrink-0" />
          {about.note}
        </p>
      )}
    </section>
  );
}
