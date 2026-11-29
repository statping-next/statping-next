# syntax=docker/dockerfile:1
#
# Statping NEXT build. One Dockerfile produces both release artifacts:
#
#   docker build --target binary --output type=local,dest=build .
#       -> build/statping-next-<os>-<arch>   (static single binary)
#   docker build -t statping-next .
#       -> the container image (default, last stage)
#
# Both come from the same compile. Other platforms can be added later with
# --platform (e.g. linux/arm64); nothing below is amd64-specific.

ARG NODE_VERSION=24
ARG GO_VERSION=1.27
ARG ALPINE_VERSION=3.24

# --- Frontend: Vue app, built once on the build host's architecture --------
FROM --platform=$BUILDPLATFORM node:${NODE_VERSION}-alpine AS frontend
WORKDIR /src/frontend
# package.json pins Yarn 4 via "packageManager"; corepack provides it
RUN corepack enable
COPY frontend/package.json frontend/yarn.lock frontend/.yarnrc.yml ./
RUN yarn install --immutable
COPY frontend/ ./
RUN yarn build \
 && cp -r src/assets/scss dist/ \
 && cp public/robots.txt dist/ \
 && cp -r public/img dist/

# --- Backend: static Go binary with the frontend embedded ------------------
# Built on Alpine (musl) so the CGO sqlite driver links fully statically.
FROM golang:${GO_VERSION}-alpine AS build
RUN apk add --no-cache gcc musl-dev
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd ./cmd
COPY database ./database
COPY handlers ./handlers
COPY notifiers ./notifiers
COPY source ./source
COPY types ./types
COPY utils ./utils
COPY --from=frontend /src/frontend/dist ./source/dist
RUN cd source && go run github.com/GeertJohan/go.rice/rice@v1.0.3 embed-go
ARG VERSION=dev
ARG COMMIT=unknown
RUN CGO_ENABLED=1 go build -trimpath \
      -tags "netgo osusergo sqlite_omit_load_extension" \
      -ldflags "-s -w -linkmode external -extldflags -static -X main.VERSION=${VERSION} -X main.COMMIT=${COMMIT}" \
      -o /out/statping-next ./cmd

# --- Binary export: only the release binary, for --output ------------------
FROM scratch AS binary
ARG TARGETOS
ARG TARGETARCH
COPY --from=build /out/statping-next /statping-next-${TARGETOS}-${TARGETARCH}

# --- Container image (default target) ---------------------------------------
FROM alpine:${ALPINE_VERSION}
LABEL org.opencontainers.image.title="Statping NEXT" \
      org.opencontainers.image.description="Status page and monitoring server" \
      org.opencontainers.image.source="https://github.com/statping-next/statping-next" \
      org.opencontainers.image.licenses="GPL-3.0"

# sassc compiles custom themes; curl and jq are used by the healthcheck
RUN apk add --no-cache ca-certificates curl jq sassc tzdata

COPY --from=build /out/statping-next /usr/local/bin/statping

WORKDIR /app
VOLUME /app

ENV IS_DOCKER=true
ENV SASS=/usr/bin/sassc
ENV STATPING_DIR=/app
ENV PORT=8080
ENV BASE_PATH=""

EXPOSE $PORT

HEALTHCHECK --interval=60s --timeout=10s --retries=3 CMD if [ -z "$BASE_PATH" ]; then HEALTHPATH="/health"; else HEALTHPATH="/$BASE_PATH/health" ; fi && curl -s "http://localhost:${PORT}$HEALTHPATH" | jq -r -e ".online==true"

CMD ["sh", "-c", "exec statping --port $PORT"]
