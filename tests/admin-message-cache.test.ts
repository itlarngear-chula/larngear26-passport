import { test } from "node:test";
import assert from "node:assert/strict";
import { QueryClient } from "@tanstack/react-query";
import {
  DEFAULT_ADMIN_MESSAGE_FILTERS,
  adminMessagesKeys,
  showDeleted,
  showEdited,
  type ListData,
} from "@/hooks/admin-message-cache";
import { makeAdminFixture } from "@/mocks/messages/admin-mock";

const [FIRST, SECOND] = makeAdminFixture();
const ACTIVE_KEY = adminMessagesKeys.list(DEFAULT_ADMIN_MESSAGE_FILTERS);
const WITH_DELETED_KEY = adminMessagesKeys.list({
  ...DEFAULT_ADMIN_MESSAGE_FILTERS,
  includeDeleted: true,
});

function listData(): ListData {
  return {
    pages: [{ items: [FIRST, SECOND], nextCursor: null }],
    pageParams: [null],
  };
}

/** Both lists loaded, and a reload of the first one still on its way. */
function setUp() {
  const client = new QueryClient();
  client.setQueryData(ACTIVE_KEY, listData());
  client.setQueryData(WITH_DELETED_KEY, listData());
  let finishReload: (data: ListData) => void = () => {};
  const reload = client
    .fetchQuery({
      queryKey: ACTIVE_KEY,
      queryFn: () =>
        new Promise<ListData>((resolve) => {
          finishReload = resolve;
        }),
    })
    .catch(() => undefined);
  return {
    rows: (key: typeof ACTIVE_KEY) =>
      client.getQueryData<ListData>(key)!.pages[0].items,
    client,
    finishStaleReload: async () => {
      finishReload(listData());
      await reload;
      await new Promise((resolve) => setTimeout(resolve));
    },
  };
}

test("a reload that started before a deletion does not bring the message back", async () => {
  const { client, rows, finishStaleReload } = setUp();
  await showDeleted(client, FIRST.id);
  await finishStaleReload();

  assert.deepEqual(
    rows(ACTIVE_KEY).map((m) => m.id),
    [SECOND.id],
  );
  // Where deleted rows show, it stays and is marked.
  assert.equal(rows(WITH_DELETED_KEY).length, 2);
  assert.ok(rows(WITH_DELETED_KEY)[0].deletedAt);
  // The cancelled reload is made up for.
  assert.equal(client.getQueryState(ACTIVE_KEY)?.isInvalidated, true);
});

test("a reload that started before an edit does not bring the old text back", async () => {
  const { client, rows, finishStaleReload } = setUp();
  await showEdited(client, { ...FIRST, content: "edited" });
  await finishStaleReload();
  assert.equal(rows(ACTIVE_KEY)[0].content, "edited");
  assert.equal(rows(WITH_DELETED_KEY)[0].content, "edited");
});
