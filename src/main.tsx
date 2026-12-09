import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Store } from "@tauri-apps/plugin-store";
import "./styles.css";

type Language = "zh" | "vi";
type Settings = { apiKey: string; model: string };

const languageName: Record<Language, string> = { zh: "中文", vi: "Tiếng Việt" };

function App() {
  const [source, setSource] = useState<Language>("zh");
  const [text, setText] = useState("");
  const [result, setResult] = useState("");
  const [settings, setSettings] = useState<Settings>({ apiKey: "", model: "gpt-4.1-mini" });
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    Store.load("settings.json").then(async (store) => {
      const saved = await store.get<Settings>("translation");
      if (saved) setSettings(saved);
    }).catch(() => undefined);
  }, []);

  const target: Language = source === "zh" ? "vi" : "zh";

  async function saveSettings() {
    const store = await Store.load("settings.json");
    await store.set("translation", settings);
    await store.save();
    setShowSettings(false);
  }

  async function translate() {
    if (!text.trim()) return;
    if (!settings.apiKey.trim()) {
      setError("请先在设置中填写 OpenAI API Key。");
      setShowSettings(true);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.apiKey}` },
        body: JSON.stringify({
          model: settings.model,
          input: `Translate the following ${languageName[source]} text into ${languageName[target]}. Return only the translation; preserve names, numbers, formatting, and intent.\n\n${text}`,
        }),
      });
      if (!response.ok) throw new Error((await response.json()).error?.message ?? "翻译请求失败");
      const data = await response.json();
      const translated = data.output?.flatMap((item: { content?: { type: string; text?: string }[] }) => item.content ?? [])
        .filter((item: { type: string }) => item.type === "output_text")
        .map((item: { text?: string }) => item.text ?? "").join("");
      setResult(translated || "未收到翻译结果。");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "翻译失败，请稍后重试。");
    } finally { setLoading(false); }
  }

  function swap() {
    setSource(target);
    setText(result || text);
    setResult(text);
  }

  return <main>
    <header><div><p className="eyebrow">ZH ↔ VI</p><h1>中越互译</h1></div><button className="secondary" onClick={() => setShowSettings(true)}>设置</button></header>
    <section className="languages"><span>{languageName[source]}</span><button className="swap" onClick={swap} aria-label="交换语言">⇄</button><span>{languageName[target]}</span></section>
    <section className="translator">
      <label><span>原文</span><textarea value={text} onChange={(event) => setText(event.target.value)} placeholder={source === "zh" ? "输入中文…" : "Nhập tiếng Việt…"} /></label>
      <label><span>译文</span><textarea value={result} readOnly placeholder="翻译结果会显示在这里" /></label>
    </section>
    {error && <p className="error">{error}</p>}
    <button className="translate" disabled={loading || !text.trim()} onClick={translate}>{loading ? "翻译中…" : "翻译"}</button>
    {showSettings && <div className="dialog-backdrop"><section className="dialog"><h2>翻译设置</h2><p>密钥仅保存在此设备的应用数据中。</p><label>OpenAI API Key<input type="password" value={settings.apiKey} onChange={(event) => setSettings({ ...settings, apiKey: event.target.value })} placeholder="sk-…" /></label><label>模型<input value={settings.model} onChange={(event) => setSettings({ ...settings, model: event.target.value })} /></label><div className="actions"><button className="secondary" onClick={() => setShowSettings(false)}>取消</button><button className="translate" onClick={saveSettings}>保存</button></div></section></div>}
  </main>;
}

createRoot(document.getElementById("root")!).render(<React.StrictMode><App /></React.StrictMode>);
