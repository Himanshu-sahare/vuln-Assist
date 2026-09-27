"""
media_processing.py
-------------------
Turns uploaded bytes into something the vision model can use, efficiently.

Everything here works on raw bytes (files live in object storage, not on disk):
- Images: downscale large screenshots (<=1400px) and re-encode to keep base64 small.
- Videos: pull a handful of evenly spaced key frames with ffmpeg and build a
  timeline. We never send the whole video to the AI (spec requirement).
"""

import base64
import io
import os
import subprocess
import tempfile

from PIL import Image

MAX_IMAGE_DIM = 1400     # px - resize screenshots larger than this
THUMB_DIM = 360          # px - small preview thumbnail
MAX_VIDEO_FRAMES = 8     # frames sampled from a video


def image_bytes_to_b64(data: bytes) -> str | None:
    """Downscale an image (from bytes) and return base64 JPEG for the vision model."""
    try:
        img = Image.open(io.BytesIO(data))
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")
        img.thumbnail((MAX_IMAGE_DIM, MAX_IMAGE_DIM))
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=85)
        return base64.b64encode(buf.getvalue()).decode("utf-8")
    except Exception:
        return None


def make_thumb(data: bytes) -> str | None:
    """Tiny base64 data-URL preview stored alongside the evidence for the UI."""
    try:
        img = Image.open(io.BytesIO(data))
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")
        img.thumbnail((THUMB_DIM, THUMB_DIM))
        buf = io.BytesIO()
        img.save(buf, format="JPEG", quality=75)
        return "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
    except Exception:
        return None


def _video_duration(path: str) -> float:
    try:
        out = subprocess.run(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration",
             "-of", "default=noprint_wrappers=1:nokey=1", path],
            capture_output=True, text=True, timeout=30,
        )
        return float(out.stdout.strip())
    except Exception:
        return 0.0


def extract_video_frames(video_bytes: bytes, ext: str = ".mp4") -> list[dict]:
    """
    Sample up to MAX_VIDEO_FRAMES evenly spaced frames from the video bytes.
    Returns [{timestamp_sec, label, b64}]. Temp files are cleaned up afterwards.
    """
    fd, tmp = tempfile.mkstemp(suffix=ext)
    with os.fdopen(fd, "wb") as fh:
        fh.write(video_bytes)
    frames = []
    try:
        duration = _video_duration(tmp)
        if duration <= 0:
            return []
        count = min(MAX_VIDEO_FRAMES, max(2, int(duration // 2)))
        step = duration / (count + 1)
        for i in range(1, count + 1):
            ts = round(step * i, 2)
            fpath = tmp + f"_f{i}.jpg"
            try:
                subprocess.run(
                    ["ffmpeg", "-y", "-ss", str(ts), "-i", tmp,
                     "-frames:v", "1", "-vf", f"scale={MAX_IMAGE_DIM}:-1", fpath],
                    capture_output=True, timeout=40,
                )
                if os.path.exists(fpath):
                    with open(fpath, "rb") as fh:
                        b64 = image_bytes_to_b64(fh.read())
                    os.remove(fpath)
                    mm, ss = divmod(int(ts), 60)
                    frames.append({"timestamp_sec": ts, "label": f"{mm:02d}:{ss:02d}", "b64": b64})
            except Exception:
                continue
    finally:
        try:
            os.remove(tmp)
        except OSError:
            pass
    return frames
