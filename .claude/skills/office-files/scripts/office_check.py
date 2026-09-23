"""Doctor and blast-radius check for Office edits made with the Paper Office forks.

    python office_check.py --doctor                 # all three forks installed and unshadowed?
    python office_check.py ORIGINAL EDITED [--json] # what changed, plus an integrity check of EDITED

Run inside the venv made by setup_office_env.sh. Exits non-zero on a failed doctor
or on any integrity problem (dangling relationship id, file fails to reopen).
"""
import argparse
import json
import os
import posixpath
import re
import subprocess
import sys
import zipfile

DOCTORS = {
    "paper-docx": [sys.executable, "-m", "paper_docx_doctor"],
    "paper-pptx": [sys.executable, "-m", "paper_pptx_doctor"],
    "paper-xlsx": [sys.executable, "-m", "paper_xlsx_doctor"],
}
DOCX = (".docx", ".docm", ".dotx")
PPTX = (".pptx", ".pptm", ".potx")
XLSX = (".xlsx", ".xlsm", ".xltx", ".xltm")


def doctor():
    ok = True
    for name, cmd in DOCTORS.items():
        proc = subprocess.run(cmd, capture_output=True, text=True)
        out = (proc.stdout + proc.stderr).strip() or f"{name}: no output"
        print(out)
        ok &= proc.returncode == 0 and "FAIL" not in out
    return ok


REL_ATTR = re.compile(rb'\br:(?:id|embed|link|pict|dm|lo|qs|cs)="([^"]+)"')


def integrity(path):
    """Problems a diff can't show: dangling relationship ids, and a failed reopen."""
    problems = []
    with zipfile.ZipFile(path) as z:
        names = set(z.namelist())
        for name in names:
            if not name.endswith(".xml") or "/_rels/" in name:
                continue
            used = set(REL_ATTR.findall(z.read(name)))
            if not used:
                continue
            folder, base = posixpath.split(name)
            rels = posixpath.join(folder, "_rels", base + ".rels")
            declared = set(re.findall(rb'\bId="([^"]+)"', z.read(rels))) if rels in names else set()
            problems += [f"{name}: {rid.decode()} has no relationship" for rid in sorted(used - declared)]
    ext = os.path.splitext(path)[1].lower()
    try:
        if ext in DOCX:
            import docx
            docx.Document(path)
        elif ext in PPTX:
            from pptx import Presentation
            Presentation(path)
        else:
            from openpyxl import load_workbook
            load_workbook(path)
    except Exception as exc:  # any failure to reopen is a finding, not a crash
        problems.append(f"reopen failed: {type(exc).__name__}: {exc}")
    return problems


def diff(original, edited):
    ext = os.path.splitext(original)[1].lower()
    if ext != os.path.splitext(edited)[1].lower():
        sys.exit("original and edited must have the same extension")
    if ext in DOCX:
        from docx.package import diff_package
        return {"package": diff_package(original, edited).to_dict()}
    if ext in PPTX:
        from pptx.diff import diff_decks
        return {"deck": diff_decks(original, edited, detail="text").to_dict()}
    if ext in XLSX:
        from openpyxl.preserve import diff_workbooks
        return {"cells": diff_workbooks(original, edited).to_dict()}
    sys.exit(f"unsupported extension: {ext}")


def summarize(report):
    if "package" in report:
        d = report["package"]
        print(f"parts changed: {[c['part'] for c in d['changed']]}")
        print(f"parts added: {d['added']}  removed: {d['removed']}  "
              f"byte-identical: {d['byte_identical_count']}")
    elif "deck" in report:
        d = report["deck"]
        print(f"slides added: {[s['slide_id'] for s in d['slides_added']]}  "
              f"removed: {[s['slide_id'] for s in d['slides_removed']]}  "
              f"moved: {len(d['slides_moved'])}")
        print(f"slides with shape/text changes: {len(d['slide_changes'])}  "
              f"package parts touched: {len(d['package_changes'])}")
    else:
        d = report["cells"]
        for c in d["changed"]:
            print(f"{c['address']}: {c['before']!r} -> {c['after']!r}")
        print(f"cells changed: {len(d['changed'])}  shifted: {len(d['shifted'])}  "
              f"sheets added: {d['added_sheets']}  removed: {d['removed_sheets']}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--doctor", action="store_true")
    ap.add_argument("files", nargs="*")
    ap.add_argument("--json", action="store_true", help="print the full machine-readable diff")
    args = ap.parse_args()
    if args.doctor:
        sys.exit(0 if doctor() else 1)
    if len(args.files) != 2:
        ap.error("give ORIGINAL and EDITED, or --doctor")
    report = diff(*args.files)
    report["integrity_problems"] = integrity(args.files[1])
    if args.json:
        print(json.dumps(report, indent=2, default=str))
    else:
        summarize(report)
        for problem in report["integrity_problems"]:
            print(f"INTEGRITY: {problem}")
        if not report["integrity_problems"]:
            print("integrity: OK (all relationship ids resolve; file reopens)")
    sys.exit(1 if report["integrity_problems"] else 0)


if __name__ == "__main__":
    main()
