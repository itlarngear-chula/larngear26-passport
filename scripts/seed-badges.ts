import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";

export interface BadgeBoothSeed {
  id: string;
  number: number;
  name: string;
  abbreviation: string;
  badge_image: string | null;
  qr_token: string;
  manual_code: string;
  is_active: boolean;
}

export interface BadgeSeedValidationResult {
  booths: Array<BadgeBoothSeed>;
  errors: Array<string>;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * 8 characters from A-Z and 2-9 excluding look-alike characters O, I, 0, and 1.
 */
export const MANUAL_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

const MAX_BOOTH_NAME = 120;
const MAX_ABBREVIATION = 32;
const MIN_QR_TOKEN = 16;
const MAX_QR_TOKEN = 128;

/**
 * 18 sample academic booths for development (deterministic IDs and distinct
 * manual codes so repeated seed runs are idempotent without creating duplicates).
 */
export const BADGE_BOOTH_SEEDS: ReadonlyArray<BadgeBoothSeed> = [
  {
    id: "30000000-0000-4000-8000-000000000016",
    number: 1,
    name: "มองไม่เห็นแต่มีอยู่จริง",
    abbreviation: "Nano",
    badge_image: "/images/badges/booths/nano.webp",
    qr_token: "lg26-dev-booth-16-nano-n7q3z5r9",
    manual_code: "NA7Q3Z5R",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000001",
    number: 2,
    name: "ภาคอะไรน้ำลายเต็มพื้น",
    abbreviation: "CP&CEDT",
    badge_image: "/images/badges/booths/cp-cedt.webp",
    qr_token: "lg26-dev-booth-01-cpcedt-k9m2p7x4",
    manual_code: "CP2K7M9X",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000004",
    number: 3,
    name: "ปูนไม่แห้งห้ามกลับ",
    abbreviation: "CE",
    badge_image: "/images/badges/booths/ce.webp",
    qr_token: "lg26-dev-booth-04-ce-d6f2y8b4",
    manual_code: "CE6F2Y8B",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000018",
    number: 4,
    name: "สัญญาณดีแต่ไม่มีคนคุย",
    abbreviation: "ICE",
    badge_image: "/images/badges/booths/ice.webp",
    qr_token: "lg26-dev-booth-18-ice-k6t2h9x5",
    manual_code: "CE6T2H9X",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000006",
    number: 5,
    name: "Optimize ทุกอย่างยกเว้นเวลานอน",
    abbreviation: "IE",
    badge_image: "/images/badges/booths/ie.webp",
    qr_token: "lg26-dev-booth-06-ie-w8s4k2m6",
    manual_code: "EA8S4K2M",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000013",
    number: 6,
    name: "คนค้าชิปสาขาสามย่าน",
    abbreviation: "Semi",
    badge_image: "/images/badges/booths/semi.webp",
    qr_token: "lg26-dev-booth-13-water-t8w4g2q9",
    manual_code: "WT8W4G2Q",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000008",
    number: 7,
    name: "รู้ทุกพิกัดยกเว้นใจเธอ",
    abbreviation: "SV",
    badge_image: "/images/badges/booths/sv.webp",
    qr_token: "lg26-dev-booth-08-sv-q2v6x4h8",
    manual_code: "SV2V6X4H",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000010",
    number: 8,
    name: "สายมู(ดู)หิน",
    abbreviation: "GE",
    badge_image: "/images/badges/booths/ge.webp",
    qr_token: "lg26-dev-booth-10-mn-z4k8n2w6",
    manual_code: "MN4K8N2W",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000011",
    number: 9,
    name: "สุดต่านบ่อน้ำมัน",
    abbreviation: "PE",
    badge_image: "/images/badges/booths/pe.webp",
    qr_token: "lg26-dev-booth-11-pe-y6p2r9j4",
    manual_code: "PE6P2R9J",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000003",
    number: 10,
    name: "ซ่อมเครื่องได้แต่ซ่อมใจคงจะไม่ไหว",
    abbreviation: "ME&AE",
    badge_image: "/images/badges/booths/me-ae.webp",
    qr_token: "lg26-dev-booth-03-me-h5j9v3q7",
    manual_code: "ME5J9V3Q",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000009",
    number: 11,
    name: "ชาวร็อก(โลหะ)ชั้น 16",
    abbreviation: "Metal",
    badge_image: "/images/badges/booths/metal.webp",
    qr_token: "lg26-dev-booth-09-mt-b9m5d3f7",
    manual_code: "MT9M5D3F",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000017",
    number: 12,
    name: "ปั้น 3D จนตาแฉะ",
    abbreviation: "ADME",
    badge_image: "/images/badges/booths/adme.webp",
    qr_token: "lg26-dev-booth-17-adme-v4s8y2c6",
    manual_code: "AD4S8Y2C",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000015",
    number: 13,
    name: "ชีวิตติดปีกแต่ตังค์ติดดิน",
    abbreviation: "Aero",
    badge_image: "/images/badges/booths/aero.webp",
    qr_token: "lg26-dev-booth-15-aero-j2d6m8p4",
    manual_code: "AE2D6M8P",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000012",
    number: 14,
    name: "เรืองแสงในที่มืด",
    abbreviation: "NE",
    badge_image: "/images/badges/booths/ne.webp",
    qr_token: "lg26-dev-booth-12-nuc-c3h7s5v8",
    manual_code: "NU3H7S5V",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000005",
    number: 15,
    name: "เคมีตรงกันแค่ในบีกเกอร์",
    abbreviation: "Che&ChPE",
    badge_image: "/images/badges/booths/che-chpe.webp",
    qr_token: "lg26-dev-booth-05-che-p3n7c5z9",
    manual_code: "CH3N7C5Z",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000007",
    number: 16,
    name: "รักษ์โลกแล้วขอรักเธอบ้างสิ",
    abbreviation: "Envi",
    badge_image: "/images/badges/booths/envi.webp",
    qr_token: "lg26-dev-booth-07-env-g7r3t9p5",
    manual_code: "EN7R3T9P",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000014",
    number: 17,
    name: "ผู้สร้าง Skynet ตึก 100",
    abbreviation: "ROBOT",
    badge_image: "/images/badges/booths/robot.webp",
    qr_token: "lg26-dev-booth-14-auto-x5f9b3k7",
    manual_code: "AU5F9B3K",
    is_active: true,
  },
  {
    id: "30000000-0000-4000-8000-000000000002",
    number: 18,
    name: "ช็อตฟีล 300V",
    abbreviation: "EE",
    badge_image: "/images/badges/booths/ee.webp",
    qr_token: "lg26-dev-booth-02-ee-r4t8w2n6",
    manual_code: "EE4T8W2N",
    is_active: true,
  },
];

function loadEnvFile(filePath: string): void {
  if (!existsSync(filePath)) return;
  const content = readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

export function validateBadgeSeedData(
  items: ReadonlyArray<BadgeBoothSeed>,
): BadgeSeedValidationResult {
  const errors: Array<string> = [];
  const booths: Array<BadgeBoothSeed> = [];

  if (items.length !== 18) {
    errors.push(`Expected exactly 18 booths, got ${items.length}.`);
  }

  const seenIds = new Set<string>();
  const seenNumbers = new Set<number>();
  const seenTokens = new Set<string>();
  const seenManualCodes = new Set<string>();

  for (const [idx, item] of items.entries()) {
    const label = `booths[${idx}]`;
    const id = item.id.trim();
    const name = item.name.trim();
    const abbreviation = item.abbreviation.trim();
    const qrToken = item.qr_token.trim();
    const manualCode = item.manual_code.trim();
    const badgeImage =
      item.badge_image === null ? null : item.badge_image.trim() || null;

    if (!UUID_PATTERN.test(id)) {
      errors.push(`${label}: invalid UUID "${id}".`);
    } else if (seenIds.has(id.toLowerCase())) {
      errors.push(`${label}: duplicate id "${id}".`);
    }

    if (!Number.isInteger(item.number) || item.number < 1 || item.number > 18) {
      errors.push(`${label}: number must be an integer between 1 and 18.`);
    } else if (seenNumbers.has(item.number)) {
      errors.push(`${label}: duplicate booth number ${item.number}.`);
    }

    if (!name || name.length > MAX_BOOTH_NAME) {
      errors.push(`${label}: name must be 1..${MAX_BOOTH_NAME} characters.`);
    }

    if (!abbreviation || abbreviation.length > MAX_ABBREVIATION) {
      errors.push(
        `${label}: abbreviation must be 1..${MAX_ABBREVIATION} characters.`,
      );
    }

    if (qrToken.length < MIN_QR_TOKEN || qrToken.length > MAX_QR_TOKEN) {
      errors.push(
        `${label}: qr_token must be ${MIN_QR_TOKEN}..${MAX_QR_TOKEN} characters.`,
      );
    } else if (seenTokens.has(qrToken)) {
      errors.push(`${label}: duplicate qr_token "${qrToken}".`);
    }

    if (!MANUAL_CODE_PATTERN.test(manualCode)) {
      errors.push(
        `${label}: manual_code "${manualCode}" must be 8 chars from A-Z (excluding I, O) and 2-9.`,
      );
    } else if (seenManualCodes.has(manualCode)) {
      errors.push(`${label}: duplicate manual_code "${manualCode}".`);
    }

    seenIds.add(id.toLowerCase());
    seenNumbers.add(item.number);
    seenTokens.add(qrToken);
    seenManualCodes.add(manualCode);

    booths.push({
      id,
      number: item.number,
      name,
      abbreviation,
      badge_image: badgeImage,
      qr_token: qrToken,
      manual_code: manualCode,
      is_active: Boolean(item.is_active),
    });
  }

  return { booths, errors };
}

export async function runSeedBadges(): Promise<void> {
  loadEnvFile(resolve(process.cwd(), ".env.local"));
  loadEnvFile(resolve(process.cwd(), ".env"));

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.",
    );
  }

  const { booths, errors } = validateBadgeSeedData(BADGE_BOOTH_SEEDS);
  if (errors.length > 0) {
    throw new Error(`Invalid badge seed data:\n- ${errors.join("\n- ")}`);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error } = await supabase
    .from("badge_booths")
    .upsert(booths, { onConflict: "number", ignoreDuplicates: true });

  if (error) {
    throw new Error(`Failed to upsert badge_booths: ${error.message}`);
  }

  console.log(`Seeded ${booths.length} badge booths cleanly (idempotent).`);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  runSeedBadges().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
