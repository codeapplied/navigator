"""Reads a Resume PDF the way two kinds of parser do, for resume/parse-check.ts.

- pdfplumber: rule-based. Words from glyph positions with its default
  tolerances, grouped into lines by their top edge.
- docling (--docling): an ML layout model labels each block (section_header,
  list_item, text). OCR and table structure are off: the PDF has a text layer.

Prints one JSON object: {"plumber": [line, ...], "docling": [{"label", "text"}, ...]}.
Run: uv run --project tools/parse-check python tools/parse-check/read.py <pdf> [--docling]
"""

import json
import sys
from pathlib import Path

import pdfplumber


def plumber_lines(pdf_path: str) -> list[str]:
    lines: list[str] = []
    with pdfplumber.open(pdf_path) as pdf:
        for page in pdf.pages:
            rows: dict[int, list[dict]] = {}
            for w in page.extract_words():
                rows.setdefault(round(w["top"]), []).append(w)
            # Words whose tops differ by a point or less share a line.
            merged: list[list[dict]] = []
            for top in sorted(rows):
                if merged and top - round(merged[-1][0]["top"]) <= 1:
                    merged[-1].extend(rows[top])
                else:
                    merged.append(list(rows[top]))
            for row in merged:
                lines.append(" ".join(w["text"] for w in sorted(row, key=lambda w: w["x0"])))
    return lines


def docling_items(pdf_path: str) -> list[dict]:
    from docling.datamodel.base_models import InputFormat
    from docling.datamodel.pipeline_options import PdfPipelineOptions
    from docling.document_converter import DocumentConverter, PdfFormatOption

    # The layout model was fetched once with `docling-tools models download layout`.
    models = Path.home() / ".cache" / "docling" / "models"
    opts = PdfPipelineOptions(do_ocr=False, do_table_structure=False, artifacts_path=models)
    conv = DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=opts)})
    doc = conv.convert(pdf_path).document
    return [{"label": str(item.label.value), "text": item.text} for item, _ in doc.iterate_items() if hasattr(item, "text")]


if __name__ == "__main__":
    path = sys.argv[1]
    out = {"plumber": plumber_lines(path), "docling": docling_items(path) if "--docling" in sys.argv else None}
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(out, ensure_ascii=False))
