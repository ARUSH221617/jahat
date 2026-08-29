#!/bin/bash

# ===============================
# Script: export-sqflite-db.sh
# Usage: ./export-sqflite-db.sh <package_name> <db_name> [output_path]
# Example: ./export-sqflite-db.sh com.example.myapp mydb.db ./backup
# ===============================

PACKAGE_NAME='ir.arush.jahat'
# DATE_TIME=$(date +"%Y-%m-%d_%H-%M-%S")
DB_NAME="db_debug.db"
OUTPUT_PATH='./backup'

if [ -z "$PACKAGE_NAME" ] || [ -z "$DB_NAME" ]; then
  echo "❌ Usage: $0 <package_name> <db_name> [output_path]"
  exit 1
fi

echo "📱 Exporting DB '$DB_NAME' from package '$PACKAGE_NAME'..."

# Ensure adb is working
adb devices | grep -w "device" > /dev/null
if [ $? -ne 0 ]; then
  echo "❌ No device connected. Please connect your phone via USB and enable USB debugging."
  exit 1
fi

# Run export
mkdir "$OUTPUT_PATH"
touch "$OUTPUT_PATH/$DB_NAME"
adb exec-out run-as $PACKAGE_NAME cat databases/jahat_database.db > "$OUTPUT_PATH/$DB_NAME"

if [ $? -eq 0 ]; then
  echo "✅ Database exported successfully: $OUTPUT_PATH/$DB_NAME"
else
  echo "❌ Failed to export database."
  exit 1
fi
