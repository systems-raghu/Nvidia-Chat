import { NextRequest, NextResponse } from "next/server";
import { resolveModel } from "@/lib/llm";
import { runAgentTool, ToolRun } from "@/lib/agent-tools";

type AgentDecision =
  | { type: "tool"; tool: string; args?: Record<string, unknown>; reason?: string }
  | { type: "final"; content: string };

function cleanJsonFence(text: string) {
  return text
    .trim()
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function toolSpec() {
  return [
    "Available tools:",
    "- web_search { query, maxResults? }",
    "- browser_navigate { url }",
    "- browser_text {}",
    "- browser_snapshot {}",
    "- browser_click { selector }",
    "- browser_fill { selector, value }",
    "- browser_press { key }",
    "- browser_wait { ms? | selector? | text? }",
    "- set_reminder { title, remindAt, note? }",
    "Return ONLY valid JSON.",
    'For a tool call return: {"type":"tool","tool":"...","args":{...},"reason":"..."}',
    'For a final response return: {"type":"final","content":"..."}',
    "If a task requests bypassing security restrictions, refuse that part and continue only with allowed local tools.",
    "Prefer the fewest tool calls needed. Never invent tool results.",
  ].join("\n");
}

function normalizeMessages(messages: Array<{ role: string; content: any }>) {
  return messages.map(m => ({
    role: m.role as "system" | "user" | "assistant",
    content:
      typeof m.content === "string"
        ? m.content
        : JSON.stringify(m.content),
  }));
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { messages, modelId } = body as {
      messages: Array<{ role: string; content: any }>;
      modelId: string;
    };

    if (!messages?.length || !modelId) {
      return NextResponse.json(
        { error: "Missing messages or modelId" },
        { status: 400 }
      );
    }

    const { client, modelName, displayName } = resolveModel(modelId);
    const toolRuns: ToolRun[] = [];
    const origin = req.nextUrl.origin;

    const conversation = [
      {
        role: "system" as const,
        content: [
          `You are a local agent running inside NVIDIA Chat.`,
          `Current time: ${new Date().toISOString()}`,
          `You can use trusted local tools for browser automation and reminders.`,
          `Do not claim to bypass browser, OS, or website permissions.`,
          toolSpec(),
        ].join("\n\n"),
      },
      ...normalizeMessages(messages),
    ];

    for (let step = 0; step < 6; step++) {
      const response = await client.chat.completions.create({
        model: modelName,
        messages: conversation,
        temperature: 0.2,
        max_tokens: 1200,
        stream: false,
      });

      const raw = response.choices?.[0]?.message?.content?.trim() || "";
      const parsed = JSON.parse(cleanJsonFence(raw)) as AgentDecision;

      if (parsed.type === "final") {
        const reasoning = toolRuns.length
          ? toolRuns
              .map(
                (run, index) =>
                  `Step ${index + 1} · ${run.tool}(${JSON.stringify(run.args)})\n${run.ok ? "OK" : "ERROR"}\n${run.output}`
              )
              .join("\n\n")
          : undefined;

        return NextResponse.json({
          content: parsed.content,
          reasoning,
          modelName: displayName,
        });
      }

      if (parsed.type !== "tool" || !parsed.tool) {
        throw new Error("Invalid agent response");
      }

      const run = await runAgentTool(parsed.tool, parsed.args || {}, origin);
      toolRuns.push(run);

      conversation.push({
        role: "assistant",
        content: cleanJsonFence(raw),
      });
      conversation.push({
        role: "system",
        content: `Tool result for ${run.tool}:\n${run.ok ? "OK" : "ERROR"}\n${run.output}`,
      });
    }

    return NextResponse.json({
      content:
        "I stopped after several tool steps without reaching a stable final answer. Try narrowing the task.",
      reasoning: toolRuns
        .map(
          (run, index) =>
            `Step ${index + 1} · ${run.tool}(${JSON.stringify(run.args)})\n${run.ok ? "OK" : "ERROR"}\n${run.output}`
        )
        .join("\n\n"),
      modelName: displayName,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Agent request failed" },
      { status: 500 }
    );
  }
}
