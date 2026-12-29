# Underclash Studio

A browser-based 3D character animation workspace built with Next.js, React Three Fiber, Three.js and Zustand.

## Development

```bash
npm install
npm run dev
```

## Production

```bash
npm run build
npm start
```

## Core workflow

- Select a joint in the viewport or hierarchy.
- Use `R` for rotate, `G`/`W` for translate, `K` to key the selected joint, and `Space` to play/pause.
- Scrub and retime diamonds in the timeline. Use the graph editor to set interpolation.
- Save/load projects as JSON. Export a real-time WebM recording from the viewport.

The renderer is client-only; the Next.js shell remains server-rendered.
