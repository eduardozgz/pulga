import type { BuildVideoFiltersOptions, Encoder } from ".";
import { SoftwareEncoder } from "./Software";

export class VAAPIEncoder implements Encoder {
  name = "h264_vaapi";
  scaleFilterName = "scale_vaapi";
  // tonemap_vaapi does not work on every device (the AMD driver answers
  // "VAAPI driver doesn't support HDR"), and where it works it only takes
  // HDR10 with mastering display data: not HLG, and not every HDR10 file. The
  // CPU tone maps with the filters of the software encoder, and h264_vaapi
  // encodes.
  tonemapFilterName = "zscale";
  combinedScaleTonemap = false;
  pixFmt = null;

  getInputFlags({
    rotated,
    interlaced,
  }: {
    rotated: boolean;
    interlaced: boolean;
  }) {
    return [
      ...["-hwaccel", "vaapi"],
      // FFmpeg turns the frames of a rotated video only in system memory.
      // The deinterlacer of the CPU needs them there too: deinterlace_vaapi
      // drops the last frames, and changes progressive frames.
      ...(rotated || interlaced ? [] : ["-hwaccel_output_format", "vaapi"]),
      ...["-vaapi_device", "/dev/dri/renderD128"],
    ];
  }

  buildVideoFilters({
    width,
    height,
    hdrToSdr,
    interlaced,
    rotated,
  }: BuildVideoFiltersOptions) {
    // The frames come from the GPU decoder, or from system memory: for a
    // rotated or interlaced video, and when the device cannot decode the
    // codec. hwupload uploads the second kind and passes the first.
    const before = [
      // Only frames marked as interlaced; progressive frames pass unchanged
      ...(interlaced ? ["bwdif=mode=send_frame:deint=interlaced"] : []),
    ];
    let size = width && height ? `w=${width}:h=${height}:` : "";
    // scale_vaapi squeezes an uploaded frame whose width is not a multiple
    // of 16, and leaves the right edge black (1080 wide, a phone video
    // turned upright). The CPU scales those frames before the upload.
    if ((rotated || interlaced) && width && height) {
      before.push(`scale=${width}:${height}:flags=lanczos`);
      size = "";
    }
    if (hdrToSdr) {
      // The frames are read back from the output of scale_vaapi: the AMD
      // driver cannot read back a decoded 10-bit AV1 frame.
      const tonemap = new SoftwareEncoder().buildVideoFilters({
        width: null,
        height: null,
        hdrToSdr,
        interlaced: false,
        rotated: false,
      });
      return [
        ...before,
        "format=p010le|vaapi",
        "hwupload",
        `scale_vaapi=${size}format=p010`,
        "hwdownload",
        "format=p010le",
        ...tonemap,
        "format=nv12",
        "hwupload",
      ];
    }
    // h264_vaapi needs 8-bit frames: scale_vaapi makes them.
    return [
      ...before,
      "format=nv12|vaapi",
      "hwupload",
      `scale_vaapi=${size}format=nv12`,
    ];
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
