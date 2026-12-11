#!/data/data/com.termux/files/usr/bin/bash
set -eu

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "اول در Termux اجرا کنید: pkg update -y && pkg install nodejs-lts -y"
  exit 1
fi

cd "$(dirname "$0")"
npm install
read -r -s -p "رمز دلخواه معلم را وارد کنید: " TEACHER_PASSWORD
echo
if [ -z "$TEACHER_PASSWORD" ]; then
  echo "رمز معلم نمی‌تواند خالی باشد."
  exit 1
fi
export TEACHER_PASSWORD
PUBLIC_TUNNEL=1 HOST=0.0.0.0 npm start
