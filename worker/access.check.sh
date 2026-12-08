#!/usr/bin/env bash
# Checks the demo-account access rules against a running worker.
# Write tests target a hash that does not exist, so even an older worker without these rules cannot change real flipbooks.
# Usage: npm run dev:api   (in another terminal), then: bash worker/access.check.sh [base-url]
set -u
BASE="${1:-http://localhost:8787}"
SID="$(uuidgen | tr 'A-Z' 'a-z')"
FAKE="zz00check00"
fail=0

call() { # expected-status description json-body [session]
  local expect="$1" desc="$2" body="$3" sid="${4-$SID}"
  local status
  status=$(curl -s -o /tmp/access-check.json -w '%{http_code}' -X POST "$BASE/api/flipsnack" \
    -H 'Content-Type: application/json' ${sid:+-H "X-Demo-Session: $sid"} -d "$body")
  if [ "$status" = "$expect" ]; then echo "ok   $desc"; else echo "FAIL $desc: got $status, want $expect: $(head -c 200 /tmp/access-check.json)"; fail=1; fi
}

call 400 "rejects calls without a session" '{"action":"user.getStats"}' ""
call 400 "rejects actions not on the list" '{"action":"collection.deleteCollection","params":{"collectionHash":"'"$FAKE"'"}}'
call 200 "reads account stats" '{"action":"user.getStats"}'
call 404 "hides flipbooks outside the base set" '{"action":"collection.getCollection","params":{"collectionHash":"vkl6ismtk5"}}'
call 404 "refuses updates outside the base set" '{"action":"collection.update","params":{"collectionHash":"'"$FAKE"'","title":"x"}}'
call 400 "rejects non-string params" '{"action":"collection.getList","params":{"to":5}}'

call 200 "simulates sendEmail" '{"action":"collection.sendEmail","params":{"collectionHash":"tk9qu1b02v","recipients":"a@example.com","subject":"s","title":"t","message":"m"}}'
grep -q '"simulated":true' /tmp/access-check.json || { echo "FAIL sendEmail response not marked simulated"; fail=1; }

call 200 "validates simulated sendEmail like the real API" '{"action":"collection.sendEmail","params":{"collectionHash":"tk9qu1b02v","recipients":"a@example.com"}}'
grep -q '"code":30' /tmp/access-check.json || { echo "FAIL sendEmail accepted missing fields"; fail=1; }

call 200 "lists only the base flipbooks" '{"action":"collection.getList","params":{"from":"0","to":"100"}}'
if grep -q 'vkl6ismtk5' /tmp/access-check.json; then echo "FAIL getList leaked a non-base flipbook"; fail=1; fi

status=$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE/api/delete-publication" \
  -H 'Content-Type: application/json' -H "X-Demo-Session: $SID" -d '{"collectionHash":"'"$FAKE"'"}')
[ "$status" = 403 ] && echo "ok   refuses to delete a flipbook it does not own" || { echo "FAIL delete sample: got $status"; fail=1; }

exit $fail
