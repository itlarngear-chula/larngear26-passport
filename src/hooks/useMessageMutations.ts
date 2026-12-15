"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { messagesApi, trimMessage, withOwnMessage } from "@/lib/api/messages";
import type { ApiError } from "@/lib/api/request";
import type {
  PostMessageRequest,
  PostMessageResponse,
  TreeResponse,
} from "@/types/message";
import { rememberPostedToday, useTreeQueryKey } from "./useMessages";

/** Id of the camper's message until the server returns the real one. */
const PENDING_ID = "pending";

/**
 * Decorates the tree. The message shows up at once and is taken off again if
 * the post fails. On failure, pass `error` to toMessageFormErrors() and keep
 * the form open, so the camper does not lose their text.
 */
export function usePostMessage() {
  const queryClient = useQueryClient();
  const queryKey = useTreeQueryKey();
  const [, , camperId] = queryKey;

  return useMutation<
    PostMessageResponse,
    ApiError,
    PostMessageRequest,
    { previousTree: TreeResponse | undefined }
  >({
    mutationFn: (body) => messagesApi.postMessage(trimMessage(body)),
    // Fail at once when offline. The default waits for the network, and the
    // form would stay on "sending" with no way out.
    networkMode: "always",

    onMutate: async (body) => {
      const previousTree = queryClient.getQueryData<TreeResponse>(queryKey);
      // The tree has not loaded yet: let it load, there is nothing to update.
      if (!previousTree) return { previousTree };

      // A refresh that is still loading would overwrite the new message.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<TreeResponse>(
        queryKey,
        withOwnMessage(previousTree, {
          ...trimMessage(body),
          id: PENDING_ID,
          isOwn: true,
        }),
      );
      return { previousTree };
    },

    onError: (error, _body, context) => {
      const tree = queryClient.getQueryData<TreeResponse>(queryKey);
      // After a double tap, the other post may already be saved. Keep that one.
      const isPending = tree?.messages.some((m) => m.id === PENDING_ID);
      if (isPending && context?.previousTree)
        queryClient.setQueryData(queryKey, context.previousTree);
      // Already posted today, from another tab or device, or a message an Admin
      // has deleted since. Stop offering to decorate, and load the tree again
      // to show the message if it is still there.
      if (error.code === "RATE_LIMITED") {
        rememberPostedToday(queryClient, camperId);
        void queryClient.invalidateQueries({ queryKey });
      }
    },

    onSuccess: async ({ message }) => {
      rememberPostedToday(queryClient, camperId);
      // A load that started before the post may not include the new message.
      await queryClient.cancelQueries({ queryKey });
      const tree = queryClient.getQueryData<TreeResponse>(queryKey);
      if (tree) {
        // Do not reload here: it would replace the other campers' messages.
        queryClient.setQueryData(queryKey, withOwnMessage(tree, message));
      } else {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}
