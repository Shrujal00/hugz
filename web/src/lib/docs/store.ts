import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { db, documents, documentVersions, type Document } from "@/db";
import { fileName, type DocKind } from "./kinds";
import { applyEdits, DocError, renderFrom, type DocState, type EditOp, type Origin } from "./engine";

export type DocSummary = { id: string; name: string; kind: DocKind; version: number; size: number; origin: string; chatId: string; updatedAt: string };

export const summary = (d: Document): DocSummary => ({
  id: d.id,
  name: d.name,
  kind: d.kind as DocKind,
  version: d.version,
  size: d.size,
  origin: d.origin,
  chatId: d.chatId,
  updatedAt: d.updatedAt.toISOString(),
});

export const stateOf = (d: Document): DocState => ({ kind: d.kind as DocKind, origin: d.origin as Origin, spec: d.spec, data: d.data, name: d.name });

export async function createDoc(input: { userId: string; chatId: string; name: string; kind: DocKind; origin: Origin; spec: unknown; data?: Buffer; note?: string }) {
  const name = fileName(input.name, input.kind);
  const data = input.data ?? (await renderFrom(input.kind, input.spec, name));
  return db.transaction(async (tx) => {
    const [doc] = await tx
      .insert(documents)
      .values({ userId: input.userId, chatId: input.chatId, name, kind: input.kind, origin: input.origin, spec: input.spec ?? null, data, size: data.length, version: 1 })
      .returning();
    await tx.insert(documentVersions).values({ documentId: doc.id, version: 1, userId: input.userId, origin: input.origin, spec: input.spec ?? null, data, note: input.note ?? (input.origin === "upload" ? "Uploaded" : "Created") });
    return doc;
  });
}

export async function getDoc(userId: string, id: string) {
  return (await db.query.documents.findFirst({ where: and(eq(documents.id, id), eq(documents.userId, userId)) })) ?? null;
}

export async function listDocs(userId: string, chatId?: string, limit = 50) {
  return db
    .select({ id: documents.id, name: documents.name, kind: documents.kind, version: documents.version, size: documents.size, origin: documents.origin, chatId: documents.chatId, updatedAt: documents.updatedAt })
    .from(documents)
    .where(chatId ? and(eq(documents.userId, userId), eq(documents.chatId, chatId)) : eq(documents.userId, userId))
    .orderBy(desc(documents.updatedAt))
    .limit(limit);
}

async function saveVersion(doc: Document, next: { spec: unknown; data: Buffer; origin: string; note: string; name?: string }) {
  const version = doc.version + 1;
  return db.transaction(async (tx) => {
    await tx.insert(documentVersions).values({ documentId: doc.id, version, userId: doc.userId, origin: next.origin, spec: next.spec ?? null, data: next.data, note: next.note });
    const [updated] = await tx
      .update(documents)
      .set({ spec: next.spec ?? null, data: next.data, size: next.data.length, origin: next.origin, version, updatedAt: new Date(), ...(next.name ? { name: next.name } : {}) })
      .where(eq(documents.id, doc.id))
      .returning();
    return updated;
  });
}

export async function editDoc(userId: string, id: string, ops: EditOp[], note?: string) {
  const doc = await getDoc(userId, id);
  if (!doc) throw new DocError("That file doesn't exist or isn't yours.");
  const result = await applyEdits(stateOf(doc), ops, async (otherId) => {
    const other = await getDoc(userId, otherId);
    if (!other || other.kind !== "pdf") throw new DocError("The other file isn't a PDF you have.");
    return other.data;
  });
  const updated = await saveVersion(doc, { spec: result.spec, data: result.data, origin: result.origin, note: note || result.changes.join("; ") });
  return { doc: updated, changes: result.changes };
}

export async function versionsOf(userId: string, id: string) {
  return db
    .select({ version: documentVersions.version, note: documentVersions.note, createdAt: documentVersions.createdAt })
    .from(documentVersions)
    .where(and(eq(documentVersions.documentId, id), eq(documentVersions.userId, userId)))
    .orderBy(desc(documentVersions.version));
}

export async function versionData(userId: string, id: string, version: number) {
  return (await db.query.documentVersions.findFirst({ where: and(eq(documentVersions.documentId, id), eq(documentVersions.userId, userId), eq(documentVersions.version, version)) })) ?? null;
}

export async function restoreDoc(userId: string, id: string, version: number) {
  const doc = await getDoc(userId, id);
  const old = await versionData(userId, id, version);
  if (!doc || !old) throw new DocError("That version doesn't exist.");
  return saveVersion(doc, { spec: old.spec, data: old.data, origin: old.origin, note: `Restored version ${version}` });
}

export async function deleteDoc(userId: string, id: string) {
  await db.delete(documents).where(and(eq(documents.id, id), eq(documents.userId, userId)));
}
