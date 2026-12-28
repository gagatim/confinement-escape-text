# 第三季劇情配音產生工具（需要：pip install kokoro soundfile "misaki[zh]" lameenc edge-tts imageio-ffmpeg）
# 台詞：voice/s3_lines.json（[{k:章節0~14, kind, l:遊戲裡的原句}]）
# 輸出：voice/story/s3/{原句雜湊}.mp3，並重寫 js/story-s3-vox.js（有配音的雜湊清單）
# 旁白 Kokoro-82M zm_yunxi；角色用 edge-tts。引號裡的台詞依 WHO 分配給角色，其餘是旁白；老國王的句子整句用老國王的聲音。
# 改了台詞：重新匯出 s3_lines.json、更新 WHO（引號順序）後重跑；已經有的音檔會跳過。
import asyncio, base64, json, os, re, subprocess, sys, tempfile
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
# 小道消息（voice/s3_gossip.json）：旁白與路人用主線沒用過的聲音，阿燼、晴、米、安同主線
#   n 旁白（曉曉）、f 女路人（曉臻）、c 小孩／小東西（曉臻升調）、m 男路人（Kokoro v1.1-zh zm_016）
VOICES.update({
  "n": ("zh-CN-XiaoxiaoNeural", "-6%", "+0Hz"),
  "f": ("zh-TW-HsiaoChenNeural", "-4%", "+0Hz"),
  "c": ("zh-TW-HsiaoChenNeural", "+2%", "+40Hz"),
})
GWHO = {  # 小道消息的引號編號；沒列到的＝旁白唸（招牌、紙條上的字、被提到的詞）
 "A": "13 16 37 39 44 60 72 90 102 120 141 165 166 187 215 232 233 235 239 258 260 261 281 284 286 290 298 308 310 335 336 338 341 345 346",
 "Q": "12 19 27 57 62 68 69 70 71 74 78 95 105 116 117 118 127 131 132 136 140 142 143 151 161 162 163 164 171 178 188 189 190 191 192 193 194 200 211 213 214 218 220 231 234 243 253 255 256 257 259 264 268 270 271 272 273 279 280 282 283 285 287 288 289 291 294 303 306 321 337 339 344 347 348",
 "M": "14 15 17 18 34 35 36 38 55 56 58 59 73 85 93 94 96 97 119 121 122 144 145 156 169 174 186 208 209 210 212",
 "Y": "307 309 315 316 317 318 340 342 343",
 "m": "0 2 4 5 6 7 20 21 22 28 29 30 41 42 43 45 46 47 51 52 53 54 61 63 79 80 81 82 83 84 86 87 98 99 100 101 103 104 106 112 113 114 115 133 134 135 137 149 150 152 153 154 155 157 158 159 160 172 173 175 176 177 179 180 182 184 198 199 201 202 203 204 205 206 207 216 217 219 221 222 223 224 225 226 227 228 229 230 241 242 244 245 246 247 248 249 250 251 252 254 262 263 265 274 275 276 277 278 296 297 299 300 301 302 304 305 319 320 322 323 324 325 326 327 328 329 330 331 332 333 334",
 "f": "1 3 8 9 23 24 25 26 48 49 50 64 65 66 67 107 108 109 110 111 138 139 181 183 185 195 196 197",
 "c": "11 75 76 77 88 89 91 92 123 124 125 126 128 129 130 146 147 148 167 168 170 236 237 238 240 266 267 269 292 293 295",
}
GSPK = {int(n): k for k, v in GWHO.items() for n in v.split()}

# 引號編號（不含老國王的句子，依 s3_lines.json 順序）→ 角色
WHO = {
 "A": "5 31 36 37 45 46 50 77 86 100 122 138 139 160 173 174 178 181 203 204",
 "Q": "1 4 6 13 14 21 22 32 33 49 64 75 81 82 83 87 94 102 103 107 108 111 117 118 137 166 167 168 169 170 172 191 192 194 205 209 210",
 "M": "2 3 11 12 17 18 19 20 30 39 40 51 58 59 62 68 73 76 84 85 89 93 105 115 116 120 121 128 131",
 "Y": "171 175 176 177 179 180 182 183 198 201 202",
 "K": "52 55 56 57 60 61 63 72 101 136 148 187 196 197 206 207 208 219 220",
 "J": "69 70 90 91 125 126 127 129 130 132 133 134 144 145 146 147 150 151 211 212 214 215",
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

def pcm_kokoro(pipe, text, voice="zm_yunxi", speed=0.85):
    aud = [a.numpy() if hasattr(a, "numpy") else np.array(a) for _, _, a in pipe(text, voice=voice, speed=speed)]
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

# 米：Windows 內建 zh-TW 雅婷（需要裝有繁體中文語音的 Windows）
WIN_PS = r"""
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null=[Windows.Media.SpeechSynthesis.SpeechSynthesizer,Windows.Media.SpeechSynthesis,ContentType=WindowsRuntime]
$null=[Windows.Storage.Streams.DataReader,Windows.Storage.Streams,ContentType=WindowsRuntime]
$asTask=([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Op($op,$type){ $t=$asTask.MakeGenericMethod($type).Invoke($null,@($op)); $null=$t.Wait(30000); $t.Result }
$sy=New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$sy.Voice=[Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like '*Yating*' } | Select-Object -First 1
if(-not $sy.Voice){ throw 'no Yating voice' }
$text=[IO.File]::ReadAllText($env:TTS_IN,[Text.Encoding]::UTF8)
$st=Wait-Op ($sy.SynthesizeTextToStreamAsync($text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
$rd=[Windows.Storage.Streams.DataReader]::new($st.GetInputStreamAt(0))
$n=Wait-Op ($rd.LoadAsync([uint32]$st.Size)) ([uint32])
$buf=New-Object byte[] $n; $rd.ReadBytes($buf)
[IO.File]::WriteAllBytes($env:TTS_OUT,$buf)
"""

def pcm_win(text):
    with tempfile.TemporaryDirectory() as d:
        i, o = os.path.join(d, "a.txt"), os.path.join(d, "a.wav")
        open(i, "w", encoding="utf-8").write(text)
        enc = base64.b64encode(WIN_PS.encode("utf-16-le")).decode()
        subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-EncodedCommand", enc], env=dict(os.environ, TTS_IN=i, TTS_OUT=o), capture_output=True, check=True, timeout=60)
        raw = subprocess.run([FFMPEG, "-v", "error", "-i", o, "-f", "f32le", "-ac", "1", "-ar", str(RATE), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)

def mp3(a):
    pcm = (np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes()
    e = lameenc.Encoder(); e.set_bit_rate(48); e.set_in_sample_rate(RATE); e.set_channels(1); e.set_quality(2)
    return e.encode(pcm) + e.flush()

def segments(lines):
    n = g = 0
    for o in lines:
        t = clean(o["l"])
        if o["kind"] == "gossip":
            segs, last = [], 0
            for m in re.finditer("「([^」]*)」", t):
                who = GSPK.get(g); g += 1
                if not who: continue
                segs.append(("n", t[last:m.start()])); segs.append((who, m.group(1))); last = m.end()
            segs.append(("n", t[last:]))
            yield o, [(w, s.strip()) for w, s in segs if speakable(s)]; continue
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
    lines += json.load(open(os.path.join(ROOT, "voice", "s3_gossip.json"), encoding="utf-8"))
    pipe = KPipeline(lang_code="z", repo_id="hexgrad/Kokoro-82M")
    pipe2 = KPipeline(lang_code="z", repo_id="hexgrad/Kokoro-82M-v1.1-zh")  # 男路人用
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
                    parts.append(pcm_kokoro(pipe, piece) if who == "N" else pcm_kokoro(pipe2, piece, "zm_016", 1.0) if who == "m" else pcm_win(piece) if who == "M" else pcm_edge(piece, who)); parts.append(gap)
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
