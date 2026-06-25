import { Link, useParams } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import {
  getGameStateRequest,
  getOverlayConfigRequest,
  getPlayersRequest,
  type BackendMatch,
  type BackendPlayerStats,
  updateOverlayConfigRequest,
} from "../api/client";
import "./PlayerProfile.css";

function getInitials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "P"
  );
}

function getTeamLabel(
  player: BackendPlayerStats,
  match: BackendMatch | null
) {
  if (player.team === "away") {
    return `Гостевая / Dire${match ? ` · ${match.away_team}` : ""}`;
  }

  return `Домашняя / Radiant${match ? ` · ${match.home_team}` : ""}`;
}

function getStatusLabel(status: string) {
  if (status === "live") return "В эфире";
  if (status === "paused") return "Пауза";
  if (status === "finished") return "Завершён";
  return "Запланирован";
}

function normalizeText(value: string) {
  return value && value !== "Unknown" ? value : "Неизвестно";
}

function PlayerProfile() {
  const { matchId, playerId } = useParams();
  const apiMatchId = matchId || "";

  const [match, setMatch] = useState<BackendMatch | null>(null);
  const [players, setPlayers] = useState<BackendPlayerStats[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSelectingHud, setIsSelectingHud] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadProfile() {
      if (!apiMatchId || !playerId) {
        setIsLoading(false);
        setLoadError("Не удалось загрузить профиль игрока");
        return;
      }

      setIsLoading(true);
      setLoadError("");

      try {
        const [loadedMatch, loadedPlayers] = await Promise.all([
          getGameStateRequest(apiMatchId),
          getPlayersRequest(apiMatchId),
        ]);

        if (!isCancelled) {
          setMatch(loadedMatch);
          setPlayers(loadedPlayers);
          setLoadError("");
        }
      } catch {
        if (!isCancelled) {
          setMatch(null);
          setPlayers([]);
          setLoadError("Не удалось загрузить профиль игрока");
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      isCancelled = true;
    };
  }, [apiMatchId, playerId]);

  const player = useMemo(() => {
    return players.find((item) => item.id === playerId) || null;
  }, [playerId, players]);

  const matchTitle = match
    ? `${match.home_team} vs ${match.away_team}`
    : "Матч не загружен";

  const handleSelectInHud = async () => {
    if (!player || !match) {
      return;
    }

    setIsSelectingHud(true);
    setActionMessage("");
    setActionError("");

    try {
      const currentConfig = await getOverlayConfigRequest(apiMatchId);

      await updateOverlayConfigRequest(apiMatchId, {
        ...currentConfig,
        selected_player_id: player.id,
        hud_mode: "player",
      });

      setActionMessage("Игрок выбран для HUD Player Card");
    } catch {
      setActionError("Не удалось выбрать игрока для HUD");
    } finally {
      setIsSelectingHud(false);
    }
  };

  if (isLoading) {
    return (
      <main className="player-profile-page">
        <section className="player-profile-shell">
          <div className="player-profile-state">Загрузка профиля игрока...</div>
        </section>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="player-profile-page">
        <section className="player-profile-shell">
          <div className="player-profile-state error">
            <h1>Не удалось загрузить профиль игрока</h1>
            <p>{loadError}</p>
            <Link to={`/match-control/${apiMatchId || "match-1"}`}>
              Назад к управлению матчем
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (!player) {
    return (
      <main className="player-profile-page">
        <section className="player-profile-shell">
          <div className="player-profile-state">
            <h1>Игрок не найден</h1>
            <p>Проверьте, что игрок существует в статистике этого матча.</p>
            <Link to={`/match-control/${apiMatchId}`}>
              Назад к управлению матчем
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const role = normalizeText(player.role);
  const hero = normalizeText(player.hero_name);
  const teamLabel = getTeamLabel(player, match);

  return (
    <main className="player-profile-page">
      <section className="player-profile-shell">
        <header className="player-profile-header">
          <div>
            <p className="player-profile-kicker">Профиль игрока</p>
            <h1>{player.player_name}</h1>
          </div>

          <Link
            to={`/match-control/${apiMatchId}`}
            className="player-profile-back"
          >
            Назад к управлению матчем
          </Link>
        </header>

        <section className="player-hero">
          <div className="player-avatar">{getInitials(player.player_name)}</div>

          <div className="player-main-info">
            <span>{matchTitle}</span>
            <h2>{player.player_name}</h2>
            <p>{teamLabel}</p>

            <div className="player-profile-badges">
              <strong>{role}</strong>
              <strong>{hero}</strong>
              <strong>KDA {player.kills ?? player.goals ?? 0}/{player.deaths ?? player.red_cards ?? 0}/{player.assists}</strong>
            </div>
          </div>
        </section>

        <section className="profile-section">
          <div className="profile-section-title">
            <h2>Базовая статистика</h2>
          </div>

          <div className="player-stats profile-stats-grid">
            <div className="player-stat-card">
              <strong>{player.kills ?? player.goals ?? 0}</strong>
              <span>Убийства</span>
            </div>

            <div className="player-stat-card">
              <strong>{player.deaths ?? player.red_cards ?? 0}</strong>
              <span>Смерти</span>
            </div>

            <div className="player-stat-card">
              <strong>{player.assists}</strong>
              <span>Помощь</span>
            </div>

            <div className="player-stat-card">
              <strong>{player.kills ?? player.goals ?? 0}/{player.deaths ?? player.red_cards ?? 0}/{player.assists}</strong>
              <span>KDA</span>
            </div>

            <div className="player-stat-card">
              <strong>{player.net_worth ?? player.shots ?? 0}</strong>
              <span>Ценность</span>
            </div>

            <div className="player-stat-card">
              <strong>{player.last_hits ?? player.shots_on_target ?? 0}</strong>
              <span>Ластхиты</span>
            </div>
          </div>
        </section>

        <section className="profile-layout">
          <article className="profile-section match-context-card">
            <div className="profile-section-title">
              <h2>Текущий матч</h2>
            </div>

            <div className="match-context-grid">
              <span>Матч</span>
              <strong>{matchTitle}</strong>

              <span>ID матча</span>
              <strong>{apiMatchId}</strong>

              <span>Домашняя команда</span>
              <strong>{match?.home_team || "Неизвестно"}</strong>

              <span>Гостевая команда</span>
              <strong>{match?.away_team || "Неизвестно"}</strong>

              <span>Счёт</span>
              <strong>
                {match?.home_score ?? 0} : {match?.away_score ?? 0}
              </strong>

              <span>Статус</span>
              <strong>{getStatusLabel(match?.status || "scheduled")}</strong>
            </div>
          </article>

          <article className="profile-section player-actions-card">
            <div className="profile-section-title">
              <h2>Действия</h2>
            </div>

            <div className="player-profile-actions">
              <Link to={`/match-control/${apiMatchId}`}>
                Назад к управлению матчем
              </Link>

              <a
                href={`/overlay/${apiMatchId}`}
                target="_blank"
                rel="noreferrer"
              >
                Открыть OBS Overlay
              </a>

              <button
                type="button"
                onClick={handleSelectInHud}
                disabled={isSelectingHud}
              >
                {isSelectingHud ? "Выбор..." : "Выбрать в HUD"}
              </button>
            </div>

            {actionMessage && (
              <p className="player-profile-message">{actionMessage}</p>
            )}

            {actionError && (
              <p className="player-profile-message error">{actionError}</p>
            )}
          </article>
        </section>
      </section>
    </main>
  );
}

export default PlayerProfile;
