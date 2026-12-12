import { useEffect, useMemo, useState } from "react";
import { getDict } from "./i18n.ts";
import { deriveAnatomy } from "./lib/anatomy.ts";
import { type Lang, persistLang, resolveInitialLang } from "./lib/lang.ts";
import { BoundaryDiagram } from "./sections/BoundaryDiagram.tsx";
import { Classroom } from "./sections/Classroom.tsx";
import { Conformance } from "./sections/Conformance.tsx";
import { FailureAnatomy } from "./sections/FailureAnatomy.tsx";
import { Footer } from "./sections/Footer.tsx";
import { Header } from "./sections/Header.tsx";
import { Hero } from "./sections/Hero.tsx";
import { useExoRuntime } from "./state/useExoRuntime.ts";
import { Workbench } from "./workbench/Workbench.tsx";

export default function App() {
  const [lang, setLang] = useState<Lang>(resolveInitialLang);
  const t = getDict(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const handleLangChange = (next: Lang) => {
    setLang(next);
    persistLang(next);
  };

  const rt = useExoRuntime();

  const anatomy = useMemo(
    () => deriveAnatomy(rt.artifacts, rt.receipt.expected),
    [rt.artifacts, rt.receipt.expected],
  );

  return (
    <>
      <Header lang={lang} t={t} onLangChange={handleLangChange} />

      <main>
        <Hero
          t={t}
          receipt={rt.receipt}
          runtimeReady={rt.runtimeReady}
          busy={rt.busy}
          usingSolution={rt.usingSolution}
          phase={rt.phase}
          errorMsg={rt.errorMsg}
          isSecureCtx={rt.isSecureCtx}
          pytestState={rt.pytestState}
          verdict={rt.verdict}
          verdictSha={rt.verdictSha}
          anatomy={anatomy}
          onRetry={() => void rt.actions.startRuntimeAndReproduce()}
          onTryFix={() => void rt.actions.applySolutionAndVerify()}
          onResetSeeded={() => void rt.actions.resetSeeded()}
        />

        <FailureAnatomy t={t} anatomy={anatomy} />

        <BoundaryDiagram
          t={t}
          pinnedFileCount={rt.receipt.pinned_file_count}
          verifyingNow={rt.verifyingNow}
        />

        <Conformance t={t} receipt={rt.receipt} />

        <Classroom t={t} receipt={rt.receipt} />

        <Workbench
          t={t}
          runtimeReady={rt.runtimeReady}
          busy={rt.busy}
          resumenCode={rt.resumenCode}
          testCode={rt.testCode}
          seededCode={rt.seededCode}
          solutionCode={rt.solutionCode}
          pytestState={rt.pytestState}
          verdict={rt.verdict}
          anatomy={anatomy}
          mutation={rt.mutation}
          stepDone={rt.stepDone}
          replayEvents={rt.replayEvents}
          onRunCommand={rt.actions.runCommand}
          onEditResumen={rt.actions.editResumen}
          onEditTests={rt.actions.editTests}
          onApplySolution={rt.actions.applySolution}
          onResetSeeded={rt.actions.resetSeeded}
          onAttachTerminal={rt.actions.attachTerminal}
          onTerminalData={rt.actions.handleTerminalData}
        />
      </main>

      <Footer t={t} />
    </>
  );
}
