import base64, json, sys
import cv2
import numpy as np

req = json.load(sys.stdin)
img = cv2.imdecode(np.fromfile(req["path"], np.uint8), cv2.IMREAD_COLOR)
if img is None:
    sys.exit("This image could not be read.")
scale = min(1, 1600 / max(img.shape[:2]))
if scale < 1:
    img = cv2.resize(img, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)

op, value, note = req["op"], int(req["value"]), ""
gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
out = img
if op == "Grayscale":
    out = gray
elif op == "Blur":
    k = value // 8 * 2 + 1
    out = cv2.GaussianBlur(img, (k, k), 0)
elif op == "Threshold":
    out = cv2.threshold(gray, value, 255, cv2.THRESH_BINARY)[1]
elif op == "Edges":
    out = cv2.Canny(gray, value, min(255, value * 2))
elif op == "Outlines":
    edges = cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 0), 80, 160)
    found = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0]
    out = cv2.drawContours(img.copy(), found, -1, (192, 214, 53), 2)
    note = f"{len(found)} outlines found"
elif op == "Scan QR":
    text, points, _ = cv2.QRCodeDetector().detectAndDecode(img)
    out = img.copy()
    if points is not None and text:
        cv2.polylines(out, [points.astype(int)], True, (192, 214, 53), 3)
    note = f"QR code: {text}" if text else "No readable QR code found"

levels = out if out.ndim == 2 else cv2.cvtColor(out, cv2.COLOR_BGR2GRAY)
hist = cv2.calcHist([levels], [0], None, [256], [0, 256]).ravel()
print(json.dumps({
    "image": base64.b64encode(cv2.imencode(".png", out)[1]).decode(),
    "size": f"{out.shape[1]} x {out.shape[0]}" + (" (scaled down)" if scale < 1 else ""),
    "hist": hist.astype(int).tolist(), "note": note,
}))
