#!/bin/bash

# Configuration
SDK_PATH="/home/cristian/Android/Sdk"
EMULATOR_BIN="$SDK_PATH/emulator/emulator"
AVD_NAME="VeoTrans_KitKat"

# Check if emulator binary exists
if [ ! -f "$EMULATOR_BIN" ]; then
    echo "Error: Emulator binary not found at $EMULATOR_BIN"
    exit 1
fi

# Check if AVD exists
if ! "$EMULATOR_BIN" -list-avds | grep -q "^$AVD_NAME$"; then
    echo "Error: AVD '$AVD_NAME' not found."
    echo "Available AVDs:"
    "$EMULATOR_BIN" -list-avds
    exit 1
fi

echo "Starting emulator '$AVD_NAME'..."
echo "Flags: -no-accel -gpu swiftshader_indirect -no-boot-anim"

# Run emulator
# -no-accel: Required because KVM is not available on this machine for x86
# -gpu swiftshader_indirect: Required to avoid OpenGL initialization crashes
# -no-boot-anim: Speeds up boot process
# -memory 2048: Increase RAM to 2GB
# -cores 2: Use 2 CPU cores (software emulation scales poorly with more)
"$EMULATOR_BIN" -avd "$AVD_NAME" -gpu swiftshader_indirect -no-boot-anim -memory 2048 -cores 2 &

echo "Emulator launching in background."
