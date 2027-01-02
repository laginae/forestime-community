#!/bin/zsh
# SPDX-License-Identifier: MPL-2.0
# Optional rebuild from source on a Mac with Apple's Command Line Tools.
set -eu
cd "$(dirname "$0")"
if ! xcode-select -p >/dev/null 2>&1; then
  printf '需要 Apple Command Line Tools。请先在终端运行 xcode-select --install\n'
  exit 1
fi
output="$(mktemp -d "$HOME/Downloads/ForestimeLight.XXXXXXXX")"
app="$output/Forestime Light Community.app"
mkdir -p "$app/Contents/MacOS" "$app/Contents/Resources"
cp Info.plist "$app/Contents/"
cp ForestimeLight.icns "$app/Contents/Resources/"
xcrun --sdk macosx clang -arch "$(uname -m)" -mmacosx-version-min=12.0 -Os -fobjc-arc -fobjc-exceptions -Wall -Wextra -Wno-unused-parameter ForestimeLight.m -framework AppKit -framework Foundation -framework ColorSync -framework CoreFoundation -framework CoreGraphics -framework Carbon -o "$app/Contents/MacOS/ForestimeLight"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict --verbose=2 "$app"
printf '已创建本机版本 / Built locally at %s\n' "$app"
open -R "$app"
