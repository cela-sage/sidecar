(
set -e
repo=cela-sage/sidecar
gh_version=2.103.3
work=$(mktemp -d)
logged_in_here=
finish() {
  [ -z "$logged_in_here" ] || gh auth logout --hostname github.com >/dev/null 2>&1 || true
  rm -rf "$work"
}
trap finish EXIT
if ! command -v gh >/dev/null 2>&1; then
  echo "Fetching GitHub's gh into a temp folder, to read the private release. It goes away when this ends."
  curl -fsSL -o "$work/gh.zip" "https://github.com/cli/cli/releases/download/v$gh_version/gh_${gh_version}_macOS_arm64.zip"
  unzip -q "$work/gh.zip" -d "$work"
  PATH="$work/gh_${gh_version}_macOS_arm64/bin:$PATH"
fi
if ! gh auth status >/dev/null 2>&1; then
  echo "Signing in to GitHub. It asks for the repo scope, which is what reads a private release. The login stays in the temp folder and logs out when this ends, and nothing changes in your git or gh settings."
  export GH_CONFIG_DIR="$work/gh-config"
  gh auth login --hostname github.com --git-protocol ssh --skip-ssh-key --insecure-storage --web
  logged_in_here=1
fi
if ! tag=$(gh release list --repo "$repo" --exclude-drafts --limit 1 --json tagName --jq '.[0].tagName') || [ -z "$tag" ] ||
  ! gh release download "$tag" --repo "$repo" --pattern 'sidecar-*-darwin-arm64.tgz' --output - > "$work/sidecar.tgz"; then
  echo "GitHub refused the download, so your account has no read access to $repo yet, or it holds no release. Ask whoever sent you this." >&2
  exit 1
fi
tar -xzf "$work/sidecar.tgz" -C "$work"
"$work/sidecar/bin/sidecar" install
)
