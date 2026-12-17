"use client";

import { useState } from "react";
import {
  ChristmasTreeBoard,
  type ChristmasTreeBoardProps,
} from "@/components/messages/ChristmasTreeBoard";
import { MessageComposer } from "@/components/messages/MessageComposer";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/hooks/useAuth";
import { useTree } from "@/hooks/useMessages";
import { toTreeData } from "@/lib/api/messages";
import { getFixture, type MockScenario } from "@/mocks/messages/fixtures";
import {
  DECORATIONS,
  MESSAGE_CONTENT_MAX_LENGTH,
  type TreeMessage,
} from "@/types/message";

function treeOf(scenario: MockScenario): Array<TreeMessage> {
  const { ownMessage, others } = getFixture(scenario);
  return toTreeData({
    messages: ownMessage ? [ownMessage, ...others] : others,
    hasPostedToday: ownMessage !== null,
  }).messages;
}

const FULL_TREE = treeOf("full");

const EXAMPLES: Record<string, ChristmasTreeBoardProps> = {
  full: { messages: FULL_TREE },
  // The order in Figma, to compare with frame 707:2107.
  figma: {
    messages: FULL_TREE.map((message, i) => ({
      ...message,
      name: "nongae",
      decoration: (
        [
          ...DECORATIONS,
          "sock",
          "letter",
          "bell",
          "candy",
          "snowman",
          "cookie",
        ] as const
      )[i],
    })),
  },
  "not posted": { messages: treeOf("not-posted") },
  "only me": { messages: treeOf("only-me") },
  empty: { messages: treeOf("empty") },
  "max length": { messages: treeOf("max-length") },
  // Bells are the largest, so they overlap the most.
  "all bells": {
    messages: FULL_TREE.map((message) => ({ ...message, decoration: "bell" })),
  },
  "odd text": {
    messages: FULL_TREE.map((message, i) => ({
      ...message,
      content: [
        "<script>alert('hi')</script> <b>bold</b>",
        "W".repeat(MESSAGE_CONTENT_MAX_LENGTH),
        "a\n".repeat(MESSAGE_CONTENT_MAX_LENGTH / 2),
      ][i % 3],
    })),
  },
  loading: { messages: [], isLoading: true },
  error: { messages: [], isError: true, onRetry: () => {} },
  "error, keeps tree": { messages: FULL_TREE, isError: true },
};

const LIVE = "live: decorate";

/** The real flow with useTree(). Needs a signed-in camper, or the auth mock. */
function LiveTree() {
  const { status } = useAuth();
  const { data, isFetching, isError, refetch } = useTree();
  const [isComposing, setIsComposing] = useState(false);

  return (
    <>
      <ChristmasTreeBoard
        messages={data?.messages ?? []}
        isLoading={status === "loading" || isFetching}
        isError={isError}
        onRetry={() => void refetch()}
      />
      <div className="flex justify-center pt-24">
        <Button
          disabled={!data || data.hasPostedToday}
          onClick={() => setIsComposing(true)}
        >
          ตกแต่งต้นคริสต์มาส
        </Button>
      </div>
      {isComposing && <MessageComposer onClose={() => setIsComposing(false)} />}
    </>
  );
}

// Dev page to check the Christmas tree against Figma; not linked from the app.
export default function MessagesPreview() {
  const [name, setName] = useState("full");

  return (
    <main className="from-background-900 to-background-600 min-h-dvh bg-linear-to-b pb-24">
      <div className="flex flex-wrap justify-center gap-2 px-4 pt-4 pb-20">
        {[...Object.keys(EXAMPLES), LIVE].map((example) => (
          <Button
            key={example}
            size="sm"
            variant={example === name ? "lavender" : "navy"}
            onClick={() => setName(example)}
          >
            {example}
          </Button>
        ))}
      </div>
      {name === LIVE ? (
        <LiveTree />
      ) : (
        <ChristmasTreeBoard {...EXAMPLES[name]} />
      )}
    </main>
  );
}
