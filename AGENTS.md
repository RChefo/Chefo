# Chefo development

## Git and GitHub

Use only the owner's existing, authorized Git identity and GitHub account. Verify both effective Git identities and the authenticated account before publishing. Stop before publishing if the identity is missing or ambiguous. Never invent an identity, change global Git configuration, or add automated attribution or session identifiers. Write professional commit subjects that describe the change.

## Open-source first

Before implementing a feature, audit the installed Theia packages, Monaco, the desktop shell and bundled extensions. Compare the strongest maintained upstream solutions for capability, API compatibility, code quality, resource use, security and privacy, licensing and maintenance. Record the choice, alternatives, evidence and limitations in the relevant feature guide. Reuse or extend the best fit. Explain any custom implementation in terms of a missing capability or clear technical advantage.

Pin external versions and digests where possible. Preserve licenses, attribution and corresponding sources. Keep personal tracking and optional external integrations off until enabled by the user. Respect user and workspace settings. Test activation, opt-out, regression behavior and performance in the installed desktop apps on each available platform. State what could not be verified and keep test credentials and private activity out of public artifacts.

## Rust migration

Consult docs/rust-architecture.md before changing service boundaries. Profile the actual bottleneck. Compare Rust with the current implementation and the simplest viable upstream or runtime optimization. Measure startup, CPU time, memory and end-to-end latency before and after each migration. Exercise parity, cancellation and recovery on Windows x64 and both Mac architectures. Prefer existing Rust components and bounded, independently reversible changes. Preserve Theia service contracts, native packaging, user privacy and extension APIs. Defer a port if the measured benefit does not justify its maintenance cost.
