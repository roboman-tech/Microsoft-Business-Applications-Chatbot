import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  CheckSquare,
  FileText,
  Filter,
  FolderOpen,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import {
  deleteLibraryEntries,
  getHealth,
  listDocuments,
  sendChat,
  uploadDocument,
  type DocumentSummary,
} from "./api";

type Tab = "chat" | "documents";

export type ChatTurn = { role: "user" | "assistant"; text: string; isError?: boolean };

function collectProductTags(docs: DocumentSummary[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const d of docs) {
    const plist = d.products ?? [];
    for (const p of plist) {
      const k = p.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(p);
    }
  }
  out.sort((a, b) => a.localeCompare(b));
  return out;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function App() {
  const [tab, setTab] = useState<Tab>("chat");
  const [healthOk, setHealthOk] = useState<boolean | null>(null);
  const [modelReady, setModelReady] = useState(false);
  const [docs, setDocs] = useState<DocumentSummary[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);

  const [chatTurns, setChatTurns] = useState<ChatTurn[]>([]);
  const [chatSources, setChatSources] = useState<Array<Record<string, unknown>>>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [scopeDocIds, setScopeDocIds] = useState<number[]>([]);
  const [productFilters, setProductFilters] = useState<string[]>([]);

  const refreshDocs = useCallback(async () => {
    try {
      setLoadErr(null);
      setDocs(await listDocuments());
    } catch (e) {
      setLoadErr(e instanceof Error ? e.message : "Failed to load library");
    }
  }, []);

  useEffect(() => {
    refreshDocs();
  }, [refreshDocs]);

  useEffect(() => {
    getHealth()
      .then((h) => {
        setHealthOk(true);
        setModelReady(h.model_configured);
      })
      .catch(() => setHealthOk(false));
  }, []);

  const onLibraryDeleted = useCallback((ids: number[]) => {
    setScopeDocIds((s) => s.filter((x) => !ids.includes(x)));
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-zinc-950 bg-mesh">
      <header className="sticky top-0 z-30 border-b border-zinc-800/90 bg-zinc-950/80 backdrop-blur-xl shadow-glass">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-brand-600 to-teal-600 text-white shadow-lift ring-1 ring-white/10">
              <Sparkles className="h-5 w-5" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-semibold text-zinc-100 tracking-tight truncate">
                Microsoft Business Applications
              </h1>
              <p className="text-sm text-zinc-500 mt-0.5 hidden sm:block">
                Dynamics 365 · Power Platform · answers from your release notes
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {healthOk === null && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-800/90 px-3 py-1 text-xs text-zinc-400 ring-1 ring-zinc-700/80">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-violet-400" />
                API…
              </span>
            )}
            {healthOk === false && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-950/80 px-3 py-1 text-xs font-medium text-amber-200 ring-1 ring-amber-800/60">
                <AlertCircle className="h-3.5 w-3.5" />
                Start backend :8000
              </span>
            )}
            {healthOk === true && (
              <span
                className={
                  modelReady
                    ? "inline-flex items-center gap-1.5 rounded-full bg-emerald-950/70 px-3 py-1 text-xs font-medium text-emerald-300 ring-1 ring-emerald-800/50"
                    : "inline-flex items-center gap-1.5 rounded-full bg-amber-950/70 px-3 py-1 text-xs font-medium text-amber-200 ring-1 ring-amber-800/50"
                }
              >
                {modelReady ? (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5" />
                )}
                {modelReady ? "Assistant model ready" : "Add API key in backend .env"}
              </span>
            )}
          </div>
        </div>
        <nav className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 flex gap-2">
          {(
            [
              ["chat", "Chat", MessageSquare],
              ["documents", "Library", FolderOpen],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all ${
                tab === id
                  ? "bg-gradient-to-r from-violet-600 to-brand-600 text-white shadow-md shadow-violet-900/40 ring-1 ring-violet-500/40"
                  : "bg-zinc-900/80 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 border border-zinc-700/80 shadow-sm"
              }`}
            >
              <Icon className="h-4 w-4 opacity-90" />
              {label}
            </button>
          ))}
        </nav>
      </header>

      <main className="flex-1 flex flex-col min-h-0 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className={tab === "chat" ? "flex-1 flex flex-col min-h-0" : "flex-1 min-h-0"}>
          {tab === "chat" && (
            <ChatPanel
              docs={docs}
              onOpenDocs={() => setTab("documents")}
              turns={chatTurns}
              setTurns={setChatTurns}
              sources={chatSources}
              setSources={setChatSources}
              input={chatInput}
              setInput={setChatInput}
              busy={chatBusy}
              setBusy={setChatBusy}
              scopeDocIds={scopeDocIds}
              setScopeDocIds={setScopeDocIds}
              productFilters={productFilters}
              setProductFilters={setProductFilters}
            />
          )}
          {tab === "documents" && (
            <DocumentsPanel
              docs={docs}
              loadErr={loadErr}
              onRefresh={refreshDocs}
              onUploaded={refreshDocs}
              onLibraryDeleted={onLibraryDeleted}
            />
          )}
        </div>
      </main>
    </div>
  );
}

type ChatPanelProps = {
  docs: DocumentSummary[];
  onOpenDocs: () => void;
  turns: ChatTurn[];
  setTurns: Dispatch<SetStateAction<ChatTurn[]>>;
  sources: Array<Record<string, unknown>>;
  setSources: Dispatch<SetStateAction<Array<Record<string, unknown>>>>;
  input: string;
  setInput: Dispatch<SetStateAction<string>>;
  busy: boolean;
  setBusy: Dispatch<SetStateAction<boolean>>;
  scopeDocIds: number[];
  setScopeDocIds: Dispatch<SetStateAction<number[]>>;
  productFilters: string[];
  setProductFilters: Dispatch<SetStateAction<string[]>>;
};

function ChatPanel({
  docs,
  onOpenDocs,
  turns,
  setTurns,
  sources,
  setSources,
  input,
  setInput,
  busy,
  setBusy,
  scopeDocIds: selected,
  setScopeDocIds: setSelected,
  productFilters,
  setProductFilters,
}: ChatPanelProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  const toggleDoc = (id: number) => {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const toggleProductFilter = (label: string) => {
    setProductFilters((s) =>
      s.includes(label) ? s.filter((x) => x !== label) : [...s, label]
    );
  };

  const productTags = collectProductTags(docs);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [turns, busy]);

  const newChat = () => {
    setTurns([]);
    setSources([]);
    setInput("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || busy) return;
    setBusy(true);
    setSources([]);
    setTurns((t) => [...t, { role: "user", text: q }]);
    setInput("");
    try {
      const res = await sendChat(
        q,
        selected.length ? selected : null,
        productFilters.length ? productFilters : null
      );
      if (res.error) {
        setTurns((t) => [
          ...t,
          {
            role: "assistant",
            text: (res.answer || res.error || "Something went wrong.").trim(),
            isError: true,
          },
        ]);
      } else {
        setTurns((t) => [...t, { role: "assistant", text: res.answer || "" }]);
      }
      setSources(res.sources || []);
    } catch (e) {
      const m = e instanceof Error ? e.message : "Request failed";
      setTurns((t) => [...t, { role: "assistant", text: m, isError: true }]);
    } finally {
      setBusy(false);
    }
  };

  const suggestions = [
    "What’s new in Finance in this wave?",
    "Summarize Power Automate changes for admins.",
    "Any breaking changes I should plan for?",
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 flex-1 min-h-0 lg:items-stretch">
      <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-28 self-start lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto lg:scrollbar-thin lg:pr-1">
        {docs.length === 0 && (
          <div className="rounded-2xl border border-amber-900/50 bg-gradient-to-br from-amber-950/60 to-zinc-900/80 p-4 text-sm text-amber-100/90 shadow-glass ring-1 ring-amber-900/30">
            <p className="font-medium flex items-center gap-2 text-amber-100">
              <FolderOpen className="h-4 w-4 shrink-0 text-amber-400" />
              Your library is empty
            </p>
            <p className="mt-2 text-amber-200/70">
              Upload stuff — we&apos;ll auto-tag products for filters.
            </p>
            <button
              type="button"
              onClick={onOpenDocs}
              className="mt-3 w-full rounded-xl bg-gradient-to-r from-amber-600 to-orange-600 text-white text-sm font-medium py-2.5 hover:from-amber-500 hover:to-orange-500 transition-colors shadow-lg shadow-amber-900/30"
            >
              Open Library
            </button>
          </div>
        )}

        {docs.length > 0 && (
          <>
            <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 backdrop-blur-md shadow-glass p-4 ring-1 ring-zinc-700/40">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
                <Filter className="h-3.5 w-3.5 text-violet-400" />
                Scope
              </p>
              <p className="text-xs text-zinc-500 mt-1 mb-3">
                Toggle titles to limit context. None checked = all titles.
              </p>
              <div className="space-y-2 max-h-52 overflow-y-auto scrollbar-thin pr-1">
                {docs.map((d) => {
                  const active = selected.includes(d.id);
                  const tags = d.products?.length ? d.products : d.product ? [d.product] : [];
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => toggleDoc(d.id)}
                      className={`w-full text-left rounded-xl border px-3 py-2.5 transition-all ${
                        active
                          ? "border-violet-500/70 bg-violet-950/40 ring-2 ring-violet-600/30 shadow-md"
                          : "border-zinc-700/80 bg-zinc-950/50 hover:border-zinc-600 hover:bg-zinc-800/50"
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <span
                          className={`mt-0.5 h-4 w-4 shrink-0 rounded border-2 flex items-center justify-center ${
                            active ? "border-violet-500 bg-violet-600" : "border-zinc-600"
                          }`}
                        >
                          {active && <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-zinc-100 truncate">{d.title}</p>
                          {tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              {tags.slice(0, 4).map((p) => (
                                <span
                                  key={p}
                                  className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-300"
                                >
                                  {p}
                                </span>
                              ))}
                              {tags.length > 4 && (
                                <span className="text-[10px] text-zinc-500">+{tags.length - 4}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {productTags.length > 0 && (
              <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/70 backdrop-blur-md shadow-glass p-4 ring-1 ring-zinc-700/40">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-2">
                  <Zap className="h-3.5 w-3.5 text-teal-400" />
                  Product / area
                </p>
                <p className="text-xs text-zinc-500 mt-1 mb-3">
                  Auto-detected. Tap to narrow what the assistant uses.
                </p>
                <div className="flex flex-wrap gap-2">
                  {productTags.map((p) => {
                    const on = productFilters.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => toggleProductFilter(p)}
                        className={`text-xs font-medium px-3 py-1.5 rounded-full border transition-all ${
                          on
                            ? "border-teal-500/60 bg-gradient-to-r from-teal-700/80 to-violet-700/80 text-white shadow-md ring-1 ring-teal-500/30"
                            : "border-zinc-700 bg-zinc-950/60 text-zinc-300 hover:border-zinc-600"
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </aside>

      <section className="lg:col-span-8 flex flex-col min-h-0 flex-1 lg:max-h-[calc(100vh-7rem)]">
        <div className="flex items-center justify-between gap-2 mb-4 shrink-0">
          <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-950/80 text-violet-300 ring-1 ring-violet-800/60">
              <MessageSquare className="h-5 w-5" />
            </span>
            Assistant
          </h2>
          {turns.length > 0 && (
            <button
              type="button"
              onClick={newChat}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-red-300 px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900/80 hover:border-red-900/80 hover:bg-red-950/40 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              New chat
            </button>
          )}
        </div>

        <div className="flex flex-col flex-1 min-h-0 rounded-2xl border border-zinc-800/90 bg-zinc-900/50 shadow-glass overflow-hidden ring-1 ring-zinc-700/50 h-[min(52rem,calc(100vh-14rem))] sm:h-[min(52rem,calc(100vh-12rem))]">
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden scrollbar-thin p-4 sm:p-5 space-y-5">
            {turns.length === 0 && !busy && (
              <div className="min-h-[200px] flex flex-col items-center justify-center text-center px-4 py-8">
                <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-violet-950/80 to-zinc-900 flex items-center justify-center mb-4 ring-1 ring-violet-800/50 shadow-answer-inner">
                  <Sparkles className="h-8 w-8 text-violet-400" />
                </div>
                <p className="text-zinc-200 font-medium max-w-sm">
                  Ask about D365, Power Apps, Automate, BI — whatever
                </p>
                <p className="text-sm text-zinc-500 mt-2 max-w-md">
                  Replies are meant to feel casual and easy to read.
                </p>
              </div>
            )}

            {turns.map((t, i) => (
              <div
                key={i}
                className={`flex ${t.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[92%] sm:max-w-[88%] ${
                    t.role === "user"
                      ? "rounded-2xl rounded-br-md px-4 py-3 bg-gradient-to-br from-violet-600 to-indigo-700 text-white shadow-lg shadow-black/30 ring-1 ring-violet-400/20"
                      : t.isError
                        ? "rounded-2xl rounded-bl-md px-4 py-3 bg-amber-950/50 text-amber-100 border border-amber-800/50 ring-1 ring-amber-900/30"
                        : "rounded-2xl rounded-bl-md pl-5 pr-5 pt-4 pb-4 bg-gradient-to-b from-zinc-800/95 to-zinc-950/98 border border-zinc-600/35 shadow-answer-inner ring-1 ring-zinc-700/40"
                  }`}
                >
                  {t.role === "assistant" && !t.isError && (
                    <div className="flex items-center gap-2 mb-3 text-[11px] font-semibold uppercase tracking-wider text-violet-400/90">
                      <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                      Answer
                    </div>
                  )}
                  <div
                    className={
                      t.role === "user"
                        ? "text-[15px] leading-relaxed text-white/95 whitespace-pre-wrap"
                        : t.isError
                          ? "text-sm leading-relaxed whitespace-pre-wrap"
                          : "answer-body"
                    }
                  >
                    {t.text}
                  </div>
                </div>
              </div>
            ))}

            {busy && (
              <div className="flex justify-start">
                <div className="rounded-2xl rounded-bl-md bg-zinc-800/80 border border-zinc-700 px-4 py-3 flex items-center gap-2 text-sm text-zinc-400">
                  <Loader2 className="h-4 w-4 animate-spin text-violet-400" />
                  One sec…
                </div>
              </div>
            )}

            <div ref={bottomRef} className="h-px shrink-0" aria-hidden />
          </div>

          <div className="shrink-0 border-t border-zinc-800/90 bg-gradient-to-b from-zinc-950/95 to-zinc-900 p-4 space-y-3">
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setInput(s)}
                  className="shrink-0 inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-full bg-zinc-800/90 border border-zinc-700 text-zinc-200 hover:border-violet-600/50 hover:bg-violet-950/50 transition-colors"
                >
                  <Zap className="h-3 w-3 text-teal-400" />
                  {s}
                </button>
              ))}
            </div>
            <form onSubmit={submit} className="flex gap-2 items-end">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                rows={2}
                placeholder="Type your question…"
                className="flex-1 resize-none rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-3 text-sm text-zinc-100 placeholder:text-zinc-600 shadow-inner focus:outline-none focus:ring-2 focus:ring-violet-600/40 focus:border-violet-600/60"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="shrink-0 h-[76px] w-[52px] sm:w-14 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-700 text-white flex items-center justify-center shadow-lg shadow-violet-950/50 hover:from-violet-500 hover:to-indigo-600 disabled:opacity-40 disabled:pointer-events-none transition-all ring-1 ring-violet-500/30"
                aria-label="Send"
              >
                {busy ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Send className="h-5 w-5" />
                )}
              </button>
            </form>
          </div>
        </div>

        {sources.length > 0 && (
          <div className="mt-4 rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-4 shadow-glass ring-1 ring-zinc-700/40 shrink-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              Referenced titles
            </p>
            <ul className="space-y-2 max-h-36 overflow-y-auto scrollbar-thin">
              {sources.map((s, i) => (
                <li
                  key={i}
                  className="text-xs text-zinc-400 flex flex-wrap items-baseline gap-x-2 gap-y-1"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-600" />
                  <span className="font-medium text-zinc-200">
                    {(s.document_title as string) || "Untitled"}
                  </span>
                  {Array.isArray(s.products) && s.products.length > 0 && (
                    <span className="text-zinc-500">
                      · {(s.products as string[]).join(", ")}
                    </span>
                  )}
                  {s.version_label != null && s.version_label !== "" && (
                    <span className="text-zinc-600">v{String(s.version_label)}</span>
                  )}
                  <span className="text-zinc-600 truncate max-w-full">
                    {String(s.filename || "")}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}

type DocumentsPanelProps = {
  docs: DocumentSummary[];
  loadErr: string | null;
  onRefresh: () => void;
  onUploaded: () => void;
  onLibraryDeleted: (ids: number[]) => void;
};

function DocumentsPanel({
  docs,
  loadErr,
  onRefresh,
  onUploaded,
  onLibraryDeleted,
}: DocumentsPanelProps) {
  const [title, setTitle] = useState("");
  const [productsInput, setProductsInput] = useState("");
  const [versionLabel, setVersionLabel] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [selectedLib, setSelectedLib] = useState<number[]>([]);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteErr, setDeleteErr] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const toggleLib = (id: number) => {
    setSelectedLib((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const allLibSelected = docs.length > 0 && selectedLib.length === docs.length;
  const toggleSelectAllLib = () => {
    if (allLibSelected) setSelectedLib([]);
    else setSelectedLib(docs.map((d) => d.id));
  };

  const deleteSelectedLib = async () => {
    if (selectedLib.length === 0 || deleteBusy) return;
    const n = selectedLib.length;
    if (
      !window.confirm(
        `Remove ${n} ${n === 1 ? "entry" : "entries"} from the library? Stored files will be deleted. This cannot be undone.`
      )
    ) {
      return;
    }
    setDeleteBusy(true);
    setDeleteErr(null);
    setMsg(null);
    try {
      const res = await deleteLibraryEntries(selectedLib);
      onLibraryDeleted(res.deleted);
      setSelectedLib([]);
      setMsg(
        res.not_found.length
          ? `Removed ${res.deleted.length}. Some IDs were already gone.`
          : `Removed ${res.deleted.length} entr${res.deleted.length === 1 ? "y" : "ies"}.`
      );
      onRefresh();
    } catch (e) {
      setDeleteErr(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeleteBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title.trim() || busy) return;
    setBusy(true);
    setUploadErr(null);
    setMsg(null);
    const fd = new FormData();
    fd.append("title", title.trim());
    fd.append("products", productsInput);
    fd.append("version_label", versionLabel.trim());
    if (documentId.trim()) fd.append("document_id", documentId.trim());
    fd.append("file", file);
    try {
      await uploadDocument(fd);
      setMsg("Indexed successfully. Product tags were merged from your text and any labels you added.");
      setFile(null);
      setTitle("");
      setProductsInput("");
      setVersionLabel("");
      setDocumentId("");
      if (inputRef.current) inputRef.current.value = "";
      onUploaded();
    } catch (e) {
      setUploadErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDrag(false);
    const f = e.dataTransfer.files?.[0];
    if (f) setFile(f);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
      <div>
        <h2 className="text-lg font-semibold text-zinc-100 mb-4 flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-950/80 text-violet-300 ring-1 ring-violet-800/60">
            <Upload className="h-5 w-5" />
          </span>
          Add to library
        </h2>
        <form onSubmit={submit} className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={onDrop}
            className={`rounded-2xl border-2 border-dashed p-8 text-center transition-all cursor-pointer ${
              drag
                ? "border-violet-500 bg-violet-950/40 scale-[1.01] ring-2 ring-violet-600/30"
                : "border-zinc-600 bg-zinc-900/50 hover:border-violet-600/60 hover:bg-zinc-800/40"
            } shadow-glass ring-1 ring-zinc-800/60`}
            onClick={() => inputRef.current?.click()}
            role="presentation"
          >
            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.xlsx,.txt,application/pdf"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-900/80 to-zinc-900 text-violet-300 mb-3 ring-1 ring-violet-800/50">
              <Upload className="h-7 w-7" />
            </div>
            <p className="text-sm font-medium text-zinc-200">Drop a file here or click to browse</p>
            <p className="text-xs text-zinc-500 mt-2">PDF · Word · Excel · TXT</p>
            {file && (
              <div className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-950/50 border border-emerald-800/60 px-4 py-2 text-sm text-emerald-200">
                <FileText className="h-4 w-4 shrink-0 text-emerald-400" />
                <span className="font-medium truncate max-w-[220px]">{file.name}</span>
                <span className="text-emerald-400/80">{formatBytes(file.size)}</span>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-zinc-800/90 bg-zinc-900/60 shadow-glass p-5 space-y-4 ring-1 ring-zinc-700/40">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                Title
              </label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-violet-600/35"
                placeholder="e.g. Wave 1 2026 release overview"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                Extra labels (optional)
              </label>
              <textarea
                value={productsInput}
                onChange={(e) => setProductsInput(e.target.value)}
                rows={2}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-violet-600/35"
                placeholder="We auto-detect products. Add more tags here if you want."
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                  Version label
                </label>
                <input
                  value={versionLabel}
                  onChange={(e) => setVersionLabel(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-2.5 text-sm text-zinc-100"
                  placeholder="e.g. 18.1.4"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-1.5">
                  Existing ID (new revision)
                </label>
                <input
                  value={documentId}
                  onChange={(e) => setDocumentId(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950/80 px-4 py-2.5 text-sm text-zinc-100"
                  placeholder="Leave empty for new entry"
                />
              </div>
            </div>
            {uploadErr && (
              <p className="text-sm text-red-400 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {uploadErr}
              </p>
            )}
            {msg && (
              <p className="text-sm text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {msg}
              </p>
            )}
            <button
              type="submit"
              disabled={busy || !file}
              className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-indigo-700 text-white font-medium py-3 shadow-lg shadow-violet-950/40 hover:from-violet-500 hover:to-indigo-600 disabled:opacity-40 transition-all flex items-center justify-center gap-2 ring-1 ring-violet-500/30"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing…
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  Upload &amp; index
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-semibold text-zinc-100 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-950/80 text-violet-300 ring-1 ring-violet-800/60">
              <FolderOpen className="h-5 w-5" />
            </span>
            Library
            <span className="text-sm font-normal text-zinc-500">({docs.length})</span>
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            {docs.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={toggleSelectAllLib}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-300 px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900/80 hover:bg-zinc-800"
                >
                  {allLibSelected ? (
                    <CheckSquare className="h-4 w-4 text-violet-400" />
                  ) : (
                    <Square className="h-4 w-4 text-zinc-500" />
                  )}
                  {allLibSelected ? "Clear selection" : "Select all"}
                </button>
                <button
                  type="button"
                  onClick={deleteSelectedLib}
                  disabled={selectedLib.length === 0 || deleteBusy}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-white px-3 py-1.5 rounded-lg bg-gradient-to-r from-red-700 to-red-900 hover:from-red-600 hover:to-red-800 disabled:opacity-40 disabled:pointer-events-none shadow-md ring-1 ring-red-900/50"
                >
                  {deleteBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Trash2 className="h-4 w-4" />
                  )}
                  Delete{selectedLib.length > 0 ? ` (${selectedLib.length})` : ""}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-violet-300 hover:text-violet-200 px-3 py-1.5 rounded-lg border border-violet-800/60 bg-zinc-900/80 shadow-sm"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>
        </div>
        {loadErr && (
          <p className="text-sm text-red-400 mb-3 flex items-center gap-2">
            <AlertCircle className="h-4 w-4" />
            {loadErr}
          </p>
        )}
        {deleteErr && (
          <p className="text-sm text-red-400 mb-3 flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {deleteErr}
          </p>
        )}
        {docs.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-10 text-center text-zinc-500 text-sm ring-1 ring-zinc-800/80">
            No entries yet. Upload on the left to get started.
          </div>
        ) : (
          <ul className="space-y-3 max-h-[min(52rem,calc(100vh-12rem))] overflow-y-auto scrollbar-thin pr-1">
            {docs.map((d) => {
              const tags = d.products?.length
                ? d.products
                : d.product
                  ? d.product
                      .split(",")
                      .map((x) => x.trim())
                      .filter(Boolean)
                  : [];
              const libSel = selectedLib.includes(d.id);
              return (
                <li
                  key={d.id}
                  className={`rounded-2xl border bg-zinc-900/50 shadow-md hover:shadow-lg transition-all overflow-hidden ring-1 ${
                    libSel
                      ? "border-violet-500/50 ring-violet-600/30"
                      : "border-zinc-800/90 ring-zinc-800/60"
                  }`}
                >
                  <div className="flex gap-0">
                    <div className="w-1.5 shrink-0 bg-gradient-to-b from-violet-500 to-teal-500" />
                    <div className="flex-1 p-4 min-w-0 flex gap-3">
                      <button
                        type="button"
                        onClick={() => toggleLib(d.id)}
                        className="shrink-0 mt-1 h-9 w-9 rounded-lg border border-zinc-700 flex items-center justify-center hover:bg-zinc-800 transition-colors"
                        aria-label={libSel ? "Deselect" : "Select"}
                      >
                        {libSel ? (
                          <CheckSquare className="h-5 w-5 text-violet-400" />
                        ) : (
                          <Square className="h-5 w-5 text-zinc-500" />
                        )}
                      </button>
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-400">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-zinc-100 leading-snug">{d.title}</p>
                          <p className="text-xs text-zinc-500 mt-1 font-mono">ID {d.id}</p>
                          {d.latest_version_label && (
                            <span className="inline-block mt-2 text-[10px] font-semibold uppercase tracking-wide text-violet-300 bg-violet-950/60 px-2 py-0.5 rounded-md ring-1 ring-violet-900/50">
                              v{d.latest_version_label}
                            </span>
                          )}
                          {tags.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mt-3">
                              {tags.map((p) => (
                                <span
                                  key={p}
                                  className="text-xs font-medium px-2.5 py-1 rounded-lg bg-zinc-800/80 border border-zinc-700 text-zinc-300"
                                >
                                  {p}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
