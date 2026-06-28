"""Unit tests for GSI service (QRT-007 coverage target)."""
import time
import pytest

from app.services.gsi_service import GsiService


class TestGsiService:
    """Tests for GsiService class."""

    def test_merge_update_simple(self):
        """Test merging a simple payload."""
        service = GsiService()
        result = service.merge_update({"provider": {"name": "TestPlayer"}})
        assert result["provider"]["name"] == "TestPlayer"

    def test_merge_update_nested(self):
        """Test merging nested payloads."""
        service = GsiService()
        service.merge_update({"map": {"game_state": "playing", "round": 1}})
        service.merge_update({"map": {"round": 2}})
        state = service.get_state()
        assert state["map"]["game_state"] == "playing"
        assert state["map"]["round"] == 2

    def test_merge_update_deep_merge(self):
        """Test deep merge preserves existing keys."""
        service = GsiService()
        service.merge_update({"player": {"steamid": "123", "name": "Player1"}})
        service.merge_update({"player": {"name": "Player2"}})
        state = service.get_state()
        assert state["player"]["steamid"] == "123"
        assert state["player"]["name"] == "Player2"

    def test_get_nickname_player_name(self):
        """Test get_nickname returns player.name when available."""
        service = GsiService()
        service.merge_update({
            "provider": {"name": "MachineOwner"},
            "player": {"name": "SpectatedPlayer"}
        })
        assert service.get_nickname() == "SpectatedPlayer"

    def test_get_nickname_ignores_provider_name(self):
        """Test get_nickname ignores provider.name because it is not the observed player."""
        service = GsiService()
        service.merge_update({"provider": {"name": "MachineOwner"}})
        assert service.get_nickname() is None

    def test_get_nickname_none(self):
        """Test get_nickname returns None when no names available."""
        service = GsiService()
        assert service.get_nickname() is None

    def test_is_connected_true(self):
        """Test is_connected returns True after recent update."""
        service = GsiService()
        service.merge_update({"test": "data"})
        assert service.is_connected() is True

    def test_is_connected_false(self):
        """Test is_connected returns False after timeout."""
        service = GsiService()
        service._last_update_ts = time.time() - 120
        assert service.is_connected() is False

    def test_reset(self):
        """Test reset clears state."""
        service = GsiService()
        service.merge_update({"key": "value"})
        service.reset()
        assert service.get_state() == {}
        assert service.is_connected() is False

    def test_deep_merge_dict_overwrite(self):
        """Test that non-dict values overwrite dict values."""
        service = GsiService()
        service.merge_update({"key": {"nested": "value"}})
        service.merge_update({"key": "string"})
        assert service.get_state()["key"] == "string"

    def test_deep_merge_dict_create(self):
        """Test that dict values are created when key doesn't exist."""
        service = GsiService()
        service.merge_update({"new_key": {"nested": "value"}})
        assert service.get_state()["new_key"]["nested"] == "value"
