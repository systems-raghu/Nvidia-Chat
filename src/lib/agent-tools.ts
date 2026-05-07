import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import { getDb } from "./db";
import { v4 as uuid } from "uuid";

const execFileAsync = promisify(execFile);

export interface ToolRun {
  tool: string;
  args: Record<string, unknown>;
  ok: boolean;
  output: string;
}

const PINCHTAB_CANDIDATES = [
  process.env.PINCHTAB_CMD,
  "C:\\Users\\raghu\\AppData\\Roaming\\npm\\pinchtab.cmd",
  "pinchtab.cmd",
].filter(Boolean) as string[];

async function runPinchTab(args: string[], timeout = 30000) {
  let lastError: unknown;
  for (const cmd of PINCHTAB_CANDIDATES) {
    try {
      const result = await execFileAsync(cmd, args, {
        timeout,
        windowsHide: true,
        maxBuffer: 1024 * 1024 * 4,
      });
      return result.stdout?.trim() || result.stderr?.trim() || "";
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error("PinchTab command not found");
}

async function ensurePinchTabServer() {
  try {
    await runPinchTab(["health"], 5000);
    return;
  } catch {}

  const pinchtabPath = PINCHTAB_CANDIDATES[0];
  spawn(pinchtabPath, ["server"], {
    detached: true,
    windowsHide: true,
    stdio: "ignore",
  }).unref();

  await new Promise(resolve => setTimeout(resolve, 3000));
  await runPinchTab(["health"], 5000);
}

function summarize(output: string, max = 1800) {
  const text = output.trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

async function webSearch(origin: string, query: string, maxResults = 5) {
  const response = await fetch(`${origin}/api/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, maxResults }),
  });
  if (!response.ok) {
    throw new Error(`Search failed with ${response.status}`);
  }
  const payload = await response.json();
  const results = (payload.results || []).slice(0, maxResults);
  return JSON.stringify(
    {
      provider: payload.provider,
      query,
      results: results.map((r: any) => ({
        title: r.title,
        url: r.url,
        snippet: r.snippet,
      })),
    },
    null,
    2
  );
}

function createReminder(title: string, remindAt: string, note?: string) {
  const db = getDb();
  const id = uuid();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO reminders (id, title, note, remind_at, created_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id, title.trim(), note?.trim() || null, remindAt, now);
  return { id, title: title.trim(), note: note?.trim(), remindAt, createdAt: now };
}

export async function runAgentTool(
  tool: string,
  args: Record<string, unknown>,
  origin: string
): Promise<ToolRun> {
  try {
    let output = "";

    switch (tool) {
      case "web_search":
        output = await webSearch(
          origin,
          String(args.query || ""),
          Number(args.maxResults || 5)
        );
        break;
      case "browser_navigate":
        await ensurePinchTabServer();
        output = await runPinchTab([
          "nav",
          String(args.url || ""),
          "--text",
          "--block-images",
        ]);
        break;
      case "browser_text":
        await ensurePinchTabServer();
        output = await runPinchTab(["text", "--full"]);
        break;
      case "browser_snapshot":
        await ensurePinchTabServer();
        output = await runPinchTab(["snap", "-i", "-c"]);
        break;
      case "browser_click":
        await ensurePinchTabServer();
        output = await runPinchTab(["click", String(args.selector || ""), "--snap-diff"]);
        break;
      case "browser_fill":
        await ensurePinchTabServer();
        output = await runPinchTab([
          "fill",
          String(args.selector || ""),
          String(args.value || ""),
          "--snap-diff",
        ]);
        break;
      case "browser_press":
        await ensurePinchTabServer();
        output = await runPinchTab(["press", String(args.key || "")]);
        break;
      case "browser_wait":
        await ensurePinchTabServer();
        if (args.selector) {
          output = await runPinchTab(["wait", String(args.selector)]);
        } else if (args.text) {
          output = await runPinchTab(["wait", "--text", String(args.text)]);
        } else {
          output = await runPinchTab(["wait", String(args.ms || 1000)]);
        }
        break;
      case "set_reminder": {
        const reminder = createReminder(
          String(args.title || ""),
          String(args.remindAt || ""),
          typeof args.note === "string" ? args.note : undefined
        );
        output = JSON.stringify(reminder, null, 2);
        break;
      }
      default:
        throw new Error(`Unsupported tool: ${tool}`);
    }

    return {
      tool,
      args,
      ok: true,
      output: summarize(output),
    };
  } catch (error: any) {
    return {
      tool,
      args,
      ok: false,
      output: error?.message || "Tool failed",
    };
  }
}
