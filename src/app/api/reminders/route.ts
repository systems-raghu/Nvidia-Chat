import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

export async function GET(req: NextRequest) {
  const db = getDb();
  const status = new URL(req.url).searchParams.get("status");

  let rows: any[] = [];
  if (status === "due") {
    rows = db
      .prepare(
        `SELECT id, title, note, remind_at as remindAt, delivered_at as deliveredAt, dismissed_at as dismissedAt, created_at as createdAt
         FROM reminders
         WHERE dismissed_at IS NULL AND delivered_at IS NULL AND remind_at <= ?
         ORDER BY remind_at ASC`
      )
      .all(new Date().toISOString()) as any[];
  } else {
    rows = db
      .prepare(
        `SELECT id, title, note, remind_at as remindAt, delivered_at as deliveredAt, dismissed_at as dismissedAt, created_at as createdAt
         FROM reminders
         WHERE dismissed_at IS NULL
         ORDER BY remind_at ASC`
      )
      .all() as any[];
  }

  return NextResponse.json(rows);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  if (!body.title || !body.remindAt) {
    return NextResponse.json(
      { error: "Missing title or remindAt" },
      { status: 400 }
    );
  }

  const db = getDb();
  const id = uuid();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO reminders (id, title, note, remind_at, created_at) VALUES (?, ?, ?, ?, ?)`
  ).run(id, String(body.title).trim(), body.note?.trim() || null, body.remindAt, now);

  return NextResponse.json({
    id,
    title: String(body.title).trim(),
    note: body.note?.trim() || undefined,
    remindAt: body.remindAt,
    createdAt: now,
  });
}

export async function PUT(req: NextRequest) {
  const body = await req.json();
  if (!body.id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const db = getDb();
  if (body.dismissed) {
    db.prepare("UPDATE reminders SET dismissed_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      body.id
    );
  } else if (body.delivered) {
    db.prepare("UPDATE reminders SET delivered_at = ? WHERE id = ?").run(
      new Date().toISOString(),
      body.id
    );
  }

  return NextResponse.json({ success: true });
}

export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing id" }, { status: 400 });
  }

  const db = getDb();
  db.prepare("DELETE FROM reminders WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
