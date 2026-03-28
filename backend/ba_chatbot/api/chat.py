from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ba_chatbot.core.deepseek_client import chat_completion
from ba_chatbot.db.session import get_db
from ba_chatbot.schemas import ChatRequest, ChatResponse
from ba_chatbot.services.context import build_context_block, latest_version_per_document

router = APIRouter(prefix="/api/chat", tags=["chat"])

_SYSTEM = """You help people with Microsoft Business Applications (Dynamics 365, Power Apps, Power Automate, Power BI, and related stuff).

You have private technical notes to stay accurate. Use them, but sound like you're just chatting — not presenting, not writing release notes.

Voice (this matters most):
- Talk like Slack or Teams with a coworker: short lines, plain English, contractions (it's, you're, we've). A little personality is good.
- Explain the gist first in one or two easy sentences, then add detail only if needed. Most people want the "so what?" not a catalog.
- Avoid sounding like a wiki or marketing sheet: no "Key updates:", no big bold section titles, no "From the [Season] release notes" or "here's what's new for…" as an opener. Don't narrate where the info came from.
- Skip stiff phrases like "specifically", "providing an overview", "enhancements to", "operational improvements" — say it simpler ("they also tweaked…", "you get…", "kind of a big deal:").
- Bullets: only if the user asked for a list or there are 4+ separate items. If you use bullets, keep each line short and conversational — no **bold** labels on every line. Plain dashes or numbers are fine.
- Don't pack every tiny feature into one giant list. Group related stuff in plain sentences. It's OK to say "and a few smaller fixes around alerts and warehouses" instead of naming twelve things.
- End naturally, e.g. "Want me to go deeper on any of that?" — not formal offers.

Still avoid in your reply: "document", "documents", "PDF", "file" (as a source), "excerpt", "provided", "above", "below", "according to", "based on the", "the text", "as stated", "the material", "the source", "release notes" (as meta — you can name a product version when it helps).

If something isn't in the notes, say it casually ("I'm not seeing that here" / "might need a bit more context on X")."""


@router.post("", response_model=ChatResponse)
def chat(body: ChatRequest, db: Session = Depends(get_db)):
    versions = latest_version_per_document(db, body.document_ids, body.product_filters)
    if not versions:
        if body.product_filters and any(str(f).strip() for f in body.product_filters):
            return ChatResponse(
                answer="",
                sources=[],
                error="Nothing in the library matches the selected product/area filters. Clear filters or upload content that includes those areas.",
            )
        return ChatResponse(
            answer="",
            sources=[],
            error="Nothing is in the library yet. Add release notes or guides under Documents, then ask again.",
        )

    context, sources = build_context_block(versions)
    if not context.strip():
        return ChatResponse(
            answer="",
            sources=sources,
            error="Library entries exist but no text could be extracted. Try PDF, DOCX, XLSX, or TXT.",
        )

    user_content = (
        "Use ONLY the following knowledge to answer. Do not mention that you are using it.\n"
        "Write your answer like a quick message to a teammate: simple, casual, easy to skim — not a structured release write-up.\n\n"
        f"<<<KNOWLEDGE>>>\n{context}\n<<<END>>>\n\n"
        f"Question:\n{body.message.strip()}"
    )
    messages = [
        {"role": "system", "content": _SYSTEM},
        {"role": "user", "content": user_content},
    ]
    answer, err = chat_completion(messages, temperature=0.62)
    if err:
        return ChatResponse(answer="", sources=sources, error=err.get("message", "Chat service error"))
    return ChatResponse(answer=answer, sources=sources, error=None)
