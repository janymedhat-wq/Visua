# Visua --- System Specification

> **Tagline:** See. Understand. Build.\
> **Product:** A dedicated desktop IDE for Computer Vision.\
> **Platform:** Electron desktop application.\
> **Primary language:** Python.\
> **Core experience:** Write or edit a vision pipeline, run it, and
> inspect the visual result and measurements inside the same workspace.

------------------------------------------------------------------------

## 1. Product Vision

Visua is not a general-purpose code editor with a camera button. It is a
Computer Vision development environment built around the complete
experimentation loop:

1.  Import an image, video, image sequence, dataset, or supported camera
    stream.
2.  Write Python using OpenCV and compatible vision/ML libraries.
3.  Run the pipeline in a controlled Python process.
4.  Inspect original input, processed output, intermediate stages,
    detections, masks, and measurements.
5.  Tune parameters and rerun quickly.
6.  Compare algorithms, measure performance, and save reproducible
    experiments.
7.  Export scripts, results, metrics, and annotated media.

The product should feel like a polished, focused scientific tool:
black/charcoal surfaces, restrained teal accent, clear typography,
precise spacing, excellent keyboard support, and no decorative clutter.

### Product principles

-   **Visual feedback first:** the output is as important as the source
    code.
-   **Real results only:** never display fabricated detections, FPS,
    accuracy, or inference timings as if they came from an actual run.
-   **Reproducibility:** record input files, parameters, dependencies,
    and run metadata.
-   **Local-first:** user projects and media remain on the user's
    machine unless the user explicitly configures an external service.
-   **Safe execution:** vision scripts run outside the privileged
    Electron renderer.
-   **Progressive complexity:** a beginner can load an image and apply
    Canny; an advanced user can write custom pipelines and models.
-   **Useful errors:** show readable tracebacks and highlight the
    relevant source line where possible.

------------------------------------------------------------------------

## 2. MVP Scope

Build a coherent working desktop application before adding every planned
feature.

### MVP must include

-   Electron desktop shell using React and TypeScript.
-   Dark, polished, resizable multi-panel workspace.
-   Project and file explorer.
-   Monaco Python editor with tabs, syntax highlighting, and basic
    editor actions.
-   Image import and image viewer.
-   Python execution through a separate local Python worker process.
-   OpenCV processing for at least grayscale, Gaussian blur, Canny
    edges, and thresholding.
-   Original / processed comparison.
-   Pipeline stages with selectable stage previews.
-   Adjustable parameters that rerun a selected built-in operation.
-   Run, stop, console output, Python traceback display, and run status.
-   Basic run metrics: elapsed wall time and output dimensions. FPS and
    inference time appear only when genuinely measured.
-   Save and reopen a Visua project.
-   Export processed images.
-   Clear setup documentation and a small example project.

### Explicitly out of scope for the first milestone

-   Training large deep-learning models inside the app.
-   Bundling every Python package or GPU runtime.
-   Cloud accounts, collaboration, marketplace, or paid subscriptions.
-   Arbitrary plugin execution in the renderer.
-   Claiming a fully compatible VS Code extension ecosystem.
-   Full video editing, annotation-suite parity, or industrial
    deployment orchestration.

------------------------------------------------------------------------

## 3. Technology Stack

Use stable, compatible versions and pin them in the lockfile.

### Desktop and UI

-   **Electron** --- desktop runtime and native integration.
-   **React + TypeScript** --- UI.
-   **Vite** --- renderer development and build tooling.
-   **Monaco Editor** --- Python source editor.
-   **Tailwind CSS** --- consistent styling tokens and layout utilities.
-   **Zustand** (or a similarly small state store) --- UI state where
    needed.
-   **Lucide icons** --- consistent outline iconography.

### Vision and execution

-   **Python 3.11 or another explicitly tested version** --- runtime
    target.
-   **OpenCV (`opencv-python`)** --- image processing.
-   **NumPy** --- image arrays and numerical operations.
-   **Pillow** --- image format handling when useful.
-   **Matplotlib** --- optional plots, exported through a controlled
    worker interface.
-   **PyTorch / ONNX Runtime** --- optional later integrations, not
    required for MVP.

### Project tooling

-   pnpm workspace; Turborepo only if multiple packages/apps justify it.
-   ESLint and Prettier.
-   Vitest for renderer/shared logic; Python `pytest` for worker and
    vision operations.
-   Playwright or Electron-focused integration tests for critical
    workflows.

Do not assume Python, OpenCV, GPU drivers, or model weights are
installed. Detect the environment and report actionable setup
instructions.

------------------------------------------------------------------------

## 4. Architecture

Keep the application split into three trust zones:

1.  **Main process:** native windows, dialogs, filesystem operations,
    lifecycle, and controlled IPC.
2.  **Renderer:** React UI only; no direct Node.js access.
3.  **Vision worker:** separate Python subprocess that executes user
    code and vision operations.

### Suggested repository structure

``` text
visua/
├── apps/
│   └── desktop/
│       ├── src/
│       │   ├── main/
│       │   │   ├── index.ts
│       │   │   ├── windows/
│       │   │   ├── ipc/
│       │   │   ├── filesystem/
│       │   │   ├── projects/
│       │   │   └── worker/
│       │   ├── preload/
│       │   │   └── index.ts
│       │   └── renderer/
│       │       ├── app/
│       │       ├── components/
│       │       ├── features/
│       │       │   ├── editor/
│       │       │   ├── explorer/
│       │       │   ├── image-lab/
│       │       │   ├── pipeline/
│       │       │   ├── datasets/
│       │       │   ├── models/
│       │       │   ├── console/
│       │       │   └── metrics/
│       │       ├── stores/
│       │       ├── styles/
│       │       └── types/
│       └── package.json
├── packages/
│   ├── shared-types/
│   └── vision-protocol/
├── python/
│   ├── worker/
│   │   ├── main.py
│   │   ├── protocol.py
│   │   ├── runner.py
│   │   └── visua_api/
│   │       ├── __init__.py
│   │       ├── image.py
│   │       ├── pipeline.py
│   │       └── metrics.py
│   ├── requirements.txt
│   └── tests/
├── examples/
│   ├── image-basics/
│   └── edge-detection/
├── docs/
├── package.json
├── pnpm-workspace.yaml
├── turbo.json
├── tsconfig.base.json
├── .gitignore
└── system.md
```

For an early prototype, avoid creating empty packages just to match this
tree. Start in `apps/desktop` and `python/worker`; extract shared
packages when real reuse appears.

------------------------------------------------------------------------

## 5. UI / UX Specification

### Overall layout

Target desktop window: 1440 × 900 or larger, responsive down to a usable
1100px width. Use resizable panes and allow panels to collapse.

#### A. Top application bar

-   Visua logo and wordmark.
-   Main sections: **Editor**, **Explore**, **Models**, **Datasets**.
-   Global command/search field with `Ctrl/Cmd + K`.
-   Current project name and run status where space allows.
-   Settings and window controls.
-   Active section indicated with a subtle teal underline.

#### B. Left activity rail and explorer

A narrow activity rail may switch between project files, image lab,
video lab, camera, datasets, and models. The adjacent explorer panel
contains:

-   Project tree and file icons.
-   Recent projects.
-   Add/import actions.
-   Clear empty states.
-   Context menus for supported file operations.

Do not display nonfunctional navigation items as if implemented. Hide
unfinished destinations or label them as planned.

#### C. Editor area

-   Monaco editor with tabbed Python files.
-   Run and Stop actions.
-   Runtime/environment selector that reflects the actual detected
    Python environment.
-   Line numbers, syntax highlighting, minimap optional.
-   Clear unsaved-change indicators.
-   Diagnostics and clickable traceback locations.
-   Support `Ctrl/Cmd + S`, `Ctrl/Cmd + P`, and `Ctrl/Cmd + Shift + P`
    where implemented.

#### D. Live Preview

-   Input source selector: project image, video, or supported camera.
-   Original and processed view modes.
-   Fit, 100%, zoom, pan, and fullscreen controls.
-   Checkerboard or neutral background for transparency.
-   Overlay toggles for bounding boxes, labels, masks, keypoints, and
    contours.
-   Display the timestamp/frame index for video.
-   Show a helpful empty state before an input or output exists.

#### E. Processing Pipeline

Display a horizontal or vertical sequence of actual operations, for
example:

`Input → Grayscale → Gaussian Blur → Canny → Output`

-   Each stage has a name, status, and optional elapsed time.
-   Selecting a stage shows that stage's output when available.
-   A stage's parameters are editable in an inspector.
-   Clearly distinguish a visual pipeline assembled in the UI from
    operations executed by arbitrary Python code.
-   MVP can support a built-in pipeline model first; do not pretend
    arbitrary source code can always be reverse-engineered into editable
    nodes.

#### F. Bottom panel

Tabs: - **Console:** stdout, stderr, run events, readable tracebacks. -
**Plots:** optional charts generated by the script. - **Metrics:**
elapsed time, image size, frame count, detected object count if supplied
by the run. - **Run History:** recent executions and their status.

#### G. Visual design tokens

-   App background: near-black `#090B0D`.
-   Main surfaces: `#101316` and `#15191D`.
-   Borders: `#252B31`.
-   Primary text: `#E8EDF2`.
-   Secondary text: `#9AA5B1`.
-   Accent: teal `#35D6C0`; use sparingly for primary actions and active
    states.
-   Success: green; warning: amber; error: muted red.
-   Use restrained radii (6--10px), thin borders, minimal shadows.
-   Avoid excessive gradients, glassmorphism, glowing cards, and
    oversized empty space.
-   Support keyboard navigation, visible focus states, readable
    contrast, and reduced-motion preferences.

------------------------------------------------------------------------

## 6. Core User Workflows

### Workflow A --- First run

1.  Launch Visua.
2.  Detect whether a supported Python runtime is configured.
3.  If unavailable, show setup guidance with a path to select a Python
    executable.
4.  Create a project or open an existing one.
5.  Offer an example image-processing project.
6.  Run a basic test and confirm that output can be displayed.

### Workflow B --- Image experiment

1.  Import an image.
2.  Open or create a Python script.
3.  Run a script against the selected image.
4.  Receive a structured result containing output image(s), logs, and
    metrics.
5.  Compare original and processed images.
6.  Adjust code or parameters and rerun.
7.  Export the processed result.

### Workflow C --- Built-in pipeline

1.  Add an operation such as grayscale, blur, threshold, or Canny.
2.  Adjust its parameters in the inspector.
3.  Run the pipeline.
4.  Inspect intermediate stage outputs.
5.  Save the pipeline configuration into the project.

### Workflow D --- Debugging

1.  Run script.
2.  Show stdout/stderr and a formatted Python traceback.
3.  Click a traceback entry to navigate to the corresponding source line
    when the path belongs to the active project.
4.  Stop a running process when requested.
5.  Keep the UI responsive if the worker crashes or hangs.

------------------------------------------------------------------------

## 7. Python Worker Protocol

The Python worker must run outside Electron's renderer. Do not execute
arbitrary Python code in the renderer or expose Node APIs to Python
scripts.

Use newline-delimited JSON messages over stdin/stdout for control
messages. Reserve stdout for protocol messages; capture user script
output separately or forward it as typed log events. Large image data
should use temporary files in a per-run directory, with paths and
ownership validated by the main process.

### Example message types

``` json
{
  "type": "run",
  "runId": "run-unique-id",
  "projectRoot": "/validated/project/path",
  "scriptPath": "src/detection.py",
  "inputFiles": ["assets/input.png"],
  "parameters": {
    "threshold": 120
  }
}
```

Worker events:

``` json
{"type":"run_started","runId":"run-unique-id"}
{"type":"log","runId":"run-unique-id","stream":"stdout","message":"Loaded image"}
{"type":"output_image","runId":"run-unique-id","name":"edges","path":"run-output/edges.png"}
{"type":"metric","runId":"run-unique-id","name":"elapsed_ms","value":12.4}
{"type":"run_completed","runId":"run-unique-id","status":"success"}
```

Failure event:

``` json
{
  "type": "run_completed",
  "runId": "run-unique-id",
  "status": "error",
  "error": {
    "message": "Input image could not be loaded",
    "file": "src/detection.py",
    "line": 14
  }
}
```

These are protocol examples, not a complete implementation. Validate
every message with a shared schema. Normalize output paths and reject
path traversal. Use a unique temporary output directory for each run. Do
not accept arbitrary worker-provided filesystem paths for display.

### Worker API

Provide an optional helper API for user scripts, such as:

``` python
from visua_api import load_image, show, metric

image = load_image("assets/input.png")
gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
edges = cv2.Canny(gray, 80, 160)

show("Edges", edges)
metric("edge_pixels", int((edges > 0).sum()))
```

Document whether helper functions are required. Prefer allowing ordinary
OpenCV scripts to work with minimal adaptation, while providing the
helper API for structured outputs.

### Execution safety and reliability

-   Renderer uses `contextIsolation: true`, `nodeIntegration: false`,
    sandboxing where compatible, and a narrow typed preload API.
-   Validate all IPC arguments and enforce project-root boundaries for
    file operations.
-   Execute the worker as a child process with explicit lifecycle
    management.
-   Implement Run, Stop, timeout, cancellation, and crash recovery.
-   Do not run scripts automatically when a project opens.
-   Warn that arbitrary Python scripts can read or modify files
    available to the current OS user. A subprocess is not a complete
    security sandbox.
-   For untrusted code, recommend OS-level sandboxing or a disposable
    isolated environment; never claim unrestricted Python is safely
    sandboxed.
-   Avoid passing secrets or unnecessary environment variables into the
    worker.
-   Do not expose unrestricted shell execution through renderer IPC.

------------------------------------------------------------------------

## 8. Data and Project Format

A Visua project can be a normal directory with a `visua.json` manifest.

Example:

``` json
{
  "schemaVersion": 1,
  "name": "Object Detection Lab",
  "entryScript": "src/main.py",
  "python": {
    "executable": null,
    "requirementsFile": "requirements.txt"
  },
  "assetsDirectory": "assets",
  "outputsDirectory": "outputs",
  "pipelineFile": "pipeline.json"
}
```

Project conventions:

-   `src/` --- scripts.
-   `assets/` --- user-selected input media, if the user chooses to copy
    it into the project.
-   `outputs/` --- exported results and per-run artifacts.
-   `pipeline.json` --- built-in visual pipeline configuration.
-   `requirements.txt` --- optional project dependencies.
-   `.visua/` --- local metadata such as run history, cache, and
    settings.

Do not silently copy huge datasets into a project. Let the user
reference external data or explicitly choose to copy it. Keep generated
caches separate from source files and provide a clear cleanup action.

------------------------------------------------------------------------

## 9. Features After MVP

### Phase 2 --- Better experimentation

-   Video playback and frame-by-frame analysis.
-   Webcam capture with explicit permission and device selection.
-   Side-by-side algorithm comparison.
-   Pipeline node editor.
-   Parameter sliders and live reruns with debounce.
-   Image annotations and export.
-   Run history and reproducible experiment metadata.
-   Basic plots and CSV export.

### Phase 3 --- Machine learning

-   Dataset browser and train/validation/test splits.
-   Image labeling and annotation overlays.
-   Model registry for local model files.
-   ONNX Runtime inference.
-   Optional PyTorch workflows based on user environment.
-   Inference profiling and batch evaluation.
-   Confusion matrix, precision, recall, and mAP only when ground-truth
    labels and correct evaluation procedures are available.

### Phase 4 --- Advanced vision

-   Object detection and segmentation examples.
-   Pose estimation and tracking.
-   Camera calibration and geometric vision.
-   Optical flow and motion analysis.
-   Stereo depth and 3D reconstruction.
-   GPU acceleration where supported.
-   Extension API for trusted, explicitly installed integrations.

------------------------------------------------------------------------

## 10. Implementation Milestones

### Milestone 0 --- Repository and shell

-   Initialize Electron + React + TypeScript + Vite.
-   Configure package manager, linting, formatting, and type checking.
-   Create a secure main/preload/renderer boundary.
-   Open a working desktop window.
-   Implement the Visua black UI shell and responsive resizable panels.
-   Add mock data only for layout development; clearly isolate it and
    replace it before functional release.

**Acceptance:** `pnpm dev` launches the desktop app without errors.

### Milestone 1 --- Editor and projects

-   Integrate Monaco.
-   Build project explorer and tab management.
-   Open/save Python files through validated main-process APIs.
-   Add project creation/opening and `visua.json` validation.

**Acceptance:** users can open a project, edit a Python file, save it,
close the app, and reopen it.

### Milestone 2 --- Image Lab

-   Import images through native file dialogs.
-   Display original image with zoom/fit controls.
-   Add a real built-in pipeline for grayscale, blur, threshold, and
    Canny.
-   Display the actual processed outputs and selectable intermediate
    stages.

**Acceptance:** an imported image produces correct, verifiable OpenCV
outputs.

### Milestone 3 --- Python worker

-   Detect configured Python interpreter.
-   Add worker lifecycle and JSON-lines protocol.
-   Run a Python script in a child process.
-   Stream logs and show errors.
-   Stop or cancel a run.
-   Load validated output artifacts into the preview.

**Acceptance:** a user-authored script executes outside the renderer,
output appears in the UI, and a failure does not crash the desktop app.

### Milestone 4 --- Experiment workflow

-   Add original/processed comparison.
-   Add inspector for supported built-in operation parameters.
-   Add measured execution time, image dimensions, and run history.
-   Export outputs and save project configuration.

**Acceptance:** users can repeat an experiment and inspect the saved
result.

### Milestone 5 --- Packaging and quality

-   Add unit and integration tests.
-   Test missing Python, missing OpenCV, malformed project files,
    invalid images, worker crash, timeout, and large input.
-   Package a desktop build for the target operating system.
-   Document installation, environment configuration, known limitations,
    and troubleshooting.

**Acceptance:** a clean machine can follow the setup guide and complete
the example workflow.

------------------------------------------------------------------------

## 11. Testing Strategy

### TypeScript tests

-   Project manifest validation.
-   IPC input validation and path normalization.
-   Worker protocol parsing.
-   Store behavior for tabs, active project, and run state.
-   UI empty, loading, success, and error states.

### Python tests

-   Grayscale, blur, threshold, and Canny outputs.
-   Invalid and empty input handling.
-   Output file creation and format validation.
-   Metrics correctness.
-   Worker cancellation and error reporting where practical.

### End-to-end tests

-   Launch app.
-   Create/open project.
-   Import sample image.
-   Run sample pipeline.
-   Inspect output.
-   Save and reopen project.
-   Simulate worker error and ensure UI stays responsive.

Use small deterministic test images generated by tests; do not depend on
internet-hosted sample assets.

------------------------------------------------------------------------

## 12. Coding Rules for the Implementation Agent

1.  Read this file before changing architecture.
2.  Implement a working vertical slice before adding placeholders for
    every feature.
3.  Prefer small, typed modules with clear ownership.
4.  Keep Electron privileged APIs in the main process and expose only
    explicit, validated preload methods.
5.  Do not import Node modules into renderer code.
6.  Do not block the UI thread with image processing or model inference.
7.  Do not fake successful runs, detection boxes, benchmark metrics, or
    installed dependencies.
8.  Show loading, empty, success, and error states for every major
    panel.
9.  Keep the interface visually consistent with the specified dark
    theme.
10. Add tests for meaningful algorithms and IPC boundaries.
11. Update documentation when commands, dependencies, or architecture
    change.
12. Avoid broad refactors unrelated to the current milestone.
13. Do not claim a feature is complete unless it works end-to-end.
14. Ask before destructive operations such as deleting project files or
    overwriting user data.
15. When a dependency or runtime is missing, provide a clear recovery
    path.

------------------------------------------------------------------------

## 13. Definition of Done for the First Release

The first usable release is complete when a user can:

-   Install and launch Visua as a desktop Electron application.
-   Open or create a local project.
-   Edit a Python script in Monaco.
-   Import an image.
-   Run real OpenCV processing in the Python worker.
-   View the original, processed output, and supported intermediate
    stages.
-   See logs and useful errors.
-   Adjust built-in pipeline parameters.
-   Export the processed result.
-   Save the project and reopen it without losing its configuration.

**North star:** Visua should make Computer Vision experiments easier to
understand, iterate on, and reproduce --- while remaining a real code
editor powered by real vision tools.
