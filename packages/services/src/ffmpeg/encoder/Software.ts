import type { BuildVideoFiltersOptions, Encoder } from ".";

export class SoftwareEncoder implements Encoder {
  name = "libx264";
  scaleFilterName = "scale";
  tonemapFilterName = "zscale";
  combinedScaleTonemap = false;
  pixFmt: string | null = "yuv420p";

  getInputFlags(): string[] {
    return [];
  }

  buildVideoFilters({
    width,
    height,
    hdrToSdr,
    interlaced,
  }: BuildVideoFiltersOptions) {
    // Only frames marked as interlaced; progressive frames pass unchanged
    const filters = interlaced
      ? ["bwdif=mode=send_frame:deint=interlaced"]
      : [];
    if (width && height) {
      filters.push(`scale=${width}:${height}:flags=lanczos`);
    } else {
      // libx264 needs an even width and height for 4:2:0; the hardware
      // encoders round by themselves
      filters.push("crop=trunc(iw/2)*2:trunc(ih/2)*2");
    }
    if (hdrToSdr) {
      filters.push(
        "zscale=t=linear:npl=100",
        "format=gbrpf32le",
        "zscale=p=bt709",
        "tonemap=tonemap=hable:desat=0",
        "zscale=t=bt709:m=bt709:r=tv",
        "format=yuv420p",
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
    return ["-crf", "23"];
  }

  getProfileParams() {
    return ["-preset", "medium", "-profile:v", "high"];
  }
}
