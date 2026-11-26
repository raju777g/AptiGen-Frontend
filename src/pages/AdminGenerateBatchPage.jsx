import { useRef, useState } from "react";
import { api } from "../api/client";
import AdminWorkspaceLayout from "../components/AdminWorkspaceLayout";
import { compressImageIfNeeded } from "../utils/compressImage";

const input = "mt-1 w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-violet-400";
const blank = { questionText: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A", topic: "" };

export default function AdminGenerateBatchPage() {
  const inputRef = useRef(null);
  const [files, setFiles] = useState([]), [questions, setQuestions] = useState([]);
  const [title, setTitle] = useState(""), [count, setCount] = useState(10), [seconds, setSeconds] = useState(120);
  const [timerMode, setTimerMode] = useState("STANDARD"), [mode, setMode] = useState("AUTO"), [mockCost, setMockCost] = useState(10);
  const [fromNotes, setFromNotes] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const addFiles = (chosen) => setFiles((old) => [...old, ...chosen.filter((file) => file.type.startsWith("image/"))]);
  const extract = async (event) => {
    event.preventDefault(); if (!files.length) return setError("Upload at least one image for this batch.");
    setBusy(true); setError(""); setNotice("");
    try {
      const form = new FormData(); for (const file of await Promise.all(files.map(compressImageIfNeeded))) form.append("images", file);
      form.append("mode", mode); form.append("questionCount", String(count));
      const { data } = await api.post("/generate/questions", form, { headers: { "Content-Type": "multipart/form-data" } });
      const added = (data.questions || []).map((q) => ({ ...blank, ...q, id: crypto.randomUUID() }));
      setQuestions((old) => [...old, ...added]); setFromNotes((old) => old || data.sourceType === "NOTES"); setFiles([]);
      setNotice(`${added.length} question${added.length === 1 ? "" : "s"} added. Add another batch or review below.`);
    } catch (e) { setError(e.response?.data?.message || "Could not extract questions from these images."); } finally { setBusy(false); }
  };
  const update = (id, field, value) => setQuestions((old) => old.map((q) => q.id === id ? { ...q, [field]: value } : q));
  const createFinal = async () => {
    if (!title.trim()) return setError("Add a mock test title before creating the final test.");
    if (!questions.length) return setError("Extract at least one question first.");
    if (!Number.isInteger(Number(mockCost)) || Number(mockCost) < 0) return setError("Mock test cost must be a whole number of zero or more coins.");
    if (questions.some((q) => !q.questionText.trim() || ["A", "B", "C", "D"].some((key) => !q[`option${key}`]?.trim()))) return setError("Complete the question text and all four options before submitting.");
    setBusy(true); setError(""); setNotice("");
    try { await api.post("/generate/final", { title: title.trim(), timerMode, secondsPerQuestion: Number(seconds), mockCostCoins: Number(mockCost), generatedFromNotes: fromNotes, questions: questions.map(({ id, ...q }) => q) }); setQuestions([]); setFiles([]); setTitle(""); setNotice("Final mock test created successfully. It is available in My Tests."); }
    catch (e) { setError(e.response?.data?.message || "Could not create the final mock test."); } finally { setBusy(false); }
  };
  return <AdminWorkspaceLayout title="Generate Mock Test"><div className="max-w-5xl space-y-6">
    <section className="rounded-3xl border border-violet-400/25 bg-gradient-to-br from-[#12183b] to-[#17112f] p-6 shadow-2xl"><p className="text-sm text-violet-200">Batch question collection</p><h2 className="mt-2 text-2xl font-bold">Build a long mock test in batches</h2><p className="mt-2 text-sm text-slate-400">Questions stay temporary until you click Create Final Mock Test.</p>
      <label className="mt-5 block text-sm">Mock test title<input className={input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Full Aptitude Mock Test 1" /></label>
      <form onSubmit={extract} className="mt-4 space-y-4"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"><label className="block text-sm">Questions in this batch<input type="number" min="1" max="30" className={input} value={count} onChange={(e) => setCount(e.target.value)} /></label><label className="block text-sm">Extraction method<select className={input} value={mode} onChange={(e) => setMode(e.target.value)}><option value="AUTO">Auto (OCR / AI)</option><option value="ENGLISH_PRINTED">OCR + AI (printed English)</option><option value="HANDWRITTEN_OR_OTHER_LANGUAGE">AI vision (handwriting / other language)</option></select></label><label className="block text-sm">Timer<select className={input} value={timerMode} onChange={(e) => setTimerMode(e.target.value)}><option value="STANDARD">Standard</option><option value="SPEED">Speed</option><option value="CUSTOM">Custom</option></select></label><label className="block text-sm">Seconds per question<input type="number" min="5" max="3600" className={input} value={seconds} onChange={(e) => setSeconds(e.target.value)} /></label><label className="block text-sm">Mock test cost (coins)<input type="number" min="0" max="100000" className={input} value={mockCost} onChange={(e) => setMockCost(e.target.value)} /><span className="mt-1 block text-xs text-slate-500">Charged when a user starts this mock</span></label></div><div className="grid gap-3 sm:grid-cols-2"><button type="button" onClick={() => inputRef.current?.click()} className="rounded-2xl border border-dashed border-violet-400/50 bg-violet-500/10 px-4 py-5 text-sm text-violet-200">＋ Choose images ({files.length})</button><button disabled={busy} className="rounded-2xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-3 font-semibold disabled:opacity-50">{busy ? "Extracting…" : questions.length ? "Add More Questions" : "Extract Questions"}</button></div><input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(Array.from(e.target.files || [])); e.target.value = ""; }} />{files.length > 0 && <div className="flex flex-wrap gap-2">{files.map((file, i) => <span key={`${file.name}-${i}`} className="rounded-lg bg-slate-950/70 px-3 py-2 text-xs text-slate-300">{file.name}<button type="button" className="ml-2 text-rose-300" onClick={() => setFiles((old) => old.filter((_, j) => i !== j))}>×</button></span>)}</div>}</form>{(error || notice) && <p className={`mt-4 rounded-xl p-3 text-sm ${error ? "bg-rose-500/10 text-rose-200" : "bg-emerald-500/10 text-emerald-200"}`}>{error || notice}</p>}
    </section>
    <section className="rounded-3xl border border-white/10 bg-slate-900/80 p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-slate-400">Temporary collection</p><h2 className="text-xl font-bold">Review and edit questions ({questions.length})</h2></div><button type="button" disabled={busy || !questions.length} onClick={createFinal} className="rounded-xl bg-emerald-500 px-4 py-3 font-semibold text-slate-950 disabled:opacity-40">Create Final Mock Test</button></div>
      {!questions.length ? <p className="mt-5 rounded-xl border border-dashed border-slate-700 p-8 text-center text-sm text-slate-500">Your extracted questions will appear here.</p> : <div className="mt-5 space-y-4">{questions.map((q, i) => <article key={q.id} className="rounded-2xl border border-slate-700 bg-slate-950/50 p-4"><div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Question {i + 1}</h3><button type="button" onClick={() => setQuestions((old) => old.filter((item) => item.id !== q.id))} className="text-xs text-rose-300">Remove</button></div><textarea className={`${input} min-h-20`} value={q.questionText} onChange={(e) => update(q.id, "questionText", e.target.value)} placeholder="Question text" /><div className="mt-3 grid gap-2 sm:grid-cols-2">{["A", "B", "C", "D"].map((key) => <label key={key} className={`flex items-center gap-2 rounded-xl border p-2 ${q.correctOption === key ? "border-emerald-400/70 bg-emerald-400/10" : "border-slate-700"}`}><input type="radio" name={`correct-${q.id}`} checked={q.correctOption === key} onChange={() => update(q.id, "correctOption", key)} /><span className="text-xs font-bold">{key}</span><input className="w-full bg-transparent text-sm outline-none" value={q[`option${key}`] || ""} onChange={(e) => update(q.id, `option${key}`, e.target.value)} placeholder={`Option ${key}`} /></label>)}</div><p className="mt-2 text-xs text-emerald-300">Correct answer: Option {q.correctOption}</p></article>)}</div>}
    </section>
  </div></AdminWorkspaceLayout>;
}
