# Word (.docx) with paper-docx

Import name: `docx`. Signatures verified against paper-docx 0.2.x.

## Perceive

```python
import docx
from docx.story import outline, iter_blocks
from docx.search import find_one, find_text
from docx.formatting import format_of

doc = docx.Document("in.docx")
o = outline(doc)                       # every story: body, headers, footnotes, text boxes...
o.blind_region_counts                  # what doc.paragraphs would NOT have shown you
hits = find_text(doc, "Payment terms", near="Renewal")   # all candidates, ranked; inspect them
span = find_one(doc, "Payment terms")  # exactly one or AmbiguousTargetError/TargetNotFoundError
format_of(span)                        # effective formatting, with the layer each value came from
```

- Search matches visible text **across run boundaries**. Matching is
  exact by default. Pass `match="normalized"` to also match through smart
  quotes, dashes, odd spaces and case. `story=` and `nth=` narrow the target.
- `view="current"` is the default: the document as it stands, with pending
  tracked changes applied. `"original"` and `"all"` are for inspection
  only, because mutations need a target captured from `"current"`.
- Live blocks and spans go stale when their element moves. Re-find
  targets after each text-changing edit. Don't reuse old spans.

## Edit

```python
span.replace("new text")                                  # untracked; keeps surrounding runs/formatting
span.replace("new text", tracked=True, author="Reviewer") # native w:ins/w:del redline
```

| Task | API |
|---|---|
| Insert / replace / delete whole paragraphs | `docx.blocks.insert_blocks_after`, `insert_section_after`, `tracked_replace_paragraphs`, `tracked_delete_paragraphs` |
| Table edits | `docx.tableops.find_table(doc, near_text=...)`, `insert_row_after(table, row, values, copy_format_from=)`, `delete_row`, `update_cell(..., tracked=)` |
| Fill content controls / form fields | `docx.controls.list_controls(doc)`, `set_control_value(doc, value, tag=... or alias=...)` |
| Lists | `docx.numbering.apply_list_style`, `apply_numbering`, `restart_numbering`, `list_numbering` |
| Fields (page no., date, TOC, cross-ref, caption) | `docx.fields.add_page_number_field`, `add_date_field`, `insert_toc_after`, `add_reference_field`, `add_caption` |
| Comments | `docx.commentops.reply`, `resolve`, `delete_comment`, `comment_thread`, `anchored_text` |
| Tracked changes | `for r in doc.revisions: r.revision_type, r.author, r.text`; `doc.revisions.accept_all()` / `reject_all(author=...)` |
| Copy content between documents | `docx.composition.append_document(doc, src)`, `insert_blocks_from(doc, src, start, anchor=...)` reconcile styles, numbering, media, links |
| Redline two versions | `docx.package.compare(orig, revised, author=...)` → `result.document.save(...)` |

Protected documents: the fork's edit APIs raise `DocumentProtectedError`
wherever Word's own UI would block the edit. Don't strip the protection
to get past it. Ask the user.

## Save and verify

```python
from docx.package import patch_save, diff_package
patch_save("in.docx", doc, "out.docx")          # unchanged parts keep their original bytes
diff_package("in.docx", "out.docx").to_dict()   # expect only the parts you meant to touch
```

## Don't

- `paragraph.text = ...` or `run.text = ...` on existing content. This
  flattens formatting or misses text split across runs.
- Walking `doc.paragraphs` to find text. It can't see tracked insertions,
  text boxes, footnotes, headers or content controls.
