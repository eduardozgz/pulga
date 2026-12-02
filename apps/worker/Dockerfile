ARG BASE_IMAGE_NAME
ARG FULL_IMAGE_NAME
ARG TAG
ARG FFMPEG_VERSION=9.1

FROM ${BASE_IMAGE_NAME}:${TAG} AS base
FROM ${FULL_IMAGE_NAME}:${TAG} AS full

# Build FFmpeg from source, with software and hardware H.264 encoders.
# The stage uses the same Debian release as the runtime image (bookworm), so
# the shared libraries match.
FROM debian:bookworm-slim AS ffmpeg-build
ARG FFMPEG_VERSION
# SHA-256 of ffmpeg-9.1.tar.xz. The release signature was verified with the
# FFmpeg release signing key (FCF986EA15E6E293A5644F10B4322F04D67658D8).
ARG FFMPEG_SHA256=1a4d394ae63d190a526cd052eb4415c156b5c5e2df37efab41a7de0b8fde2433
# NVENC API headers, tag n13.0.19.0. A newer tag requires a newer NVIDIA driver.
ARG NV_CODEC_HEADERS_COMMIT=e844e5b26f46bb77479f063029595293aa8f812d
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends \
    build-essential pkg-config nasm clang curl ca-certificates xz-utils git \
    libx264-dev libzimg-dev libdav1d-dev libva-dev libdrm-dev zlib1g-dev \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /src
RUN git clone https://github.com/FFmpeg/nv-codec-headers.git \
    && cd nv-codec-headers \
    && git checkout "${NV_CODEC_HEADERS_COMMIT}" \
    && make install PREFIX=/usr/local
RUN curl -fsSLO "https://ffmpeg.org/releases/ffmpeg-${FFMPEG_VERSION}.tar.xz" \
    && echo "${FFMPEG_SHA256}  ffmpeg-${FFMPEG_VERSION}.tar.xz" | sha256sum -c - \
    && tar -xf "ffmpeg-${FFMPEG_VERSION}.tar.xz"
# libx264: software H.264. libzimg: the zscale filter (HDR to SDR).
# libdav1d: software AV1 decoding. nvenc and cuda-llvm: h264_nvenc and
# scale_cuda. vaapi and libdrm: h264_vaapi, scale_vaapi and tonemap_vaapi.
# The native encoders (aac, webvtt) and the loudnorm filter need no option.
RUN cd "ffmpeg-${FFMPEG_VERSION}" \
    && ./configure \
    --prefix=/opt/ffmpeg \
    --enable-gpl \
    --enable-libx264 \
    --enable-libzimg \
    --enable-libdav1d \
    --enable-nvenc \
    --enable-ffnvcodec \
    --enable-cuda-llvm \
    --enable-vaapi \
    --enable-libdrm \
    --disable-doc \
    --disable-debug \
    --disable-ffplay \
    && make -j"$(nproc)" \
    && make install \
    && strip /opt/ffmpeg/bin/ffmpeg /opt/ffmpeg/bin/ffprobe
# This build is under the GPL (libx264). Keep the licence texts and a notice
# with the source, to distribute them in the image with the programs.
RUN mkdir -p /opt/ffmpeg/licenses \
    && cp "ffmpeg-${FFMPEG_VERSION}/COPYING.GPLv2" "ffmpeg-${FFMPEG_VERSION}/LICENSE.md" /opt/ffmpeg/licenses/ \
    && printf '%s\n' \
    "This image contains the programs ffmpeg and ffprobe of FFmpeg ${FFMPEG_VERSION}." \
    "Licence: GNU General Public License, version 2 or later (see COPYING.GPLv2)." \
    "Source code: https://ffmpeg.org/releases/ffmpeg-${FFMPEG_VERSION}.tar.xz (SHA-256 ${FFMPEG_SHA256})" \
    "Build options: run ffmpeg -buildconf" \
    > /opt/ffmpeg/licenses/NOTICE

FROM full AS pruned-repo
WORKDIR /app
RUN turbo prune @app/worker

FROM full AS build
RUN rm -rf /app
COPY --from=pruned-repo /app/out /app
WORKDIR /app
RUN pnpm install --frozen-lockfile --offline
RUN pnpm run build

FROM base AS runtime
# The worker runs ffmpeg and ffprobe as system commands.
# Shared libraries of the FFmpeg build, and the VAAPI drivers. The Intel
# drivers exist only for amd64. NVENC needs no package in the image: the
# NVIDIA container runtime adds the driver libraries to the container.
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends \
    libx264-164 libzimg2 libdav1d6 libva2 libva-drm2 libdrm2 \
    mesa-va-drivers \
    && if [ "$(dpkg --print-architecture)" = "amd64" ]; then \
    apt-get install -y --no-install-recommends intel-media-va-driver i965-va-driver; \
    fi \
    && rm -rf /var/lib/apt/lists/*
COPY --from=ffmpeg-build /opt/ffmpeg/bin/ffmpeg /opt/ffmpeg/bin/ffprobe /usr/local/bin/
COPY --from=ffmpeg-build /opt/ffmpeg/licenses /usr/share/licenses/ffmpeg
ARG FFMPEG_VERSION
# The code of PULGA is MIT. The FFmpeg programs in the image are GPL.
LABEL org.opencontainers.image.licenses="MIT AND GPL-2.0-or-later" \
      ffmpeg.version="${FFMPEG_VERSION}" \
      ffmpeg.license="GPL-2.0-or-later" \
      ffmpeg.source="https://ffmpeg.org/releases/ffmpeg-${FFMPEG_VERSION}.tar.xz" \
      ffmpeg.license-files="/usr/share/licenses/ffmpeg"
WORKDIR /app
COPY --from=build /app/apps/worker/dist ./dist
# Prisma looks for its query engine in the folder of the bundle.
COPY --from=build /app/packages/db/prisma/generated/libquery_engine-* ./dist/
COPY --from=build /app/apps/worker/package.json ./package.json
COPY --from=build /app/node_modules ./node_modules
CMD ["node", "dist/index.js"]

