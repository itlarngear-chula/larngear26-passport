import type { CamperUser } from "./types";

type CamperCredentials = {
  lgId: string;
  birthDate: string;
};

export function parseCamperCredentials(
  input: unknown,
): CamperCredentials | null {
  if (typeof input !== "object" || input === null) return null;
  const { identifier, password } = input as Record<string, unknown>;
  if (typeof identifier !== "string" || typeof password !== "string")
    return null;

  const lgId = identifier.trim();
  if (!/^[a-zA-Z0-9_-]{2,32}$/.test(lgId) || !/^[0-9]{8}$/.test(password)) {
    return null;
  }

  const day = Number(password.slice(0, 2));
  const month = Number(password.slice(2, 4));
  const year = Number(password.slice(4)) - 543;
  if (year < 100) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() + 1 !== month ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return { lgId, birthDate: date.toISOString().slice(0, 10) };
}

export async function verifyCamperCredentials(
  credentials: CamperCredentials,
  findCamper: (
    lgId: string,
  ) => Promise<{ identity: CamperUser; birthDate: string | null } | null>,
): Promise<CamperUser | null> {
  const camper = await findCamper(credentials.lgId);
  return camper?.birthDate === credentials.birthDate ? camper.identity : null;
}
