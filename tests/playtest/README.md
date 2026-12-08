# Playtesting Core Breaker

Browser capture on the cluster is blank or under 1 fps, so playtests drive the real UI with the engine's
play scripts (`tests/playtest/native/PERSONA.play`), offscreen, with deterministic 60 Hz frames.

    ~/games/tools/k3s-game.sh core-breaker --cmd 'sh tests/playtest/run-native.sh PERSONA' --fetch out/playtest/PERSONA

Use `K3S_CPU=8 K3S_MEM=8Gi`. The command prints `fetched to DIR`; frames are `DIR/PERSONA/NAME.png`, the log `log.txt`.

Script steps, one per line (examples in `tests/native/*.play`):

- `# viewport 390x844@1` first line: window size.
- `until N TEXT` wait up to N frames for visible text; `frames N` let N frames pass (60 = 1 s of game time).
- `click TEXT` (mouse), `tap TEXT` (touch); `=1` means a control whose label is exactly `1`.
- `hold Space` / `release Space`; `key Escape 1`.
- `touch ...` holds a finger down; see tests/native/*-touch.play for touch holding.
- `save NAME` writes a screenshot; `expect TEXT` fails the run if absent.

A run of ~400 frames takes about 2 minutes.
