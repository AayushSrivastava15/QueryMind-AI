#!/bin/sh
set -eu

RUNTIME_SECRETS_DIR="/tmp/runtime-secrets"

# Decode optional base64 Firebase Admin credentials into a restricted temp file
if [ -n "${FIREBASE_CREDENTIALS_BASE64:-}" ] && [ -z "${FIREBASE_CREDENTIALS_PATH:-}" ]; then
  mkdir -p "${RUNTIME_SECRETS_DIR}"
  chmod 700 "${RUNTIME_SECRETS_DIR}"
  FIREBASE_JSON_PATH="${RUNTIME_SECRETS_DIR}/firebase-admin.json"
  printf '%s' "${FIREBASE_CREDENTIALS_BASE64}" | base64 -d > "${FIREBASE_JSON_PATH}"
  chmod 600 "${FIREBASE_JSON_PATH}"
  export FIREBASE_CREDENTIALS_PATH="${FIREBASE_JSON_PATH}"
fi

# Decode and unpack optional base64 Oracle Cloud mTLS Wallet zip
if [ -n "${ORACLE_WALLET_BASE64:-}" ]; then
  WALLET_DIR="${RUNTIME_SECRETS_DIR}/oracle-wallet"
  WALLET_ZIP="${RUNTIME_SECRETS_DIR}/oracle-wallet.zip"
  mkdir -p "${WALLET_DIR}"
  chmod 700 "${RUNTIME_SECRETS_DIR}" "${WALLET_DIR}"
  printf '%s' "${ORACLE_WALLET_BASE64}" | base64 -d > "${WALLET_ZIP}"
  unzip -oq "${WALLET_ZIP}" -d "${WALLET_DIR}"
  rm -f "${WALLET_ZIP}"
  chmod 600 "${WALLET_DIR}"/* 2>/dev/null || true
  export TNS_ADMIN="${WALLET_DIR}"
fi

# shellcheck disable=SC2086
exec java \
  --enable-native-access=ALL-UNNAMED \
  -XX:MaxRAMPercentage=75.0 \
  -Djava.security.egd=file:/dev/./urandom \
  ${JAVA_OPTS:-} \
  -jar /app/app.jar
