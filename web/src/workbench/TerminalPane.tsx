import "@wterm/react/css";
import { Terminal, useTerminal } from "@wterm/react";
import { useState } from "react";
import type { Dict } from "../i18n.ts";

interface TerminalPaneProps {
  t: Dict;
  onAttach: (write: (data: string) => void) => Promise<void>;
  onData: (data: string) => void;
}

export function TerminalPane({ t, onAttach, onData }: TerminalPaneProps) {
  const { ref, write } = useTerminal();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        className="x-link-btn x-term-toggle-mobile"
        onClick={() => setMobileOpen((v) => !v)}
      >
        {mobileOpen ? t.hideTerminal : t.showTerminal}
      </button>

      <div
        className={`x-term-panel ${mobileOpen ? "" : "x-term-panel--collapsed-mobile"}`}
      >
        <div
          className="x-term-panel__head"
          title="In-browser shell powered by @wterm/react, just-bash, and Pyodide"
        >
          <span>{t.terminalLabel}</span>
          <span style={{ opacity: 0.65, fontSize: 11 }}>
            pytest · verify · mutate · oracle show
          </span>
        </div>
        <div className="x-term-panel__body">
          <Terminal
            ref={ref}
            rows={14}
            autoResize
            renderer="dom"
            onReady={() => void onAttach(write)}
            onData={onData}
          />
        </div>
      </div>
    </div>
  );
}
