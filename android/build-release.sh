#!/bin/bash
set -e  # Exit on error

# CRITICAL: Unset NODE_OPTIONS first - Node 16 doesn't support --openssl-legacy-provider
# and will fail if it's set in the environment
unset NODE_OPTIONS

echo "=== VeoTrans Build Script ==="

# Load nvm
export NVM_DIR="$HOME/.nvm"
if [ -s "$NVM_DIR/nvm.sh" ]; then
	echo "Loading nvm..."
	source "$NVM_DIR/nvm.sh"
else
	echo "Error: nvm not found at $NVM_DIR/nvm.sh"
	exit 1
fi

# Use Node 16
echo "Switching to Node 16..."
nvm use 16 || {
	echo "Error: Could not switch to Node 16."
	echo "Available Node versions:"
	nvm list
	echo ""
	echo "Please install Node 16 with: nvm install 16"
	exit 1
}

# Verify Node version
NODE_VERSION=$(node -v)
NODE_MAJOR=$(node -e "console.log(process.versions.node.split('.')[0])")

echo "✓ Using Node version: $NODE_VERSION"
echo "✓ Node path: $(which node)"

# Ensure NODE_OPTIONS is not set for Node 16
if [ "$NODE_MAJOR" -eq 16 ]; then
	unset NODE_OPTIONS
	echo "✓ Node 16 detected - no OpenSSL legacy provider needed"
elif [ "$NODE_MAJOR" -ge 17 ]; then
	export NODE_OPTIONS=--openssl-legacy-provider
	echo "⚠ Node $NODE_MAJOR detected - using --openssl-legacy-provider"
else
	echo "⚠ Warning: Node $NODE_MAJOR may not be compatible with React Native 0.60"
fi

# Apply metro-cache patch for OpenSSL 3.x compatibility
echo ""
echo "Applying metro-cache patch..."
cd ..
if [ -f "patch-metro.sh" ]; then
	chmod +x patch-metro.sh
	./patch-metro.sh || echo "⚠ Patch already applied or failed"
else
	echo "⚠ patch-metro.sh not found, skipping patch"
fi
cd android

# Extract version from package.json
VERSION=$(grep '"version":' ../package.json | cut -d'"' -f4)
echo "✓ Detected version: $VERSION"

# Clean build
echo ""
echo "Cleaning previous build..."
./gradlew clean

# Build release
echo ""
echo "Building release APK..."
./gradlew assembleRelease

# Define destination (Local folder) - Use absolute path
DEST_DIR="$(cd .. && pwd)/release_output"

echo ""
echo "=== Processing Artifacts ==="
echo "Target: $DEST_DIR"

# Create destination if not exists
mkdir -p "$DEST_DIR"

# Move and rename APKs
cd app/build/outputs/apk/release/

found_apks=0
for apk in *.apk; do
    if [ -f "$apk" ]; then
        # Example: app-release.apk -> VeoTrans-v3.0.1.apk
        # Remove 'app-' prefix and '-release' suffix
        suffix="${apk#app-}"
        suffix="${suffix%-release.apk}"
        
        # Handle universal generic name if distinct
        if [ "$suffix" == "release.apk" ] || [ "$apk" == "app-release.apk" ]; then
             new_name="VeoTrans-v${VERSION}.apk"
        else
             new_name="VeoTrans-v${VERSION}-${suffix}.apk"
        fi

        echo "Copying $apk -> $DEST_DIR/$new_name"
        cp "$apk" "$DEST_DIR/$new_name"
        found_apks=$((found_apks+1))
    fi
done

echo ""
if [ $found_apks -gt 0 ]; then
    echo "=== Build Complete ==="
    echo "✅ Successfully created $found_apks APKs in $DEST_DIR"
    echo "Files:"
    ls -l "$DEST_DIR"
else
    echo "=== Build Failed or No APKs found ==="
    exit 1
fi
