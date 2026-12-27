import { useParams } from "@solidjs/router";
import { createMemo, createSignal, refresh } from "solid-js";
import Screen from "../../ui/screens/Tournament/Tournament";
import type { Report, ReportInput, ReportStatus } from "../../ui/screens/Tournament/Tournament.types";
import { readIsHost, readTournament } from "../../data/read/tournament";
import { writeResult } from "../../data/write/result";
import { arrival, whenReady } from "../arrival";
import { lang } from "../lang";
import { checkReport, withAnswers } from "../rules";
export default function Tournament() {
  const params = useParams();
  const slug = () => params.slug ?? "";
  const live = createMemo(() => { const s = slug(); return arrival(() => readTournament(s)); }, { loadingValue: { is: "loading" } });
  const isHost = createMemo(() => readIsHost(slug()), { loadingValue: false });
  const view = createMemo(() => whenReady(live(), (t) => withAnswers(t, isHost())));
  const [reportId, setReportId] = createSignal<string | null>(null);
  const [status, setStatus] = createSignal<ReportStatus>("idle");
  const report = createMemo((): Report | null => { const id = reportId(); if (!id) return null; const a = view(); const match = a.is === "ready" ? a.value.matches.find((m) => m.id === id) : null; return match ? { match, status: status() } : null; });
  const send = async (input: ReportInput) => {
    const match = report()?.match;
    if (!match || !input.winnerId) return;
    const problem = checkReport(match, input);
    if (problem) { setStatus(problem); return; }
    setStatus("sending");
    const answer = await writeResult({ ...input, winnerId: input.winnerId });
    if (answer === "ok") setReportId(null); else setStatus(answer);
  };
  return <Screen lang={lang()} tournament={view()} report={report()} onRetry={() => refresh(live)} onReportOpen={(id) => { setStatus("idle"); setReportId(id); }} onReportClose={() => setReportId(null)} onReportSend={send} />;
}
