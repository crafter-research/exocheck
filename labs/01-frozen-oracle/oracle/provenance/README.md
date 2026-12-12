# Lab 01 Provenance Notes

The four `receipt-*.json` files in this folder were captured on 2026-12-11 UTC via `crafter-research/amigable` (`--evidence-dir`, Apache-2.0) against Peru's MEF Consulta Amigable (SIAF) portal.

- Each receipt preserves the exact `url`, `portal_url`, `as_of`, `fetched_at`, `body_sha256` of the raw MEF HTML response, and the complete parsed `envelope` used to build the CSV slices.
- The four raw HTML responses (~228 KB total of ASP.NET WebForms markup) are omitted from git to keep the repository lightweight; their SHA-256 digests (`body_sha256`) and parsed envelopes remain pinned inside `oracle/manifest.json`.
- Run `bun run scripts/build-lab01-csvs.ts` to deterministically regenerate all four CSV files under `work/data/` directly from these receipts plus the single explicit synthetic edit recorded in `derivations.json` (`inverted_sequence.csv`, row `5-2-3`, marked `source_feed=synthetic_annulment`).
- Attribution: Underlying fiscal figures originate from public records of the Ministerio de Economia y Finanzas del Peru (MEF Consulta Amigable / SIAF). Attribution to MEF is mandatory when reusing the figures.
