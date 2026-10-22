// Dedicated incident registration wizard: Details -> Review -> Done.
// The selected geometry + incident preview stay live on the map behind the
// modal, so Back from any step returns with everything preserved.
import { useState } from "react";

export const INCIDENT_TYPES = [
  "Flood",
  "Road Closure",
  "Traffic Accident",
  "Waterlogging",
  "Fire",
  "Landslide",
  "Infrastructure Damage",
  "Other",
];

export const SEVERITIES = ["Low", "Medium", "High", "Critical"];

const STEP_LABELS = { details: "Incident Details", review: "Review", done: "Registered" };

function FieldError({ error }) {
  return error ? <div className="am-wizard__field-error">{error}</div> : null;
}

export default function IncidentWizard({
  step,
  draft,
  onChange,
  errors,
  busy,
  registerError,
  result,
  affectedCount,
  onBack,
  onContinue,
  onRegister,
  onClose,
}) {
  const [submitted, setSubmitted] = useState(false);

  const showError = (key) => (submitted ? errors[key] : null);
  const errorTitle = submitted ? errors.title : null;

  const set = (key) => (e) => onChange({ [key]: e.target.value });

  return (
    <div className="am-wizard" role="dialog" aria-modal="true" aria-label="Register incident">
      <div className="am-wizard__panel">
        <div className="am-wizard__head">
          <div>
            <div className="am-wizard__eyebrow">
              Register Incident <span className="am-wizard__step">{STEP_LABELS[step]}</span>
            </div>
            <h2 className="am-wizard__title">
              {step === "done" ? "Incident Registered" : "New Incident on the Map"}
            </h2>
          </div>
          {!busy && (
            <button
              type="button"
              className="am-wizard__close"
              aria-label="Close incident wizard"
              onClick={onClose}
            >
              ×
            </button>
          )}
        </div>

        {step === "details" && (
          <form
            id="amWizardForm"
            className="am-wizard__body"
            onSubmit={(e) => {
              e.preventDefault();
              setSubmitted(true);
              onContinue();
            }}
            noValidate
          >
            <div className="am-wizard__section-title">Incident Information</div>

            <label className="am-wizard__field">
              <span className="am-wizard__label">Incident Type *</span>
              <select
                className="am-wizard__input am-wizard__select"
                value={draft.incident_type}
                onChange={set("incident_type")}
              >
                {INCIDENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <FieldError error={showError("incident_type")} />
            </label>

            <label className="am-wizard__field">
              <span className="am-wizard__label">Title *</span>
              <input
                className="am-wizard__input"
                type="text"
                value={draft.title}
                onChange={set("title")}
                placeholder="e.g. Flooding along MG Road"
                maxLength={200}
              />
              <FieldError error={errorTitle} />
            </label>

            <label className="am-wizard__field">
              <span className="am-wizard__label">Description</span>
              <textarea
                className="am-wizard__input am-wizard__textarea"
                value={draft.description}
                onChange={set("description")}
                placeholder="Optional notes about the incident"
                rows={3}
              />
            </label>

            <label className="am-wizard__field">
              <span className="am-wizard__label">Severity *</span>
              <select
                className="am-wizard__input am-wizard__select"
                value={draft.severity}
                onChange={set("severity")}
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <FieldError error={showError("severity")} />
            </label>

            <div className="am-wizard__grid">
              <label className="am-wizard__field">
                <span className="am-wizard__label">Incident Start *</span>
                <input
                  className="am-wizard__input"
                  type="datetime-local"
                  value={draft.starts_at}
                  onChange={set("starts_at")}
                />
                <FieldError error={showError("starts_at")} />
              </label>
              <label className="am-wizard__field">
                <span className="am-wizard__label">Expected End</span>
                <input
                  className="am-wizard__input"
                  type="datetime-local"
                  value={draft.ends_at}
                  onChange={set("ends_at")}
                />
                <FieldError error={showError("ends_at")} />
              </label>
            </div>
          </form>
        )}

        {step === "review" && (
          <div className="am-wizard__body">
            <div className="am-wizard__review-intro">
              Review the incident before registering. The affected roads are
              highlighted on the map behind this window.
            </div>
            <dl className="am-wizard__review">
              {[
                ["Type", draft.incident_type],
                ["Title", draft.title],
                ["Description", draft.description || "—"],
                ["Severity", draft.severity],
                ["Start", formatDateTime(draft.starts_at)],
                ["Expected end", draft.ends_at ? formatDateTime(draft.ends_at) : "—"],
                ["Affected roads", affectedCount != null ? `${affectedCount}` : "—"],
              ].map(([k, v]) => (
                <div className="am-wizard__review-row" key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {registerError && <div className="am-wizard__form-error">{registerError}</div>}
          </div>
        )}

        {step === "done" && (
          <div className="am-wizard__body am-wizard__body--done">
            <div className="am-wizard__done-icon">✓</div>
            <div className="am-wizard__done-title">Incident registered successfully</div>
            <div className="am-wizard__done-meta">
              Incident ID <strong>#{result?.id ?? "—"}</strong> ·{" "}
              {result?.affected_road_count != null
                ? `${result.affected_road_count} affected road${result.affected_road_count === 1 ? "" : "s"}`
                : "affected roads will be calculated"}
            </div>
            <div className="am-wizard__done-note">
              The incident and its affected roads have been saved by the backend.
            </div>
          </div>
        )}

        <div className="am-wizard__foot">
          {step === "details" && (
            <>
              <button type="button" className="am-btn am-btn--ghost" onClick={onBack}>
                Back
              </button>
              <button type="submit" className="am-btn am-btn--primary" form="amWizardForm" onClick={() => setSubmitted(true)}>
                Continue
              </button>
            </>
          )}
          {step === "review" && (
            <>
              <button type="button" className="am-btn am-btn--ghost" onClick={onBack} disabled={busy}>
                Back
              </button>
              <button type="button" className="am-btn am-btn--primary" onClick={onRegister} disabled={busy}>
                {busy ? "Registering…" : "Register Incident"}
              </button>
            </>
          )}
          {step === "done" && (
            <button type="button" className="am-btn am-btn--primary" onClick={onClose}>
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function formatDateTime(v) {
  const d = v ? new Date(v) : null;
  if (!d || Number.isNaN(d.getTime())) return "—";
  const opts = { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" };
  return d.toLocaleString("en-IN", opts);
}