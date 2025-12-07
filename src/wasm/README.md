# WASM Module Stub

## Blocker
The ada-core crate uses dependencies (tokio, chromiumoxide, reqwest) that cannot compile to wasm32-unknown-unknown target.

## Solution for MVP
Using pure JavaScript implementations for pattern learning and privacy features.

## Future Work
Create a separate wasm-compatible crate with:
- Pattern extraction algorithms
- Privacy fingerprinting logic
- Tracker detection algorithms

This should be a dedicated crate without server-side dependencies.
