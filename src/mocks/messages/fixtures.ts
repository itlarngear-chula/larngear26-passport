import {
  DECORATIONS,
  MESSAGE_CONTENT_MAX_LENGTH,
  MESSAGE_NAME_MAX_LENGTH,
  type TreeMessage,
} from "@/types/message";

export const MOCK_SCENARIOS = [
  /** Own message plus other campers' on a full tree. */
  "full",
  /** Full tree, but the camper has not posted today. */
  "not-posted",
  /** The camper posted today, but an Admin has hidden the message. */
  "hidden-post",
  /** Only the camper's own message. */
  "only-me",
  /** Nobody has posted today. */
  "empty",
  /** Every name and message is as long as allowed. */
  "max-length",
  /** Posting fails with RATE_LIMITED, as if already posted on another device. */
  "rate-limited",
  /** Posting fails with VALIDATION_ERROR. */
  "validation-error",
  /** Every call fails with a 500. */
  "error",
] as const;

export type MockScenario = (typeof MOCK_SCENARIOS)[number];

export function isMockScenario(value: unknown): value is MockScenario {
  return (MOCK_SCENARIOS as ReadonlyArray<unknown>).includes(value);
}

export type MessagesFixture = {
  ownMessage: TreeMessage | null;
  /** Today's messages from other campers. The mock shows a random few. */
  others: Array<TreeMessage>;
};

// Sample text from the Figma "show text" frame (UI page, 707:3059).
const OWN_MESSAGE: TreeMessage = {
  id: "mock-own",
  decoration: "sock",
  name: "nongae",
  content: "หมวยอยู่นี่ตี๋อยู่ไหน",
  isOwn: true,
};

const SAMPLE_CONTENTS = [
  "สุขสันต์วันคริสต์มาสนะทุกคน",
  "ขอให้สนุกกับค่าย",
  "ยินดีที่ได้รู้จัก",
  "Merry Christmas!",
];

// More than one tree holds, so Refresh has something new to show.
const OTHERS = Array.from({ length: 30 }, (_, i): TreeMessage => {
  const number = i + 1;
  return {
    id: `mock-${number}`,
    decoration: DECORATIONS[i % DECORATIONS.length],
    name: `camper ${number}`,
    content: `${SAMPLE_CONTENTS[i % SAMPLE_CONTENTS.length]} (${number})`,
    isOwn: false,
  };
});

function toMaxLength(message: TreeMessage): TreeMessage {
  return {
    ...message,
    name: "ก".repeat(MESSAGE_NAME_MAX_LENGTH),
    content: "สุขสันต์วันคริสต์มาส "
      .repeat(MESSAGE_CONTENT_MAX_LENGTH)
      .slice(0, MESSAGE_CONTENT_MAX_LENGTH),
  };
}

export function getFixture(scenario: MockScenario): MessagesFixture {
  switch (scenario) {
    case "full":
      return { ownMessage: OWN_MESSAGE, others: OTHERS };
    case "only-me":
      return { ownMessage: OWN_MESSAGE, others: [] };
    case "max-length":
      return {
        ownMessage: toMaxLength(OWN_MESSAGE),
        others: OTHERS.map(toMaxLength),
      };
    case "empty":
    case "error":
      return { ownMessage: null, others: [] };
    case "not-posted":
    case "hidden-post":
    case "rate-limited":
    case "validation-error":
      return { ownMessage: null, others: OTHERS };
  }
}
