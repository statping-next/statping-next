# Statping NEXT - Status Page & Monitoring Server

![Logo Image](/frontend/public/img/default-logo.svg)

Statping NEXT is a drop-in replacement for [statping-ng](https://github.com/statping-ng/statping-ng). It was conceived after the author desired several changes to the project, that were likely not ever to be implemented, both due to their opinionated nature and due to a seeming stall in that project's development.

Statping NEXT features several significant changes from the parent project, including:

* A more compact, stylish user-focused main page that clearly shows the current service status, check/down times, announcements, and incidents, without additional information like graphs.
* Light and dark theming (persistent in browser storage, default configurable by the admin).
* Automatic page refresh at 15 and 60 second intervals (default configurable by the admin), in addition to the traditional one-and-done load.
* Improved navigation buttons.
* Customized favicon and logo image support, with both light and dark images supported, and a nice following navbar with your logo always visible during page scrolling (SVG highly recommended).
* Significantly improved main-page loading time over `statping-ng` due to eliminating most of the heavy DB queries that were required for the original home page to show its multiple graphs.
* An improved per-service heatmap with per-day failure reporting (private by default, optionally public).
* Significantly improved and streamlined incident support, including global incidents (in addition to per-service incidents), archiving of incidents with public history, and auto-archiving on resolution.
* Rearrangement and reorganization of the admin dashboard, specifically in the top links - important day-to-day features are listed first, and incidents and announcements are consolidated in the "Incidents" page. The default dashboard page has also been renamed/moved to "Status".

Statping NEXT is currently providing monitoring for [the Jellyfin Project](https://status.jellyfin.org) and the author's personal systems.

Note: Your Statping NEXT service should not be running on the same instance you're trying to monitor. If your server crashes your Status Page should still remaining online to notify your users of downtime.

## Still (Mostly) Compatible with `statping-ng`

Most of the [documentation for statping-ng](https://github.com/statping-ng/statping-ng/wiki) still applies fully to Statping NEXT. We've strived not to change too much core functionality or break compatibility in either the backend or the API, though there are changes to support the new features mentioned above. The build process, however, has been simplified: Statping NEXT is released as a container image and a single Linux binary (see below).

## Installation

Each [release](https://github.com/statping-next/statping-next/releases) provides a container image and a static Linux (amd64) binary.

### Container image

Images are published to the GitHub Container Registry as `ghcr.io/statping-next/statping-next`, tagged with the release version (e.g. `1.3`) and `latest`.

```bash
docker run -d --name statping -p 8080:8080 \
  -v statping_data:/app -e DB_CONN=sqlite \
  ghcr.io/statping-next/statping-next:latest
```

An equivalent [`docker-compose.yml`](docker-compose.yml) is included in this repository.

### Linux binary

The binary is statically linked and has no runtime dependencies. Download it and its checksum from the latest release, verify it, and install it:

```bash
curl -LO https://github.com/statping-next/statping-next/releases/latest/download/statping-next-linux-amd64
curl -LO https://github.com/statping-next/statping-next/releases/latest/download/statping-next-linux-amd64.sha256
sha256sum -c statping-next-linux-amd64.sha256
sudo install -m 755 statping-next-linux-amd64 /usr/local/bin/statping
```

Compiling custom themes needs a Sass compiler (`sassc` or `sass`) in your `PATH`, or set its path in the `SASS` environment variable. The container image already includes one.

## Building

Release builds run entirely in containers, so all you need is `make`, `git`, and Docker or Podman:

```bash
make binary   # build/statping-next-linux-amd64 and its .sha256
make docker   # container image, tagged with the version from `git describe`
make help     # all targets
```

For development without containers you need Go 1.27+ and Node.js 24+ (with `corepack`): `make local` builds `./statping-next` with your local toolchain, and `make frontend-dev` runs the frontend dev server.

## Testing

```bash
make test     # Go tests against SQLite
make e2e      # browser tests (needs Node.js 24+)
```

The browser tests in [`e2e/`](e2e/) use [Playwright](https://playwright.dev) to drive a real Chromium against a real Statping server: `make e2e` builds the release binary, starts it on `127.0.0.1` with a fresh SQLite database and sample data, and runs every page and the main admin tasks (services, groups, users, announcements, incidents, API keys, settings and the theme editor). Nothing is mocked, and a test fails on any JavaScript error, console error or failed API request. To re-run them against an existing binary, use `cd e2e && yarn test` (set `STATPING_BIN` to test a different binary); `yarn report` opens the last HTML report.

Releases are built and published automatically by GitHub Actions when a GitHub Release is published; see [`dev/maintainer-docs.md`](dev/maintainer-docs.md).

## Screenshots

### Dark Theme

![Dark Theme - Jellyfin](/images/dark-theme-jellyfin.png)

### Light Theme

![Light Theme - Jellyfin](/images/light-theme-jellyfin.png)

# Contributing

Statping NEXT accepts Push Requests to the `master` branch!

This is an **LLM-friendly** project. Much of the development beyond [statping-ng](https://github.com/statping-ng/statping-ng) was completed with the assistance of LLMs. If this makes you uncomfortable, you may use the parent project instead. We still expect any PRs to **respect formatting and code cleanliness standards**.

Versioning will begin with `v1.0` once the initial development of new features has concluded, and from there will increment in a major-minor format; major releases **may** introduce API changes, while minor releases will only be API-compatible bugfixes.
