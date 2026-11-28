import { useState } from "react";
import { submitShipments } from "../api/client";
import type { ApiError } from "../api/client";
import type { SubmitResult } from "../api/types";
import { ErrorNotice } from "../components/ErrorNotice";
import { LogPanel } from "../components/LogPanel";
import { NoteForm } from "../components/NoteForm";
import { SubmitResultView } from "../components/SubmitResultView";
import { labels } from "../labels";

const text = labels.upload;

export function Cargar() {
  const [notes, setNotes] = useState<unknown[] | null>(null); // the list read from the chosen file
  const [fileError, setFileError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  const chooseFile = async (file: File | undefined) => {
    setNotes(null);
    setFileError(null);
    if (!file) return;
    let content: unknown;
    try {
      content = JSON.parse(await file.text());
    } catch {
      return setFileError(text.file.notJson);
    }
    if (Array.isArray(content)) setNotes(content);
    else setFileError(text.file.notList);
  };

  const send = async (list: unknown[]) => {
    setSending(true);
    setError(null);
    try {
      setResult(await submitShipments(list));
    } catch (e) {
      setResult(null);
      setError(e as ApiError);
    }
    setSending(false);
  };

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-semibold">{text.title}</h1>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">{text.file.title}</h2>
        <label className="flex flex-col text-sm">
          {text.file.input}
          <input type="file" accept=".json,application/json" onChange={(e) => chooseFile(e.target.files?.[0])} />
        </label>
        {fileError && (
          <p role="alert" className="rounded bg-red-50 px-3 py-2 text-red-800">
            {fileError}
          </p>
        )}
        {notes && (
          <div className="flex items-center gap-3">
            <p>{text.file.ready(notes.length)}</p>
            <button
              disabled={sending}
              onClick={() => send(notes)}
              className="rounded bg-slate-900 px-4 py-2 text-white enabled:hover:bg-slate-700 disabled:opacity-50"
            >
              {text.file.send}
            </button>
          </div>
        )}
      </div>

      <NoteForm disabled={sending} onSubmit={(note) => send([note])} />

      {sending && <p role="status">{text.sending}</p>}
      {error && <ErrorNotice error={error} />}
      {result && <SubmitResultView result={result} />}
      {result && <LogPanel title={text.result.log} filter={{ batch_id: result.batch_id }} />}
    </section>
  );
}
