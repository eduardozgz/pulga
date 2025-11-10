import { useEffect, useRef } from "react";
import { Add as AddIcon } from "@mui/icons-material";
import { Button, CircularProgress, Typography } from "@mui/material";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router";

import { hasPermission, Permission } from "@app/common/permissions";

import type { CreateRoomDialogRef } from "~/pages/rooms/CreateRoomDialog";
import PageBar from "~/components/PageBar";
import { LinkBehavior } from "~/lib/mui-rr";
import { useAssertedSession } from "~/lib/useAssertedSession";
import RoomCard from "~/pages/rooms/components /RoomCard";
import CreateRoomDialog from "~/pages/rooms/CreateRoomDialog";
import { routes } from "~/routes";
import { useRoomsSection } from "./useRoomsSection";

export default function Rooms() {
  const { t } = useTranslation();
  const session = useAssertedSession();

  const createDialogRef = useRef<CreateRoomDialogRef>(null);

  const {
    rooms,
    isFetchingNextPage,
    prefetchRoom,
    setScrollContainerRef,
    setLastItemRef,
    endPadding,
  } = useRoomsSection();

  useEffect(() => {
    setScrollContainerRef(document.documentElement);
  }, [setScrollContainerRef]);

  return (
    <>
      <PageBar title={t("page.rooms.title")}>
        <div className="flex-1" />
        {hasPermission(session.user.permissions, Permission.BASIC) && (
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => createDialogRef.current?.open()}
          >
            {t("page.rooms.createRoom")}
          </Button>
        )}
      </PageBar>
      <CreateRoomDialog ref={createDialogRef} />
      <div
        className="flex grow flex-col gap-4 p-6"
        style={{ paddingBottom: `${endPadding + 26}px` }}
      >
        {rooms.length === 0 && !isFetchingNextPage ? (
          <div className="flex grow flex-col items-center justify-center py-16">
            <Typography variant="h6" color="text.secondary">
              {t("page.rooms.noRooms")}
            </Typography>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {rooms.map((room, index, array) => {
              const isLastItem = index === array.length - 1;
              const ref = isLastItem ? setLastItemRef : undefined;
              return (
                <LinkBehavior
                  ref={ref}
                  key={room.id}
                  href={routes.rooms.details.$buildPath({
                    params: { id: room.id },
                  })}
                >
                  <RoomCard
                    room={room}
                    onFocus={prefetchRoom(room)}
                    onMouseEnter={prefetchRoom(room)}
                  />
                </LinkBehavior>
              );
            })}
          </div>
        )}
        {isFetchingNextPage && (
          <div className="flex justify-center py-8">
            <CircularProgress />
          </div>
        )}
      </div>
      <Outlet />
    </>
  );
}
