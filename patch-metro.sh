#!/bin/bash
# Patch script to fix metro-cache OpenSSL compatibility issue

echo "=== Patching Metro for OpenSSL 3.x Compatibility ==="

# List of files to patch
FILES=(
    "node_modules/react-native/node_modules/metro-cache/src/stableHash.js"
    "node_modules/metro/node_modules/metro-cache/src/stableHash.js"
)

PATCHED_COUNT=0

for METRO_CACHE_FILE in "${FILES[@]}"; do
    if [ ! -f "$METRO_CACHE_FILE" ]; then
        echo "⚠ File not found: $METRO_CACHE_FILE (skipping)"
        continue
    fi

    echo "Patching $METRO_CACHE_FILE..."

    # Backup original file if not already backed up
    if [ ! -f "$METRO_CACHE_FILE.backup" ]; then
        cp "$METRO_CACHE_FILE" "$METRO_CACHE_FILE.backup"
    fi

    # Replace md4 with sha256 (compatible with OpenSSL 3.x)
    # md4 is not supported in OpenSSL 3.x
    sed -i 's/createHash("md4")/createHash("sha256")/g' "$METRO_CACHE_FILE"
    sed -i "s/createHash('md4')/createHash('sha256')/g" "$METRO_CACHE_FILE"

    echo "  ✓ Patched successfully!"
    PATCHED_COUNT=$((PATCHED_COUNT + 1))
done

echo ""
echo "=== Patch Complete ==="
echo "  Files patched: $PATCHED_COUNT"


