# Makes a turning hologram of the armor you wear, from pictures of your own character. Started by the "Scan my armor" button
# on the On foot page, or by hand:  python tools/suit-scan.py --wear "<what you wear>"
#
# You stand still in third person with the camera behind you and turn it slowly all the way round. This takes pictures of the
# game's own window meanwhile, cuts you out of the background with a small AI model that runs on this PC, and saves one sheet
# of hologram pictures in myvers/models/suits/. The game pictures stay in memory and are thrown away; nothing is sent, and the
# game is not touched. The sheets show Star Citizen's own artwork: for personal use, never in Git, the releases or the app.
#
# Needs Python with opencv-python and numpy, and the cutout model isnet-general-use.onnx (179 MB, from the rembg project,
# https://github.com/danielgatis/rembg/releases/tag/v0.0.0) in tools/cutout/.
#
# A sheet holds N views in a grid. Red: light and shadow, green: drawn lines, blue: distance to the outline (32 = the outline,
# 4 steps a dot). A second small sheet says how far each dot moves to the next view, so the turn is smooth.
import argparse, ctypes, json, os, re, sys, time
import cv2, numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "myvers", "models", "suits")
MODEL = os.path.join(HERE, "cutout", "isnet-general-use.onnx")
VIEWS, COLS, CW, CH, FIG = 48, 8, 448, 832, 780   # views, columns, one view's size, how tall the figure is in it
FLOW = 4                                          # the movement sheet is this many times smaller
READY, TURN = 6, 24                               # seconds to get ready, seconds to turn

class Stop(Exception): pass

def say(state, **k):  # the page reads this through the helper
    os.makedirs(OUT, exist_ok=True); p = os.path.join(OUT, "status.json"); t = p + ".%d" % os.getpid()
    with open(t, "w", encoding="utf8") as f: json.dump(dict(state=state, at=time.time(), pid=os.getpid(), **k), f)
    for i in range(20):
        try: os.replace(t, p); return
        except PermissionError: time.sleep(.02)   # the helper is just reading it
    os.remove(t)

def beep(f, ms):
    try: import winsound; winsound.Beep(f, ms)
    except Exception: pass

# ---- pictures of the game's window, also when another window lies over it
class Game:
    def __init__(self):
        from ctypes import wintypes as w
        self.u, self.g = ctypes.WinDLL("user32"), ctypes.WinDLL("gdi32"); u, g = self.u, self.g
        try: ctypes.WinDLL("shcore").SetProcessDpiAwareness(2)
        except Exception: pass
        for f, r, a in ((u.GetDC, w.HDC, [w.HWND]), (u.ReleaseDC, ctypes.c_int, [w.HWND, w.HDC]), (u.PrintWindow, w.BOOL, [w.HWND, w.HDC, w.UINT]), (u.GetClientRect, w.BOOL, [w.HWND, ctypes.POINTER(w.RECT)]), (u.IsIconic, w.BOOL, [w.HWND]),
                        (g.CreateCompatibleDC, w.HDC, [w.HDC]), (g.CreateCompatibleBitmap, w.HBITMAP, [w.HDC, ctypes.c_int, ctypes.c_int]), (g.SelectObject, w.HGDIOBJ, [w.HDC, w.HGDIOBJ]), (g.DeleteObject, w.BOOL, [w.HGDIOBJ]), (g.DeleteDC, w.BOOL, [w.HDC]),
                        (g.GetDIBits, ctypes.c_int, [w.HDC, w.HBITMAP, w.UINT, w.UINT, ctypes.c_void_p, ctypes.c_void_p, w.UINT])): f.restype, f.argtypes = r, a
        self.h = self.find()
        if not self.h: raise Stop("nogame")
        if u.IsIconic(self.h): raise Stop("minimized")
        r = w.RECT(); u.GetClientRect(self.h, ctypes.byref(r)); self.w, self.hh = r.right, r.bottom
        if self.w < 640 or self.hh < 480: raise Stop("minimized")
        d = u.GetDC(None); self.dc = g.CreateCompatibleDC(d); self.bmp = g.CreateCompatibleBitmap(d, self.w, self.hh); u.ReleaseDC(None, d); g.SelectObject(self.dc, self.bmp)
        self.buf = np.empty((self.hh, self.w, 4), np.uint8); self.bi = np.zeros(11, np.int32); self.bi[:3] = 40, self.w, -self.hh; self.bi[3] = 1 | 32 << 16
    def find(self):
        got = []; P = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p); k = ctypes.WinDLL("kernel32"); k.OpenProcess.restype = ctypes.c_void_p
        def each(h, _):
            h = ctypes.c_void_p(h)
            if not self.u.IsWindowVisible(h): return True
            pid = ctypes.c_ulong(); self.u.GetWindowThreadProcessId(h, ctypes.byref(pid)); p = k.OpenProcess(0x1000, False, pid.value)
            if p:
                b = ctypes.create_unicode_buffer(600); n = ctypes.c_ulong(600); ok = k.QueryFullProcessImageNameW(ctypes.c_void_p(p), 0, b, ctypes.byref(n)); k.CloseHandle(ctypes.c_void_p(p))
                if ok and os.path.basename(b.value).lower() == "starcitizen.exe": got.append(h.value); return False
            return True
        self.u.EnumWindows(P(each), None); return got[0] if got else None
    def shot(self):
        if not self.u.PrintWindow(self.h, self.dc, 3) or not self.g.GetDIBits(self.dc, self.bmp, 0, self.hh, self.buf.ctypes.data, self.bi.ctypes.data, 0): raise Stop("nogame")
        q = min(self.w, int(self.hh * 1.15)); x = (self.w - q) // 2; c = self.buf[:, x:x + q, :3]
        return cv2.resize(c, (int(q * 1080 / self.hh), 1080), interpolation=cv2.INTER_AREA) if self.hh > 1080 else c.copy()

def capture():
    g = Game(); end = time.time() + READY; n = READY
    while time.time() < end:
        left = int(np.ceil(end - time.time()))
        if left <= n: say("ready", left=left); n = left - 1; beep(700, 90) if left <= 3 else None
        time.sleep(.05)
    beep(1100, 250); F = []; t0 = time.time(); shown = None
    while time.time() - t0 < TURN:
        t = time.time(); F.append(g.shot()); left = int(np.ceil(TURN - (t - t0)))
        if left != shown: say("turn", left=left); shown = left
        time.sleep(max(0, .2 - (time.time() - t)))
    beep(1100, 120); beep(800, 250)
    if max(f.mean() for f in F) < 3: raise Stop("black")
    return F

def from_video(path, a, b, step):
    v = cv2.VideoCapture(path); F = []; t = a
    while t < b:
        v.set(cv2.CAP_PROP_POS_MSEC, t * 1000); ok, x = v.read()
        if not ok: break
        h, w = x.shape[:2]; q = min(w, int(h * 1.15)); F.append(x[:, (w - q) // 2:(w + q) // 2]); t += step
    return F

# ---- how far the camera turned between two pictures: what is behind you slides sideways as it goes round
def turns(F):
    S = [cv2.GaussianBlur(cv2.cvtColor(cv2.resize(f, (460, 400)), cv2.COLOR_BGR2GRAY), (0, 0), 1.2).astype(np.float32) for f in F]
    win = cv2.createHanningWindow((150, 190), cv2.CV_32F); d = [0.0]
    for a, b in zip(S, S[1:]):
        r = [cv2.phaseCorrelate(a[10:200, x:x + 150], b[10:200, x:x + 150], win) for x in (0, 310)]; w = [max(q[1], 1e-3) ** 2 for q in r]
        d.append(sum(q[0][0] * k for q, k in zip(r, w)) / sum(w) if max(q[1] for q in r) > .04 else np.nan)
    d = np.array(d); bad = np.isnan(d)
    if bad.mean() > .6: raise Stop("noturn")
    d[bad] = np.interp(np.flatnonzero(bad), np.flatnonzero(~bad), d[~bad]); d[1:] = [np.median(d[max(1, i - 1):i + 2]) for i in range(1, len(d))]
    return d

def one_round(F):
    d = turns(F); way = -1 if np.median(d[np.abs(d) > .4]) < 0 else 1 if (np.abs(d) > .4).any() else 0
    if not way: raise Stop("noturn")
    d = np.clip(d * way, 0, None); d[0] = 0; far = np.cumsum(d)
    if far[-1] < 200: raise Stop("noturn")
    # the round is over where the whole picture looks like the first one again
    T = [cv2.GaussianBlur(cv2.cvtColor(cv2.resize(f, (92, 80)), cv2.COLOR_BGR2GRAY), (0, 0), 1.5).astype(np.float32).ravel() for f in F]; T = [(t - t.mean()) / (t.std() + 1e-6) for t in T]
    move = np.flatnonzero(far > 4); s = move[0] - 1 if len(move) else 0; like = np.array([float((T[s] * t).mean()) for t in T]); ok = far > 460 * 1.6
    near = [i for i in range(1, len(F)) if ok[i] and like[i] > .55 and like[i] == like[max(0, i - 6):i + 7].max()]
    if not near: raise Stop("notround")
    e = near[0]; a = (far[s:e + 1] - far[s]) / (far[e] - far[s])
    return s, e, a, way

# ---- cutting you out
net = None
def look(img):
    global net
    if net is None:
        if not os.path.exists(MODEL): raise Stop("nomodel")
        with open(MODEL, "rb") as f: net = cv2.dnn.readNetFromONNX(np.frombuffer(f.read(), np.uint8))  # read here: OpenCV cannot open every folder name
    h, w = img.shape[:2]; x = cv2.cvtColor(cv2.resize(img, (1024, 1024)), cv2.COLOR_BGR2RGB).astype(np.float32); x = x / max(float(x.max()), 1e-6) - .5
    net.setInput(x.transpose(2, 0, 1)[None]); o = net.forward(net.getUnconnectedOutLayersNames()[0])[0, 0]; return cv2.resize((o - o.min()) / (o.max() - o.min() + 1e-9), (w, h))
def disc(r): r = int(r) | 1; return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (r, r))
def biggest(k, mid):  # the part nearest the middle, of those that are large
    n, l, s, c = cv2.connectedComponentsWithStats(k)
    if n < 2: return np.zeros_like(k)
    big = s[1:, 4].max(); return (l == max(range(1, n), key=lambda i: (s[i, 4] > big * .3) * (s[i, 4] / big + 1 - abs(c[i][0] - mid) / mid))).astype(np.uint8)
def cutouts(F):
    H, W = F[0].shape[:2]; raw = []
    for i, f in enumerate(F): raw.append(look(f)); say("cut", done=int(i / len(F) * 80))
    N = len(F); out = []; small = [cv2.resize(m, (W // 2, H // 2)) for m in raw]
    for i in range(N):  # the floor and walls slide by, you do not: keep what most neighbouring pictures agree on
        near = np.median([small[(i + j) % N] for j in (-2, -1, 0, 1, 2)], 0); near = cv2.resize(near, (W, H))
        k = ((raw[i] > .35) & (cv2.dilate((near > .35).astype(np.uint8), disc(H / 70)) > 0)).astype(np.uint8); k |= (near > .75).astype(np.uint8) & (raw[i] > .15)
        core = biggest(cv2.morphologyEx(k, cv2.MORPH_OPEN, disc(H / 90)), W / 2); k &= cv2.dilate(core, disc(H / 60)); k = biggest(k, W / 2)
        inv = 1 - k; n, l, s, _ = cv2.connectedComponentsWithStats(inv)
        for q in range(1, n):
            if s[q, 4] < H * H * .0004: k[l == q] = 1       # small holes
        out.append(k)
    return out

def ring(v, r):  # smooth a list that goes all the way round
    v = np.asarray(v, float); n = len(v); k = np.exp(-.5 * (np.arange(-3 * r, 3 * r + 1) / r) ** 2); k /= k.sum()
    m = np.array([np.median(np.take(v, range(i - 2, i + 3), mode="wrap")) for i in range(n)]); return np.array([(np.take(m, range(i - 3 * r, i + 3 * r + 1), mode="wrap") * k).sum() for i in range(n)])

def draw(img, k):  # one view: light, lines, distance to the outline
    g = cv2.bilateralFilter(cv2.cvtColor(img, cv2.COLOR_BGR2GRAY), 7, 28, 5); a = k > .5
    v = g[a]; lo, hi = np.percentile(v, (1, 99)) if v.size else (0, 255); q = np.clip((g.astype(np.float32) - lo) / max(hi - lo, 12), 0, 1) ** .7
    L = cv2.createCLAHE(2.5, (8, 8)).apply((q * 255).astype(np.uint8))
    f = cv2.GaussianBlur(np.log(g.astype(np.float32) / 255 + .03), (0, 0), 1.1); e = np.clip((np.hypot(cv2.Sobel(f, cv2.CV_32F, 1, 0), cv2.Sobel(f, cv2.CV_32F, 0, 1)) - .16) / 1.2, 0, 1)
    inside, outside = cv2.distanceTransform(a.astype(np.uint8), cv2.DIST_L2, 5), cv2.distanceTransform((~a).astype(np.uint8), cv2.DIST_L2, 5)
    d = np.where(a, inside - .5, .5 - outside) + 0; soft = cv2.GaussianBlur(k, (0, 0), .8); d = np.where(np.abs(d) < 1.6, (soft - .5) * 3.2, d); e *= np.clip(d / 3, 0, 1)
    b = np.clip(32 + d * 4, 0, 255); vis = np.clip(d + 3, 0, 1)
    return np.dstack([b, e * 255 * vis, L * vis]).astype(np.uint8)  # OpenCV order: blue, green, red

def make(F, wear, helmet, name):
    s, e, a, way = one_round(F); say("cut", done=0)
    # evenly spaced views; the camera starts behind you
    pick = [s + int(np.argmin(np.abs(a - i / VIEWS))) for i in range(VIEWS)]; G = [F[i] for i in pick]; K = cutouts(G); H, W = G[0].shape[:2]
    top, bot, mid = [], [], []
    for k in K:
        ys = np.flatnonzero(k.any(1))
        if len(ys) < H * .25: raise Stop("nobody")
        y0, y1 = ys[0], ys[-1]; band = k[y0 + (y1 - y0) // 8:y0 + (y1 - y0) * 6 // 10]; top.append(y0); bot.append(y1); mid.append(np.average(np.arange(W), weights=band.sum(0) + 1e-9))
    if np.mean([b >= H - 2 for b in bot]) > .2 or np.mean([t <= 1 for t in top]) > .2: raise Stop("close")
    top, bot, mid = ring(top, 2), ring(bot, 2), ring(mid, 2); C = []
    for i in range(VIEWS):
        z = FIG / (bot[i] - top[i]); M = np.float32([[z, 0, CW / 2 - mid[i] * z], [0, z, CH - 26 - bot[i] * z]])
        im = cv2.warpAffine(G[i], M, (CW, CH), flags=cv2.INTER_AREA if z < 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE); C.append(draw(im, cv2.warpAffine(K[i].astype(np.float32), M, (CW, CH), flags=cv2.INTER_LINEAR)))
    if way > 0: C = [C[0]] + C[:0:-1]   # always the same way round
    say("cut", done=88); fw, fh = CW // FLOW, CH // FLOW; rows = -(-VIEWS // COLS); sheet = np.zeros((rows * CH, COLS * CW, 3), np.uint8); flow = np.full((rows * fh, COLS * fw, 3), 128, np.uint8)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); g = [np.clip(c[..., 2] * .55 + c[..., 1] * .3 + (c[..., 0] > 32) * 38, 0, 255).astype(np.uint8) for c in C]
    for i in range(VIEWS):
        r, c = i // COLS, i % COLS; sheet[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] = C[i]
        f = cv2.GaussianBlur(dis.calc(g[i], g[(i + 1) % VIEWS], None), (0, 0), 3); f = cv2.resize(f, (fw, fh), interpolation=cv2.INTER_AREA); q = np.clip(np.round(f * 2 + 128), 0, 255).astype(np.uint8)
        flow[r * fh:(r + 1) * fh, c * fw:(c + 1) * fw, 2] = q[..., 0]; flow[r * fh:(r + 1) * fh, c * fw:(c + 1) * fw, 1] = q[..., 1]
    say("cut", done=95); p = os.path.join(OUT, "index.json"); L = []
    if os.path.exists(p):
        with open(p, encoding="utf8") as f: L = json.load(f)
    new = dict(id=name, wear=wear, helmet=helmet, views=VIEWS, cols=COLS, cell=[CW, CH], fig=FIG, foot=26, flow=2, v=int(time.time()))
    for n, im in ((name + ".webp", sheet), (name + "-move.webp", flow)):
        ok, b = cv2.imencode(".webp", im, [cv2.IMWRITE_WEBP_QUALITY, 101])
        with open(os.path.join(OUT, n), "wb") as f: f.write(b.tobytes())
    L = [x for x in L if x["id"] != name] + [new]
    with open(p + ".new", "w", encoding="utf8") as f: json.dump(L, f, indent=1)
    os.replace(p + ".new", p); return new

if __name__ == "__main__":
    A = argparse.ArgumentParser(); A.add_argument("--wear", default="test~~~~"); A.add_argument("--helmet", type=int, default=0); A.add_argument("--video"); A.add_argument("--span", default="0,20,0.2"); A.add_argument("--out"); o = A.parse_args()
    if o.out: OUT = o.out
    wear = o.wear.split("~"); name = re.sub(r"[^a-z0-9]+", "-", "-".join(w for w in wear if w).lower()).strip("-")[:60]; import hashlib; name = (name or "suit") + "-" + hashlib.sha1((o.wear + "|%d" % o.helmet).encode()).hexdigest()[:8]
    try:
        if not os.path.exists(MODEL): raise Stop("nomodel")
        F = from_video(o.video, *map(float, o.span.split(","))) if o.video else capture()
        try: k = ctypes.WinDLL("kernel32"); k.SetPriorityClass(ctypes.c_void_p(-1), 0x4000)   # the game goes first
        except Exception: pass
        cv2.setNumThreads(max(2, (os.cpu_count() or 4) // 2)); say("cut", done=0); x = make(F, wear, bool(o.helmet), name); say("done", id=x["id"])
    except Stop as e: say("failed", why=str(e)); print("failed:", e); sys.exit(1)
    except Exception as e: say("failed", why="error"); raise
