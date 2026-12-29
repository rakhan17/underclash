# UNDERCLASH

A browser-based 3D boxing game built with Next.js, React Three Fiber and Three.js.

## Play

- **Fight the AI** for a solo exhibition round.
- **Online PVP** uses a private PeerJS room code. One player creates a room, shares the peer ID, and the other joins. Once the data channel connects, fighter state is synchronized directly over WebRTC.

## Controls

| Input | Action |
| --- | --- |
| W / A / S / D | Move, circle and reposition |
| Left mouse button | Cross |
| Right mouse button | Jab |
| E | High kick |
| Space | Low kick |
| Escape | Pause / resume |

The game uses a shoulder-follow camera that keeps both fighters in frame. Fighters are procedural R15-style humanoids built from articulated capsule and sphere anatomy, with separate torso, head, arms, forearms, thighs, shins, gloves and boots.

## Stack

- Next.js App Router + TypeScript
- React 19
- Three.js + React Three Fiber + Drei
- Zustand for combat and HUD state
- PeerJS over WebRTC data channels for peer-to-peer matches
- Web Audio API for synthesized fight audio

## Local development

Node.js 20.9+ is required.

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run start
```

## Online connection notes

PeerJS Cloud is used for signaling; match state is exchanged through a WebRTC data channel between the two browsers. The signaling service does not carry the live fight-state traffic. A public STUN service helps establish direct routes, but some restrictive or symmetric NAT combinations still require a TURN relay. If a peer-to-peer connection cannot be established on a particular network, try another network or add a TURN service.

## Deployment

The repository is configured for Vercel. Push to `main` to trigger the production deployment.
