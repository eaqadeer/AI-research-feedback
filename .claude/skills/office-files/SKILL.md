---
name: office-files
description: >-
  Safely read and edit existing Word (.docx), Excel (.xlsx) and PowerPoint
  (.pptx) files from Python without silent corruption, using the Paper Office
  forks (paper-docx, paper-xlsx, paper-pptx) in place of python-docx, openpyxl
  and python-pptx. Use whenever a task opens, edits, fills, merges, redlines,
  duplicates slides in, or re-saves an existing Office file: "update the
  numbers in this spreadsheet", "change the date in the contract", "duplicate
  slide 3", "replace text in the deck", "make a tracked-changes redline",
  "import slides from another deck", "fix a typo in the report .docx". Also use
  before writing any code that would touch raw OOXML (unzipping, lxml on
  document.xml, deep-copying shape XML). SKIP for creating a brand-new file
  from nothing when no existing file is involved (the stock libraries or the
  docx/pptx/xlsx skills are fine there) and for read-only text extraction.
---

# Office files: edit without silent corruption

The legacy Python libraries corrupt existing files quietly. The file still
opens, but something in it is wrong or missing:

| Legacy idiom | What goes wrong |
|---|---|
| `paragraph.text = paragraph.text.replace(...)` (python-docx) | Flattens every run. Bold, italics and fonts in the paragraph are lost. |
| `run.text.replace(...)` loop (python-docx) | Misses any text that Word split across runs. Reports nothing, changes nothing. |
| `copy.deepcopy(shape._element)` to duplicate a slide (python-pptx) | Copies `r:id` references without the relationships behind them. Charts and pictures on the copy point at nothing, and PowerPoint offers to "repair" the file. |
| `load_workbook(...); wb.save(...)` (openpyxl) | Re-serializes the whole package. Drops content it doesn't model and rewrites charts, drawings and styles. |
| Unzipping and editing XML by hand | No validation. Relationships, content types and cached values drift out of sync. |

The **Paper Office** forks by Paper Instruments are drop-in replacements.
They keep the same import names (`docx`, `openpyxl`, `pptx`) and the same
object model, and add structure-aware APIs. **An added API either does
exactly what it claims or raises a typed `PaperRefusal` and changes
nothing.** The legacy attribute setters (`p.text = ...`) still exist in
the forks. Don't use them on existing files.

## 1. Set up (once per session)

Install the forks into a dedicated virtual environment. Don't use a
shared one.

```bash
bash .claude/skills/office-files/scripts/setup_office_env.sh   # creates .venv-office
source .venv-office/bin/activate
```

Each fork owns the same import package as its upstream library, so the two
cannot coexist. **Installing anything that depends on `python-pptx`,
`python-docx` or `openpyxl` (for example `markitdown`, pandas' Excel extras,
or a document-conversion toolkit) overwrites the fork's files with the legacy
code.** `import openpyxl` still succeeds, but now runs legacy code. Only the
doctor catches this. So:

- Never `pip install` another package into `.venv-office`. Do conversion,
  extraction and pandas work in a different environment.
- Run the doctors before editing, and again if anything was installed:
  `python .claude/skills/office-files/scripts/office_check.py --doctor`
- Doctor fails → `pip uninstall -y <legacy> <fork> && pip install --force-reinstall <fork>`.

## 2. Workflow for every edit

1. **Perceive before editing.** Find the exact target with the fork's
   inspection APIs, not with `doc.paragraphs` or `slide.shapes` walks. Those
   can't see text in tracked changes, text boxes, grouped shapes or table cells.
2. **Edit with the added APIs** from the per-format reference:
   [docx](references/docx.md), [xlsx](references/xlsx.md), [pptx](references/pptx.md).
3. **Save to a new path.** Never overwrite the input. For docx and pptx
   use `patch_save(original, obj, out)`, which restores the original bytes
   of every part the edit didn't change. For xlsx, preserve mode is on by
   default; use `wb.save(out, receipt=True)`.
4. **Verify the blast radius.** Run
   `python .claude/skills/office-files/scripts/office_check.py ORIGINAL EDITED`
   and confirm that only the parts or cells you meant to change changed.
   The same command checks integrity: every relationship ID must resolve and
   the file must reopen. A non-zero exit means don't deliver the file.
   Report the summary to the user alongside the result. Note that it can't
   catch lost formatting; step 2 is what prevents that.

## 3. When the library refuses

A `PaperRefusal` subclass (`AmbiguousTargetError`, `TargetNotFoundError`,
`UnsupportedStructureError`, `RelationshipPolicyError`, `StaleAnchorError`,
`BoundaryViolationError`, `DocumentProtectedError`, ...) means the edit was
**not applied** and the document is unchanged. The refusal is the product
working as designed.

- `AmbiguousTargetError`: make the target more specific (longer exact text,
  `story=`, `nth=`, a `near=` context, an explicit anchor or map), or ask the user.
- Anything else: **stop and tell the user** what refused and why. Offer the
  manual step they can do in Office.
- **Never** work around a refusal. Don't retry with `preserve=False`, the
  legacy setters, `copy.deepcopy` of XML, `lxml` on unzipped parts, or
  another library. Those are the exact paths that cause silent corruption,
  and the upstream docs say to treat these refusals as final.

Programmer errors are still ordinary `TypeError` / `ValueError`. Fix your
code and retry.

## 4. Limits to state plainly

- **Young project.** v0.2.x, first released in 2026 by one vendor. The
  PyPI "Production/Stable" classifier is inherited from upstream, not
  earned. Versions are pinned in `setup_office_env.sh`; review changelogs
  before bumping.
- **Formula values in xlsx.** After an input change, preserve mode drops
  the stale cached results of dependent formulas and sets
  `fullCalcOnLoad`. Excel shows correct numbers on open, but a
  headless reader of the saved file sees *no* value for those cells until
  Excel or LibreOffice recalculates. If the user needs computed numbers
  from Python, use `openpyxl.oracle.recalc` (needs LibreOffice) or say so.
- **Fields and footers.** Page numbers, dates, TOCs and slide numbers are
  written as real fields. Word and PowerPoint compute the displayed value
  on open.
- **No rendering check.** These libraries prove structural safety, not
  visual layout. If appearance matters, render to PDF with LibreOffice
  (`soffice --headless --convert-to pdf`) and look.
- Full API reference: <https://docs.paperinstruments.com/>, plus the
  `docs/` folder of each GitHub repo
  (`paper-instruments/paper-{docx,xlsx,pptx}`).
