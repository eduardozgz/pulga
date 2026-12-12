import type { BuildVideoFiltersOptions, Encoder } from ".";
import { SoftwareEncoder } from "./Software";

export class NVENCEncoder implements Encoder {
  name = "h264_nvenc";
  scaleFilterName = "scale_cuda";
  // FFmpeg has no CUDA tone map filter. The CPU tone maps with the filters
  // of the software encoder and NVENC encodes, about twice as fast as
  // libx264.
  tonemapFilterName = "zscale";
  combinedScaleTonemap = false;
  pixFmt = null;

  getInputFlags() {
    // The decoder gives its frames in system memory, also when the GPU
    // decodes. One filter chain then works for every source: h264_nvenc
    // refuses 10-bit frames, and the GPU cannot decode every codec. FFmpeg
    // also turns the frames of a rotated video there.
    return ["-hwaccel", "cuda"];
  }

  buildVideoFilters({
    width,
    height,
    hdrToSdr,
    interlaced,
    rotated,
  }: BuildVideoFiltersOptions) {
    if (hdrToSdr) {
      return new SoftwareEncoder().buildVideoFilters({
        width,
        height,
        hdrToSdr,
        interlaced,
        rotated,
      });
    }
    const filters = [
      // Only frames marked as interlaced; progressive frames pass unchanged
      ...(interlaced ? ["bwdif=mode=send_frame:deint=interlaced"] : []),
      "format=nv12",
    ];
    if (width && height) {
      filters.push(
        "hwupload_cuda",
        `scale_cuda=w=${width}:h=${height}:interp_algo=lanczos`,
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
    // Without it a forced key frame is an I frame but not an IDR frame, and
    // the HLS muxer does not start a segment there
    return ["-profile:v", "high", "-preset", "p4", "-forced-idr", "1"];
  }
}
