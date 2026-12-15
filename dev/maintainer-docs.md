# Statping NEXT maintainer documentation

This document outlines how builds and releases work.

## Build

Everything is built from the `Dockerfile`, which produces both release
artifacts from a single compile:

* the static Linux binary, `statping-next-linux-amd64` (stage `binary`)
* the container image (the default, final stage)

`make binary` and `make docker` run those builds locally with Docker or Podman,
so a local build matches what CI produces. Run `make help` for all targets.

To add a platform later, pass a different `PLATFORM` to make (for example
`make binary PLATFORM=linux/arm64`) and add it to the `platforms:` lists in the
workflows. The Go stage then builds under emulation for that platform.

## GitHub Actions

* `build.yml` runs on every push to `master` and on every pull request. It
  builds the binary and the image without publishing anything, and keeps the
  binary (with its `.sha256`) as a downloadable workflow artifact.
* `build.yml` also runs the browser tests in `e2e/` against the binary it
  just built. On failure, the Playwright report (with screenshots and
  traces) is kept as the `playwright-report` workflow artifact.
* `release.yml` runs when a GitHub Release is **published**. It builds from the
  release's tag and:
  * pushes `ghcr.io/statping-next/statping-next:<version>`, plus `:latest` if
    the release is not marked as a pre-release
  * attaches `statping-next-linux-amd64` and `statping-next-linux-amd64.sha256`
    to the release

The version is the tag name without its leading `v` (tag `v1.3` gives version
`1.3`, image tag `:1.3`).

## Releasing

1. Make sure `master` is in the state you want to release, and that the
   **Build** workflow passes on it.
2. On GitHub, create a new release with a new tag named `v<major>.<minor>`
   (for example `v1.3`) on `master`, write the release notes, and publish it.
   Tick "Set as a pre-release" for test releases: they get a versioned image
   but do not move `:latest`.
3. Watch the **Release** workflow. When it finishes, the binary and checksum
   are attached to the release and the image is on GHCR.

Do not move or reuse tags that have been published.

If the Release workflow fails, fix the problem and re-run it from the Actions
tab. Re-running replaces the attached files and image tags.

### First release to GHCR

The first push creates the `statping-next` package under the organisation as
**private**. Make it public once, under the organisation's Packages →
`statping-next` → Package settings → Change visibility. The image's
`org.opencontainers.image.source` label links the package to this repository.
