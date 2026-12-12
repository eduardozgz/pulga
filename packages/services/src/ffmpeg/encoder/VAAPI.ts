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
    if (hdrToSdr) {
      const filters: string[] = [];
      if (width && height) {
        filters.push(`scale_vaapi=w=${width}:h=${height}`);
      }
      filters.push(
        "tonemap_vaapi=format=nv12:p=bt709:t=bt709:m=bt709:extra_hw_frames=32",
      );
      return filters;
    }
    // The frames come from the GPU decoder, or from the CPU when the device
    // cannot decode the codec. hwupload uploads the second kind and passes
    // the first. h264_vaapi needs 8-bit frames: scale_vaapi makes them.
    const size = width && height ? `w=${width}:h=${height}:` : "";
    return ["format=nv12|vaapi", "hwupload", `scale_vaapi=${size}format=nv12`];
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
