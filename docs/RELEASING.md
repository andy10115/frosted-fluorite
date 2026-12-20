# Releasing Frosted Fluorite

The repository is prepared for an initial GitHub publication.
The repository owner and remote URL are intentionally not configured.

## Initial publication

1. Extract the source/repository ZIP. The `frosted-fluorite/` directory
   contains the repository root, including hidden files and the workflow.
2. Create a Git repository from this directory and publish it to the
   intended GitHub account (GitHub Desktop or any preferred Git client).
   Make sure the default branch is `main`.
3. Allow the Build and release Actions workflow to finish successfully.
4. Create and push the tag `v0.5.19`. The workflow publishes this as a normal release
   and attaches the Decky ZIP and checksum.
5. Check the resulting GitHub release. The workflow uses the prepared
   [0.5.19 release notes](releases/v0.5.19.md) for its description. Verify README
   screenshots and the video link. GitHub may show the MP4 as a file link
   rather than an inline player; a GitHub-hosted video attachment can be
   added later if desired.

If publishing a release manually, attach the packaged Decky ZIP and its
SHA-256 checksum, **not** the editable repository ZIP. The existing
workflow also creates these artifacts for you. Do not commit `node_modules/`,
`dist/`, or `release/`; they are ignored by Git.

## Future releases

Keep the package and lockfile version, Preferences version label and
compatibility report version in sync. Run the build and both test suites,
update the changelog, and tag the corresponding commit. Keep the release
zip structure unchanged so Decky recognizes the already-installed plugin.

The documentation media are not distributed in the Decky installer.
The current walkthrough is the maintainer-provided recording, converted to
a 1080p H.264/AAC MP4 under 20 MB for GitHub.
The screenshots are resized WebP copies of the supplied captures. Review screenshots and the video for any
personal account or device information before public release.
