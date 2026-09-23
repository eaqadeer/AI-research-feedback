# PowerPoint (.pptx) with paper-pptx

Import name: `pptx`. Signatures verified against paper-pptx 0.2.x.

## Perceive

```python
from pptx import Presentation
from pptx.inspect import inspect_deck, inspect_text

prs = Presentation("in.pptx")
inspect_deck(prs).to_dict()              # per-slide shape inventory, geometry, placeholders, layouts
inspect_text(prs.slides[0]).to_dict()    # every text block incl. groups and table cells, with anchors
run.effective_font()                     # inherited size/colour/typeface with provenance (stock returns None)
```

Address shapes by name with `slide.shapes.shape_by_name(...)`,
`table_by_name`, `chart_by_name` and `picture_by_name`. These also look
inside groups, and they refuse ambiguous names instead of guessing.

## Edit

| Task | API |
|---|---|
| Replace text deck-wide, keeping run formatting | `pptx.edit.replace_text(prs, "FY25", "FY26", include_notes=False)` → `.replacements` |
| Replace in exactly one block | `pptx.edit.replace_text_at(prs, anchor, find, replace)` (anchor from `inspect_text`) |
| Duplicate / delete / reorder slides | `prs.slides.clone(i)`, `.delete(i)`, `.reorder(...)`, `.move(...)`. Clone deep-copies charts with their workbooks, plus notes. |
| Shapes | `slide.shapes.delete(...)`, `.move(...)`, `.add_copy(...)` |
| Table rows/cols | `table.insert_row`, `delete_row`, `insert_column(i, copy_format_from=)`, `delete_column`; `cell.merge`, `extend_merge`, `split` |
| Swap an image, keep crop/size | `picture.replace_image(...)` |
| Update chart data | `chart.replace_data_safe(...)` |
| Speaker notes | `slide.read_notes_text()`, `slide.replace_notes_text(...)` |
| Bullets | `paragraph.bullet` (a `BulletFormat`) |
| Slide numbers, date, footer as real fields | `prs.apply_footers(footer="Confidential", slide_number=True)` |
| Move slide to another layout | `slide.rebind_layout(...)` → `RebindReport` (lists every run whose look changed) |
| Pull slides from another deck | `prs.import_slide(src, i, mode="adopt_theme" / "keep_appearance" / "bake")`, `prs.append_deck(...)` → `ImportReport` |

Many edits at once: wrap them in `with prs.batch(): ...`. The deck is
validated once when the block exits, and a refusal discards the whole
block. Save after the block closes.

Removing notes, comments or authorship before sending: drop the
relationship (`slide.part.drop_rel(rId)`) and the part won't be written.
Clear `prs.core_properties.author` and `.last_modified_by` too.

## Save and verify

```python
from pptx.package import patch_save
from pptx.diff import diff_decks
patch_save("in.pptx", prs, "out.pptx")                       # returns residual PackageDiff
diff_decks("in.pptx", "out.pptx", detail="text").to_dict()   # slides added/removed/moved, shape & text deltas
```

## Don't

- `copy.deepcopy(shape._element)` into another slide. The copied
  `r:id`s dangle, and charts and pictures break.
- Setting `text_frame.text = ...` on existing content. It flattens run
  formatting. Use `replace_text`.
