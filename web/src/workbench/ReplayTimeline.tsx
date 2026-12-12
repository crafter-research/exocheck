import type { Dict } from "../i18n.ts";
import type { ReplayEvent } from "../state/useExoRuntime.ts";

interface ReplayTimelineProps {
  t: Dict;
  events: ReplayEvent[];
}

export function ReplayTimeline({ t, events }: ReplayTimelineProps) {
  if (events.length === 0) return null;

  return (
    <details className="x-replay">
      <summary>{t.replayTitle}</summary>
      <p className="x-replay__note">{t.replayNote}</p>
      <div className="x-replay__track">
        {events.map((ev) => (
          <div key={ev.step} className="x-replay__node">
            <div className="x-replay__node-step">
              STEP {ev.step} · {ev.action ?? "prompt"}
            </div>
            <p className="x-replay__node-text">{ev.summary ?? ev.prompt}</p>
            <div className="x-replay__node-badges">
              Tests: {ev.self_tests?.status ?? "-"} (
              {ev.self_tests?.passed ?? 0}) · Oracle: {ev.oracle?.status ?? "-"}{" "}
              ({ev.oracle?.passed ?? 0}/{ev.oracle?.total ?? 4})
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
