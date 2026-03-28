const base = "";

export type DocumentSummary = {
  id: number;
  title: string;
  product: string | null;
  products: string[];
  created_at: string;
  latest_version_id: number | null;
  latest_version_label: string | null;
  latest_uploaded_at: string | null;
};

export type Health = { status: string; model_configured: boolean };

export async function getHealth(): Promise<Health> {
  const r = await fetch(`${base}/api/health`);
  if (!r.ok) throw new Error("Health check failed");
  return r.json();
}

export async function listDocuments(): Promise<DocumentSummary[]> {
  const r = await fetch(`${base}/api/documents`);
  if (!r.ok) throw new Error("Failed to list documents");
  return r.json();
}

export async function deleteLibraryEntries(
  ids: number[]
): Promise<{ deleted: number[]; not_found: number[] }> {
  const r = await fetch(`${base}/api/documents/delete`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids }),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    const detail = (err as { detail?: unknown }).detail;
    const msg =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail)
          ? "Invalid request"
          : r.statusText;
    throw new Error(msg);
  }
  return r.json();
}

export async function uploadDocument(form: FormData): Promise<unknown> {
  const r = await fetch(`${base}/api/documents`, {
    method: "POST",
    body: form,
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || r.statusText);
  }
  return r.json();
}

export type ChatResponse = {
  answer: string;
  sources: Array<Record<string, unknown>>;
  error: string | null;
};

export async function sendChat(
  message: string,
  documentIds: number[] | null,
  productFilters: string[] | null
): Promise<ChatResponse> {
  const r = await fetch(`${base}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      message,
      document_ids: documentIds?.length ? documentIds : null,
      product_filters: productFilters?.length ? productFilters : null,
    }),
  });
  if (!r.ok) {
    const err = await r.json().catch(() => ({}));
    throw new Error((err as { detail?: string }).detail || r.statusText);
  }
  return r.json();
}
