"use client";

import { useState, useRef, useCallback } from "react";
import {
  Wand2, Target, CheckCircle2, XCircle, Lightbulb, BookOpen,
  Copy, Check, RotateCcw, Sparkles, Zap, FileText, BarChart3,
  ChevronDown, ArrowRight, Star
} from "lucide-react";

interface Component { name: string; present: boolean; weight: number; }

interface ProcessedData {
  wordCount: number; sentenceCount: number; lineCount: number; charCount: number;
  score: number; components: Component[]; missing: string[];
  vagueWords: string[];
  hasRole: boolean; hasContext: boolean; hasTask: boolean; hasFormat: boolean;
  hasConstraints: boolean; hasExamples: boolean; hasTone: boolean; hasOutput: boolean;
}

const TEMPLATES: Record<string, { label: string; prompt: string }> = {
  basic: {
    label: "Basic (Weak)",
    prompt: "Write me something about AI",
  },
  code: {
    label: "Code Review",
    prompt: "You are a senior software engineer with 15 years of experience in TypeScript and system design. Review the following code for bugs, security issues, performance problems, and architectural concerns. For each issue found, provide: (1) the exact line or section, (2) severity (critical/warning/info), (3) explanation of the problem, (4) a code fix. Format as a structured markdown report.\n\nCode to review:\n```typescript\nconst data = await fetch(url);\nconst json = await data.json();\nreturn json;\n```",
  },
  analysis: {
    label: "Data Analysis",
    prompt: "Act as a data analyst specializing in e-commerce metrics. Given the following monthly sales data, identify trends, anomalies, and actionable insights. Compare month-over-month growth, calculate conversion rates, and segment by product category. Present findings as: (1) Executive Summary (3 bullet points), (2) Key Metrics Table, (3) Trend Analysis with % changes, (4) Top 3 Recommendations.\n\nConstraints: Use only the provided data. Flag any data points that seem anomalous (>2 standard deviations). Be specific with numbers.\n\nData:\nJanuary: 1,245 orders, $89,400 revenue, 3.2% conversion\nFebruary: 1,102 orders, $78,200 revenue, 2.8% conversion\nMarch: 1,567 orders, $112,300 revenue, 4.1% conversion",
  },
  creative: {
    label: "Creative Writing",
    prompt: "You are a professional copywriter specializing in SaaS landing pages. Write a hero section for a project management tool called 'FlowBoard' targeting remote teams of 10-50 people. Include: (1) A headline (max 8 words, emotional hook), (2) A subheadline (max 20 words, value proposition), (3) 3 feature bullets (each max 12 words, benefit-focused), (4) A CTA button text (max 4 words, action-oriented). Tone: confident but not corporate. Avoid jargon like 'synergy' or 'leverage'. Output as JSON.",
  },
};

function ScoreRing({ score }: { score: number }) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const color = score >= 70 ? "#22c55e" : score >= 40 ? "#f59e0b" : "#ef4444";

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="100" height="100" className="-rotate-90">
        <circle cx="50" cy="50" r={radius} fill="none" stroke="#1e293b" strokeWidth="6" />
        <circle cx="50" cy="50" r={radius} fill="none" stroke={color} strokeWidth="6"
          strokeDasharray={circumference} strokeDashoffset={offset} strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 0.8s ease-out" }} />
      </svg>
      <div className="absolute flex flex-col items-center">
        <span className="text-2xl font-bold" style={{ color }}>{score}</span>
        <span className="text-[9px] text-slate-500 uppercase">Score</span>
      </div>
    </div>
  );
}

function ComponentCheck({ name, present }: { name: string; present: boolean }) {
  return (
    <div className="flex items-center gap-2 py-1">
      {present ? <CheckCircle2 size={14} className="text-emerald-400" /> : <XCircle size={14} className="text-red-400" />}
      <span className={`text-xs ${present ? "text-slate-300" : "text-slate-500"}`}>{name}</span>
    </div>
  );
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [processed, setProcessed] = useState<ProcessedData | null>(null);
  const [aiReview, setAiReview] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<"components" | "review">("components");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleProcess = useCallback(async () => {
    if (!prompt.trim()) return;
    setIsProcessing(true);
    setAiReview("");
    try {
      const res = await fetch("/api/process", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input: prompt }) });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setProcessed(data.processed);
    } catch (err) { console.error(err); }
    finally { setIsProcessing(false); }
  }, [prompt]);

  const handleAnalyze = useCallback(async () => {
    if (!prompt.trim() || !processed) return;
    setIsAnalyzing(true);
    setAiReview("");
    setActiveTab("review");
    try {
      const analysisSummary = `Score: ${processed.score}/100, Words: ${processed.wordCount}, Missing: ${processed.missing.join(", ") || "none"}, Vague words: ${processed.vagueWords.join(", ") || "none"}`;
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ input: prompt, analysis: analysisSummary }) });
      if (!res.ok) { const e = await res.json(); throw new Error(e.error); }
      const reader = res.body?.getReader();
      if (!reader) return;
      const decoder = new TextDecoder();
      let full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        full += decoder.decode(value, { stream: true });
        setAiReview(full);
      }
    } catch (err) { setAiReview(`Error: ${err instanceof Error ? err.message : "Failed"}`); }
    finally { setIsAnalyzing(false); }
  }, [prompt, processed]);

  const handleCopy = () => { navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 2000); };
  const handleReset = () => { setPrompt(""); setProcessed(null); setAiReview(""); textareaRef.current?.focus(); };
  const loadTemplate = (key: string) => { setPrompt(TEMPLATES[key].prompt); setProcessed(null); setAiReview(""); };

  const renderMarkdown = (text: string) => {
    let html = text
      .replace(/^## (.+)$/gm, '<h2>$1</h2>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
      .replace(/^- (.+)$/gm, '<li>$1</li>')
      .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br/>');
    return `<p>${html}</p>`;
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-slate-800/60 bg-[#0d1117]/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center">
              <Wand2 size={16} className="text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white tracking-tight">PromptForge</h1>
              <p className="text-[10px] text-slate-500 uppercase tracking-widest">AI Prompt Engineering Workshop</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-600 hidden sm:block">Powered by</span>
            <span className="text-xs font-semibold bg-gradient-to-r from-amber-400 to-orange-400 bg-clip-text text-transparent">MiMo v2.5 Pro</span>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6">
        {/* Input */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <FileText size={14} className="text-slate-500" />
                <span className="text-xs font-medium text-slate-400">Your Prompt</span>
                {processed && (
                  <span className="text-xs bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-full">{processed.wordCount} words</span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <div className="relative group">
                  <button className="text-xs text-slate-500 hover:text-slate-300 px-2 py-1 rounded flex items-center gap-1 transition-colors">
                    Templates <ChevronDown size={12} />
                  </button>
                  <div className="absolute right-0 top-full mt-1 bg-slate-800 border border-slate-700 rounded-lg shadow-xl py-1 w-48 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
                    {Object.entries(TEMPLATES).map(([key, val]) => (
                      <button key={key} onClick={() => loadTemplate(key)} className="w-full text-left px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700 transition-colors">{val.label}</button>
                    ))}
                  </div>
                </div>
                <button onClick={handleCopy} className="text-slate-500 hover:text-slate-300 p-1 transition-colors">
                  {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
                </button>
                <button onClick={handleReset} className="text-slate-500 hover:text-slate-300 p-1 transition-colors"><RotateCcw size={14} /></button>
              </div>
            </div>
            <textarea ref={textareaRef} className="code-area" value={prompt} onChange={(e) => setPrompt(e.target.value)}
              placeholder="Write or paste your prompt here...&#10;&#10;Tip: Include role, context, task, format, and constraints for best results." spellCheck={false} />
            <div className="flex items-center gap-2 mt-3">
              <button onClick={handleProcess} disabled={!prompt.trim() || isProcessing}
                className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-500 text-white font-medium py-2.5 px-4 rounded-lg text-sm transition-all">
                {isProcessing ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Target size={14} />}
                {isProcessing ? "Analyzing..." : "Score Prompt"}
              </button>
              {processed && (
                <button onClick={handleAnalyze} disabled={isAnalyzing}
                  className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-500 text-white font-medium py-2.5 px-4 rounded-lg text-sm transition-all">
                  {isAnalyzing ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Sparkles size={14} />}
                  {isAnalyzing ? "Optimizing..." : "AI Optimize"}
                </button>
              )}
            </div>
          </div>

          {/* Score Panel */}
          {processed && (
            <div className="animate-fade-in">
              <div className="flex items-center gap-2 mb-2">
                <BarChart3 size={14} className="text-slate-500" />
                <span className="text-xs font-medium text-slate-400">Prompt Quality</span>
              </div>
              <div className="metric-card flex flex-col items-center mb-4">
                <ScoreRing score={processed.score} />
                <p className="text-xs text-slate-500 mt-2">
                  {processed.score >= 70 ? "Great prompt! Minor tweaks possible." : processed.score >= 40 ? "Decent — missing some key components." : "Needs significant improvement."}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="metric-card">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-2 font-medium">Components</div>
                  {processed.components.map((c, i) => <ComponentCheck key={i} name={c.name} present={c.present} />)}
                </div>
                <div className="metric-card">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-2 font-medium">Details</div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs"><span className="text-slate-400">Words</span><span className="text-slate-200">{processed.wordCount}</span></div>
                    <div className="flex justify-between text-xs"><span className="text-slate-400">Sentences</span><span className="text-slate-200">{processed.sentenceCount}</span></div>
                    <div className="flex justify-between text-xs"><span className="text-slate-400">Lines</span><span className="text-slate-200">{processed.lineCount}</span></div>
                    {processed.vagueWords.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-800">
                        <span className="text-[10px] text-red-400 uppercase">Vague words:</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {processed.vagueWords.map((w, i) => <span key={i} className="text-[10px] bg-red-500/10 text-red-400 px-1.5 py-0.5 rounded">&quot;{w}&quot;</span>)}
                        </div>
                      </div>
                    )}
                    {processed.missing.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-800">
                        <span className="text-[10px] text-amber-400 uppercase">Missing:</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {processed.missing.map((m, i) => <span key={i} className="text-[10px] bg-amber-500/10 text-amber-400 px-1.5 py-0.5 rounded">{m}</span>)}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* AI Review */}
        {processed && (
          <div className="animate-fade-in">
            <div className="flex items-center gap-1 mb-4 border-b border-slate-800">
              {[
                { key: "components" as const, icon: Zap, label: "Components" },
                { key: "review" as const, icon: Sparkles, label: "AI Optimization" },
              ].map(({ key, icon: Icon, label }) => (
                <button key={key} onClick={() => setActiveTab(key)}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 transition-colors ${activeTab === key ? "border-amber-500 text-amber-400" : "border-transparent text-slate-500 hover:text-slate-300"}`}>
                  <Icon size={12} />{label}
                </button>
              ))}
            </div>

            {activeTab === "components" && (
              <div className="result-panel">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {processed.components.map((c, i) => (
                    <div key={i} className={`flex items-start gap-3 p-3 rounded-lg border ${c.present ? "border-emerald-500/20 bg-emerald-500/5" : "border-red-500/20 bg-red-500/5"}`}>
                      {c.present ? <CheckCircle2 size={16} className="text-emerald-400 mt-0.5" /> : <XCircle size={16} className="text-red-400 mt-0.5" />}
                      <div>
                        <div className="text-sm font-medium text-slate-200">{c.name}</div>
                        <div className="text-xs text-slate-500">Weight: {c.weight}%</div>
                        {!c.present && <div className="text-xs text-red-400 mt-1">Missing — add this for a stronger prompt</div>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "review" && (
              <div className="result-panel" style={{ minHeight: 200 }}>
                {isAnalyzing && !aiReview && (
                  <div className="flex items-center gap-2 text-amber-400">
                    <div className="w-4 h-4 border-2 border-amber-400/30 border-t-amber-400 rounded-full animate-spin" />
                    <span className="text-sm">MiMo is optimizing your prompt...</span>
                  </div>
                )}
                {aiReview ? (
                  <div className="analysis-content" dangerouslySetInnerHTML={{ __html: renderMarkdown(aiReview) }} />
                ) : !isAnalyzing ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <Sparkles size={24} className="text-slate-600 mb-3" />
                    <p className="text-sm text-slate-500 mb-1">Click &quot;AI Optimize&quot; for MiMo to rewrite your prompt</p>
                    <p className="text-xs text-slate-600">Get an optimized version with all missing components added</p>
                  </div>
                ) : null}
                {isAnalyzing && aiReview && <span className="cursor-blink" />}
              </div>
            )}
          </div>
        )}

        {/* Empty state */}
        {!processed && !isProcessing && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 to-orange-500/20 flex items-center justify-center mb-4 pulse-glow">
              <Wand2 size={28} className="text-amber-400" />
            </div>
            <h2 className="text-lg font-bold text-slate-300 mb-2">Write a prompt to analyze</h2>
            <p className="text-sm text-slate-500 max-w-md mb-4">
              PromptForge scores your prompts across 8 dimensions and uses MiMo to optimize them. Try a template to get started.
            </p>
            <div className="flex items-center gap-2">
              {Object.entries(TEMPLATES).map(([key, val]) => (
                <button key={key} onClick={() => loadTemplate(key)}
                  className="text-xs bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors">{val.label}</button>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/60 py-3 text-center">
        <p className="text-[10px] text-slate-600">PromptForge — Built with Next.js 15, TypeScript & MiMo v2.5 Pro</p>
      </footer>
    </div>
  );
}
