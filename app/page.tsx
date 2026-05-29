"use client";

import { useState, useCallback } from "react";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

type Fmt = {
  format_id: string;
  label: string;
  ext: string;
  height: number;
  fps: number | null;
  filesize_human: string | null;
  audio_only: boolean;
  has_audio: boolean;
  recommended?: boolean;
};

type Info = {
  title: string;
  thumbnail: string;
  duration: number;
  uploader: string;
  formats: Fmt[];
};

export default function Home() {
  const [url, setUrl] = useState("");
  const [info, setInfo] = useState<Info | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState("");

  const fetchInfo = useCallback(async () => {
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    setInfo(null);
    try {
      const res = await fetch(`${API_BASE}/api/info`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed");
      setInfo(await res.json());
    } catch (e: any) {
      setError(e.message || "Could not read that URL.");
    } finally {
      setLoading(false);
    }
  }, [url]);

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text);
      }
    } catch {
      setError("Clipboard access denied — paste manually with Ctrl+V.");
    }
  };

  const handleDownload = async (fmt: Fmt) => {
    setDownloading(fmt.format_id);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), format_id: fmt.format_id }),
      });
      if (!res.ok) throw new Error((await res.json()).detail || "Failed");

      const blob = await res.blob();
      const cd = res.headers.get("content-disposition") || "";
      const match = cd.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)/i);
      const suggested = match
        ? decodeURIComponent(match[1])
        : `${info?.title || "video"}.${fmt.ext}`;

      // Modern Chrome/Edge: show native "save as" file picker (lets you BROWSE to a folder).
      const w = window as any;
      if (w.showSaveFilePicker) {
        try {
          const handle = await w.showSaveFilePicker({
            suggestedName: suggested,
          });
          const writable = await handle.createWritable();
          await writable.write(blob);
          await writable.close();
          setDownloading(null);
          return;
        } catch (e: any) {
          if (e.name === "AbortError") {
            setDownloading(null);
            return; // user cancelled the dialog
          }
          // fall through to normal download
        }
      }

      // Fallback (all browsers): triggers the browser's normal download.
      // Enable "Ask where to save each file" in your browser to get a folder prompt.
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = suggested;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch (e: any) {
      setError(e.message || "Download failed.");
    } finally {
      setDownloading(null);
    }
  };

  const fmtDuration = (s: number) => {
    if (!s) return "";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  return (
    <main className="page">
      <div className="grain" />
      <header className="hero">
        <span className="kicker">GRAB · THE · FRAME</span>
        <h1>
          Pull any video
          <br />
          <span className="accent">down to disk.</span>
        </h1>
        <p className="sub">
          Paste a link. Pick a quality. It lands on your machine — multi-stream
          accelerated, every format on the table.
        </p>
      </header>

      <section className="panel">
        <div className="inputRow">
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchInfo()}
            placeholder="https://…  paste your video URL"
            spellCheck={false}
          />
          <button className="ghost" onClick={pasteFromClipboard}>
            Paste
          </button>
          <button className="solid" onClick={fetchInfo} disabled={loading}>
            {loading ? "Scanning…" : "Fetch"}
          </button>
        </div>

        {error && <div className="err">{error}</div>}

        {info && (
          <div className="result">
            <div className="meta">
              {info.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={info.thumbnail} alt="" className="thumb" />
              )}
              <div>
                <h2>{info.title}</h2>
                <p className="byline">
                  {info.uploader}
                  {info.duration ? ` · ${fmtDuration(info.duration)}` : ""}
                </p>
              </div>
            </div>

            <div className="formats">
              {info.formats.map((f, i) => (
                <div
                  key={f.format_id + i}
                  className={`fmt ${f.recommended ? "rec" : ""}`}
                >
                  <div className="fmtLeft">
                    <span className="fmtLabel">{f.label}</span>
                    <span className="fmtMeta">
                      {f.ext.toUpperCase()}
                      {f.fps ? ` · ${f.fps}fps` : ""}
                      {f.filesize_human ? ` · ${f.filesize_human}` : ""}
                      {f.audio_only ? " · 🎵" : ""}
                    </span>
                  </div>
                  <button
                    className="dl"
                    onClick={() => handleDownload(f)}
                    disabled={downloading !== null}
                  >
                    {downloading === f.format_id ? "↓ Working…" : "Download"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <footer className="foot">
        Tip — for a folder picker every time: Chrome/Edge use the native dialog
        automatically. In other browsers, turn on “Ask where to save each file”
        in settings.
      </footer>
    </main>
  );
}
