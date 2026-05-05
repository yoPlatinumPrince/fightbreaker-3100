import { useState, useEffect, useRef } from "react";

interface Props {
  open: boolean;
  onToggle: () => void;
  onUploaded: () => void;
}

export function CookiesPanel({ open, onToggle, onUploaded }: Props) {
  const [hasCookies, setHasCookies] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/node-api/cookies-status")
      .then(r => r.json())
      .then(d => setHasCookies(d.has))
      .catch(() => {});
  }, [open]);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadErr(null);
    const fd = new FormData();
    fd.append("cookies", file);
    try {
      const res = await fetch("/node-api/upload-cookies", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setHasCookies(true);
      onUploaded();
    } catch (err: unknown) {
      setUploadErr(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function deleteCookies() {
    await fetch("/node-api/delete-cookies", { method: "DELETE" });
    setHasCookies(false);
  }

  return (
    <div style={{ marginTop: "10px", maxWidth: "720px" }}>
      {/* Trigger row */}
      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
        <button
          onClick={onToggle}
          style={{
            background: "transparent",
            color: hasCookies ? "#10B981" : "#888882",
            border: `1px solid ${hasCookies ? "#10B981" : "#444440"}`,
            padding: "5px 12px",
            fontFamily: "'Space Mono', monospace",
            fontSize: "10px",
            letterSpacing: "1px",
            cursor: "pointer",
          }}
        >
          {hasCookies ? "🍪 COOKIES: ACTIVE" : "🍪 COOKIES: NONE"}
        </button>
        {!hasCookies && (
          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "9px", color: "#555552" }}>
            needed if YouTube blocks you
          </span>
        )}
      </div>

      {/* Expanded panel */}
      {open && (
        <div style={{
          marginTop: "10px",
          background: "#1A1A18",
          border: "1px solid #333330",
          padding: "18px 20px",
        }}>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: "11px", color: "#F5F5F0", fontWeight: 700, marginBottom: "10px", letterSpacing: "1px" }}>
            YOUTUBE COOKIES
          </div>
          <div style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#888882", lineHeight: 1.8, marginBottom: "14px" }}>
            YouTube blocks bot requests without authentication.<br />
            Fix it in 30 seconds:<br />
            1. Install <span style={{ color: "#F59E0B" }}>Get cookies.txt LOCALLY</span> extension (Chrome/Firefox)<br />
            2. Go to <span style={{ color: "#F5F5F0" }}>youtube.com</span> while signed in<br />
            3. Click the extension → Export → save <span style={{ color: "#F5F5F0" }}>cookies.txt</span><br />
            4. Upload it below ↓
          </div>

          {hasCookies ? (
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <span style={{ fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#10B981" }}>✓ Cookies loaded — YouTube should work now</span>
              <button
                onClick={deleteCookies}
                style={{ background: "transparent", color: "#E8372C", border: "1px solid #E8372C", padding: "4px 10px", fontFamily: "'Space Mono', monospace", fontSize: "9px", cursor: "pointer" }}
              >
                REMOVE
              </button>
            </div>
          ) : (
            <div>
              <label style={{ display: "inline-block", cursor: "pointer" }}>
                <div style={{
                  background: uploading ? "#333330" : "#F59E0B",
                  color: "#fff",
                  padding: "10px 20px",
                  fontFamily: "'Space Mono', monospace",
                  fontWeight: 700,
                  fontSize: "11px",
                  letterSpacing: "1px",
                  cursor: uploading ? "not-allowed" : "pointer",
                  display: "inline-block",
                }}>
                  {uploading ? "UPLOADING..." : "CHOOSE COOKIES.TXT"}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".txt,text/plain"
                  onChange={handleFile}
                  disabled={uploading}
                  style={{ display: "none" }}
                />
              </label>
              {uploadErr && (
                <div style={{ marginTop: "8px", fontFamily: "'Space Mono', monospace", fontSize: "10px", color: "#E8372C" }}>
                  ⚠ {uploadErr}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
