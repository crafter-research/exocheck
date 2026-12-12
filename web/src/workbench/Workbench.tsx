import type { Verdict } from "@exocheck/oracle";
import type { Dict } from "../i18n.ts";
import type { FailureAnatomyData } from "../lib/anatomy.ts";
import type {
  MutationResultState,
  PytestResultState,
  ReplayEvent,
} from "../state/useExoRuntime.ts";
import { CodeView } from "./CodeView.tsx";
import { ReplayTimeline } from "./ReplayTimeline.tsx";
import { StepRail } from "./StepRail.tsx";
import { TerminalPane } from "./TerminalPane.tsx";
import { VerdictTable } from "./VerdictTable.tsx";

interface WorkbenchProps {
  t: Dict;
  runtimeReady: boolean;
  busy: boolean;
  resumenCode: string;
  testCode: string;
  seededCode: string;
  solutionCode: string;
  pytestState: PytestResultState;
  verdict: Verdict;
  anatomy: FailureAnatomyData;
  mutation: MutationResultState;
  stepDone: { s1: boolean; s2: boolean; s3: boolean; s4: boolean; s5: boolean };
  replayEvents: ReplayEvent[];
  onRunCommand: (
    cmd: "pytest" | "verify" | "mutate" | "pytest && verify",
  ) => Promise<void>;
  onEditResumen: (next: string) => void;
  onEditTests: (next: string) => void;
  onApplySolution: () => Promise<void>;
  onResetSeeded: () => Promise<void>;
  onAttachTerminal: (write: (data: string) => void) => Promise<void>;
  onTerminalData: (data: string) => void;
}

export function Workbench({
  t,
  runtimeReady,
  busy,
  resumenCode,
  testCode,
  seededCode,
  solutionCode,
  pytestState,
  verdict,
  anatomy,
  mutation,
  stepDone,
  replayEvents,
  onRunCommand,
  onEditResumen,
  onEditTests,
  onApplySolution,
  onResetSeeded,
  onAttachTerminal,
  onTerminalData,
}: WorkbenchProps) {
  return (
    <section id="lab" className="x-section">
      <div className="x-wrap">
        <p className="x-eyebrow">{t.s6Eyebrow}</p>
        <h2 className="x-h2">{t.s6Title}</h2>
        <p className="x-lead">{t.s6Lead}</p>

        <div className="x-wb-grid">
          <StepRail
            t={t}
            runtimeReady={runtimeReady}
            busy={busy}
            pytestState={pytestState}
            verdict={verdict}
            mutation={mutation}
            stepDone={stepDone}
            onStep1={() => void onRunCommand("pytest")}
            onStep2={() => void onRunCommand("verify")}
            onStep3={() => void onRunCommand("mutate")}
            onStep4={() => void onApplySolution()}
            onStep5={() => void onRunCommand("pytest && verify")}
            onReset={() => void onResetSeeded()}
          />

          <div className="x-wb-main">
            <CodeView
              t={t}
              resumenCode={resumenCode}
              testCode={testCode}
              seededCode={seededCode}
              solutionCode={solutionCode}
              onEditResumen={onEditResumen}
              onEditTests={onEditTests}
            />

            <div className="x-wb-bottom">
              <VerdictTable
                t={t}
                verdict={verdict}
                anatomy={anatomy}
                mutation={mutation}
              />
              <TerminalPane
                t={t}
                onAttach={onAttachTerminal}
                onData={onTerminalData}
              />
            </div>

            <ReplayTimeline t={t} events={replayEvents} />
          </div>
        </div>
      </div>
    </section>
  );
}
