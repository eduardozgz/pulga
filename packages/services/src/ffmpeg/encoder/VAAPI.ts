import type { BuildVideoFiltersOptions, Encoder } from ".";

export class VAAPIEncoder implements Encoder {
  name = "h264_vaapi";
  hwaccelInputFlags = [
    "-hwaccel",
    "vaapi",
    "-hwaccel_output_format",
    "vaapi",
    "-vaapi_device",
    "/dev/dri/renderD128",
  ];
  scaleFilterName = "scale_vaapi";
  tonemapFilterName = "tonemap_vaapi";
  combinedScaleTonemap = false;
  pixFmt = null;

  buildVideoFilters({ width, height, hdrToSdr }: BuildVideoFiltersOptions) {
    const filters: string[] = [];
    if (width && height) {
      filters.push(`scale_vaapi=w=${width}:h=${height}`);
    }
    if (hdrToSdr) {
      filters.push(
        "tonemap_vaapi=format=nv12:p=bt709:t=bt709:m=bt709:extra_hw_frames=32",
      );
    }
    return filters;
  }

  getQualityParams(bitrate: number | null) {
    if (bitrate) {
      const maxrate = Math.round(bitrate * 1.5);
      const bufsize = bitrate * 2;
      return [
        "-b:v",
        `${bitrate}`,
        "-maxrate",
        `${maxrate}`,
        "-bufsize",
        `${bufsize}`,
      ];
    }
    return ["-qp", "23"];
  }

  getProfileParams() {
    return ["-profile:v", "high"];
  }
}
