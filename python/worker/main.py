"""Runs one user script. Protocol: one JSON request on stdin, JSON lines on stdout."""
import io, json, os, runpy, sys, time, traceback

out = sys.__stdout__

def emit(**event):
    out.write(json.dumps(event) + "\n")
    out.flush()

class Stream(io.TextIOBase):
    def __init__(self, name):
        self.name = name
    def write(self, text):
        if text:
            emit(type="log", stream=self.name, message=text)
        return len(text)

def main():
    path = json.loads(sys.stdin.readline())["scriptPath"]
    sys.stdout, sys.stderr = Stream("stdout"), Stream("stderr")
    sys.path.insert(0, os.getcwd())
    for old in ("outputs/before.png", "outputs/after.png"):
        if os.path.exists(old):
            os.remove(old)
    start = time.perf_counter()
    status = "success"
    try:
        runpy.run_path(path, run_name="__main__")
    except SystemExit as e:
        status = "success" if e.code in (None, 0) else "error"
    except BaseException as e:
        status = "error"
        lines = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == path]
        if isinstance(e, SyntaxError) and e.filename == path:
            lines.append(e.lineno)
        text = traceback.format_exc().replace(path, "detection.py")
        emit(type="log", stream="stderr", message=text)
        if lines:
            emit(type="error_line", line=lines[-1])
    emit(type="run_completed", status=status, elapsed_ms=(time.perf_counter() - start) * 1000)

main()
