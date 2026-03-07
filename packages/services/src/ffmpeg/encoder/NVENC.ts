import type { BuildVideoFiltersOptions, Encoder } from ".";

export class NVENCEncoder implements Encoder {
  name = "h264_nvenc";
  hwaccelInputFlags = ["-hwaccel", "cuda", "-hwaccel_output_format", "cuda"];
  scaleFilterName = "scale_cuda";
  tonemapFilterName = "tonemap_cuda";
  combinedScaleTonemap = false;
  pixFmt = null;

  buildVideoFilters({ width, height, hdrToSdr }: BuildVideoFiltersOptions) {
    const filters: string[] = [];
    if (width && height) {
      filters.push(`scale_cuda=w=${width}:h=${height}`);
    }
    if (hdrToSdr) {
      filters.push(
        "tonemap_cuda=format=yuv420p:p=bt709:t=bt709:m=bt709:tonemap=hable:peak=100:desat=0",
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
        "-rc",
        "vbr",
      ];
    }
    return ["-cq", "23", "-rc", "vbr"];
  }

  getProfileParams() {
    return ["-profile:v", "high", "-preset", "p4"];
  }
}
