# Excel (.xlsx) with paper-xlsx

Import name: `openpyxl`. Signatures verified against paper-xlsx 0.2.x.

## Preserve mode (default)

`load_workbook(path)` on an editable workbook turns on **preserve mode**.
The original package bytes stay the source of truth. Save splices your
recorded edits into them and copies everything else unchanged: charts,
drawings, VBA, pivot caches, extensions. Passing `read_only=True` or
`preserve=False` gets you stock openpyxl behaviour. Don't pass
`preserve=False` to get past a refusal.

```python
from openpyxl import load_workbook
wb = load_workbook("in.xlsx")
assert wb.preserve
wb["Model"]["C2"] = 0.07
wb.validate()                                   # runs the full save plan, writes nothing
receipt = wb.save("out.xlsx", receipt=True)     # atomic write + EditReceipt
receipt.to_dict()   # cells_changed, parts_changed/added/removed, derived_effects, recalc
```

## Formulas and cached values

- When an input feeding a formula changes, the save **removes the stale
  cached results** and sets `fullCalcOnLoad`. Excel recalculates on
  open. A Python reader (or `data_only=True`) sees *empty* values for
  those cells until then.
- `load_workbook(..., data_only=True)` followed by a save refuses unless
  you pass `allow_formula_loss=True`. Don't pass it without the user's
  explicit consent.
- Getting recalculated numbers without Excel: `openpyxl.oracle.recalc(src, out)`
  and `certify(src)` use headless LibreOffice. The results aren't
  guaranteed to match Excel exactly.

## Edit

| Task | API |
|---|---|
| Insert/delete rows or cols, keeping formulas, names, tables and charts coherent | `ws.insert_rows(i)` etc. return an `AddressRemap` |
| Add a row to a named Excel table | `ws.append_table_row("TableName", values)` |
| Copy a cell's formatting to a range | `openpyxl.preserve.copy_format(ws, "B2", "B3:B20")` |
| Point a chart series at a new range | `chart.repoint(series_index, "Sheet!$B$2:$B$40")` |
| Replace an image | `ws.replace_image(target, replacement)` |
| Allowed values for a dropdown cell | `ws.allowed_values("E2")` |
| Find values/formulas | `wb.search(...)` |
| Formula errors (#REF!, #DIV/0! ...) | `openpyxl.preserve.scan_errors(wb)` |
| Edits that affect a pivot's source | `wb.set_pivot_refresh_on_load(pivots=[...])`, or the save refuses |

Locked cells trigger `ProtectedWriteWarning`. Set
`wb.strict_protection = True` to make them refuse instead.

## Verify

```python
from openpyxl.preserve import diff_workbooks
diff_workbooks("in.xlsx", "out.xlsx").to_dict()   # paths, not Workbook objects
# {'changed': [{'address': 'Model!C2', 'before': 0.05, 'after': 0.07, ...}], 'shifted': [], ...}
```

## Don't

- Re-save with `preserve=False` or the stock library. That rewrites
  every part, and content openpyxl doesn't model is lost.
- `pip install pandas[excel]`, `markitdown` and similar into the Office
  venv. They pull stock `openpyxl` over the fork (see SKILL.md §1).
