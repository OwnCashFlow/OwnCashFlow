# Progress

<!-- State of the ONE active task, so that a fresh session can resume it.
Overwrite rather than append: history belongs in git, issues and PRs.
Task finished: set Status to idle and clear the other fields in the PR's last commit. -->

- **Status:** in progress <!-- idle | in progress | awaiting approval | blocked -->
- **Issue:** #19 Publish images to Docker Hub from CI
- **Branch:** ci/19-publish-images
- **Updated:** 2026-12-22

## Steps

- [x] Approach in the draft PR approved by the maintainer
- [x] `scripts/release-images`: check the tag, build and save, publish; tested against a local registry
- [x] Workflow YAML in the PR, checked with actionlint
- [x] `docs/WORKFLOW.md`: setup, release steps, recovery from a failed push; repo map and decision
- [ ] Definition of done, `/code-review`, PR ready

## Next step

Run `/code-review`, then finish the PR.

## Notes for the next session

- Agents can't edit `.github/workflows/`: the YAML goes in the PR description.
- `docker buildx imagetools create -t <image>:<version> oci-layout://<dir>:<tag> ...` pushes unpacked `docker save` output of both architectures as one image. Tried with buildx 0.39.1, which the 26.04 runners have too. The tag is required (default `latest`), and the source type isn't in Docker's documentation.
- The Docker Hub account `owncashflow` is a personal account, not an organisation. On 2026-12-22 neither repository was publicly visible.
