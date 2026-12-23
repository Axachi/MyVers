# Turns one ship model you have (OpenCTM, .ctm) into the small file the hologram on the second screen reads.
#   python -I tools/ship-model.py hornet.ctm myvers/models/f7c-hornet-mk-i.bin
# The models belong to Cloud Imperium. Keep them on your own PC: myvers/models/ is left out of Git on purpose.
# Needs numpy. Output: "MVM1", points, triangles, line ends (3 x uint32), then the points (int16 x 3, 4th is padding),
# their normals (int8 x 4), the triangles (uint32 x 3) and the edge lines (uint32 pairs).
import lzma
import site
import struct
import sys

sys.path.append(site.getusersitepackages())  # -I leaves it out, and numpy is often there
import numpy as np  # noqa: E402

LIMIT = 5_000_000  # more points than this is not a ship


def ints(f, tag, count, size):
    if f.read(4) != tag:
        raise ValueError("not the expected part: " + tag.decode())
    packed = struct.unpack("<i", f.read(4))[0]
    p = f.read(5)
    data = f.read(packed)
    filt = {"id": lzma.FILTER_LZMA1, "lc": p[0] % 9, "lp": p[0] // 9 % 5, "pb": p[0] // 45,
            "dict_size": min(max(struct.unpack("<I", p[1:])[0], 4096), 1 << 27)}
    need = count * size * 4
    raw = lzma.LZMADecompressor(lzma.FORMAT_RAW, filters=[filt]).decompress(data, need)
    if len(raw) != need:
        raise ValueError("cut short: " + tag.decode())
    b = np.frombuffer(raw, np.uint8).reshape(4, size, count).astype(np.int64)
    return (b[0] << 24 | b[1] << 16 | b[2] << 8 | b[3]).astype(np.int32).astype(np.int64).T  # count x size, steps back are negative


def read(path):
    with open(path, "rb") as f:
        if f.read(4) != b"OCTM":
            raise ValueError("not an OpenCTM file")
        ver, method, nv, nt, _uv, _at, _fl, note = struct.unpack("<i4s6i", f.read(32))
        f.read(note)
        if ver != 5 or not (0 < nv < LIMIT and 0 < nt < LIMIT):
            raise ValueError("unknown version or size")
        if method == b"MG2\0":
            if f.read(4) != b"MG2H":
                raise ValueError("no MG2 header")
            prec, _np, *box = struct.unpack("<8f", f.read(32))
            div = np.array(struct.unpack("<3i", f.read(12)), np.int64)
            lo, hi = np.array(box[:3]), np.array(box[3:])
            v = ints(f, b"VERT", nv, 3)
            g = np.cumsum(ints(f, b"GIDX", nv, 1)[:, 0])
            # x is stored as the step from the last point in the same grid cell
            c = np.cumsum(v[:, 0])
            first = np.r_[True, g[1:] != g[:-1]]
            start = np.maximum.accumulate(np.where(first, np.arange(nv), 0))
            v[:, 0] = c - c[start] + v[start, 0]
            cell = np.stack([g % div[0], g // div[0] % div[1], g // (div[0] * div[1])], 1)
            pts = lo + cell * ((hi - lo) / div) + v * prec
            t = ints(f, b"INDX", nt, 3)
        elif method == b"MG1\0":
            t = ints(f, b"INDX", nt, 3)
            if f.read(4) != b"VERT":
                raise ValueError("no points")
            f.seek(-4, 1)
            pts = ints(f, b"VERT", nv * 3, 1)[:, 0].astype(np.uint32).view(np.float32).reshape(-1, 3).astype(float)
        else:
            raise ValueError("this packing is not supported: " + repr(method))
    a = np.cumsum(t[:, 0])
    t[:, 2] += a
    b, t[:, 0] = t[:, 1].tolist(), a
    al, last = a.tolist(), None
    for i in range(nt):  # the 2nd corner builds on the one before when the 1st is the same
        b[i] += b[i - 1] if al[i] == last else al[i]
        last = al[i]
    t[:, 1] = b
    if t.min() < 0 or t.max() >= nv or not np.isfinite(pts).all():
        raise ValueError("damaged file")
    return pts, t


def pack(pts, t, cells=900, crease=32):
    lo, hi = pts.min(0), pts.max(0)
    span = (hi - lo).max()
    # points closer than 1/900 of the ship become one: a screen this size cannot show more
    q = np.round((pts - lo) / span * cells).astype(np.int64)
    _, first, inv = np.unique(q[:, 0] << 40 | q[:, 1] << 20 | q[:, 2], return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    p = np.zeros((len(first), 3))
    np.add.at(p, inv, pts)
    p /= np.bincount(inv)[:, None]
    t = inv[t]
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    _, keep = np.unique(np.sort(t, 1), axis=0, return_index=True)
    t = t[keep]
    n = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]])
    size = np.linalg.norm(n, axis=1)
    t, n, size = t[size > 0], n[size > 0], size[size > 0]
    u = n / size[:, None]
    # edge lines: where two sides meet at a clear angle, or where a sheet ends
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1)
    face = np.tile(np.arange(len(t)), 3)
    key = e[:, 0] << 32 | e[:, 1]
    o = np.argsort(key, kind="stable")
    key, e, face = key[o], e[o], face[o]
    st = np.flatnonzero(np.r_[True, key[1:] != key[:-1]])
    cnt = np.diff(np.r_[st, len(key)])
    dot = np.where(cnt == 2, (u[face[st]] * u[face[np.minimum(st + 1, len(face) - 1)]]).sum(1), 1)
    long = np.linalg.norm(p[e[st, 0]] - p[e[st, 1]], axis=1) > span * .006
    line = e[st][((cnt == 1) | (np.abs(dot) < np.cos(np.radians(crease)))) & long]
    # smooth normals within the crease angle: a corner keeps its own side when the average bends too far from it
    s = np.zeros_like(p)
    for k in range(3):
        np.add.at(s, t[:, k], n)
    s /= np.maximum(np.linalg.norm(s, axis=1), 1e-12)[:, None]
    cor = t.reshape(-1)
    fn = np.repeat(u, 3, 0)
    nor = np.where(((s[cor] * fn).sum(1) > np.cos(np.radians(crease)))[:, None], s[cor], fn)
    nor = np.round(nor * 127).astype(np.int8)
    rec = np.concatenate([cor[:, None], nor.astype(np.int64)], 1)
    uq, ix = np.unique(rec, axis=0, return_inverse=True)
    pos, normal, tri = p[uq[:, 0]], uq[:, 1:].astype(np.int8), ix.reshape(-1, 3)
    back = np.zeros(len(p), np.int64)
    back[uq[:, 0]] = np.arange(len(uq))
    mid = (lo + hi) / 2
    pos = np.round((pos - mid) / span * 65000).astype(np.int16)
    pad = np.zeros((len(pos), 1))
    return (b"MVM1" + struct.pack("<3I", len(pos), len(tri), line.size) + np.hstack([pos, pad.astype(np.int16)]).tobytes()
            + np.hstack([normal, pad.astype(np.int8)]).tobytes() + tri.astype(np.uint32).tobytes() + back[line].astype(np.uint32).tobytes()), (len(pos), len(tri), len(line)), hi - lo


def small(pts, t, most=80_000):
    """Merges points a little more until the ship is light enough to turn smoothly beside the game."""
    for cells in (900, 650, 480, 360, 270, 200):
        r = pack(pts, t, cells)
        if r[1][1] <= most:
            break
    return r


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("python -I tools/ship-model.py model.ctm myvers/models/name.bin")
    P, T = read(sys.argv[1])
    out, n, box = small(P, T)
    with open(sys.argv[2], "wb") as fh:
        fh.write(out)
    print(f"{len(P)} points, {len(T)} triangles -> {n[0]} points, {n[1]} triangles, {n[2]} lines, {len(out) // 1024} kB, size {box.round(2)}")
