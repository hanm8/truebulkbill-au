"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import styles from "./practice.module.css";

type Policy = {
  billing: "all" | "conditional" | "private" | "unknown";
  childUnder: number | null;
  pension: boolean;
  healthCare: boolean;
  dva: boolean;
  weekdaysOnly: boolean;
  selectedDoctors: boolean;
  newPatients: "yes" | "no" | "unknown";
  standardFee: number | null;
  note: string;
};
type Practice = {
  clinic: { name: string; address: string; website: string | null; phone: string | null };
  policy: Policy;
  confirmedAt: string | null;
};
type Status = "loading" | "missing" | "ready" | "invalid" | "unavailable" | "submitted";

export default function PracticeForm() {
  const token = useRef<string | null>(null);
  const initialized = useRef(false);
  const submitting = useRef(false);
  const [status, setStatus] = useState<Status>("loading");
  const [practice, setPractice] = useState<Practice | null>(null);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [attested, setAttested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // Reuse the in-memory value on React Strict Mode's second effect setup.
    if (!initialized.current) {
      initialized.current = true;
      token.current = new URLSearchParams(window.location.hash.slice(1)).get("token");
      if (window.location.hash)
        window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    if (!token.current) {
      setStatus("missing");
      return;
    }
    const controller = new AbortController();
    setStatus("loading");
    let timedOut = false;
    const timeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 20000);
    fetch("/api/practice", {
      headers: { Authorization: "Bearer " + token.current },
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal: controller.signal,
    })
      .then(async (res) => {
        if (controller.signal.aborted) return;
        if (res.status === 401) {
          setStatus("invalid");
          return;
        }
        if (res.status === 409) {
          setStatus("submitted");
          return;
        }
        if (!res.ok) {
          setStatus("unavailable");
          return;
        }
        const data: Practice = await res.json();
        if (controller.signal.aborted) return;
        if (
          !data?.clinic?.name ||
          !data.clinic.address ||
          !data.policy ||
          !["all", "conditional", "private", "unknown"].includes(data.policy.billing) ||
          !["yes", "no", "unknown"].includes(data.policy.newPatients)
        ) {
          setStatus("unavailable");
          return;
        }
        setPractice(data);
        setPolicy(data.policy);
        setStatus("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted || timedOut) setStatus("unavailable");
      })
      .finally(() => window.clearTimeout(timeout));
    function cleanup() {
      window.clearTimeout(timeout);
      controller.abort();
    }
    return cleanup;
  }, [attempt]);

  function update<K extends keyof Policy>(key: K, value: Policy[K]) {
    setAttested(false);
    setError("");
    setPolicy((old) => {
      if (!old) return old;
      if (key === "billing" && value !== old.billing) {
        return {
          ...old,
          billing: value as Policy["billing"],
          childUnder: null,
          pension: false,
          healthCare: false,
          dva: false,
          weekdaysOnly: false,
          selectedDoctors: false,
          note: "",
        };
      }
      return { ...old, [key]: value };
    });
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!policy || !attested || !token.current || submitting.current) return;
    const problems: string[] = [];
    for (const input of e.currentTarget.querySelectorAll<HTMLInputElement>('input[type="number"]')) {
      if (input.validity.badInput)
        problems.push(
          input.name === "childUnder"
            ? "Enter a whole child age limit from 1 to 19."
            : "Enter a valid standard consultation fee.",
        );
    }
    if (
      policy.childUnder !== null &&
      (!Number.isInteger(policy.childUnder) || policy.childUnder < 1 || policy.childUnder > 19)
    )
      problems.push("Enter a child age limit from 1 to 19, or leave it blank.");
    if (
      policy.standardFee !== null &&
      (!Number.isFinite(policy.standardFee) ||
        policy.standardFee < 0 ||
        policy.standardFee > 5000 ||
        Number(policy.standardFee.toFixed(2)) !== policy.standardFee)
    )
      problems.push("Enter a fee from A$0 to A$5,000 with up to two decimal places, or leave it blank.");
    if (policy.note.length > 450 || /[<>\u0000-\u0008\u000b-\u001f]/.test(policy.note))
      problems.push("Use up to 450 characters of plain text in the private note, without angle brackets.");
    if (
      policy.billing === "conditional" &&
      policy.childUnder === null &&
      ![policy.pension, policy.healthCare, policy.dva, policy.weekdaysOnly, policy.selectedDoctors].some(Boolean) &&
      !policy.note.trim()
    )
      problems.push(
        "For conditional billing, select at least one condition, enter a child age limit, or add a private note.",
      );
    if (problems.length) {
      setError(problems.join(" "));
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/practice", {
        method: "POST",
        headers: { Authorization: "Bearer " + token.current, "Content-Type": "application/json" },
        body: JSON.stringify({ policy, attested: true }),
        cache: "no-store",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(30000),
      });
      if (res.ok || res.status === 409) {
        setStatus("submitted");
        return;
      }
      if (res.status === 401) {
        setStatus("invalid");
        return;
      }
      setError(
        res.status === 503
          ? "The service is temporarily unavailable. Please try again."
          : res.status === 400
            ? "Some billing details were not accepted. Check the age, fee, conditions and private note, then try again."
            : "We couldn’t submit your update. Please try again.",
      );
    } catch {
      setError("Connection failed. Please try again.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const flags: [keyof Pick<Policy, "pension" | "healthCare" | "dva" | "weekdaysOnly" | "selectedDoctors">, string][] = [
    ["pension", "Pension card holders"],
    ["healthCare", "Health Care card holders"],
    ["dva", "DVA patients"],
    ["weekdaysOnly", "Weekdays only"],
    ["selectedDoctors", "Selected doctors only"],
  ];

  return (
    <section className={styles.page}>
      <div className={styles.eyebrow}>TrueBulkBill AU · Clinic portal</div>
      <h1>Update your clinic’s billing information</h1>
      <p className={styles.intro}>Review your clinic’s details and submit your billing policy for review.</p>
      {status === "loading" && <p role="status">Loading clinic details…</p>}
      {status === "missing" && (
        <div className={styles.panel} role="status">
          <h2>Clinic link required</h2>
          <p>
            Open the private link provided to your clinic. Ask your clinic’s usual TrueBulkBill contact for a new
            invitation if you don’t have one.
          </p>
        </div>
      )}
      {status === "invalid" && (
        <div className={styles.panel} role="alert">
          <h2>Link unavailable</h2>
          <p>This link is invalid or has expired. Please request a new clinic link.</p>
        </div>
      )}
      {status === "unavailable" && (
        <div className={styles.panel} role="alert">
          <h2>Temporarily unavailable</h2>
          <p>We couldn’t load your clinic details.</p>
          <button className={styles.primary} onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </button>
        </div>
      )}
      {status === "submitted" && (
        <div className={styles.panel} role="status">
          <h2>Update submitted</h2>
          <p>Your update has been submitted for review. Publication depends on the review outcome.</p>
        </div>
      )}
      {status === "ready" && practice && policy && (
        <form className={styles.form} onSubmit={submit} noValidate>
          <div className={styles.panel}>
            <h2>{practice.clinic.name}</h2>
            <p>{practice.clinic.address}</p>
            {practice.clinic.phone && <p>Phone · {practice.clinic.phone}</p>}
            {practice.clinic.website && <p>Website · {practice.clinic.website}</p>}
            {practice.confirmedAt && <p>Last confirmed · {practice.confirmedAt}</p>}
          </div>
          <fieldset className={styles.panel}>
            <legend>Billing policy</legend>
            <label className={styles.field}>
              Billing arrangement
              <select value={policy.billing} onChange={(e) => update("billing", e.target.value as Policy["billing"])}>
                <option value="all">Bulk billing for all eligible Medicare consultations</option>
                <option value="conditional">Bulk billing under certain conditions</option>
                <option value="private">Private billing</option>
                <option value="unknown">Not confirmed</option>
              </select>
            </label>
            {policy.billing === "conditional" && (
              <div className={styles.conditions}>
                <p>
                  Specify who or when the clinic bulk bills. Select at least one condition or explain it in the private
                  note.
                </p>
                <label className={styles.field}>
                  Children under age
                  <input
                    name="childUnder"
                    type="number"
                    min="1"
                    max="19"
                    step="1"
                    value={policy.childUnder ?? ""}
                    onChange={(e) => update("childUnder", e.target.value === "" ? null : Number(e.target.value))}
                  />
                  <small>Leave blank if not applicable. For ages 16 and under, enter 17.</small>
                </label>
                <div className={styles.checks}>
                  {flags.map(([key, label]) => (
                    <label key={key}>
                      <input type="checkbox" checked={policy[key]} onChange={(e) => update(key, e.target.checked)} />
                      {label}
                    </label>
                  ))}
                </div>
              </div>
            )}
            <label className={styles.field}>
              Accepting new patients
              <select
                value={policy.newPatients}
                onChange={(e) => update("newPatients", e.target.value as Policy["newPatients"])}
              >
                <option value="yes">Yes</option>
                <option value="no">No</option>
                <option value="unknown">Not confirmed</option>
              </select>
            </label>
            <label className={styles.field}>
              Standard consultation fee (A$)
              <input
                name="standardFee"
                type="number"
                min="0"
                max="5000"
                step="0.01"
                value={policy.standardFee ?? ""}
                onChange={(e) => update("standardFee", e.target.value === "" ? null : Number(e.target.value))}
              />
              <small>Total consultation fee before any Medicare rebate, not the gap. Leave blank if unknown.</small>
            </label>
            <label className={styles.field}>
              Private note
              <textarea maxLength={450} rows={4} value={policy.note} onChange={(e) => update("note", e.target.value)} />
              <small>
                Private to the review team and excluded from the public listing. Up to 450 characters. Do not include
                patient names or health information.
              </small>
            </label>
          </fieldset>
          <div className={styles.panel}>
            <p className={styles.notice}>
              After review, the public listing may show your policy and a dated Official clinic update badge. No patient
              information.
            </p>
            <label className={styles.attest}>
              <input required type="checkbox" checked={attested} onChange={(e) => setAttested(e.target.checked)} />I am
              authorised by this clinic to submit this information and confirm it is accurate to the best of my
              knowledge.
            </label>
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
            <button className={styles.primary} disabled={!attested || busy} type="submit">
              {busy ? "Submitting…" : "Submit for review"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
