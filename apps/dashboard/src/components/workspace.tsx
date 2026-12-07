import {
  Activity,
  ArrowDownToLine,
  ArrowUpRight,
  ChevronRight,
  CircleHelp,
  Database,
  Fingerprint,
  FlaskConical,
  GitCompareArrows,
  Plus,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  SDK_VERSION,
  type SignalResult,
} from "../../../../packages/sdk/src/index";
export const pages = [
  {
    name: "My fingerprint",
    title: "Browser overview",
    description:
      "Capture, inspect, and compare the signals your browser exposes.",
    icon: Fingerprint,
  },
  {
    name: "Comparison",
    title: "Observation comparison",
    description: "See what changed between two browser observations.",
    icon: GitCompareArrows,
  },
  {
    name: "Experiments",
    title: "Research experiments",
    description: "Define a hypothesis. Collect repeatable evidence.",
    icon: FlaskConical,
  },
  {
    name: "Analytics",
    title: "Signal analytics",
    description: "Information and performance, measured from your session.",
    icon: Activity,
  },
  {
    name: "Dataset explorer",
    title: "Session dataset",
    description: "Inspect your observations and take your research with you.",
    icon: Database,
  },
] as const;
export type PageName = (typeof pages)[number]["name"];
export function Sidebar({
  page,
  onNavigate,
  onExperiment,
}: {
  page: PageName;
  onNavigate: (page: PageName) => void;
  onExperiment: () => void;
}) {
  return (
    <aside className="sidebar">
      <a
        className="brand"
        href="#"
        aria-label="Fingerprint Lab home"
        onClick={(e) => {
          e.preventDefault();
          onNavigate("My fingerprint");
        }}
      >
        <span className="brand-icon">
          <Fingerprint size={25} />
        </span>
        <span>
          Fingerprint<span className="brand-light"> Lab</span>
          <small>BROWSER RESEARCH</small>
        </span>
      </a>
      <div className="workspace-switch">
        <span className="workspace-mark">FL</span>
        <div>
          Research workspace<small>Local environment</small>
        </div>
        <span className="green-dot" />
      </div>
      <div className="workspace-label">
        WORKSPACE <span>01</span>
      </div>
      <nav aria-label="Workspace navigation">
        {pages.map((p) => (
          <button
            key={p.name}
            title={p.name}
            aria-label={p.name}
            aria-current={page === p.name ? "page" : undefined}
            className={page === p.name ? "nav active" : "nav"}
            onClick={() => onNavigate(p.name)}
          >
            <p.icon size={18} />
            <span>{p.name}</span>
            {page === p.name && <span className="nav-dot" />}
          </button>
        ))}
      </nav>
      <div className="sidebar-note">
        <span className="note-symbol">
          <FlaskConical size={18} />
        </span>
        <strong>Make it reproducible.</strong>
        <p>
          Start with a hypothesis.
          <br />
          Keep the evidence.
        </p>
        <button onClick={onExperiment}>
          <Plus size={14} /> Start experiment
        </button>
      </div>
      <div className="sidebar-bottom">
        <ShieldCheck size={18} />
        <div>
          Local by default<small>Nothing is uploaded</small>
        </div>
        <span className="green-dot" />
      </div>
    </aside>
  );
}
export function WorkspaceHeader({
  page,
  onPrivacy,
}: {
  page: PageName;
  onPrivacy: () => void;
}) {
  return (
    <header className="topbar">
      <span>
        <span className="breadcrumb-root">Workspace</span>
        <ChevronRight size={13} />
        <strong>{page}</strong>
      </span>
      <div>
        <span className="local-badge">
          <span className="green-dot" />
          Local session
        </span>
        <span className="sdk-badge">
          SDK <strong>{SDK_VERSION}</strong>
        </span>
        <button
          className="icon-button"
          aria-label="Privacy information"
          onClick={onPrivacy}
        >
          <CircleHelp size={18} />
        </button>
        <a
          className="source-link"
          href="https://github.com/vaske/browser-fingerprint-lab"
          target="_blank"
          rel="noreferrer"
          aria-label="Source on GitHub"
        >
          <ArrowUpRight size={18} />
        </a>
      </div>
    </header>
  );
}
export function PageHeader({
  page,
  onImport,
  onExport,
  hasData,
}: {
  page: PageName;
  onImport: () => void;
  onExport: () => void;
  hasData: boolean;
}) {
  const metadata = pages.find((p) => p.name === page)!;
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">
          <span className="heading-rule" />
          FINGERPRINT LAB <span className="heading-slash">/</span> RESEARCH
          CONSOLE
        </div>
        <h1>{metadata.title}</h1>
        <p>{metadata.description}</p>
      </div>
      <div className="page-actions">
        <button className="secondary" onClick={onImport}>
          <Upload size={15} />
          Import JSON
        </button>
        <button className="secondary" disabled={!hasData} onClick={onExport}>
          <ArrowDownToLine size={15} />
          Export session
        </button>
      </div>
    </div>
  );
}
export function SnapshotReadout({
  signals,
  selectedCount,
  hasObservation,
  busy,
}: {
  signals: SignalResult[];
  selectedCount: number;
  hasObservation: boolean;
  busy: boolean;
}) {
  const successful = signals.filter((s) => s.status === "success").length;
  return (
    <div className="snapshot-visual">
      <div className="readout-label">
        AVAILABLE SIGNALS{" "}
        <span
          className={
            hasObservation ? "readout-status complete" : "readout-status"
          }
        >
          {busy ? "RUNNING" : hasObservation ? "CAPTURED" : "STANDBY"}
        </span>
      </div>
      <div className="readout-value">
        {hasObservation ? String(successful).padStart(2, "0") : "—"}
        <span>
          /{" "}
          {String(hasObservation ? signals.length : selectedCount).padStart(
            2,
            "0",
          )}
        </span>
      </div>
      <div
        className="availability-bars"
        aria-label={
          hasObservation
            ? `${successful} of ${signals.length} signals available`
            : `${selectedCount} collectors selected`
        }
      >
        {Array.from(
          { length: hasObservation ? signals.length : selectedCount },
          (_, i) => (
            <span
              key={i}
              className={signals[i]?.status ?? "pending"}
              title={
                signals[i]
                  ? `${signals[i].name}: ${signals[i].status}`
                  : "Awaiting collection"
              }
            />
          ),
        )}
      </div>
      <span className="readout-message">
        {busy
          ? "Collecting signals…"
          : hasObservation
            ? "Collection complete"
            : "Ready when you are"}
      </span>
      <p>
        {hasObservation
          ? "Inspect individual values in the collector table."
          : "Your results will appear after collection."}
      </p>
    </div>
  );
}
