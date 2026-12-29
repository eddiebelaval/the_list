export async function readBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.trim() === "") return {};
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

export function readId(body: unknown, url: URL): string | null {
  if (body && typeof body === "object" && typeof (body as { id?: unknown }).id === "string") {
    const id = (body as { id: string }).id.trim();
    if (id) return id;
  }
  const query = url.searchParams.get("id")?.trim();
  return query || null;
}
