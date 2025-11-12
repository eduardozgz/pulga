import { useEffect, useState } from "react";
import { Settings as SettingsIcon } from "@mui/icons-material";
import { IconButton } from "@mui/material";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useTypedParams } from "react-router-typesafe-routes";
import { ReadyState } from "react-use-websocket-lite";

import LoadingScreen from "~/components/LoadingScreen";
import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { useGateway } from "~/lib/gateway/gateway";
import { useAssertedSession } from "~/lib/useAssertedSession";
import { routes } from "~/routes";
import RoomSettingsDialog from "./components/RoomSettingsDialog";
import SessionControlButton from "./components/SessionControlButton";
import WaitingRoom from "./components/WaitingRoom";
import PlayRoom from "./PlayRoom";

export default function Room() {
  const { id } = useTypedParams(routes.rooms.details);
  const queryClient = useQueryClient();
  const { roomManager, readyState } = useGateway();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const room = useQuery(api.rooms.get.queryOptions(id ?? ""));
  const session = useAssertedSession();

  useEffect(() => {
    if (!id || readyState !== ReadyState.OPEN) return;

    roomManager.join(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyState]);

  // When leaving the page, leave the room
  useEffect(() => {
    return () => {
      roomManager.leave();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (roomManager.deleted && id) {
      void (async (): Promise<void> => {
        await navigate(routes.rooms.$path());
        await queryClient.resetQueries({
          queryKey: api.rooms.getMany.queryKey({}),
        });
      })();
    }
  }, [roomManager.deleted, queryClient, navigate, id]);

  // Show loading state
  if (!room.data) {
    return (
      <>
        <PageBar title={t("page.rooms.room.loading")}></PageBar>
        <LoadingScreen />
      </>
    );
  }

  const isOwner = session.user.id === room.data.ownerId;

  return (
    <>
      <PageBar
        title={t("page.rooms.room.roomTitle", {
          name: room.data.name,
          interpolation: { escapeValue: false },
        })}
      >
        {isOwner && (
          <div className="ml-auto flex items-center gap-2">
            <SessionControlButton roomId={room.data.id} />
            <IconButton
              color="inherit"
              onClick={() => setSettingsOpen(true)}
              aria-label={t("page.rooms.room.settings.open")}
            >
              <SettingsIcon />
            </IconButton>
          </div>
        )}
      </PageBar>
      {roomManager.state.onWaitingRoom ? (
        <WaitingRoom room={room.data} />
      ) : (
        <PlayRoom className="flex max-h-[calc(100vh-96px)] grow" />
      )}
      <RoomSettingsDialog
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        room={room.data}
      />
    </>
  );
}
