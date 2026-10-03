# Sunward

People share their side of a practical question ("How do I get fit?"). Sunward groups the viewpoints, finds the word every group shares (**Key 0**), and states the hard truth they agree on.

```bash
npm install
npm run dev        # http://localhost:3000
```

## Explore at scale (milestone 1)

`/explore/get-fit` shows 100, 1,000 or 10,000 viewpoints on a rotating **cube** (one group per face) or **prism** (one group per side). Each viewpoint is a dot, and its path crosses over the edges into the other groups it also talks about. One path is highlighted. Drag to turn, pinch or use +/− to zoom, tap a dot to read that viewpoint, tap a face (or use the list) to open a group, then search and page through its members.

All paths are drawn as one batch of line segments with three.js, so 10,000 viewpoints (about 100,000 segments) is a single draw call.

### Data pipeline

```bash
npm run data:build                                                   # all three sizes, local templates
npm run data:generate -- --n 100 --source ai                         # viewpoints written by Claude
npm run data:process  -- --in data/raw/get-fit-100.json              # cluster + Key 0 + hard truth
```

1. **Generate** (`scripts/generate-viewpoints.mts`): writes `data/raw/<slug>-<n>.json`. `--source local` uses templates in `scripts/topics/get-fit.mts` and needs no key. `--source ai` asks Claude for batches of 25 viewpoints from varied personas and needs `ANTHROPIC_API_KEY`. Real sources such as forum imports, where their terms allow it, only need to produce the same `RawTopicFile` shape (`src/lib/explore/types.ts`).
2. **Process** (`scripts/process-viewpoints.mts`): TF‑IDF and spherical k‑means (k=6 by default) group the viewpoints. Words nearly everyone uses are left out of the grouping. Key 0 is the word with the highest coverage in its *least* covered group, and Key 1 is a word shared by several groups but not all of them. If `ANTHROPIC_API_KEY` is set, Claude names the groups and writes the hard truth from representative viewpoints. Otherwise the names come from each group's keywords. Output goes to `public/data/<slug>-<n>.json`.

The template data is built so the processor has to *discover* the groups and Key 0 on its own. It is never told the themes or the shared word.

## Roadmap

3. ✅ Visualization that holds up with thousands of viewpoints
4. Smart search and topic routing: a topic tree (Health → Fitness → Get fit), meaning-based search that either opens a matching topic or creates a new one
5. Accounts and a database so contributions are stored
