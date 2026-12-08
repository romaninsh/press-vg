# ImageMagick for the `uploads` cmd datasource (run_in: { service: magick }).
# Nothing is installed on the Mac; scripts/wp-uploads runs in here with `docker exec`.
FROM alpine:3.20
RUN apk add --no-cache imagemagick imagemagick-jpeg imagemagick-webp imagemagick-heic \
      imagemagick-tiff libheif jq
WORKDIR /project
CMD ["sleep", "infinity"]
