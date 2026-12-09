"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { UPDATES } from "@/content/updates";
import { UPDATES_MANAGE as COPY } from "@/content/updatesManage";
import styles from "./UpdatesForm.module.css";
import neutral from "./Neutral.module.css";

type Action = "inspect" | "confirm" | "preferences" | "unsubscribe";
type Subscription = "requested" | "subscribed" | "suppressed";
type Failure = "invalid_link" | "expired_link" | "unavailable";
interface Result { status: Subscription; topics?: string[]; token?: string; purpose?: "confirm" | "manage"; }
interface Props { endpoint: string; }

export function UpdatesManageForm({ endpoint }: Props) {
  const token = useRef<string | null>(null);
  const [record, setRecord] = useState<Result | null>(null);
  const [topic, setTopic] = useState("both");
  const [pending, setPending] = useState(true);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [saved, setSaved] = useState(false);
  const busy = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const status = useRef<HTMLDivElement>(null);

  async function request(action: Action, signal: AbortSignal): Promise<Result> {
    if (!token.current) throw new Error("invalid_link");
    if (!endpoint) throw new Error("unavailable");
    const response = await fetch(endpoint, {
      method: "POST", credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", signal,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, token: token.current, ...(action === "preferences" ? { topic } : {}) }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error === "invalid_link" || data.error === "expired_link" ? data.error : "unavailable");
    if (!["requested", "subscribed", "suppressed"].includes(data.status)) throw new Error("unavailable");
    return data;
  }
  function accept(data: Result) {
    if (data.token) token.current = data.token;
    setRecord(data);
    if (data.topics) setTopic(data.topics.includes("ascent") && data.topics.includes("derive") ? "both" : data.topics.includes("ascent") ? "ascent" : "derive");
  }
  function reject(error: unknown) {
    const message = error instanceof Error ? error.message : "unavailable";
    setFailure(message === "invalid_link" || message === "expired_link" ? message : "unavailable");
  }
  useEffect(() => {
    if (token.current === null) {
      token.current = new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
    const abort = new AbortController();
    controller.current = abort;
    const timeout = setTimeout(() => abort.abort(), 20000);
    // Inspect is read-only. Email scanners and page loads cannot confirm or unsubscribe.
    request("inspect", abort.signal).then(data => { if (!abort.signal.aborted) accept(data); })
      .catch(error => { if (!abort.signal.aborted) reject(error); })
      .finally(() => { clearTimeout(timeout); if (!abort.signal.aborted) setPending(false); });
    const onTimeout = () => { setFailure("unavailable"); setPending(false); };
    abort.signal.addEventListener("abort", onTimeout);
    return () => { abort.signal.removeEventListener("abort", onTimeout); abort.abort(); controller.current?.abort(); clearTimeout(timeout); };
    // The endpoint is fixed at build time; never reread capability tokens from navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (!pending) status.current?.focus(); }, [pending]);

  async function act(action: Action) {
    if (busy.current) return;
    busy.current = true;
    setPending(true); setFailure(null); setSaved(false);
    const abort = new AbortController(); controller.current = abort;
    const timeout = setTimeout(() => abort.abort(), 20000);
    try { accept(await request(action, abort.signal)); setSaved(action === "preferences"); }
    catch (error) { reject(error); }
    finally { clearTimeout(timeout); busy.current = false; setPending(false); }
  }
  const invalid = failure === "invalid_link" || failure === "expired_link";
  return <>
    <div ref={status} tabIndex={-1} role="status" aria-live="polite" className={styles.status}>
      {pending ? <p>{record ? COPY.working : COPY.checking}</p> : failure ? <p>{failure === "invalid_link" ? COPY.invalid : failure === "expired_link" ? COPY.expired : COPY.unavailable}</p> : record && <>
        <h2>{record.status === "suppressed" ? COPY.suppressedTitle : record.status === "subscribed" ? COPY.subscribedTitle : COPY.confirmTitle}</h2>
        <p>{record.status === "suppressed" ? COPY.suppressedBody : record.status === "subscribed" ? COPY.subscribedBody : record.purpose === "manage" ? COPY.pendingManage : COPY.confirmBody}</p>
        {saved && <p>{COPY.saved}</p>}
      </>}
    </div>
    {invalid && <Link href={COPY.requestHref} className={neutral.textLink}>{COPY.request}</Link>}
    {failure === "unavailable" && <button type="button" className={neutral.secondary} disabled={pending} onClick={() => act("inspect")}>{COPY.retry}</button>}
    {record && !invalid && record.status !== "suppressed" && <fieldset disabled={pending} className={styles.fields} aria-busy={pending}>
      {record.status === "requested" && record.purpose === "confirm" && <button type="button" className={`${neutral.primary} ${styles.submit}`} onClick={() => act("confirm")}>{COPY.confirm}</button>}
      {record.status === "subscribed" && <form className={styles.form} onSubmit={event => { event.preventDefault(); void act("preferences"); }}>
        <label className={styles.field} htmlFor="manage-topic">{UPDATES.topic}<select id="manage-topic" value={topic} onChange={event => setTopic(event.target.value)}>{UPDATES.topics.map(item => <option value={item.value} key={item.value}>{item.label}</option>)}</select></label>
        <button className={`${neutral.primary} ${styles.submit}`} type="submit">{COPY.save}</button>
      </form>}
      <button type="button" className={`${neutral.secondary} ${styles.submit}`} onClick={() => act("unsubscribe")}>{COPY.unsubscribe}</button>
    </fieldset>}
    <p className={styles.note}>{COPY.privacy}</p>
    <a className={neutral.textLink} href={UPDATES.emailHref}>{UPDATES.emailLink}</a>
    <noscript><p>{COPY.noScript}</p></noscript>
  </>;
}
