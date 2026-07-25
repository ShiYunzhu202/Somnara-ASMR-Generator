# Sound library database

`server/data/sound-library.json` is the lightweight metadata database used by the backend composer.

Required fields:

- `id`: stable unique identifier.
- `name`: user-facing Chinese name.
- `category`: `nature`, `noise`, `machine`, `object`, or `body`.
- `type`: `loop` or `oneShot`.
- `url`: public URL served by the Vite/production static host.
- `frequencyProfile`: low/mid/high summary for rule-based filtering.
- `tags`: retrieval tags.
- `stimulation`: estimated stimulation from 0 to 1.
- `masking`: estimated masking strength from 0 to 1.
- `recommendedStates`: compatible state identifiers.
- `license`, `source`, `sourceUrl`, `attributionRequired`: provenance and rights metadata.

Do not remove provenance fields when replacing the bundled procedural assets with external recordings.
