import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import agrishield_ai


def test_get_sensor_data_handles_connection_error(monkeypatch):
    class FakeResponse:
        def raise_for_status(self):
            pass

    def fake_get(url, timeout=5):
        raise agrishield_ai.requests.exceptions.ConnectionError("boom")

    monkeypatch.setattr(agrishield_ai.requests, "get", fake_get)

    orchestrator = agrishield_ai.OrchestratorAgent()
    with pytest.raises(agrishield_ai.ServiceUnavailableError):
        orchestrator.get_sensor_data()
