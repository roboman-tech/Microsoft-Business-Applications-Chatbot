"""Parse and normalize product / area tags for documents."""

import re

_SPLIT = re.compile(r"[,;\n\r]+")


def parse_product_areas(*values: str) -> list[str]:
    """Split comma/semicolon/newline-separated labels; dedupe case-insensitively, keep first spelling."""
    out: list[str] = []
    seen: set[str] = set()
    for raw in values:
        if not raw or not str(raw).strip():
            continue
        for part in _SPLIT.split(str(raw)):
            t = part.strip()
            if not t:
                continue
            key = t.casefold()
            if key in seen:
                continue
            seen.add(key)
            out.append(t)
    return out


def merge_product_lists(*lists: list[str]) -> list[str]:
    """Concatenate lists, dedupe case-insensitively, preserve first-seen spelling."""
    seen: set[str] = set()
    out: list[str] = []
    for lst in lists:
        for item in lst:
            t = str(item).strip()
            if not t:
                continue
            k = t.casefold()
            if k in seen:
                continue
            seen.add(k)
            out.append(t)
    return out


def effective_products(doc: object) -> list[str]:
    """List of product/area tags for a Document ORM row (supports legacy single `product` column)."""
    plist = getattr(doc, "products", None)
    if isinstance(plist, list) and len(plist) > 0:
        return [str(p).strip() for p in plist if str(p).strip()]
    single = getattr(doc, "product", None)
    if single and str(single).strip():
        return parse_product_areas(str(single))
    return []
