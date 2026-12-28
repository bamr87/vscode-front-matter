"""Django's system checks hold on the database the platform runs on.

`manage.py migrate` runs them against that database before it does anything, so an error here is a platform that
cannot start — and nothing else in the suite would say so: the test runner migrates with the checks skipped. The
Postgres job (content.yml) is the one that sees the Postgres-only checks (postgres.E005: `django.contrib.postgres`
must be installed for the search index's fields).
"""

import pytest
from django.core.checks import ERROR, run_checks


@pytest.mark.django_db
def test_no_system_check_errors_on_the_configured_database():
    errors = [message for message in run_checks(databases=["default"]) if message.level >= ERROR]
    assert not errors, "\n".join(str(error) for error in errors)
