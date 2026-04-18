const STREAM_PREFIX = "stream-";
const TRANSCODING_PREFIX = "transcoding-";

export const streamNodeId = (index: number) => `${STREAM_PREFIX}${index}`;

export const transcodingNodeId = (id: string) => `${TRANSCODING_PREFIX}${id}`;

export const streamIndexFromNodeId = (
  id: string | null | undefined,
): number | null =>
  id?.startsWith(STREAM_PREFIX)
    ? Number(id.slice(STREAM_PREFIX.length))
    : null;
