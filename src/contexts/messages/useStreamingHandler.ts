import { useCallback, useRef } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import { v4 as uuidv4 } from "uuid";
import {
  STREAM_MESSAGE_TYPES,
  getDataFromStream,
  createStreamApi,
} from "src/api/streaming";
import { uploadPayloadFiles } from "src/api/file-upload";
import {
  BotProtectionError,
  BotProtectionTokens,
  isBotProtectionRequired,
} from "src/api/botProtection";

type StreamingHandlerParams = {
  config: any;
  onConversationFinalized: (conversation: any) => void;
  updateCurrentConversation: (conversation: any) => void;
  setIsReceiving: (value: boolean) => void;
  setIsSendingMessage: (value: boolean) => void;
  setLatestMessageIds: Dispatch<SetStateAction<Set<string>>>;
  setMessages: Dispatch<any>;
  apiSource: MutableRefObject<any>;
  currentUserId: string;
  preAttachedFileUsed: boolean;
  updateLocalUser: (userId: string) => void;
  shadowRoot: ShadowRoot | undefined;
};

export const useStreamingHandler = ({
  config,
  onConversationFinalized,
  updateCurrentConversation,
  setIsReceiving,
  setIsSendingMessage,
  setLatestMessageIds,
  setMessages,
  apiSource,
  currentUserId,
  preAttachedFileUsed,
  updateLocalUser,
  shadowRoot,
}: StreamingHandlerParams) => {
  const currentStreamRef = useRef<any>(null);
  const botProtectionTokens = useRef(new BotProtectionTokens());

  const prefetchBotProtectionToken = useCallback(() => {
    const container = shadowRoot?.querySelector(".gooeyChat-chat-input");
    if (!config?.enableBotProtection || !container) return;
    botProtectionTokens.current.prefetch(config.apiUrl, container);
  }, [config, shadowRoot]);

  const updateStreamedMessage = useCallback(
    (payload: any) => {
      setMessages((prev: any) => {
        // stream close
        if (!payload || payload?.type === STREAM_MESSAGE_TYPES.ERROR) {
          const newMessages = new Map(prev);
          const lastResponseId: any = Array.from(prev.keys()).pop(); // last message id
          const prevMessage = prev.get(lastResponseId);
          const text = (prevMessage?.text || "") + (payload?.text || "");
          newMessages.set(lastResponseId, {
            ...prevMessage,
            output_text: [text],
            type: STREAM_MESSAGE_TYPES.FINAL_RESPONSE,
            status: "completed",
          });
          // the stream can close or fail before CONVERSATION_START ends sending
          setIsSendingMessage(false);
          setIsReceiving(false);
          return newMessages;
        }

        // stream start
        if (payload?.type === STREAM_MESSAGE_TYPES.CONVERSATION_START) {
          setIsSendingMessage(false);
          setIsReceiving(true);
          currentStreamRef.current = payload!.bot_message_id;
          const newMessages = new Map(prev);
          newMessages.set(payload!.bot_message_id, {
            id: currentStreamRef.current,
            ...payload,
          });
          updateLocalUser(payload?.user_id);
          return newMessages;
        }

        // run started
        if (payload?.type === STREAM_MESSAGE_TYPES.RUN_START) {
          const newMessages = new Map(prev);
          const lastResponseId: any = Array.from(prev.keys()).pop();
          const prevMessage = prev.get(lastResponseId);
          if (!prevMessage) return prev;
          newMessages.set(lastResponseId, {
            ...prevMessage,
            ...payload,
          });
          return newMessages;
        }

        // stream end
        if (
          payload?.type === STREAM_MESSAGE_TYPES.FINAL_RESPONSE &&
          payload?.status === "completed"
        ) {
          const newMessages = new Map(prev);
          const lastResponseId: any = Array.from(prev.keys()).pop(); // last message id
          const prevMessage = prev.get(lastResponseId);
          const { output, ...restPayload } = payload;
          newMessages.set(lastResponseId, {
            ...prevMessage,
            conversation_id: prevMessage?.conversation_id, // keep the conversation id
            id: currentStreamRef.current,
            ...output,
            ...restPayload,
          });
          setIsReceiving(false);

          // Track this as a newly received message for autoplay
          setLatestMessageIds((prev) =>
            new Set(prev).add(currentStreamRef.current),
          );

          // update current conversation for every time the stream ends
          const conversationData = {
            id: prevMessage?.conversation_id,
            user_id: prevMessage?.user_id,
            title: payload?.title,
            timestamp: payload?.created_at,
            bot_id: config?.integration_id,
          };
          updateCurrentConversation(conversationData);
          onConversationFinalized(
            Object.assign(
              {},
              {
                ...conversationData,
                messages: Array.from(newMessages.values()),
              },
            ),
          );
          return newMessages;
        }

        // streaming data
        if (payload?.type === STREAM_MESSAGE_TYPES.MESSAGE_PART) {
          const newConversations = new Map(prev);
          const lastResponseId: any = Array.from(prev.keys()).pop(); // last messages id
          const prevMessage = prev.get(lastResponseId);
          if (!prevMessage) return prev;
          const text = (prevMessage.text || "") + (payload.text || "");
          const buttons = [
            ...(prevMessage.buttons || []),
            ...(payload.buttons || []),
          ];
          // A copy, not the previous message's array written through. Every
          // chunk reused one array, so its identity never changed; anything
          // memoised on it (`useMemo`, `React.memo`) reads that as "unchanged"
          // and freezes at whatever the first chunk carried.
          const final_prompt = [...(prevMessage.final_prompt || [])];
          for (const [idx, value] of Object.entries(payload.prompt_delta || {})) {
            final_prompt[Number(idx)] = value;
          }
          newConversations.set(lastResponseId, {
            ...prevMessage,
            ...payload,
            id: currentStreamRef.current,
            text,
            buttons,
            final_prompt,
          });
          return newConversations;
        }

        return prev;
      });
    },
    [
      config?.integration_id,
      onConversationFinalized,
      setIsReceiving,
      setIsSendingMessage,
      setLatestMessageIds,
      setMessages,
      updateCurrentConversation,
      updateLocalUser,
    ],
  );

  const sendPayload = useCallback(
    async (payload: any) => {
      // cancelling swaps in a new source, so hold on to this message's own
      const cancelSource = apiSource.current;
      try {
        await uploadPayloadFiles(payload, config!.apiUrl!);

        // Prepare config payload, removing input_images if pre-attached files have been used
        const configPayload = { ...config?.payload };
        if (preAttachedFileUsed && configPayload.input_images) {
          delete configPayload.input_images;
        }

        payload = {
          ...configPayload,
          integration_id: config?.integration_id,
          user_id: currentUserId,
          ...payload,
        };

        const streamUrl = await createStream(
          config,
          payload,
          cancelSource,
          botProtectionTokens.current,
          shadowRoot?.querySelector(".gooeyChat-chat-input") || document.body,
        );
        prefetchBotProtectionToken(); // for the next message
        // Still sending: the stream has a URL but no message yet. Clearing it
        // here dropped the loader and the stop button until CONVERSATION_START,
        // which is what ends sending (in updateStreamedMessage).
        getDataFromStream(streamUrl, updateStreamedMessage);
      } catch (e) {
        setIsSendingMessage(false);
        if (e instanceof BotProtectionError || isBotProtectionRequired(e)) {
          addBotProtectionErrorMessage(setMessages);
        }
        // report error to Sentry
        // Note: capture handled in caller to avoid moving sentry dependency here
        throw e;
      }
    },
    [
      apiSource,
      config,
      currentUserId,
      preAttachedFileUsed,
      prefetchBotProtectionToken,
      setIsSendingMessage,
      setMessages,
      shadowRoot,
      updateStreamedMessage,
    ],
  );

  return {
    currentStreamRef,
    prefetchBotProtectionToken,
    updateStreamedMessage,
    sendPayload,
  };
};

async function createStream(
  config: any,
  payload: any,
  cancelSource: any,
  botProtectionTokens: BotProtectionTokens,
  container: Element,
) {
  if (!config.enableBotProtection) {
    try {
      return await createStreamApi(config.apiUrl, payload, cancelSource);
    } catch (e) {
      // the config can be missing or out of date, so the server has the last word
      if (!isBotProtectionRequired(e)) throw e;
    }
  }
  const token = await botProtectionTokens.take(
    config.apiUrl,
    container,
    cancelSource.token,
  );
  return createStreamApi(config.apiUrl, payload, cancelSource, token);
}

const addBotProtectionErrorMessage = (setMessages: Dispatch<any>) => {
  const id = uuidv4();
  const text = `<p className="text-gooeyDanger font_14_400">⚠️ Sorry, we couldn't verify that you're human. Please try again.</p>`;
  setMessages((prev: any) =>
    new Map(prev).set(id, {
      id,
      role: "assistant",
      type: STREAM_MESSAGE_TYPES.FINAL_RESPONSE,
      status: "completed",
      text,
      output_text: [text],
    }),
  );
};
