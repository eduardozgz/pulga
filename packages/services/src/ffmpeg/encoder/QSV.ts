import type { BuildVideoFiltersOptions, Encoder } from ".";

export class QSVEncoder implements Encoder {
  name = "h264_qsv";
  hwaccelInputFlags = [
    "-hwaccel",
    "qsv",
    "-hwaccel_output_format",
    "qsv",
    "-qsv_device",
    "/dev/dri/renderD128",
  ];
  scaleFilterName = "scale_qsv";
  tonemapFilterName = null;
  combinedScaleTonemap = false;
  pixFmt = null;

  buildVideoFilters({ width, height }: BuildVideoFiltersOptions) {
    const filters: string[] = [];
    if (width && height) {
      filters.push(`scale_qsv=w=${width}:h=${height}`);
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
    return ["-global_quality", "23"];
  }

  getProfileParams() {
    return ["-profile:v", "high", "-preset", "medium"];
  }
}
