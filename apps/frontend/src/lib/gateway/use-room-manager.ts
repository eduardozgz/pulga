import type { z } from "zod/v4";
import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import i18next from "i18next";
import { enqueueSnackbar } from "notistack";
import { v4 as uuidv4 } from "uuid";

import type {
  gatewayEventSchemaPub,
  GatewayEventSub,
} from "@app/common/schemas/geteway";
import type { roomSchema, stateObjectSchema } from "@app/common/schemas/room";

import { api } from "../api";
import { authClient } from "../auth";
import { showError } from "../showError";

export type RoomLog = (
  | z.infer<typeof roomSchema.gateway.join.sub>
  | z.infer<typeof roomSchema.gateway.leave.sub>
  | z.infer<typeof roomSchema.gateway.message.sub>
) & { nonce: string };

const MAX_LOGS = 500;
const appendLog = (logs: RoomLog[], log: RoomLog): RoomLog[] =>
  [...logs, log].slice(-MAX_LOGS);

export const useRoomManager = () => {
  const [_sendMessage, _setSendMessage] = useState<
    (message: string, queueable?: boolean) => void
  >(() => () => void 0);

  const queryClient = useQueryClient();

  const { data: sessionData } = authClient.useSession();

  const [roomId, setRoomId] = useState<string | null>(null);
  const [state, _setState] = useState<z.infer<typeof stateObjectSchema>>({
    onWaitingRoom: true,
    playing: false,
    timestamp: 0,
    timestampIssueDate: new Date(),
  });
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
  const [deleted, setDeleted] = useState<boolean>(false);
  const [logs, setLogs] = useState<RoomLog[]>([]);

  const _handleMessage = useCallback(
    (data: GatewayEventSub) => {
      const eventNonce = uuidv4();
      if (data.id.startsWith("room:")) {
        switch (data.id) {
          case "room:state":
            _setState(data.payload);
            break;
          case "room:message":
            setLogs((prev) => {
              return prev.some(
                (log) =>
                  log.id === "room:message" &&
                  log.payload.nonce === data.payload.nonce,
              )
                ? prev
                : appendLog(prev, { ...data, nonce: eventNonce });
            });
            break;
          case "room:users":
            setUsers(data.payload);
            break;
          case "room:join":
            setLogs((prev) => appendLog(prev, { ...data, nonce: eventNonce }));
            break;
          case "room:leave":
            setLogs((prev) => appendLog(prev, { ...data, nonce: eventNonce }));
            break;
          case "room:stale-data":
            void queryClient.invalidateQueries({
              queryKey: api.rooms.get.queryKey(data.payload.roomId),
            });
            break;
          case "room:delete":
            setDeleted(true);
            break;
          case "room:error":
            if (data.payload.error === "NOT_FOUND") {
              // The room page shows that the room does not exist
              void queryClient.invalidateQueries({
                queryKey: api.rooms.get.queryKey(data.payload.roomId),
              });
            } else if (
              data.payload.event === "room:state" &&
              data.payload.error === "FORBIDDEN"
            ) {
              enqueueSnackbar(i18next.t("page.rooms.room.stateRefused"), {
                variant: "error",
              });
            } else {
              showError(new Error(data.payload.error));
            }
            break;
        }
      }
    },
    [queryClient],
  );

  const sendToGateway = useCallback(
    (message: z.infer<typeof gatewayEventSchemaPub>, queueable = true) => {
      _sendMessage(JSON.stringify(message), queueable);
    },
    [_sendMessage],
  );

  const join = useCallback(
    (roomId: string) => {
      setRoomId(roomId);
      setDeleted(false);
      sendToGateway({ id: "room:join", payload: { roomId } });
    },
    [sendToGateway],
  );

  const leave = useCallback(() => {
    // A leave queued while the socket connects would go out after the next
    // join, and leave that room
    sendToGateway({ id: "room:leave", payload: undefined }, false);
    setRoomId(null);
    setUsers([]);
    setLogs([]);
    setDeleted(false);
    _setState({
      onWaitingRoom: true,
      playing: false,
      timestamp: 0,
      timestampIssueDate: new Date(),
    });
  }, [sendToGateway]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!sessionData?.user) {
        throw new Error("Unexpectedly missing session");
      }

      const nonce = Math.random().toString(36).substring(2, 15);
      setLogs((prev) =>
        appendLog(prev, {
          nonce,
          id: "room:message",
          payload: {
            nonce,
            user: {
              id: sessionData.user.id,
              name: sessionData.user.name,
              image: sessionData.user.image ?? null,
            },
            content,
          },
        }),
      );

      sendToGateway({
        id: "room:message",
        payload: { nonce, content },
      });
    },
    [sendToGateway, sessionData],
  );

  const setState = useCallback(
    (newState: Partial<z.infer<typeof stateObjectSchema>>) => {
      _setState((prev) => ({
        ...prev,
        ...newState,
      }));
      sendToGateway({
        id: "room:state",
        payload: {
          ...state,
          ...newState,
        },
      });
    },
    [sendToGateway, state],
  );

  const returnValue = useMemo(
    () => ({
      roomId,
      join,
      leave,
      sendMessage,
      setState,
      state,
      logs,
      users,
      deleted,
      _handleMessage,
      _setSendMessage,
    }),
    [
      roomId,
      join,
      leave,
      sendMessage,
      setState,
      state,
      logs,
      users,
      deleted,
      _handleMessage,
      _setSendMessage,
    ],
  );

  return returnValue;
};
