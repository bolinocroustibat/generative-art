# Replace mp4-muxer with Mediabunny

Status: todo

## Context

`v` records an 8-second MP4 through `helpers/recordAnimation.ts`, the only user of `mp4-muxer`
(5.2.2). The package is deprecated: "This library is superseded by Mediabunny. Please migrate to
it." It still works, but gets no more fixes. Mediabunny (latest 1.66.8) is by the same author.

Today the recorder drives its own `VideoEncoder` (codec `avc1.640033`, a keyframe every second) and
hands each chunk to `Muxer.addVideoChunk()`, with `ArrayBufferTarget`, `fastStart: "in-memory"` and
`firstTimestampBehavior: "strict"`, then `muxer.finalize()` and a download of `target.buffer`.

## Approach

Keep the recorder's own encoding loop (frame clock, `redraw()`, queue back-pressure, status text) and
swap only the muxing, so the change stays small:

- `bun remove mp4-muxer && bun add mediabunny`.
- In `helpers/recordAnimation.ts`, replace `Muxer` / `ArrayBufferTarget` with Mediabunny's
  `Output` (`format: new Mp4OutputFormat({ fastStart: "in-memory" })`, `target: new BufferTarget()`)
  and an `EncodedVideoPacketSource("avc")` added with `output.addVideoTrack(source, { frameRate })`.
  `await output.start()` before the loop; in the encoder's `output` callback, add each chunk as an
  `EncodedPacket` (from the `EncodedVideoChunk`) with its metadata; `await output.finalize()` after
  `encoder.flush()`, then download `target.buffer`.
- Mediabunny's `add` is async while the encoder callback isn't: chain the calls on one promise and
  await it before finalizing, so packets stay in order and errors surface.
- Check the names above against Mediabunny's docs before writing the code; they come from memory.
- Simpler alternative to weigh while reading the docs: let Mediabunny encode too (a video sample or
  canvas source with the same codec and bitrate). Pick it only if it keeps the frame clock and the
  back-pressure as they are.

## Verification

- `bun run typecheck` and `bun run check`.
- `bun run dev`, press `v` on an animation (`oleone/oleoneMotion`) and on a still sketch: the MP4
  downloads as `<folder>_<time>.mp4`, plays 8 seconds at the right frame rate, starts on the first
  frame, and seeks (fast start).
- Compare duration and size with an MP4 recorded before the change.
- `bun run build` succeeds.
