import type { BuildVideoFiltersOptions, Encoder } from ".";

export class VideoToolBoxEncoder implements Encoder {
  name = "h264_videotoolbox";
  scaleFilterName = "scale_vt";
  tonemapFilterName = null;
  combinedScaleTonemap = true;
  pixFmt = null;

  getInputFlags({ rotated }: { rotated: boolean }) {
    return [
      ...["-init_hw_device", "videotoolbox=vt", "-filter_hw_device", "vt"],
      ...["-hwaccel", "videotoolbox"],
      // FFmpeg turns the frames of a rotated video only in system memory
      ...(rotated ? [] : ["-hwaccel_output_format", "videotoolbox_vld"]),
    ];
  }

  buildVideoFilters({
    width,
    height,
    hdrToSdr,
    interlaced,
  }: BuildVideoFiltersOptions) {
    // The frames come from the GPU decoder, or from system memory: for a
    // rotated video, and when the Mac cannot decode the codec (MPEG-2,
    // interlaced H.264). hwupload uploads the second kind and passes the
    // first.
    const filters = [
      hdrToSdr
        ? "format=p010le|videotoolbox_vld"
        : "format=nv12|videotoolbox_vld",
      "hwupload",
      // Only frames marked as interlaced; progressive frames pass unchanged
      ...(interlaced ? ["yadif_videotoolbox=deint=interlaced"] : []),
    ];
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
