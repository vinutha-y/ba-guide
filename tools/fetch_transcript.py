"""Fetch YouTube transcripts to wrapped text files so agents can read them in slices.

Usage:  python fetch_transcript.py <url-or-id> [<url-or-id> ...]
Writes: transcripts/<video_id>.txt  (timestamped every ~60s, wrapped to 110 cols)
Prints: one status line per video, never the transcript body.
"""
import sys, os, re, textwrap
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "pylibs"))
from youtube_transcript_api import YouTubeTranscriptApi

OUT = os.path.join(HERE, "transcripts")
os.makedirs(OUT, exist_ok=True)


def vid(s):
    m = re.search(r"(?:v=|youtu\.be/|/shorts/|/embed/)([A-Za-z0-9_-]{11})", s)
    return m.group(1) if m else s.strip()


def stamp(sec):
    h, rem = divmod(int(sec), 3600)
    m, s = divmod(rem, 60)
    return f"[{h:d}:{m:02d}:{s:02d}]" if h else f"[{m:d}:{s:02d}]"


api = YouTubeTranscriptApi()
for arg in sys.argv[1:]:
    v = vid(arg)
    path = os.path.join(OUT, f"{v}.txt")
    if os.path.exists(path):
        print(f"{v}: already fetched -> {path}")
        continue
    try:
        tr = api.fetch(v, languages=["en", "en-US", "en-GB"])
    except Exception as e:
        print(f"{v}: FAILED {type(e).__name__}: {e}")
        continue

    # Group snippets into ~60s blocks, each prefixed with a timestamp.
    blocks, buf, block_start = [], [], None
    for sn in tr:
        if block_start is None:
            block_start = sn.start
        buf.append(sn.text.replace("\n", " "))
        if sn.start - block_start >= 60:
            blocks.append((block_start, " ".join(buf)))
            buf, block_start = [], None
    if buf:
        blocks.append((block_start or 0, " ".join(buf)))

    lines, words = [], 0
    for start, body in blocks:
        body = re.sub(r"\s+", " ", body).strip()
        words += len(body.split())
        lines.append(f"\n{stamp(start)}")
        lines.extend(textwrap.wrap(body, 110))

    with open(path, "w", encoding="utf-8") as f:
        f.write(f"# transcript {v}  (~{words} words, {len(blocks)} minute-blocks)\n")
        f.write("\n".join(lines))
    print(f"{v}: OK  ~{words} words, {len(lines)} lines -> {path}")
