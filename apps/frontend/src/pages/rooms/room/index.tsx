import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useTypedParams } from "react-router-typesafe-routes";
import { ReadyState } from "react-use-websocket-lite";

import LoadingScreen from "~/components/LoadingScreen";
import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { useGateway } from "~/lib/gateway/gateway";
import { routes } from "~/routes";
import WaitingRoom from "./components/WaitingRoom";

export default function Room() {
  const { id } = useTypedParams(routes.rooms.details);
  const { roomManager, readyState } = useGateway();
  const { t } = useTranslation();
  const room = useQuery(api.rooms.get.queryOptions(id ?? ""));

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

  // Show loading state
  if (!room.data) {
    return (
      <>
        <PageBar title={t("page.rooms.room.loading")}></PageBar>
        <LoadingScreen />
      </>
    );
  }

  return (
    <>
      <PageBar
        title={t("page.rooms.room.roomTitle", {
          name: room.data.name,
          interpolation: { escapeValue: false },
        })}
      ></PageBar>
      {roomManager.state.onWaitingRoom ? (
        <WaitingRoom room={room.data} />
      ) : null}
    </>
  );
}
