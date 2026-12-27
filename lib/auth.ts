import { createHash, timingSafeEqual } from "node:crypto";
import { getIdentity, type VerifiedIdentity } from "../cursor/identity";
import type { BoardScope, Owner, Viewer } from "./types";

export type Caller = {
  label: string;
  defaultOwner: Owner;
  scope: BoardScope;
  via: "identity" | "api-key";
};

const NO_STORE = { "cache-control": "private, no-store" };

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: NO_STORE });
}

export function unauthorized(): Response {
  return json({ error: "unauthorized" }, 401);
}

function hashesMatch(left: string, right: string): boolean {
  const a = createHash("sha256").update(left).digest();
  const b = createHash("sha256").update(right).digest();
  return timingSafeEqual(a, b);
}

function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(\S+)\s*$/i.exec(header);
  return match?.[1] ?? "";
}

export function ownerFromIdentity(name: string, email: string): Owner {
  const haystack = `${name} ${email}`.toLowerCase();
  if (haystack.includes("estefany")) return "Estefany";
  if (haystack.includes("eddie") || haystack.includes("belaval")) return "Eddie";
  return "Both";
}

function labelFromIdentity(identity: VerifiedIdentity): string {
  if (identity.kind === "key") {
    const asked = identity.requestedBy?.name?.trim();
    return asked ? `${identity.name || "Bot"}, asked by ${asked}` : identity.name || "Bot";
  }
  const mapped = ownerFromIdentity(identity.name, identity.email);
  if (mapped !== "Both") return mapped;
  return identity.name.trim() || "Someone";
}

function callerFromIdentity(identity: VerifiedIdentity): Caller {
  return {
    label: labelFromIdentity(identity),
    defaultOwner: identity.kind === "person" ? ownerFromIdentity(identity.name, identity.email) : "Both",
    scope: identity.stage === "preview" ? "preview" : "production",
    via: "identity",
  };
}

export function viewerFromCaller(caller: Caller): Viewer {
  return {
    name: caller.label,
    defaultOwner: caller.defaultOwner,
    signedIn: caller.via === "identity",
  };
}

export async function authorizeTasks(request: Request): Promise<Caller | Response> {
  const token = bearerToken(request);
  if (token !== null) {
    const expected = process.env.THE_LIST_API_KEY?.trim() ?? "";
    if (expected === "" || token === "" || !hashesMatch(token, expected)) {
      return unauthorized();
    }
    return {
      label: "the_list",
      defaultOwner: "Both",
      scope: "production",
      via: "api-key",
    };
  }

  const identity = await getIdentity(request);
  if (!identity.verified) return unauthorized();
  if (identity.kind === "person") return callerFromIdentity(identity);
  if (identity.kind === "key") return callerFromIdentity(identity);
  return unauthorized();
}
