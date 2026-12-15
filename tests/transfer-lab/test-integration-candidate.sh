#!/usr/bin/env bash
set -euo pipefail
# Only the disposable PostgreSQL CI service is used.
{ cat tests/transfer-lab/integration-fixture.sql; sed '$d' docs/household-transfer-integration-review.sql; cat tests/transfer-lab/integration-assertions.sql; echo 'ROLLBACK;'; } | psql -v ON_ERROR_STOP=1
