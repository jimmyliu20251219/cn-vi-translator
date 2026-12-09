import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { Store } from "@tauri-apps/plugin-store";
import "./styles.css";

type Language = "zh" | "vi" | "ja" | "fr";
type Settings = { apiKey: string; model: string };

const languageName: Record<Language, string> = { zh: "中文", vi: "越南语", ja: "日语", fr: "法语" };
const speechLocale: Record<Language, string> = { zh: "zh-CN", vi: "vi-VN", ja: "ja-JP", fr: "fr-FR" };
const phrases: { category: string; translations: Record<Language, string> }[] = [
  { category: "问候", translations: { zh: "你好！", vi: "Xin chào!", ja: "こんにちは！", fr: "Bonjour !" } },
  { category: "问候", translations: { zh: "你好吗？", vi: "Bạn khỏe không?", ja: "お元気ですか？", fr: "Comment allez-vous ?" } },
  { category: "礼貌", translations: { zh: "谢谢！", vi: "Cảm ơn!", ja: "ありがとうございます！", fr: "Merci !" } },
  { category: "礼貌", translations: { zh: "不好意思，请问一下。", vi: "Xin lỗi, cho tôi hỏi một chút.", ja: "すみません、ちょっとお尋ねします。", fr: "Excusez-moi, je peux vous poser une question ?" } },
  { category: "用餐", translations: { zh: "请给我菜单。", vi: "Cho tôi xem thực đơn, làm ơn.", ja: "メニューをお願いします。", fr: "La carte, s'il vous plaît." } },
  { category: "购物", translations: { zh: "这个多少钱？", vi: "Cái này bao nhiêu tiền?", ja: "これはいくらですか？", fr: "Combien ça coûte ?" } },
  { category: "出行", translations: { zh: "洗手间在哪里？", vi: "Nhà vệ sinh ở đâu?", ja: "トイレはどこですか？", fr: "Où sont les toilettes ?" } },
  { category: "求助", translations: { zh: "我不明白，请说慢一点。", vi: "Tôi không hiểu, xin hãy nói chậm hơn.", ja: "わかりません。もう少しゆっくり話してください。", fr: "Je ne comprends pas, parlez plus lentement, s'il vous plaît." } },
];

function App() {
  const [source, setSource] = useState<Language>("zh");
  const [target, setTarget] = useState<Language>("vi");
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

  function speak(value: string, language: Language) {
    if (!value.trim()) return;
    if (!("speechSynthesis" in window)) { setError("当前系统不支持语音朗读。"); return; }
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find((candidate) => candidate.lang.toLowerCase().startsWith(language));
    if (voices.length && !voice) { setError(`系统未安装${languageName[language]}语音，请在系统设置中添加对应语音。`); return; }
    setError("");
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(value);
    utterance.lang = speechLocale[language];
    if (voice) utterance.voice = voice;
    utterance.onerror = () => setError("无法朗读，请检查系统语音设置。");
    window.speechSynthesis.speak(utterance);
  }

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
    setTarget(source);
    setSource(target);
    setText(result || text);
    setResult(text);
  }

  return <main>
    <header><div><p className="eyebrow">ZH · VI · JA · FR</p><h1>多语言翻译</h1></div><button className="secondary" onClick={() => setShowSettings(true)}>设置</button></header>
    <section className="languages"><label>原文语言<select disabled={loading} value={source} onChange={(event) => { const next = event.target.value as Language; if (next === target) setTarget(source); setSource(next); setResult(""); }}>{Object.entries(languageName).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label><button className="swap" disabled={loading} onClick={swap} aria-label="交换语言">⇄</button><label>目标语言<select disabled={loading} value={target} onChange={(event) => { const next = event.target.value as Language; if (next === source) setSource(target); setTarget(next); setResult(""); }}>{Object.entries(languageName).map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select></label></section>
    <section className="translator">
      <label><span>原文</span><textarea value={text} onChange={(event) => setText(event.target.value)} placeholder={source === "zh" ? "输入中文…" : "Nhập tiếng Việt…"} /></label>
      <label><span>译文</span><textarea value={result} readOnly placeholder="翻译结果会显示在这里" /></label>
    </section>
    <div className="speech-actions"><button className="secondary" disabled={!text.trim()} onClick={() => speak(text, source)}>▶ 朗读原文</button><button className="secondary" disabled={!result.trim()} onClick={() => speak(result, target)}>▶ 朗读译文</button></div>
    {error && <p className="error">{error}</p>}
    <button className="translate" disabled={loading || !text.trim()} onClick={translate}>{loading ? "翻译中…" : "翻译"}</button>
    <section className="examples"><h2>日常口语</h2><p>点击例句可填入翻译框；朗读使用系统语音。</p><div className="phrase-list">{phrases.map((phrase) => <article className="phrase" key={phrase.translations.zh}><div><small>{phrase.category}</small><p>{phrase.translations[source]}</p><p className="phrase-target">{phrase.translations[target]}</p></div><div className="phrase-actions"><button className="secondary" onClick={() => { setText(phrase.translations[source]); setResult(phrase.translations[target]); }}>使用</button><button className="secondary" onClick={() => speak(phrase.translations[target], target)} aria-label={`朗读${phrase.translations[target]}`}>▶</button></div></article>)}</div></section>
    {showSettings && <div className="dialog-backdrop"><section className="dialog"><h2>翻译设置</h2><p>密钥仅保存在此设备的应用数据中。</p><label>OpenAI API Key<input type="password" value={settings.apiKey} onChange={(event) => setSettings({ ...settings, apiKey: event.target.value })} placeholder="sk-…" /></label><label>模型<input value={settings.model} onChange={(event) => setSettings({ ...settings, model: event.target.value })} /></label><div className="actions"><button className="secondary" onClick={() => setShowSettings(false)}>取消</button><button className="translate" onClick={saveSettings}>保存</button></div></section></div>}
  </main>;
}

createRoot(document.getElementById("root")!).render(<React.StrictMode><App /></React.StrictMode>);
