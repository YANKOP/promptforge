import { type NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const prompt: string = body.input || "";
    if (!prompt.trim()) return NextResponse.json({ error: "No prompt provided" }, { status: 400 });

    const words = prompt.split(/\s+/).filter(Boolean);
    const sentences = prompt.split(/[.!?]+/).filter(s => s.trim());
    const lines = prompt.split("\n").filter(l => l.trim());

    // Analyze prompt quality indicators
    const hasRole = /you are|act as|role|persona|expert|assistant/i.test(prompt);
    const hasContext = /context|background|given|scenario|situation/i.test(prompt);
    const hasTask = /generate|create|write|analyze|explain|summarize|list|describe|compare/i.test(prompt);
    const hasFormat = /format|json|markdown|bullet|list|table|csv|xml|html/i.test(prompt);
    const hasConstraints = /must|should|don't|never|always|limit|max|min|only|avoid/i.test(prompt);
    const hasExamples = /example|e\.g\.|for instance|such as|like this|sample/i.test(prompt);
    const hasTone = /tone|style|formal|casual|professional|friendly|concise|detailed/i.test(prompt);
    const hasOutput = /output|return|respond|answer|provide|give me/i.test(prompt);

    const components = [
      { name: "Role/Persona", present: hasRole, weight: 15 },
      { name: "Context", present: hasContext, weight: 15 },
      { name: "Clear Task", present: hasTask, weight: 20 },
      { name: "Output Format", present: hasFormat, weight: 15 },
      { name: "Constraints", present: hasConstraints, weight: 15 },
      { name: "Examples", present: hasExamples, weight: 10 },
      { name: "Tone/Style", present: hasTone, weight: 5 },
      { name: "Output Instructions", present: hasOutput, weight: 5 },
    ];

    const score = components.reduce((acc, c) => acc + (c.present ? c.weight : 0), 0);
    const missing = components.filter(c => !c.present);

    // Vague words detection
    const vagueWords = ["something", "stuff", "things", "whatever", "somehow", "maybe", "kind of", "sort of", "basically", "just"];
    const foundVague = vagueWords.filter(w => prompt.toLowerCase().includes(w));

    // Specificity check
    const hasNumbers = /\d+/.test(prompt);
    const hasQuotedText = /["']/.test(prompt);
    const specificityBonus = (hasNumbers ? 5 : 0) + (hasQuotedText ? 5 : 0);

    const finalScore = Math.min(100, score + specificityBonus);

    return NextResponse.json({
      input: prompt,
      processed: {
        wordCount: words.length,
        sentenceCount: sentences.length,
        lineCount: lines.length,
        charCount: prompt.length,
        score: finalScore,
        components,
        missing: missing.map(m => m.name),
        vagueWords: foundVague,
        hasRole, hasContext, hasTask, hasFormat, hasConstraints, hasExamples, hasTone, hasOutput,
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to process prompt" }, { status: 500 });
  }
}
