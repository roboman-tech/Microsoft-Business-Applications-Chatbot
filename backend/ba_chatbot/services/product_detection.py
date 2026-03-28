"""Infer Microsoft Business Application product/area tags from raw extracted text."""

from __future__ import annotations

# (needles searched as substrings in lowercased text, canonical label)
# Broader patterns listed after more specific ones.
_RULES: list[tuple[tuple[str, ...], str]] = [
    (("power virtual agents",), "Power Virtual Agents"),
    (("copilot studio",), "Microsoft Copilot Studio"),
    (("finance and operations", "dynamics 365 finance", "d365 finance"), "Dynamics 365 Finance"),
    (
        ("supply chain management", "d365 scm", "dynamics 365 supply chain"),
        "Dynamics 365 Supply Chain Management",
    ),
    (("dynamics 365 customer service", "customer service workspace"), "Dynamics 365 Customer Service"),
    (("dynamics 365 sales", "d365 sales"), "Dynamics 365 Sales"),
    (("dynamics 365 marketing",), "Dynamics 365 Marketing"),
    (("dynamics 365 commerce",), "Dynamics 365 Commerce"),
    (
        ("dynamics 365 business central", "business central", "d365 business central"),
        "Dynamics 365 Business Central",
    ),
    (("project operations", "dynamics 365 project operations"), "Dynamics 365 Project Operations"),
    (("dynamics 365 field service",), "Dynamics 365 Field Service"),
    (
        ("dynamics 365 human resources", "d365 human resources", "dynamics 365 hr"),
        "Dynamics 365 Human Resources",
    ),
    (("customer engagement", "d365 ce"), "Dynamics 365 Customer Engagement"),
    (("power automate", "microsoft flow", "desktop flows", "cloud flows"), "Power Automate"),
    (("power apps", "powerapps", "canvas app", "model-driven app"), "Power Apps"),
    (("power pages",), "Power Pages"),
    (("power bi", "powerbi"), "Power BI"),
    (("microsoft dataverse", "dataverse", "common data service"), "Microsoft Dataverse"),
    (("microsoft fabric", "onelake", "fabric capacity"), "Microsoft Fabric"),
    (
        ("copilot for microsoft 365", "microsoft 365 copilot", "m365 copilot"),
        "Microsoft Copilot for Microsoft 365",
    ),
    (("microsoft copilot", "dynamics copilot", "copilot in "), "Microsoft Copilot"),
    (("azure logic apps",), "Azure Logic Apps"),
    (("power platform",), "Microsoft Power Platform"),
    (("dynamics 365", "d365 "), "Dynamics 365"),
]


def detect_products_from_text(text: str, *, max_chars: int = 600_000) -> list[str]:
    """
    Scan plain text for known product names and return canonical labels in discovery order.
    Truncates very large files for speed; release notes rarely need the full tail.
    """
    if not text or not str(text).strip():
        return []
    chunk = str(text)[:max_chars].lower()
    out: list[str] = []
    seen: set[str] = set()
    for needles, label in _RULES:
        key = label.casefold()
        if key in seen:
            continue
        for n in needles:
            if n in chunk:
                out.append(label)
                seen.add(key)
                break
    return out
