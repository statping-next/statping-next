# Statping NEXT build
#
# Release artifacts are built inside a container from the Dockerfile, so the
# result is the same on any machine (and in CI):
#
#   make binary    -> build/statping-next-linux-amd64 (+ .sha256)
#   make docker    -> container image $(IMAGE):$(VERSION)
#
# To add a platform later, pass PLATFORM, e.g. `make binary PLATFORM=linux/arm64`.

VERSION   ?= $(or $(shell git describe --tags --always --dirty 2>/dev/null | sed 's/^v//'),dev)
COMMIT    ?= $(or $(shell git rev-parse HEAD 2>/dev/null),unknown)
PLATFORM  ?= linux/amd64
IMAGE     ?= ghcr.io/statping-next/statping-next
DIST      ?= build
# docker or podman, whichever is installed
CONTAINER ?= $(shell command -v docker 2>/dev/null || command -v podman 2>/dev/null)

BUILD_ARGS = --platform $(PLATFORM) --build-arg VERSION=$(VERSION) --build-arg COMMIT=$(COMMIT)
BINARY     = statping-next-$(subst /,-,$(PLATFORM))
LDFLAGS    = -X main.VERSION=$(VERSION) -X main.COMMIT=$(COMMIT)
RICE       = go run github.com/GeertJohan/go.rice/rice@v1.0.3

.DEFAULT_GOAL := help
.PHONY: help all binary docker frontend local test e2e frontend-dev clean

help: ## Show this help
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

all: binary docker ## Build the release binary and the container image

binary: ## Build the static release binary into build/ (in a container)
	$(CONTAINER) build $(BUILD_ARGS) --target binary --output type=local,dest=$(DIST) .
	cd $(DIST) && sha256sum $(BINARY) > $(BINARY).sha256
	@echo "Built $(DIST)/$(BINARY) (version $(VERSION))"

docker: ## Build the container image, tagged with the version
	$(CONTAINER) build $(BUILD_ARGS) -t $(IMAGE):$(VERSION) .

frontend: ## Build the frontend into source/dist (for local builds)
	cd frontend && corepack yarn install --immutable && corepack yarn build
	rm -rf source/dist
	cp -r frontend/dist source/dist
	cp -r frontend/src/assets/scss source/dist/
	cp frontend/public/robots.txt source/dist/
	cp -r frontend/public/img source/dist/

local: frontend ## Build ./statping-next with the local Go toolchain (development)
	rm -f source/rice-box.go
	cd source && $(RICE) embed-go
	go build -ldflags "$(LDFLAGS)" -o statping-next ./cmd

test: ## Run the Go tests against SQLite
	DB_CONN=sqlite go test -p=1 ./...

e2e: binary ## Run the browser tests against a freshly built binary
	cd e2e && corepack yarn install --immutable && corepack yarn playwright install chromium && corepack yarn test

frontend-dev: ## Run the frontend dev server on :8888 (API proxied to :8585)
	cd frontend && corepack yarn install --immutable && corepack yarn dev

clean: ## Remove build output
	rm -rf $(DIST) statping-next source/dist source/rice-box.go frontend/dist
