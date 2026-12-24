# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.1] - 2026-12-24

### Security

- Runtime dependency `ws` updated to 8.23.4 (GHSA-37g9-w4hg-h9qr: memory exhaustion through unbounded automatic pong replies).

## [1.1.0] - 2026-12-19

### Added

- Notion cloud client (email and password) and one Gladys device per Notion sensor: leak, open/close, smoke and temperature, polled at a configurable interval.
- Scene triggers _Leak detected_, _Smoke alarm_ and _Door or window changed_, scene action _Refresh the sensors_, and the _Notion monitoring_ dashboard widget.
- "Test the connection" button, and en/fr/de/es texts and documentation.

### Removed

- The template's demo devices, weather provider and their manifest entries, tests and documentation.

[Unreleased]: https://github.com/gboulvin/gladys-notion-home-monitoring/compare/v1.1.1...HEAD
[1.1.1]: https://github.com/gboulvin/gladys-notion-home-monitoring/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/gboulvin/gladys-notion-home-monitoring/releases/tag/v1.1.0
