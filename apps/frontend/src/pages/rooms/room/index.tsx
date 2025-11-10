import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTypedParams } from "react-router-typesafe-routes";
import { ReadyState } from "react-use-websocket-lite";

import PageBar from "~/components/PageBar";
import { api } from "~/lib/api";
import { useGateway } from "~/lib/gateway/gateway";
import { routes } from "~/routes";

export default function Room() {
  const { id } = useTypedParams(routes.rooms.details);
  const { roomManager, readyState } = useGateway();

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

  return (
    <div>
      <PageBar title={`Room ${room.data?.name}`}></PageBar>
      <div>
        <h2>State</h2>
        <pre>{JSON.stringify(roomManager.state, null, 2)}</pre>
      </div>
      <div>
        <h2>Messages</h2>
        <pre>{JSON.stringify(roomManager.logs, null, 2)}</pre>
      </div>
      <div>
        <h2>Users</h2>
        <pre>{JSON.stringify(roomManager.users, null, 2)}</pre>
      </div>
    </div>
  );
}
