# 第三季劇情配音產生工具（需要：pip install kokoro soundfile "misaki[zh]" lameenc edge-tts imageio-ffmpeg）
# 台詞：voice/s3_lines.json（[{k:章節0~14, kind, l:遊戲裡的原句}]）
# 輸出：voice/story/s3/{原句雜湊}.mp3，並重寫 js/story-s3-vox.js（有配音的雜湊清單）
# 旁白 Kokoro-82M zm_yunxi；角色用 edge-tts。引號裡的台詞依 WHO 分配給角色，其餘是旁白；老國王的句子整句用老國王的聲音。
# 改了台詞：重新匯出 s3_lines.json、更新 WHO（引號順序）後重跑；已經有的音檔會跳過。
import asyncio, json, os, re, subprocess, sys, tempfile
import numpy as np, lameenc, edge_tts, imageio_ffmpeg
from kokoro import KPipeline

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "voice", "story", "s3")
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
RATE = 24000
# 代號：A 阿燼、Q 晴、M 米、Y 安、K 老國王、J 小丑皇、B 魔王與其他角色（沒列到的引號＝旁白：招牌、字幕等）
VOICES = {
  "A": ("zh-CN-YunxiNeural", "+0%", "+0Hz"),
  "Q": ("zh-CN-XiaoyiNeural", "-5%", "+0Hz"),
  "M": ("zh-TW-HsiaoYuNeural", "-4%", "+0Hz"),
  "Y": ("zh-CN-YunyangNeural", "-10%", "-2Hz"),
  "K": ("zh-CN-YunjianNeural", "-14%", "-12Hz"),
  "J": ("zh-CN-YunxiaNeural", "-6%", "+0Hz"),
  "B": ("zh-CN-YunjianNeural", "-6%", "+0Hz"),
}
# 引號編號（不含老國王的句子，依 s3_lines.json 順序）→ 角色
WHO = {
 "A": "5 31 36 37 45 46 50 77 86 100 122 138 139 160 173 174 178 181 203 204",
 "Q": "1 4 6 13 14 21 22 32 33 49 64 75 81 82 83 87 94 102 103 107 108 111 117 118 137 166 167 168 169 170 172 191 192 194 205 209 210",
 "M": "2 3 11 12 17 18 19 20 30 39 40 51 58 59 62 68 73 76 84 85 89 93 105 115 116 120 121 128 131",
 "Y": "171 175 176 177 179 180 182 183 198 201 202",
 "K": "52 55 56 57 60 61 63 72 101 136 148 187 196 197 206 207 208",
 "J": "69 70 90 91 125 126 127 129 130 132 133 134 144 145 146 147 150 151 211 212",
 "B": "7 10 23 41 65 78 88 97 106 109 110 112 123 140 142 143 152 153 154 155 156 157 158 159 161 188 190 193 195 199 200",
}
SPK = {int(n): k for k, v in WHO.items() for n in v.split()}

def key(line):  # 和遊戲端 s3VoxKey() 一樣：FNV-1a，逐個 UTF-16 code unit
    h = 0x811c9dc5
    b = line.encode("utf-16-le")
    for i in range(0, len(b), 2):
        h ^= b[i] | (b[i + 1] << 8)
        h = (h * 0x01000193) & 0xffffffff
    return f"{h:08x}"

def clean(x):
    x = re.sub(r"<span class=.dim.>.*?</span>", "", x)
    x = x.replace("<br>", "\n")
    x = re.sub(r"<[^>]+>", "", x)
    return re.sub(r"[\U00010000-\U0010ffff☀-➿️]", "", x).strip()

def speakable(t): return re.search(r"[一-鿿A-Za-z0-9]", t)

def pcm_kokoro(pipe, text):
    aud = [a.numpy() if hasattr(a, "numpy") else np.array(a) for _, _, a in pipe(text, voice="zm_yunxi", speed=0.85)]
    return np.concatenate(aud).astype(np.float32) if aud else np.zeros(0, np.float32)

async def edge_save(text, who, path):
    v, r, p = VOICES[who]
    for k in range(6):  # edge-tts 偶爾回傳空音訊
        try:
            await edge_tts.Communicate(text, v, rate=r, pitch=p).save(path)
            if os.path.getsize(path) > 800: return
        except Exception:
            pass
        await asyncio.sleep(2 + k * 2)
    raise RuntimeError("edge-tts 失敗：" + text[:20])

def pcm_edge(text, who):
    with tempfile.TemporaryDirectory() as d:
        p = os.path.join(d, "a.mp3")
        asyncio.run(edge_save(text, who, p))
        raw = subprocess.run([FFMPEG, "-v", "error", "-i", p, "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)

def mp3(a):
    pcm = (np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes()
    e = lameenc.Encoder(); e.set_bit_rate(48); e.set_in_sample_rate(RATE); e.set_channels(1); e.set_quality(2)
    return e.encode(pcm) + e.flush()

def segments(lines):
    n = 0
    for o in lines:
        t = clean(o["l"])
        if o["kind"] == "king":
            yield o, [("K", t.replace("「", "").replace("」", ""))]; continue
        segs, last = [], 0
        for m in re.finditer("「([^」]*)」", t):
            who = SPK.get(n); n += 1
            if not who: continue  # 旁白照唸
            segs.append(("N", t[last:m.start()])); segs.append((who, m.group(1))); last = m.end()
        segs.append(("N", t[last:]))
        yield o, [(w, s.strip()) for w, s in segs if speakable(s)]

def main():
    os.makedirs(OUT, exist_ok=True)
    lines = json.load(open(os.path.join(ROOT, "voice", "s3_lines.json"), encoding="utf-8"))
    pipe = KPipeline(lang_code="z", repo_id="hexgrad/Kokoro-82M")
    done, fail = [], []
    gap = np.zeros(int(RATE * .22), np.float32)
    for i, (o, segs) in enumerate(segments(lines), 1):
        if not segs: continue
        k = key(o["l"]); path = os.path.join(OUT, k + ".mp3")
        if os.path.exists(path) and os.path.getsize(path) > 1000: done.append(k); continue
        try:
            parts = []
            for who, s in segs:
                for piece in ([x for x in s.split("\n") if speakable(x)]):
                    parts.append(pcm_kokoro(pipe, piece) if who == "N" else pcm_edge(piece, who)); parts.append(gap)
            open(path, "wb").write(mp3(np.concatenate(parts[:-1]))); done.append(k)
        except Exception as e:
            fail.append((i, str(e)[:80])); print("FAIL", i, e, flush=True)
        if i % 20 == 0: print(f"{i}/{len(lines)}", flush=True)
    js = ('"use strict";\n/* 第三季劇情配音清單（voice/story/s3/{雜湊}.mp3），由 voice/gen_s3_voice.py 產生，不要手改 */\n'
          "const S3_VOX=new Set(" + json.dumps(sorted(set(done))) + ");\n")
    open(os.path.join(ROOT, "js", "story-s3-vox.js"), "w", encoding="utf-8", newline="\n").write(js)
    print("完成", len(set(done)), "檔；失敗", len(fail), fail[:5])

if __name__ == "__main__":
    main()
