import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuid } from "uuid";

function normalizeModelPayload(body: any) {
  return {
    name: String(body.name || "").trim(),
    provider: String(body.provider || "").trim(),
    baseUrl: String(body.baseUrl || "").trim().replace(/\/+$/, ""),
    modelId: String(body.modelId || "").trim(),
    apiKey: String(body.apiKey || "").trim(),
    isDefault: Boolean(body.isDefault),
  };
}

export async function GET() {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, name, provider, base_url as baseUrl, model_id as modelId, api_key as apiKey, is_default as isDefault, created_at as createdAt FROM models ORDER BY created_at ASC"
    )
    .all() as any[];

  const models = rows.map((row) => ({
    ...row,
    isDefault: row.isDefault === 1,
  }));

  return NextResponse.json(models);
}

export async function POST(req: NextRequest) {
  const body = normalizeModelPayload(await req.json());
  const db = getDb();
  const id = uuid();

  if (!body.name || !body.provider || !body.baseUrl || !body.modelId) {
    return NextResponse.json(
      { error: "Missing name, provider, baseUrl, or modelId" },
      { status: 400 }
    );
  }

  if (body.isDefault) {
    db.prepare("UPDATE models SET is_default = 0").run();
  }

  db.prepare(
    `INSERT INTO models (id, name, provider, base_url, model_id, api_key, is_default) 
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    body.name,
    body.provider,
    body.baseUrl,
    body.modelId,
    body.apiKey || "",
    body.isDefault ? 1 : 0
  );

  return NextResponse.json({ id, ...body });
}

export async function PUT(req: NextRequest) {
  const rawBody = await req.json();
  const body = { id: rawBody.id, ...normalizeModelPayload(rawBody) };
  const db = getDb();

  if (!body.id || !body.name || !body.provider || !body.baseUrl || !body.modelId) {
    return NextResponse.json(
      { error: "Missing id, name, provider, baseUrl, or modelId" },
      { status: 400 }
    );
  }

  if (body.isDefault) {
    db.prepare("UPDATE models SET is_default = 0 WHERE id != ?").run(body.id);
  }

  db.prepare(
    `UPDATE models SET name=?, provider=?, base_url=?, model_id=?, api_key=?, is_default=? WHERE id=?`
  ).run(
    body.name,
    body.provider,
    body.baseUrl,
    body.modelId,
    body.apiKey || "",
    body.isDefault ? 1 : 0,
    body.id
  );

  return NextResponse.json(body);
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

  const db = getDb();
  const deleted = db
    .prepare("SELECT is_default as isDefault FROM models WHERE id = ?")
    .get(id) as { isDefault: number } | undefined;
  db.prepare("DELETE FROM models WHERE id = ?").run(id);

  if (deleted?.isDefault) {
    db.prepare(
      "UPDATE models SET is_default = 1 WHERE id = (SELECT id FROM models ORDER BY created_at ASC LIMIT 1)"
    ).run();
  }

  return NextResponse.json({ success: true });
}
