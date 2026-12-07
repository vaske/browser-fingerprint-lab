import React, { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleHelp,
  Cpu,
  Database,
  FlaskConical,
  Fingerprint,
  GitCompareArrows,
  Globe,
  Layers,
  LockKeyhole,
  Monitor,
  Play,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  FingerprintLab,
  SDK_VERSION,
  defaultCollectorNames as collectorNames,
  compare,
  canonicalize,
  digest,
  isFingerprint,
  signature,
  type FingerprintResult,
  type CollectorName,
} from "../../../packages/sdk/src/index";
import "./styles.css";
type Observation = {
  id: string;
  label: string;
  environment: string;
  result: FingerprintResult;
};
type Experiment = {
  id: string;
  name: string;
  hypothesis: string;
  environment: string;
  runs: number;
  observationIds: string[];
  createdAt: string;
};
const pages = [
  { name: "My fingerprint", icon: Fingerprint },
  { name: "Comparison", icon: GitCompareArrows },
  { name: "Experiments", icon: FlaskConical },
  { name: "Analytics", icon: Activity },
  { name: "Dataset explorer", icon: Database },
];
const icons: Record<string, typeof Cpu> = {
  browser: Globe,
  display: Monitor,
  hardware: Cpu,
  environment: Globe,
  canvas: Layers,
  webgl: Layers,
  capabilities: ShieldCheck,
  automation: Activity,
};
function download(name: string, value: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: "application/json" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function App() {
  const [page, setPage] = useState("My fingerprint"),
    [observations, setObservations] = useState<Observation[]>([]),
    [current, setCurrent] = useState<Observation>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [selected, setSelected] = useState<CollectorName[]>([...collectorNames]),
    [query, setQuery] = useState(""),
    [expanded, setExpanded] = useState<string | null>(null),
    [left, setLeft] = useState(""),
    [right, setRight] = useState(""),
    [experiments, setExperiments] = useState<Experiment[]>([]),
    [modal, setModal] = useState(false),
    [name, setName] = useState("Browser refresh stability"),
    [hypothesis, setHypothesis] = useState(
      "Signal values remain unchanged across repeated collection in the same browser.",
    ),
    [environment, setEnvironment] = useState("Local browser · default profile"),
    [runs, setRuns] = useState(5),
    [hash, setHash] = useState("");
  const file = useRef<HTMLInputElement>(null);
  async function collect() {
    setBusy(true);
    setError("");
    try {
      const result = await new FingerprintLab({
        collectors: selected,
      }).collect();
      const obs = {
        id: crypto.randomUUID(),
        label: `Observation ${String(observations.length + 1).padStart(2, "0")}`,
        environment,
        result,
      };
      setCurrent(obs);
      setObservations((o) => [...o, obs]);
      setHash(await digest(signature(result)));
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function runExperiment() {
    if (
      !name.trim() ||
      !environment.trim() ||
      !hypothesis.trim() ||
      selected.length === 0
    )
      return;
    setModal(false);
    setBusy(true);
    setError("");
    try {
      const batch: Observation[] = [];
      for (let i = 0; i < runs; i++) {
        const result = await new FingerprintLab({
          collectors: selected,
        }).collect();
        batch.push({
          id: crypto.randomUUID(),
          label: `${name} · run ${i + 1}`,
          environment,
          result,
        });
        await new Promise((r) => setTimeout(r, 100));
      }
      setObservations((o) => [...o, ...batch]);
      setCurrent(batch.at(-1));
      setHash(await digest(signature(batch.at(-1)!.result)));
      setExperiments((e) => [
        ...e,
        {
          id: crypto.randomUUID(),
          name,
          hypothesis,
          environment,
          runs,
          observationIds: batch.map((o) => o.id),
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function importFile(f?: File) {
    if (!f) return;
    setError("");
    try {
      if (f.size > 5_000_000) throw new Error("Import is limited to 5 MB.");
      const data = JSON.parse(await f.text());
      const values: unknown[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.observations)
          ? data.observations
          : [data];
      if (!values.length || values.length > 1000)
        throw new Error("Import 1–1,000 observations at a time.");
      const imported = values.map((v, i) => {
        const envelope =
          v && typeof v === "object" ? (v as Record<string, unknown>) : {};
        const result = envelope.result ?? v;
        if (!isFingerprint(result))
          throw new Error(`Observation ${i + 1} has an invalid schema.`);
        return {
          id: crypto.randomUUID(),
          label:
            typeof envelope.label === "string"
              ? envelope.label
              : `Imported ${i + 1}`,
          environment:
            typeof envelope.environment === "string"
              ? envelope.environment
              : "Imported · environment unspecified",
          result,
        };
      });
      setObservations((o) => [...o, ...imported]);
      setCurrent(imported.at(-1));
      setHash(await digest(signature(imported.at(-1)!.result)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      if (file.current) file.current.value = "";
    }
  }
  const a = observations.find((o) => o.id === left),
    b = observations.find((o) => o.id === right),
    diff = a && b ? compare(a.result, b.result) : [];
  const signals = current?.result.signals ?? [];
  const successful = signals.filter((s) => s.status === "success").length;
  const valuesByName = new Map<string, Map<string, number>>();
  observations.forEach((o) =>
    o.result.signals.forEach((s) => {
      const counts = valuesByName.get(s.name) ?? new Map();
      const key = canonicalize([s.status, s.value]);
      counts.set(key, (counts.get(key) ?? 0) + 1);
      valuesByName.set(s.name, counts);
    }),
  );
  const percentile = (arr: number[], p: number) =>
    [...arr].sort((a, b) => a - b)[
      Math.max(0, Math.ceil(arr.length * p) - 1)
    ] ?? 0;
  const countEnvironments = new Set(observations.map((o) => o.environment))
    .size;
  return (
    <div className="app">
      <aside className="sidebar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            setPage("My fingerprint");
          }}
        >
          <span className="brand-icon">
            <Fingerprint size={25} />
          </span>
          <span>
            fingerprint<span className="brand-light">lab</span>
            <small>OPEN RESEARCH PLATFORM</small>
          </span>
        </a>
        <div className="workspace-label">
          WORKSPACE <span>v0.1</span>
        </div>
        <nav>
          {pages.map((p) => (
            <button
              key={p.name}
              className={page === p.name ? "nav active" : "nav"}
              onClick={() => setPage(p.name)}
            >
              <p.icon size={18} />
              {p.name}
              {page === p.name && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-note">
          <div className="note-symbol">
            <FlaskConical size={19} />
          </div>
          <strong>Evidence over assumptions.</strong>
          <p>A small lab for big questions about browser identity.</p>
          <button
            onClick={() => {
              setPage("Experiments");
              setModal(true);
            }}
          >
            Start an experiment <ArrowUpRight size={14} />
          </button>
        </div>
        <div className="sidebar-bottom">
          <ShieldCheck size={17} />
          <div>
            Private by design<small>Your browser. Your data.</small>
          </div>
          <span className="green-dot" />
        </div>
      </aside>
      <main>
        <header className="topbar">
          <span>
            Workspace <ChevronRight size={13} /> <strong>{page}</strong>
          </span>
          <div>
            <span className="local-badge">
              <span className="green-dot" />
              Local session
            </span>
            <button
              className="icon-button"
              aria-label="Privacy information"
              onClick={() => {
                setError(
                  "Collection runs only when you start it. Observations live in memory, are never uploaded, and disappear on refresh. Export JSON to keep them. Fingerprint hashes are not anonymous identifiers.",
                );
              }}
            >
              <CircleHelp size={18} />
            </button>
            <span className="avatar">FL</span>
          </div>
        </header>
        <div className="content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">BROWSER RESEARCH WORKSPACE</div>
              <h1>
                {page === "My fingerprint"
                  ? "Meet your browser."
                  : page === "Comparison"
                    ? "Spot the difference."
                    : page === "Experiments"
                      ? "Put a hypothesis to the test."
                      : page === "Analytics"
                        ? "Let the signals speak."
                        : "Explore your observations."}
              </h1>
              <p>
                {page === "My fingerprint"
                  ? "Explore the signals your browser shares. Understand what makes it distinct."
                  : page === "Comparison"
                    ? "Compare observations, signal by signal, across sessions and environments."
                    : page === "Experiments"
                      ? "Repeat collection under controlled conditions and inspect the evidence."
                      : page === "Analytics"
                        ? "Measured results from the observations in this session."
                        : "Your local research dataset. Inspect, import, and export observations."}
              </p>
            </div>
            <span className="research-tag">
              <FlaskConical size={14} /> Research preview
            </span>
          </div>
          {error && (
            <div className="notice" role="status">
              <span>{error}</span>
              <button
                className="icon-button"
                aria-label="Dismiss"
                onClick={() => setError("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <input
            type="file"
            ref={file}
            accept=".json,application/json"
            hidden
            onChange={(e) => void importFile(e.target.files?.[0])}
          />
          <div className="stats">
            <Stat
              label="OBSERVATIONS"
              value={observations.length}
              note="Collected in this session"
              icon={Fingerprint}
            />
            <Stat
              label="SIGNAL COLLECTORS"
              value={selected.length}
              note="Independent, configurable signals"
              icon={Layers}
            />
            <Stat
              label="ENVIRONMENTS"
              value={countEnvironments}
              note="Self-reported research labels"
              icon={Globe}
            />
            <Stat
              label="EXPERIMENTS"
              value={experiments.length}
              note="Controlled collection runs"
              icon={FlaskConical}
            />
          </div>
          {page === "My fingerprint" && (
            <>
              <section className="collect-card">
                <div className="orb">
                  <Fingerprint size={52} strokeWidth={1.2} />
                </div>
                <div className="collect-copy">
                  <span className="eyebrow">
                    YOUR BROWSER, UNDER THE MICROSCOPE
                  </span>
                  <h2>
                    {current
                      ? "A closer look at your browser."
                      : "Every browser has a story."}
                  </h2>
                  <p>
                    Collect a snapshot of your browser’s signals.
                    <br />
                    Nothing leaves your device. You’re in control.
                  </p>
                  <div className="collect-meta">
                    <span>
                      <LockKeyhole size={13} /> Local collection only
                    </span>
                    <span>
                      <Check size={14} /> No tracking or cookies
                    </span>
                  </div>
                </div>
                <div className="collect-action">
                  <button
                    className="primary"
                    onClick={() => void collect()}
                    disabled={busy || !selected.length}
                  >
                    {busy ? (
                      <RotateCcw size={16} className="spin" />
                    ) : (
                      <Fingerprint size={17} />
                    )}{" "}
                    {busy
                      ? "Collecting…"
                      : current
                        ? "Collect again"
                        : "Collect fingerprint"}
                    <ArrowRight size={16} />
                  </button>
                  <small>Explicit action. Transparent results.</small>
                </div>
              </section>
              <div className="two-columns">
                <section className="panel signals">
                  <div className="panel-heading">
                    <div>
                      <h2>
                        Browser signals{" "}
                        <span className="count">
                          {signals.length || selected.length}
                        </span>
                      </h2>
                      <p>
                        {current
                          ? "A transparent view of your latest observation."
                          : "Choose which signals to include in your snapshot."}
                      </p>
                    </div>
                    {current && (
                      <button
                        className="text-button"
                        onClick={() =>
                          download("fingerprint.json", current.result)
                        }
                      >
                        <ArrowDownToLine size={15} /> Export
                      </button>
                    )}
                  </div>
                  <div className="signal-table">
                    <div className="table-head">
                      <span>SIGNAL / COLLECTOR</span>
                      <span>STATUS</span>
                      <span>TIME</span>
                    </div>
                    {collectorNames.map((n) => {
                      const s = signals.find((s) => s.name === n),
                        Icon = icons[n];
                      return (
                        <React.Fragment key={n}>
                          <div className="signal-row">
                            <label>
                              <input
                                type="checkbox"
                                checked={selected.includes(n)}
                                disabled={busy}
                                onChange={() =>
                                  setSelected((c) =>
                                    c.includes(n)
                                      ? c.filter((x) => x !== n)
                                      : [...c, n],
                                  )
                                }
                              />
                              <span className="signal-icon">
                                <Icon size={17} />
                              </span>
                              <span>
                                <strong>
                                  {n === "webgl"
                                    ? "WebGL"
                                    : n[0].toUpperCase() + n.slice(1)}
                                </strong>
                                <small>
                                  {
                                    {
                                      browser:
                                        "User agent, language & platform",
                                      display:
                                        "Resolution, pixel ratio & color depth",
                                      hardware: "CPU cores, memory & touch",
                                      environment: "Time zone & locale",
                                      canvas: "Deterministic 2D rendering",
                                      webgl: "Graphics renderer & capabilities",
                                      capabilities: "Supported browser APIs",
                                      automation:
                                        "Controlled automation indicators",
                                    }[n]
                                  }
                                </small>
                              </span>
                            </label>
                            <span className={"status " + (s?.status ?? "idle")}>
                              {s?.status === "success" ? (
                                <Check size={11} />
                              ) : null}
                              {s?.status ?? "Ready"}
                            </span>
                            <button
                              className="timing"
                              disabled={!s}
                              aria-label={`Inspect ${n}`}
                              onClick={() =>
                                setExpanded(expanded === n ? null : n)
                              }
                            >
                              {s ? `${s.durationMs.toFixed(1)} ms` : "—"}
                              <ChevronRight size={13} />
                            </button>
                          </div>
                          {s && expanded === n && (
                            <pre className="signal-detail">
                              {JSON.stringify(s.error ?? s.value, null, 2)}
                            </pre>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                  <div className="panel-footer">
                    <span className="green-dot" /> Unsupported APIs are
                    observations, not failures.
                  </div>
                </section>
                <div className="right-stack">
                  <section className="panel snapshot">
                    <div className="panel-heading">
                      <h2>Snapshot overview</h2>
                      <span className="tiny-tag">
                        {current ? "LIVE" : "AWAITING COLLECTION"}
                      </span>
                    </div>
                    <div className="snapshot-visual">
                      <div
                        className={
                          "fingerprint-ring " + (current ? "filled" : "")
                        }
                      >
                        <Fingerprint size={66} strokeWidth={1} />
                      </div>
                      <span>
                        {current ? "Collection complete" : "Ready when you are"}
                      </span>
                      <p>
                        {current
                          ? `${successful} of ${signals.length} signals available`
                          : "Start a collection to inspect this browser."}
                      </p>
                    </div>
                    <dl>
                      <div>
                        <dt>Collection time</dt>
                        <dd>
                          {current
                            ? current.result.durationMs.toFixed(1) + " ms"
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt>SDK version</dt>
                        <dd>{current?.result.sdkVersion ?? SDK_VERSION}</dd>
                      </div>
                      <div>
                        <dt>Collected at</dt>
                        <dd>
                          {current
                            ? new Date(
                                current.result.collectedAt,
                              ).toLocaleTimeString()
                            : "—"}
                        </dd>
                      </div>
                    </dl>
                    {hash && (
                      <div className="hash">
                        <span>OBSERVATION HASH · SHA-256</span>
                        <code title={hash}>{hash.slice(0, 28)}…</code>
                        <small>A comparison aid, not proof of identity.</small>
                      </div>
                    )}
                  </section>
                  <section className="privacy-card">
                    <ShieldCheck size={22} />
                    <div>
                      <h3>Research with respect.</h3>
                      <p>
                        Your fingerprint stays in this tab. Export only what you
                        choose to share.
                      </p>
                      <button
                        onClick={() =>
                          setError(
                            "No automatic collection, network transmission, persistent storage, or cross-site tracking. Canvas/WebGL may expose distinguishing information. A hash does not anonymize it. Imported files remain local. Refresh or clear the session to discard observations.",
                          )
                        }
                      >
                        Our privacy principles <ArrowUpRight size={13} />
                      </button>
                    </div>
                  </section>
                </div>
              </div>
            </>
          )}
          {page === "Comparison" && (
            <section className="panel padded">
              <div className="panel-heading">
                <div>
                  <h2>Compare two observations</h2>
                  <p>
                    Timing and collection timestamps are excluded from signal
                    equality.
                  </p>
                </div>
              </div>
              <div className="comparison-select">
                <label>
                  BASELINE
                  <select
                    value={left}
                    onChange={(e) => setLeft(e.target.value)}
                  >
                    <option value="">Choose observation</option>
                    {observations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <GitCompareArrows size={24} />
                <label>
                  COMPARE WITH
                  <select
                    value={right}
                    onChange={(e) => setRight(e.target.value)}
                  >
                    <option value="">Choose observation</option>
                    {observations.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {diff.length ? (
                <>
                  <div className="comparison-summary">
                    {diff.filter((d) => d.state === "unchanged").length} /{" "}
                    {diff.length} signals unchanged{" "}
                    <strong>
                      {(
                        (100 *
                          diff.filter((d) => d.state === "unchanged").length) /
                        diff.length
                      ).toFixed(0)}
                      % similarity
                    </strong>
                  </div>
                  {diff.map((d) => (
                    <div className="diff" key={d.name}>
                      <h3>
                        {d.name}
                        <span
                          className={
                            "status " +
                            (d.state === "unchanged" ? "success" : "error")
                          }
                        >
                          {d.state}
                        </span>
                      </h3>
                      <div>
                        <pre>
                          {JSON.stringify(d.before?.value ?? null, null, 2)}
                        </pre>
                        <pre>
                          {JSON.stringify(d.after?.value ?? null, null, 2)}
                        </pre>
                      </div>
                    </div>
                  ))}
                </>
              ) : (
                <Empty
                  icon={GitCompareArrows}
                  title="Two snapshots, one clearer picture."
                  text="Collect or import at least two observations, then choose them above."
                />
              )}
            </section>
          )}
          {page === "Experiments" && (
            <section className="panel padded">
              <div className="panel-heading">
                <div>
                  <h2>Research experiments</h2>
                  <p>Define the hypothesis before running the collection.</p>
                </div>
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => setModal(true)}
                >
                  <Plus size={16} /> New experiment
                </button>
              </div>
              {busy && <p role="status">Running collection…</p>}
              {experiments.length ? (
                experiments.map((e) => (
                  <div className="experiment" key={e.id}>
                    <div>
                      <span className="eyebrow">
                        REPEATED COLLECTION · {e.runs} RUNS
                      </span>
                      <h3>{e.name}</h3>
                      <p>{e.hypothesis}</p>
                      <small>
                        {e.environment} ·{" "}
                        {new Date(e.createdAt).toLocaleString()}
                      </small>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => {
                        const batch = observations.filter((o) =>
                          e.observationIds.includes(o.id),
                        );
                        download(`experiment-${e.id}.json`, {
                          ...e,
                          observations: batch,
                        });
                      }}
                    >
                      <ArrowDownToLine size={15} /> Export results
                    </button>
                  </div>
                ))
              ) : (
                <Empty
                  icon={FlaskConical}
                  title="Good research starts with a question."
                  text="Run 2–20 snapshots in this tab to measure short-term repeatability. Restarts and cross-browser tests require separately imported observations."
                />
              )}
              <div className="method-note">
                <strong>Know what you’re measuring</strong>
                <p>
                  Same-page repetition measures short-term repeatability. It
                  cannot establish stability across restarts or device
                  uniqueness. Label each environment consistently and document
                  any changed conditions.
                </p>
              </div>
            </section>
          )}
          {page === "Analytics" && (
            <section className="panel padded">
              <div className="panel-heading">
                <div>
                  <h2>Signal information & performance</h2>
                  <p>
                    Empirical Shannon entropy within this session’s sample.
                    Correlated signals must not be summed.
                  </p>
                </div>
              </div>
              {observations.length ? (
                <>
                  <div className="latency">
                    <Stat
                      label="MEDIAN COLLECTION"
                      value={
                        percentile(
                          observations.map((o) => o.result.durationMs),
                          0.5,
                        ).toFixed(1) + " ms"
                      }
                      note={`${observations.length} observations`}
                      icon={Activity}
                    />
                    <Stat
                      label="P95 COLLECTION"
                      value={
                        percentile(
                          observations.map((o) => o.result.durationMs),
                          0.95,
                        ).toFixed(1) + " ms"
                      }
                      note="Nearest-rank percentile"
                      icon={Activity}
                    />
                    <Stat
                      label="P99 COLLECTION"
                      value={
                        percentile(
                          observations.map((o) => o.result.durationMs),
                          0.99,
                        ).toFixed(1) + " ms"
                      }
                      note="Descriptive, small sample"
                      icon={Activity}
                    />
                  </div>
                  {[...valuesByName].map(([n, c]) => {
                    const total = [...c.values()].reduce((a, b) => a + b, 0),
                      entropy = -[...c.values()].reduce(
                        (h, v) => h + (v / total) * Math.log2(v / total),
                        0,
                      );
                    return (
                      <div className="analytics-row" key={n}>
                        <strong>{n}</strong>
                        <div className="bar">
                          <span
                            style={{
                              width: `${Math.max(1, (entropy / Math.max(1, Math.log2(total))) * 100)}%`,
                            }}
                          />
                        </div>
                        <span>{entropy.toFixed(3)} bits</span>
                        <small>
                          {c.size} distinct / {total} observed
                        </small>
                      </div>
                    );
                  })}
                  <div className="method-note">
                    <strong>Sample statistics, not population claims</strong>
                    <p>
                      Repeated observations of one environment are dependent
                      samples. Missing collectors are excluded per signal;
                      unsupported and error statuses are separate values.
                      Entropy here does not estimate global uniqueness.
                    </p>
                  </div>
                </>
              ) : (
                <Empty
                  icon={Activity}
                  title="Evidence comes first."
                  text="Collect or import observations to calculate entropy and latency. No synthetic research results are shown."
                />
              )}
            </section>
          )}
          {page === "Dataset explorer" && (
            <section className="panel padded">
              <div className="panel-heading">
                <div>
                  <h2>
                    Session dataset{" "}
                    <span className="count">{observations.length}</span>
                  </h2>
                  <p>Kept in memory. Download to retain your research.</p>
                </div>
                <div className="actions">
                  <button
                    className="secondary"
                    onClick={() => file.current?.click()}
                  >
                    <Upload size={15} /> Import JSON
                  </button>
                  <button
                    className="primary"
                    disabled={!observations.length}
                    onClick={() => download("observations.json", observations)}
                  >
                    <ArrowDownToLine size={15} /> Export all
                  </button>
                </div>
              </div>
              <label className="search">
                <Search size={16} />
                <input
                  placeholder="Search observations or environments…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              {observations.length ? (
                observations
                  .filter((o) =>
                    (o.label + " " + o.environment)
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  )
                  .map((o) => (
                    <div className="dataset-row" key={o.id}>
                      <span className="signal-icon">
                        <Fingerprint size={18} />
                      </span>
                      <div>
                        <strong>{o.label}</strong>
                        <small>
                          {o.environment} ·{" "}
                          {new Date(o.result.collectedAt).toLocaleString()}
                        </small>
                      </div>
                      <span>{o.result.signals.length} signals</span>
                      <button
                        className="icon-button"
                        aria-label={`Export ${o.label}`}
                        onClick={() => download(`${o.id}.json`, o)}
                      >
                        <ArrowDownToLine size={17} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={`Delete ${o.label}`}
                        onClick={() => {
                          setObservations((os) =>
                            os.filter((x) => x.id !== o.id),
                          );
                          if (current?.id === o.id) {
                            setCurrent(undefined);
                            setHash("");
                          }
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
              ) : (
                <Empty
                  icon={Database}
                  title="A clean slate for your research."
                  text="Collected observations appear here. You can also import SDK JSON or observation arrays from the experiment runner."
                />
              )}
              <button
                className="text-button clear"
                disabled={!observations.length}
                onClick={() => {
                  setObservations([]);
                  setCurrent(undefined);
                  setExperiments([]);
                  setHash("");
                  setLeft("");
                  setRight("");
                }}
              >
                Clear session data
              </button>
            </section>
          )}
          <footer>
            <span>
              <span className="green-dot" /> Built for curiosity. Designed for
              privacy.
            </span>
            <span>
              Open-source research <span className="footer-divider">/</span>{" "}
              Fingerprint Lab © {new Date().getFullYear()}
            </span>
          </footer>
        </div>
      </main>
      {modal && (
        <div className="modal-backdrop">
          <form
            className="modal"
            onSubmit={(e) => {
              e.preventDefault();
              void runExperiment();
            }}
          >
            <div className="panel-heading">
              <h2>New experiment</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Close"
                onClick={() => setModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <label>
              Experiment name
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Hypothesis
              <textarea
                required
                value={hypothesis}
                onChange={(e) => setHypothesis(e.target.value)}
              />
            </label>
            <label>
              Environment label
              <input
                required
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
              />
            </label>
            <label>
              Collection runs (2–20)
              <input
                type="number"
                min={2}
                max={20}
                required
                value={runs}
                onChange={(e) => setRuns(Number(e.target.value))}
              />
            </label>
            <p>
              {selected.length} enabled collectors. All results stay in memory
              in this tab.
            </p>
            <button className="primary" disabled={busy || !selected.length}>
              <Play size={15} /> Run experiment
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
function Stat({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value: string | number;
  note: string;
  icon: typeof Cpu;
}) {
  return (
    <div className="stat">
      <div>
        <span>{label}</span>
        <Icon size={17} />
      </div>
      <strong>{value}</strong>
      <small>{note}</small>
    </div>
  );
}
function Empty({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Cpu;
  title: string;
  text: string;
}) {
  return (
    <div className="empty">
      <Icon size={35} strokeWidth={1.2} />
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
