import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

function getConversations(searchParams: URLSearchParams) {
  const db = getDb();
  const query = searchParams.get("q")?.trim();
  const sql = query
    ? `
      SELECT DISTINCT
        c.id,
        c.title,
        c.model_id as modelId,
        c.created_at as createdAt,
        c.updated_at as updatedAt
      FROM conversations c
      LEFT JOIN messages m ON m.conversation_id = c.id
      WHERE lower(c.title) LIKE lower(?)
         OR lower(coalesce(m.content, '')) LIKE lower(?)
         OR lower(coalesce(m.reasoning, '')) LIKE lower(?)
      ORDER BY c.updated_at DESC
    `
    : "SELECT id, title, model_id as modelId, created_at as createdAt, updated_at as updatedAt FROM conversations ORDER BY updated_at DESC";

  const conversations = query
    ? db.prepare(sql).all(`%${query}%`, `%${query}%`, `%${query}%`)
    : db.prepare(sql).all();

  return NextResponse.json(conversations);
}

export async function GET(req: NextRequest) {
  return getConversations(new URL(req.url).searchParams);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const id = uuid();
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO conversations (id, title, model_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id, body.title || "New Chat", body.modelId, now, now);

  return NextResponse.json({
    id,
    title: body.title || "New Chat",
    modelId: body.modelId,
    createdAt: now,
    updatedAt: now,
  });
}

export async function PUT(req: NextRequest) {
  const body = await req.json();
  const db = getDb();
  const now = new Date().toISOString();

  if (!body.id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const existing = db
    .prepare("SELECT id, title, model_id as modelId FROM conversations WHERE id = ?")
    .get(body.id) as { id: string; title: string; modelId: string } | undefined;

  if (!existing) {
    return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
  }

  const nextTitle =
    typeof body.title === "string" && body.title.trim()
      ? body.title.trim()
      : existing.title;
  const nextModelId =
    typeof body.modelId === "string" && body.modelId.trim()
      ? body.modelId.trim()
      : existing.modelId;

  db.prepare(`UPDATE conversations SET title=?, model_id=?, updated_at=? WHERE id=?`).run(
    nextTitle,
    nextModelId,
    now,
    body.id
  );

  return NextResponse.json({
    id: body.id,
    title: nextTitle,
    modelId: nextModelId,
    updatedAt: now,
  });
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = getDb();
  db.prepare("DELETE FROM messages WHERE conversation_id = ?").run(id);
  db.prepare("DELETE FROM conversations WHERE id = ?").run(id);

  return NextResponse.json({ success: true });
}
