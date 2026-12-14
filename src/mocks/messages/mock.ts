import { ApiError, type ValidationDetails } from "@/lib/api/request";
import { isMockAuth } from "@/lib/auth/mock";
import {
  DECORATIONS,
  MESSAGE_CONTENT_MAX_LENGTH,
  MESSAGE_NAME_MAX_LENGTH,
  TREE_MAX_MESSAGES,
  type PostMessageRequest,
  type PostMessageResponse,
  type TreeMessage,
  type TreeResponse,
} from "@/types/message";
import { getFixture, isMockScenario, type MockScenario } from "./fixtures";
import { applyModeration } from "./moderation";

function validate(body: PostMessageRequest): ValidationDetails {
  const details: ValidationDetails = {};
  if (!DECORATIONS.includes(body.decoration))
    details.decoration = "Please choose a decoration.";
  if (!body.name) details.name = "Name is required.";
  else if (body.name.length > MESSAGE_NAME_MAX_LENGTH)
    details.name = `Name must be at most ${MESSAGE_NAME_MAX_LENGTH} characters.`;
  if (!body.content) details.content = "Message is required.";
  else if (body.content.length > MESSAGE_CONTENT_MAX_LENGTH)
    details.content = `Message must be at most ${MESSAGE_CONTENT_MAX_LENGTH} characters.`;
  return details;
}

function pickRandom<T>(items: Array<T>, count: number): Array<T> {
  const pool = [...items];
  const picked: Array<T> = [];
  while (pool.length > 0 && picked.length < count) {
    const index = Math.floor(Math.random() * pool.length);
    picked.push(...pool.splice(index, 1));
  }
  return picked;
}

/**
 * In-browser stand-in for /api/messages. A posted message is kept in memory,
 * so reloading the page lets you post again.
 */
export function createMessagesMock(scenario: MockScenario, latencyMs = 300) {
  const { others, ownMessage: initialOwnMessage } = getFixture(scenario);
  let ownMessage: TreeMessage | null = initialOwnMessage;
  let hasPostedToday = ownMessage !== null || scenario === "hidden-post";

  async function start() {
    await new Promise((resolve) => setTimeout(resolve, latencyMs));
    if (scenario === "error") throw new ApiError("INTERNAL_ERROR", 500);
  }

  return {
    async getTree(): Promise<TreeResponse> {
      await start();
      // A message the admin mock deleted is hidden but still counts as posted.
      const pool = applyModeration(others);
      const [own] = applyModeration(ownMessage ? [ownMessage] : []);
      if (!own)
        return {
          messages: pickRandom(pool, TREE_MAX_MESSAGES),
          hasPostedToday,
        };
      return {
        messages: [own, ...pickRandom(pool, TREE_MAX_MESSAGES - 1)],
        hasPostedToday,
      };
    },

    async postMessage(body: PostMessageRequest): Promise<PostMessageResponse> {
      await start();
      if (scenario === "rate-limited") hasPostedToday = true;
      if (hasPostedToday) throw new ApiError("RATE_LIMITED", 429);

      const trimmed = {
        decoration: body.decoration,
        name: body.name.trim(),
        content: body.content.trim(),
      };
      const details =
        scenario === "validation-error"
          ? { name: "Mock name error.", content: "Mock message error." }
          : validate(trimmed);
      if (Object.keys(details).length > 0)
        throw new ApiError("VALIDATION_ERROR", 400, { details });

      ownMessage = { ...trimmed, id: "mock-posted", isOwn: true };
      hasPostedToday = true;
      return { message: ownMessage };
    },
  };
}

/**
 * Set NEXT_PUBLIC_MESSAGES_MOCK to one of MOCK_SCENARIOS (see fixtures.ts).
 * When unset, it follows NEXT_PUBLIC_AUTH_MOCK: auth mock on means
 * "not-posted". Never on in production builds.
 */
const MOCK_FLAG = process.env.NEXT_PUBLIC_MESSAGES_MOCK;

function getActiveScenario(): MockScenario | null {
  if (process.env.NODE_ENV === "production") return null;
  if (isMockScenario(MOCK_FLAG)) return MOCK_FLAG;
  return isMockAuth ? "not-posted" : null;
}

export const activeScenario = getActiveScenario();

export const messagesMock =
  activeScenario === null ? null : createMessagesMock(activeScenario);
