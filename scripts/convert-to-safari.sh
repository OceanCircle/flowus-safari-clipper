#!/bin/zsh

set -euo pipefail

project_dir="${0:A:h:h}"
bundle_identifier="${1:-${BUNDLE_IDENTIFIER:-}}"
app_name="${APP_NAME:-FlowUSClipper}"
output_dir="${OUTPUT_DIR:-${project_dir}/.build/safari-app}"

if [[ -z "${bundle_identifier}" ]]; then
  print -u2 "用法: scripts/convert-to-safari.sh <反向域名 Bundle ID>"
  print -u2 "示例: scripts/convert-to-safari.sh com.example.FlowUSClipper"
  exit 2
fi

if [[ "${app_name}" == *[^A-Za-z0-9-]* ]]; then
  print -u2 "APP_NAME 只能包含 ASCII 字母、数字和连字符。可在 Xcode 中单独设置中文显示名。"
  exit 4
fi

bundle_suffix="${bundle_identifier##*.}"
if [[ "${bundle_suffix}" != "${app_name}" ]]; then
  print -u2 "Bundle ID 最后一段必须与 APP_NAME 完全一致（包括大小写）。"
  print -u2 "当前 APP_NAME=${app_name}，建议 Bundle ID: com.example.${app_name}"
  exit 5
fi

if ! command -v xcrun >/dev/null 2>&1 ||
  ! xcrun --find safari-web-extension-converter >/dev/null 2>&1; then
  print -u2 "未找到 safari-web-extension-converter。请安装完整 Xcode，并切换 xcode-select。"
  exit 3
fi

cd "${project_dir}"
npm run build

converter_args=(
  "${project_dir}/dist"
  --project-location "${output_dir}"
  --app-name "${app_name}"
  --bundle-identifier "${bundle_identifier}"
  --swift
  --macos-only
  --copy-resources
  --no-open
)

if [[ "${FORCE:-0}" == "1" ]]; then
  converter_args+=(--force)
fi

xcrun safari-web-extension-converter "${converter_args[@]}"
print "Safari Xcode 项目已生成: ${output_dir}"
