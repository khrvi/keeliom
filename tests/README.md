# Tests

```bash
bash tests/lint.sh                    # the repository itself
node --test tests/check/*.test.mjs    # the check script
```

## Lint

`lint.sh` checks the repository: privacy, versions, rule files, check codes,
templates and docs. It reads no project outside this repo and calls no model.

## Check script

`tests/check/` holds Node tests for `plugins/keeliom/scripts/check.mjs`. Each
test builds a small project in a temporary folder and runs the script on it.
