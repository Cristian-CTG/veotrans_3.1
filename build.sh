#!/bin/bash
set -e

# Build script for VeoTrans (LTIME)
# Usage: ./build.sh [debug|release]

TYPE=${1:-debug}
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ANDROID_DIR="$PROJECT_DIR/android"

echo "=== VeoTrans Build Automation ($TYPE) ==="
# Detect version
VERSION=$(grep '"version":' "$PROJECT_DIR/package.json" | cut -d'"' -f4)
echo "Target Version: $VERSION"

# 1. Environment Setup (Java)
# This mimics the setJava function logic
echo "Configuring Java 11..."
export JAVA_HOME="/usr/lib/jvm/java-11-openjdk-amd64"
export PATH="$JAVA_HOME/bin:$PATH"
java -version

# 2. Environment Setup (Node via NVM)
export NVM_DIR="$HOME/.nvm"
if [ -s "$NVM_DIR/nvm.sh" ]; then
    unset npm_config_prefix
    source "$NVM_DIR/nvm.sh"
    echo "Switching to Node 16..."
    nvm use 16 || nvm install 16
else
    echo "Warning: NVM not found. Ensure Node 16 is active."
fi

# 3. OpenSSL compatibility for Node 17+ (if needed)
NODE_MAJOR=$(node -e "console.log(process.versions.node.split('.')[0])")
if [ "$NODE_MAJOR" -ge 17 ]; then
    export NODE_OPTIONS=--openssl-legacy-provider
    echo "Node $NODE_MAJOR detected, using openssl-legacy-provider"
fi

# 4. Patch Metro
echo "Applying Metro patch..."
if [ -f "$PROJECT_DIR/patch-metro.sh" ]; then
    chmod +x "$PROJECT_DIR/patch-metro.sh"
    "$PROJECT_DIR/patch-metro.sh"
fi

# 5. Build
cd "$ANDROID_DIR"
echo "Cleaning build..."
mkdir -p "$PROJECT_DIR/tmp_gradle"
GRADLE_FLAGS="-Djava.io.tmpdir=$PROJECT_DIR/tmp_gradle"
./gradlew $GRADLE_FLAGS clean

if [ "$TYPE" == "release" ]; then
    echo "Building Release APK..."
    ./gradlew $GRADLE_FLAGS assembleRelease
    OUTPUT_FILE="$ANDROID_DIR/app/build/outputs/apk/release/app-release.apk"
    DEST_DIR="$PROJECT_DIR/release_output"
else
    echo "Building Debug APK..."
    ./gradlew $GRADLE_FLAGS assembleDebug
    OUTPUT_FILE="$ANDROID_DIR/app/build/outputs/apk/debug/app-debug.apk"
    DEST_DIR="$PROJECT_DIR/builds/debug"
fi

# 6. Organize outputs
mkdir -p "$DEST_DIR"
if [ -f "$OUTPUT_FILE" ]; then
    FINAL_NAME="VeoTrans-v${VERSION}.apk"
    cp "$OUTPUT_FILE" "$DEST_DIR/$FINAL_NAME"
    ln -sf "$DEST_DIR/$FINAL_NAME" "$DEST_DIR/latest.apk"
    echo "✓ Build successful! APK located at: $DEST_DIR/$FINAL_NAME"
else
    echo "✗ Error: APK not found at $OUTPUT_FILE"
    exit 1
fi

echo "=== Build Complete ==="
