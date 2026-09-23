# Using AI to get feedback on your research

A collection of [Claude Code](https://claude.ai/code) skills for academic research review. This tool was developed by [Claes Bäckman](https://claesbackman.com).


## Skills in this folder

- `Skills/review-paper.md`: Full referee-style paper review command.
- `Skills/review-paper-light.md`: Fast 2-agent paper check.
- `Skills/review-paper-code.md`: Paper-code reproducibility and alignment review.
- `.claude/skills/isometric-explainer/`: Third-party Claude Code project skill (see below).
- `.claude/skills/office-files/`: Safe editing of existing Word, Excel, and PowerPoint files (see below).
- `Skills/review-pap.md`: Pre-analysis plan review command.
- `Skills/review-grant.md`: Grant proposal review command.


## Skills

### `review-paper` — Pre-Submission Referee Report

Runs a rigorous pre-submission review of an academic paper, simulating the scrutiny of a specific journal's editorial board. Six specialized review agents run in parallel and consolidate their findings into a single structured report.

**What it reviews:**

| Agent | Focus |
|---|---|
| 1 | Spelling, grammar, and academic style |
| 2 | Internal consistency and cross-reference verification |
| 3 | Unsupported claims and identification integrity |
| 4 | Mathematics, equations, and notation |
| 5 | Tables, figures, and their documentation |
| 6 | Contribution evaluation (adversarial journal-specific referee) |

**Installation:**

```bash
curl -o ~/.claude/commands/review-paper.md \
  https://raw.githubusercontent.com/claesbackman/AI-research-feedback/main/Paper-review/review-paper.md
```

For a project-local install:

```bash
mkdir -p .claude/commands && curl -o .claude/commands/review-paper.md \
  https://raw.githubusercontent.com/claesbackman/AI-research-feedback/main/Paper-review/review-paper.md
```

**Usage:**

```text
/review-paper
/review-paper QJE
/review-paper JF path/to/main.tex
```

**Supported journals:**

| Category | Journals |
|---|---|
| Top-5 economics | `AER`, `QJE`, `JPE`, `Econometrica`, `REStud` |
| Finance | `JF`, `JFE`, `RFS`, `JFQA` |
| Macro | `AEJMacro`, `JME`, `RED` |

If no journal is specified, the command applies high general standards without a specific journal persona. If no path is provided, it auto-detects the main `.tex` file.

**Output:**

Saves a consolidated report to `PRE_SUBMISSION_REVIEW_[YYYY-MM-DD].md` in the current directory, automatically appending `-v2`, `-v3`, and so on if a file already exists.

**Customization:**

- Add journals or fields by editing the recognized journal names list in the skill file.
- Add project-specific context in your prompt or in a local `CLAUDE.md` file.
- Adjust folder discovery or save paths directly in the skill if your project structure differs from the default assumptions.

**Requirements:**

- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) with access to the `general-purpose` subagent.
- A LaTeX paper. The skill reads `.tex` files and optionally inspects figure and table files.

### `review-paper-light` — Quick Paper Check

Runs a fast 2-agent pre-submission check for an economics paper. It focuses on contribution, identification, causal overclaiming, and unsupported claims, and is designed for quick iteration before a full review.

**Installation:**

```bash
curl -o ~/.claude/commands/review-paper-light.md \
  https://raw.githubusercontent.com/claesbackman/AI-research-feedback/main/Paper-review/review-paper-light.md
```

For a project-local install:

```bash
mkdir -p .claude/commands && curl -o .claude/commands/review-paper-light.md \
  https://raw.githubusercontent.com/claesbackman/AI-research-feedback/main/Paper-review/review-paper-light.md
```

**Usage:**

```text
/review-paper-light
/review-paper-light path/to/main.tex
```

If no path is provided, the command auto-detects the main `.tex` file.

**Output:**

Saves a short prioritized report to `QUICK_REVIEW_[YYYY-MM-DD].md` in the current directory, automatically versioning the filename if one already exists.

**Requirements:**

- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) with access to the `general-purpose` subagent.
- A LaTeX paper.

### `review-paper-code` — Paper-Code Reproducibility Review

Runs a paper-code review for empirical research projects. It discovers the main LaTeX paper and analysis code, checks reproducibility and code quality, maps the paper's main empirical claims to the code, and writes a constructive report highlighting strengths, gaps to verify, and concrete next steps.

**What it reviews:**

| Area | Focus |
|---|---|
| Paper discovery | Main `.tex` file and included sections |
| Code discovery | Stata, R, and Python scripts in common analysis folders |
| Reproducibility | Paths, seeds, outputs, dependencies, run order, documentation |
| Code quality | Structure, commented-out code, opaque transforms, major thresholds |
| Paper-code alignment | Tables, variables, sample restrictions, methods, clustering, fixed effects |

**Usage:**

```text
/review-paper-code
/review-paper-code path/to/main.tex
/review-paper-code path/to/main.tex path/to/code_dir
/review-paper-code path/to/main.tex path/to/code_dir full
```

**Review depth:**

- `main`: default; focuses on main scripts and core outputs
- `full`: reviews all detected code files in scope

**Output:**

Writes a report to `code_review_report.md` in the current working directory.

**Requirements:**

- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) with access to the `general-purpose` subagent.
- A LaTeX paper plus Stata, R, or Python analysis code.

### `review-pap` — Pre-Analysis Plan Review

Runs a 6-agent pre-submission review of a pre-analysis plan (PAP). The command auto-detects the main PAP and supporting files, then evaluates writing quality, specification completeness, internal consistency, identification strategy, statistical analysis, implementation details, and registry or journal fit.

**Installation:**

```bash
curl -o ~/.claude/commands/review-pap.md \
  https://raw.githubusercontent.com/claesbackman/AI-research-feedback/main/Paper-review/review-pap.md
```

For a project-local install:

```bash
mkdir -p .claude/commands && curl -o .claude/commands/review-pap.md \
  https://raw.githubusercontent.com/claesbackman/AI-research-feedback/main/Paper-review/review-pap.md
```

**Usage:**

```text
/review-pap
/review-pap AEA
/review-pap QJE path/to/pap.tex
```

**Supported targets:**

- Trial registries: `AEA`, `EGAP`, `OSF`, `ClinicalTrials`, `ISRCTN`
- Journal standards: `AER`, `QJE`, `JPE`, `RESTUD`, `AEJ`, `JEEA`
- General standards: `top-journal`, `working-paper`

If no target is specified, the command defaults to `top-journal`. If no path is provided, it auto-detects the main PAP file.

**Supporting files it can inspect:**

- Power calculations and sample-size worksheets
- Survey instruments and questionnaires
- Randomization protocols and sampling frames
- Code skeletons and mock tables
- Data dictionaries and ethics materials

**Output:**

Saves a consolidated report to `PAP_REVIEW_[YYYY-MM-DD].md` in the current directory.

**Requirements:**

- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) with access to the `general-purpose` subagent.
- A PAP in a readable format such as `.md`, `.txt`, or `.tex`. The skill can also attempt to work with `.pdf` and `.docx`, while noting accessibility limitations if needed.

### `review-grant` — Grant Proposal Review

Runs a 6-agent pre-submission panel review of a grant proposal. The command auto-detects the main proposal and supporting documents, then evaluates clarity, compliance signals, internal consistency, significance, innovation, research design, feasibility, budget logic, team readiness, and fit to the target funder or program.

**Installation:**

```bash
curl -o ~/.claude/commands/review-grant.md \
  https://raw.githubusercontent.com/claesbackman/AI-research-feedback/main/Paper-review/review-grant.md
```

For a project-local install:

```bash
mkdir -p .claude/commands && curl -o .claude/commands/review-grant.md \
  https://raw.githubusercontent.com/claesbackman/AI-research-feedback/main/Paper-review/review-grant.md
```

**Usage:**

```text
/review-grant
/review-grant NSF
/review-grant NIH path/to/proposal.pdf
```

**Supported funders/programs:**

- US federal science and health: `NSF`, `NIH`, `ERC`, `HorizonEurope`
- General proposal standards: `major-funder`, `foundation`

If no target is specified, the command defaults to `major-funder`. If no path is provided, it auto-detects the main proposal file.

**Supporting files it can inspect:**

- Budgets and budget justifications
- Timelines and workplans
- Biosketches, CVs, and personnel documents
- Data-management plans, mentoring plans, and facilities statements
- Letters of support, appendices, and supplementary materials

**Output:**

Saves a consolidated report to `GRANT_PROPOSAL_REVIEW_[YYYY-MM-DD].md` in the current directory.

**Requirements:**

- [Claude Code](https://docs.anthropic.com/en/docs/claude-code) with access to the `general-purpose` subagent.
- A proposal in a readable format such as `.md`, `.txt`, or `.tex`. The skill can also attempt to work with `.pdf` and `.docx`, while noting accessibility limitations if needed.

### `isometric-explainer` — Isometric Explorable Explainers (third-party)

Installed from [LaurentiuGabriel/learnscape](https://github.com/LaurentiuGabriel/learnscape) (MIT license) as a project skill at `.claude/skills/isometric-explainer/`. Builds a dependency-free, self-narrating isometric explainer — a vehicle carries state through a simulated system, stopping station by station — as a single static HTML/Canvas/JS site with no build step.

**Usage:**

```text
Build me an isometric explainer for [topic]
/isometric-explainer
```

This skill is unrelated to research review; it ships here because it was installed into this repository as a project skill. See its `SKILL.md` and `references/` for details, and the upstream repo for updates.

### `office-files` — Edit Word, Excel, and PowerPoint Files Without Silent Corruption

A project skill at `.claude/skills/office-files/`. Agents that edit existing Office files with `python-docx`, `openpyxl`, or `python-pptx` hit gaps in those APIs, fall back to editing raw OOXML, and save files that open fine but are wrong: formatting flattened, text left unchanged, charts pointing at nothing. This skill makes agents use the [Paper Office](https://github.com/paper-instruments) forks instead: [`paper-docx`](https://github.com/paper-instruments/paper-docx), [`paper-xlsx`](https://github.com/paper-instruments/paper-xlsx), and [`paper-pptx`](https://github.com/paper-instruments/paper-pptx) (MIT). The forks keep the same import names and add structure-aware edit APIs. Each added API either does exactly what it claims or raises a typed refusal and leaves the file unchanged.

**What the skill enforces:** a dedicated venv with pinned versions and a doctor check; inspect the file first, then edit with the fork APIs; save with patch-save or preserve mode; verify with a diff and an integrity check. When a refusal is raised, stop and report it. Never work around it through raw XML or the legacy libraries.

**Setup and verification:**

```bash
bash .claude/skills/office-files/scripts/setup_office_env.sh      # creates .venv-office
source .venv-office/bin/activate
python .claude/skills/office-files/scripts/office_check.py --doctor
python .claude/skills/office-files/scripts/office_check.py original.pptx edited.pptx
```

**Head-to-head test** (paper-docx 0.2.0, paper-pptx 0.2.0 and paper-xlsx 0.2.1 against python-docx 1.2.0, python-pptx 1.0.2 and openpyxl 3.1.5, run on the same edits):

| Edit | Legacy result | Paper result |
|---|---|---|
| docx: replace a word in a sentence that has a bold run | Bold lost (paragraph flattened) | Bold kept; only `document.xml` changed |
| docx: replace `$100,000` where Word split it across 4 runs | 0 matches, silently unchanged | Replaced |
| pptx: duplicate a slide containing a chart and a picture | Copy has 2 dangling `rId`s (broken chart and picture) | `slides.clone()`: chart deep-copied with its workbook, no dangling refs |
| xlsx: change one input cell in a workbook with a chart, image and validation | 12 of 15 package parts rewritten | 2 of 15 parts changed, 13 byte-identical, recalc-on-open requested |

**Caveats:** the forks are young (v0.2.x, 2026) and come from a single vendor. They can't be installed alongside the legacy libraries, and installing any package that depends on those libraries (for example `markitdown` or `pandas[excel]`) quietly puts the legacy code back. Keep the forks in their own venv and run the doctor. See the skill's `SKILL.md` for the full list.

## License

MIT — free to use, adapt, and share.
