#!/usr/bin/env bash
set -euo pipefail

mode="${1:-fast}"

declare -a task_names
declare -a task_cmds

task_names+=("typecheck" "lint" "format:check" "test" "knip")
task_cmds+=(
  "npm run typecheck"
  "npm run lint"
  "npm run format:check"
  "npm run test"
  "npm run knip"
)

if [[ "$mode" == "full" || "$mode" == "--full" ]]; then
  task_names+=("deps:deprecated" "audit:direct-fixable")
  task_cmds+=(
    "npm run deps:deprecated"
    "npm run audit:direct-fixable"
  )
fi

tmp_dir="$(mktemp -d)"
cleanup() {
  rm -rf "$tmp_dir"
}
trap cleanup EXIT

for i in "${!task_names[@]}"; do
  (
    set +e
    bash -lc "${task_cmds[$i]}" >"$tmp_dir/$i.log" 2>&1
    echo "$?" >"$tmp_dir/$i.status"
  ) &
done

wait || true

failed_indices=()
failed_task_names=()

for i in "${!task_names[@]}"; do
  status_file="$tmp_dir/$i.status"
  if [[ -f "$status_file" ]]; then
    status="$(<"$status_file")"
  else
    status="1"
  fi

  if [[ "$status" != "0" ]]; then
    failed_indices+=("$i:$status")
    failed_task_names+=("${task_names[$i]}")
  fi
done

failed_count="${#failed_indices[@]}"

if [[ "$failed_count" -eq 0 ]]; then
  echo "No problems found!"
  exit 0
fi

echo "Parallel verify failed ($failed_count/${#task_names[@]} tasks)." >&2
echo "Failing tasks: ${failed_task_names[*]}" >&2

for failed_i in "${!failed_indices[@]}"; do
  failure="${failed_indices[$failed_i]}"
  i="${failure%%:*}"
  status="${failure##*:}"

  echo >&2
  echo "----- ${task_names[$i]} (exit $status) -----" >&2
  if [[ -f "$tmp_dir/$i.log" ]]; then
    cat "$tmp_dir/$i.log" >&2
  else
    echo "(no log output captured)" >&2
  fi
done

exit 1
