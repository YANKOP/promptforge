import { type NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const prompt: string = body.input || "";
    const analysis: string = body.analysis || "";

    if (!prompt.trim()) return NextResponse.json({ error: "No prompt provided" }, { status: 400 });

    const apiKey = process.env.MIMO_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "MIMO_API_KEY not configured" }, { status: 500 });

    const systemPrompt = `You are PromptForge, an expert prompt engineer with deep knowledge of how LLMs interpret instructions. Your job is to analyze prompts and provide actionable improvements.

Analysis context: ${analysis}

Respond with these exact sections:

## 📊 Prompt Score
Rate the prompt 1-10 and give a 1-line summary.

## 🔍 Analysis
Break down what the prompt does well and what's missing.

## ⚠️ Issues
List specific problems (vagueness, missing components, ambiguity).

## ✨ Optimized Prompt
Rewrite the prompt with all improvements applied. Make it significantly better — add role, context, constraints, format, examples where missing.

## 💡 Pro Tips
2-3 specific tips for this type of prompt.`;

    const response = await fetch("https://token-plan-sgp.xiaomimimo.com/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "mimo-v2.5-pro",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: `Analyze and optimize this prompt:\n\n${prompt}` },
        ],
        max_tokens: 3000,
        temperature: 0.3,
        stream: true,
      }),
    });

    if (!response.ok) {
      return NextResponse.json({ error: `MiMo API error: ${response.status}` }, { status: 502 });
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body?.getReader();
        if (!reader) { controller.close(); return; }
        const decoder = new TextDecoder();
        let buffer = "";
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";
            for (const line of lines) {
              const trimmed = line.trim();
              if (!trimmed || !trimmed.startsWith("data: ")) continue;
              const data = trimmed.slice(6);
              if (data === "[DONE]") continue;
              try {
                const parsed = JSON.parse(data);
                const content = parsed.choices?.[0]?.delta?.content;
                if (content) controller.enqueue(encoder.encode(content));
              } catch { /* skip */ }
            }
          }
        } catch (err) { console.error("Stream error:", err); }
        finally { controller.close(); }
      },
    });

    return new Response(stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" } });
  } catch {
    return NextResponse.json({ error: "Analysis failed" }, { status: 500 });
  }
}
