#!/usr/bin/env bash
# The website installs from a skill-only Git tag. The tarball has the same payload.
set -euo pipefail

fail() { echo "$*" >&2; exit 1; }
[[ $# == 2 && $2 =~ ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]] ||
  fail 'Usage: bash scripts/release.sh build|publish|verify MAJOR.MINOR.PATCH'
action=$1
version=$2
tag=v$version
repo=silto/compliance-arsenal
skill=cra-compliance
archive=$skill-$version.tar.gz
cd "$(git rev-parse --show-toplevel)"
out=$PWD/docs/discovery/releases/$tag
tmp=$(mktemp -d)
tmp=$(cd "$tmp" && pwd)
trap 'rm -rf "$tmp"' EXIT

# Keep the release index separate from the maintainer's index.
package_tree() (
  export GIT_INDEX_FILE=$tmp/index
  git read-tree --empty
  for path in SKILL.md references/{regulatory-sources,deliverables,incident-response,training-exercise}.md; do
    file=skills/$skill/$path
    [[ $(git ls-tree "$source" -- "$file") == '100644 blob '* ]] || fail "Missing or unsafe $file"
    git update-index --add --cacheinfo 100644 "$(git rev-parse "$source:$file")" "$file"
  done
  [[ $(git write-tree --prefix=skills/$skill/) == "$(git rev-parse "$source:skills/$skill")" ]] ||
    fail 'Unexpected skill files. Review the release file list.'
  for file in LICENSE skills/$skill/LICENSE; do
    git update-index --add --cacheinfo 100644 "$(git rev-parse "$source:LICENSE")" "$file"
  done
  git update-index --add --cacheinfo 100644 "$(printf '* -text\n' | git hash-object -w --stdin)" .gitattributes
  git write-tree
)

prepare() {
  local changes
  changes=$(git status --porcelain)
  [[ -z $changes ]] || fail 'Commit or set aside local changes first.'
  source=$(git rev-parse HEAD)
  tree=$(package_tree)
  local date
  date=$(git show -s --format=%cI "$source")
  git archive --mtime="$date" --format=tar.gz "$tree:skills" "$skill" > "$tmp/$archive"
  (cd "$tmp" && shasum -a 256 "$archive" > "$archive.sha256" && tar -xzf "$archive")
  mkdir "$tmp/expected"
  git archive "$source:skills" "$skill" | tar -xf - -C "$tmp/expected"
  git show "$source:LICENSE" > "$tmp/expected/$skill/LICENSE"
  diff -qr "$tmp/expected/$skill" "$tmp/$skill"
  printf '%s\n' "$source" > "$tmp/source"
}

build() {
  prepare
  mkdir -p "$(dirname "$out")"
  mkdir "$out" || fail "Keep the reviewed files or move $out before rebuilding."
  cp "$tmp/$archive" "$tmp/$archive.sha256" "$tmp/source" "$out/"
  cat > "$out/notes.md" <<NOTES
## Install CRA Compliance $version

Choose project scope and your coding agent, then start a new chat in the project.

~~~sh
npx skills@latest add $repo@$tag --skill $skill
~~~

For a manual install, download both assets and run \`shasum -a 256 -c $archive.sha256\` before extracting the skill into \`.agents/skills/\`.

[Reviewed source](https://github.com/$repo/tree/$source)
NOTES
  echo "Review the package and add release highlights to $out/notes.md"
  cat "$out/$archive.sha256"
}

verify() {
  local snapshot latest
  snapshot=$(git rev-parse --verify "refs/tags/$tag^{commit}")
  latest=$(gh release view --repo "$repo" --json tagName --jq .tagName)
  [[ $latest == "$tag" ]] ||
    fail "$tag is not the latest published release."
  mkdir "$tmp/download" "$tmp/tag" "$tmp/home" "$tmp/project"
  git archive "$snapshot:skills" "$skill" | tar -xf - -C "$tmp/tag"
  (
    cd "$tmp/download"
    gh release download "$tag" --repo "$repo" -p "$archive" -p "$archive.sha256"
    shasum -a 256 "$archive" | cmp - "$archive.sha256"
    if [[ -f "$out/$archive" ]]; then cmp "$archive" "$out/$archive"; fi
    tar -xzf "$archive"
    diff -qr "$tmp/tag/$skill" "$skill"
  )
  (
    cd "$tmp/project"
    export HOME="$tmp/home" CODEX_HOME="$tmp/home/.codex" DISABLE_TELEMETRY=1 SKILLS_NO_TELEMETRY=1
    git init -q --template=
    npx --yes skills@latest add "$repo@$tag" --skill "$skill" --agent codex --copy -y
    diff -qr "$tmp/tag/$skill" ".agents/skills/$skill"
    node -e 'const lock = require("./skills-lock.json").skills["cra-compliance"];
      if (lock.commit !== process.argv[1] || lock.ref !== process.argv[2]) process.exit(1)' "$snapshot" "$tag"
  )
  echo "Verified $tag, public archive, checksum and project install."
}

publish() {
  prepare
  for file in source "$archive" "$archive.sha256"; do
    cmp "$tmp/$file" "$out/$file" || fail 'Rebuild and review the current source first.'
  done
  [[ -s "$out/notes.md" ]] || fail 'Missing release notes.'
  case $(git remote get-url --push --all origin) in
    "git@github.com:$repo.git"|"https://github.com/$repo.git"|"https://github.com/$repo") ;;
    *) fail "Expected origin to push to $repo." ;;
  esac
  [[ $(git ls-remote origin refs/heads/main | cut -f1) == "$source" ]] ||
    fail 'Push the reviewed commit to main before publishing.'
  local latest snapshot
  latest=$(gh release view --repo "$repo" --json tagName --jq .tagName)
  [[ $latest =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || fail "Unexpected latest tag: $latest"
  node -e 'const [a,b]=process.argv.slice(1).map(v=>v.replace(/^v/,"").split(".").map(Number));
    const i=a.findIndex((n,i)=>n!==b[i]); if(i<0 || !(a[i]>b[i])) process.exit(1)' "$tag" "$latest" ||
    fail "Choose a newer version than $latest."
  if git show-ref --verify --quiet "refs/tags/$tag"; then
    snapshot=$(git rev-parse "refs/tags/$tag^{commit}")
    [[ $(git rev-parse "$snapshot^{tree}") == "$tree" && -z $(git show -s --format=%P "$snapshot") ]] ||
      fail 'Existing local tag has a different package or history.'
  else
    snapshot=$(git commit-tree "$tree" -m "Package CRA Compliance $version from $source")
    git tag "$tag" "$snapshot"
  fi
  git push --no-follow-tags origin "refs/tags/$tag:refs/tags/$tag"
  gh release create "$tag" "$out/$archive" "$out/$archive.sha256" --repo "$repo" \
    --verify-tag --latest --title "CRA Compliance $version" --notes-file "$out/notes.md"
}

case "$action" in
  build) build ;;
  publish) publish; verify ;;
  verify) verify ;;
  *) fail 'Choose build, publish or verify.' ;;
esac
