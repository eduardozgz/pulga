import type { BuildVideoFiltersOptions, Encoder } from ".";

export class VideoToolBoxEncoder implements Encoder {
  name = "h264_videotoolbox";
  hwaccelInputFlags = [
    "-hwaccel",
    "videotoolbox",
    "-hwaccel_output_format",
    "videotoolbox_vld",
  ];
  scaleFilterName = "scale_vt";
  tonemapFilterName = null;
  combinedScaleTonemap = true;
  pixFmt = null;

  buildVideoFilters({ width, height, hdrToSdr }: BuildVideoFiltersOptions) {
    const filters: string[] = [];
    const needsScale = width && height;
    if (needsScale && hdrToSdr) {
      filters.push(
        `scale_vt=w=${width}:h=${height}:color_matrix=bt709:color_primaries=bt709:color_transfer=bt709`,
      );
    } else if (hdrToSdr) {
      filters.push(
        `scale_vt=color_matrix=bt709:color_primaries=bt709:color_transfer=bt709`,
      );
    } else if (needsScale) {
      filters.push(`scale_vt=w=${width}:h=${height}`);
    }
    return filters;
  }

  getQualityParams(bitrate: number | null) {
    if (bitrate) return ["-b:v", `${bitrate}`];
    return ["-q:v", "65"];
  }

  getProfileParams() {
    return ["-profile:v", "high"];
  }
}
