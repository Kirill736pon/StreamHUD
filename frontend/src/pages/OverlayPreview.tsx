import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  getOverlayRequest,
  type BackendMatch,
  type BackendPlayerStats,
  type HudMode,
  type HudStatsMode,
  type HudTheme,
  type OverlayConfig,
  type OverlayData,
} from "../api/client";
import "./OverlayPreview.css";

type HudOverlaySettings = {
  homeCameraUrl: string;
  awayCameraUrl: string;
  theme: HudTheme;
  selectedPlayerId: string;
  selectedStatsMode: HudStatsMode;
  showWebcams: boolean;
  hudMode: HudMode;
};

type HudPlayer = {
  id: string;
  nickname: string;
  realName: string;
  team: string;
  role: string;
  hero: string;
  kills: number;
  deaths: number;
  assists: number;
  netWorth: number;
  lastHits: number;
  cameraUrl?: string;
};

const DEFAULT_SETTINGS: HudOverlaySettings = {
  homeCameraUrl: "",
  awayCameraUrl: "",
  theme: "red",
  selectedPlayerId: "radiant-1",
  selectedStatsMode: "full",
  showWebcams: true,
  hudMode: "full",
};

const FALLBACK_MATCH: BackendMatch = {
  id: "match-1",
  home_team: "Innopolis Falcons",
  away_team: "KFU Wolves",
  home_score: 0,
  away_score: 0,
  status: "live",
  timer_seconds: 2700,
  sport: "dota2",
  created_at: new Date().toISOString(),
};

function getHudSettingsStorageKey(matchId: string) {
  return `streamhud-hud-settings-${matchId || "match-1"}`;
}

function overlayConfigToSettings(
  config: OverlayConfig,
  fallback: HudOverlaySettings
): HudOverlaySettings {
  return {
    homeCameraUrl: config.home_camera_url ?? fallback.homeCameraUrl,
    awayCameraUrl: config.away_camera_url ?? fallback.awayCameraUrl,
    theme: config.theme ?? fallback.theme,
    selectedPlayerId: config.selected_player_id ?? fallback.selectedPlayerId,
    selectedStatsMode: config.selected_stats_mode ?? fallback.selectedStatsMode,
    showWebcams: config.show_webcams ?? fallback.showWebcams,
    hudMode: config.hud_mode ?? fallback.hudMode,
  };
}

function readHudSettings(matchId: string): HudOverlaySettings {
  try {
    const rawSettings = window.localStorage.getItem(
      getHudSettingsStorageKey(matchId)
    );

    if (!rawSettings) {
      return DEFAULT_SETTINGS;
    }

    return {
      ...DEFAULT_SETTINGS,
      ...JSON.parse(rawSettings),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveHudSettings(matchId: string, settings: HudOverlaySettings) {
  window.localStorage.setItem(
    getHudSettingsStorageKey(matchId),
    JSON.stringify(settings)
  );
}

function formatTimer(totalSeconds?: number) {
  const safeSeconds = Math.max(0, totalSeconds ?? 0);
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(
    2,
    "0"
  )}`;
}

function formatNetWorth(value: number) {
  if (value >= 1000) {
    return `${(value / 1000).toFixed(1)}k`;
  }

  return String(value);
}

function getStatsModeLabel(mode: HudStatsMode) {
  if (mode === "combat") return "БОЕВАЯ СТАТИСТИКА";
  if (mode === "economy") return "ЭКОНОМИКА";
  return "ПОЛНАЯ СТАТИСТИКА";
}

function getInitials(teamName: string) {
  return (
    teamName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join("") || "TH"
  );
}

function mapStatsToHudPlayer(
  player: BackendPlayerStats,
  teamName: string,
  cameraUrl?: string
): HudPlayer {
  return {
    id: player.id,
    nickname: player.player_name,
    realName: player.player_name,
    team: teamName,
    role: player.role && player.role !== "Unknown" ? player.role : "Неизвестно",
    hero: player.hero && player.hero !== "Unknown" ? player.hero : "Неизвестно",
    kills: player.goals,
    deaths: Math.max(0, player.red_cards),
    assists: player.assists,
    netWorth: player.shots,
    lastHits: player.shots_on_target,
    cameraUrl,
  };
}

function createFallbackPlayers(
  match: BackendMatch,
  settings: HudOverlaySettings
) {
  const radiantPlayers: HudPlayer[] = [
    {
      id: "radiant-1",
      nickname: "Apex",
      realName: "Алексей Морозов",
      team: match.home_team,
      role: "Mid",
      hero: "Invoker",
      kills: 14,
      deaths: 0,
      assists: 2,
      netWorth: 10400,
      lastHits: 126,
      cameraUrl: settings.homeCameraUrl,
    },
    {
      id: "radiant-2",
      nickname: "Mars",
      realName: "Илья Соколов",
      team: match.home_team,
      role: "Offlane",
      hero: "Mars",
      kills: 0,
      deaths: 0,
      assists: 1,
      netWorth: 7200,
      lastHits: 82,
    },
    {
      id: "radiant-3",
      nickname: "Falcon",
      realName: "Игрок поддержки",
      team: match.home_team,
      role: "Поддержка",
      hero: "Crystal Maiden",
      kills: 1,
      deaths: 3,
      assists: 12,
      netWorth: 5200,
      lastHits: 22,
    },
    {
      id: "radiant-4",
      nickname: "CoreOne",
      realName: "Керри-игрок",
      team: match.home_team,
      role: "Керри",
      hero: "Juggernaut",
      kills: 7,
      deaths: 2,
      assists: 4,
      netWorth: 12800,
      lastHits: 164,
    },
    {
      id: "radiant-5",
      nickname: "Rubick",
      realName: "Роум-игрок",
      team: match.home_team,
      role: "Роум",
      hero: "Rubick",
      kills: 2,
      deaths: 4,
      assists: 10,
      netWorth: 6100,
      lastHits: 38,
    },
  ];

  const direPlayers: HudPlayer[] = [
    {
      id: "dire-1",
      nickname: "Wolf",
      realName: "Капитан KFU",
      team: match.away_team,
      role: "Оффлейн",
      hero: "Mars",
      kills: 3,
      deaths: 4,
      assists: 9,
      netWorth: 9100,
      lastHits: 88,
      cameraUrl: settings.awayCameraUrl,
    },
    {
      id: "dire-2",
      nickname: "Hex",
      realName: "Роумер",
      team: match.away_team,
      role: "Роум",
      hero: "Rubick",
      kills: 2,
      deaths: 5,
      assists: 11,
      netWorth: 6100,
      lastHits: 35,
    },
    {
      id: "dire-3",
      nickname: "Blade",
      realName: "Хард-керри",
      team: match.away_team,
      role: "Керри",
      hero: "Phantom Assassin",
      kills: 6,
      deaths: 2,
      assists: 3,
      netWorth: 11900,
      lastHits: 151,
    },
    {
      id: "dire-4",
      nickname: "Nova",
      realName: "Мид-игрок",
      team: match.away_team,
      role: "Мид",
      hero: "Lina",
      kills: 5,
      deaths: 3,
      assists: 8,
      netWorth: 10800,
      lastHits: 132,
    },
    {
      id: "dire-5",
      nickname: "Shade",
      realName: "Игрок поддержки",
      team: match.away_team,
      role: "Поддержка",
      hero: "Disruptor",
      kills: 1,
      deaths: 6,
      assists: 13,
      netWorth: 4700,
      lastHits: 18,
    },
  ];

  return { radiantPlayers, direPlayers };
}

function createHudPlayers(
  overlayData: OverlayData | null,
  match: BackendMatch,
  settings: HudOverlaySettings
) {
  const stats = overlayData?.player_stats ?? [];

  if (!overlayData) {
    return createFallbackPlayers(match, settings);
  }

  if (stats.length === 0) {
    return { radiantPlayers: [], direPlayers: [] };
  }

  const homeStats = stats.filter(
    (player) => player.team === "home" || player.team === match.home_team
  );
  const awayStats = stats.filter(
    (player) => player.team === "away" || player.team === match.away_team
  );

  const radiantPlayers =
    homeStats.length > 0
      ? homeStats.map((player, index) =>
          mapStatsToHudPlayer(
            player,
            match.home_team,
            index === 0 ? settings.homeCameraUrl : undefined
          )
        )
      : [];

  const direPlayers =
    awayStats.length > 0
      ? awayStats.map((player, index) =>
          mapStatsToHudPlayer(
            player,
            match.away_team,
            index === 0 ? settings.awayCameraUrl : undefined
          )
        )
      : [];

  return { radiantPlayers, direPlayers };
}

function CameraFrame({
  cameraUrl,
  label,
  disabled,
}: {
  cameraUrl?: string;
  label: string;
  disabled?: boolean;
}) {
  if (disabled) {
    return (
      <div className="hud-camera-placeholder">
        <span>{label}</span>
        <strong>КАМЕРА СКРЫТА</strong>
      </div>
    );
  }

  if (!cameraUrl) {
    return (
      <div className="hud-camera-placeholder">
        <span>{label}</span>
        <strong>КАМЕРА ВЫКЛЮЧЕНА</strong>
      </div>
    );
  }

  const isVideoFile = /\.(mp4|webm|ogg)(\?.*)?$/i.test(cameraUrl);

  if (isVideoFile) {
    return (
      <video
        className="hud-camera"
        src={cameraUrl}
        autoPlay
        muted
        loop
        playsInline
      />
    );
  }

  return (
    <iframe
      className="hud-camera"
      src={cameraUrl}
      title={`Камера ${label}`}
      allow="camera; microphone; autoplay; fullscreen"
    />
  );
}

function Roster({
  title,
  players,
  side,
  selectedPlayerId,
}: {
  title: string;
  players: HudPlayer[];
  side: "radiant" | "dire";
  selectedPlayerId: string;
}) {
  return (
    <aside className={`hud-roster hud-roster-${side}`}>
      <span className="hud-roster-title">{title}</span>

      {players.length === 0 ? (
        <div className="hud-roster-empty">НЕТ ДАННЫХ ИГРОКОВ</div>
      ) : (
        players.map((player) => (
          <div
            className={`hud-roster-row ${
              player.id === selectedPlayerId ? "hud-roster-row-active" : ""
            }`}
            key={player.id}
          >
            <div className="hud-hero-icon">{player.hero.slice(0, 2)}</div>

            <div>
              <strong>{player.nickname}</strong>
              <small>
                {player.role} · {player.hero}
              </small>
            </div>

            <span className="hud-kda">
              {player.kills}/{player.deaths}/{player.assists}
            </span>
          </div>
        ))
      )}
    </aside>
  );
}

function FocusStats({
  player,
  mode,
}: {
  player: HudPlayer;
  mode: HudStatsMode;
}) {
  if (mode === "combat") {
    return (
      <div className="hud-focus-stats">
        <span>
          KDA
          <strong>
            {player.kills}/{player.deaths}/{player.assists}
          </strong>
        </span>

        <span>
          ГЕРОЙ
          <strong>{player.hero}</strong>
        </span>

        <span>
          РОЛЬ
          <strong>{player.role}</strong>
        </span>
      </div>
    );
  }

  if (mode === "economy") {
    return (
      <div className="hud-focus-stats">
        <span>
          ЦЕННОСТЬ
          <strong>{formatNetWorth(player.netWorth)}</strong>
        </span>

        <span>
          ЛАСТХИТЫ
          <strong>{player.lastHits}</strong>
        </span>

        <span>
          КОМАНДА
          <strong>{player.team}</strong>
        </span>
      </div>
    );
  }

  return (
    <div className="hud-focus-stats">
      <span>
        KDA
        <strong>
          {player.kills}/{player.deaths}/{player.assists}
        </strong>
      </span>

      <span>
        ЦЕННОСТЬ
        <strong>{formatNetWorth(player.netWorth)}</strong>
      </span>

      <span>
        ЛАСТХИТЫ
        <strong>{player.lastHits}</strong>
      </span>
    </div>
  );
}

function ScoreStrip({ match }: { match: BackendMatch }) {
  return (
    <div className="broadcast-score-strip">
      <strong>{match.home_team}</strong>
      <span>
        {match.home_score} : {match.away_score}
      </span>
      <strong>{match.away_team}</strong>
    </div>
  );
}

function BroadcastTeamCard({
  teamName,
  players,
  side,
}: {
  teamName: string;
  players: HudPlayer[];
  side: "radiant" | "dire";
}) {
  return (
    <article className={`broadcast-team-card broadcast-team-${side}`}>
      <div className="broadcast-team-logo">{getInitials(teamName)}</div>
      <h2>{teamName}</h2>

      <div className="broadcast-team-roster">
        {players.length === 0 ? (
          <div>
            <strong>Игроков пока нет</strong>
            <span>Добавьте статистику в управлении матчем</span>
          </div>
        ) : (
          players.map((player) => (
            <div key={player.id}>
              <strong>{player.nickname}</strong>
              <span>
                {player.role} / {player.hero}
              </span>
            </div>
          ))
        )}
      </div>
    </article>
  );
}

function OverlayPreview() {
  const { matchId } = useParams();
  const location = useLocation();

  const apiMatchId = matchId || "match-1";
  const isCleanOverlayRoute = location.pathname.startsWith("/overlay/");

  const [overlayData, setOverlayData] = useState<OverlayData | null>(null);
  const [settings, setSettings] = useState<HudOverlaySettings>(
    readHudSettings(apiMatchId)
  );
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isCancelled = false;

    async function loadOverlay() {
      const localSettings = readHudSettings(apiMatchId);

      try {
        const data = await getOverlayRequest(apiMatchId);
        const backendSettings = overlayConfigToSettings(
          data.overlay_config,
          localSettings
        );

        if (!isCancelled) {
          setOverlayData(data);
          setSettings(backendSettings);
          saveHudSettings(apiMatchId, backendSettings);
          setErrorMessage("");
        }
      } catch {
        if (!isCancelled) {
          setOverlayData(null);
          setSettings(localSettings);
          setErrorMessage("Backend недоступен. Показан демо-HUD с мок-данными.");
        }
      }
    }

    loadOverlay();

    const intervalId = window.setInterval(loadOverlay, 1200);

    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [apiMatchId]);

  const match = overlayData?.match ?? FALLBACK_MATCH;

  const { radiantPlayers, direPlayers } = useMemo(() => {
    return createHudPlayers(overlayData, match, settings);
  }, [overlayData, match, settings]);

  const allPlayers = [...radiantPlayers, ...direPlayers];
  const focusedPlayer =
    allPlayers.find((player) => player.id === settings.selectedPlayerId) ??
    radiantPlayers[0] ??
    direPlayers[0];

  const renderFullHud = () => (
    <>
      <header className="hud-topline">
        <div className="hud-team hud-team-radiant">
          <div className="hud-logo">{getInitials(match.home_team)}</div>

          <div>
            <small>Radiant</small>
            <strong>{match.home_team}</strong>
          </div>
        </div>

        <div className="hud-score-core">
          <span>{match.home_score}</span>

          <div>
            <strong>{formatTimer(match.timer_seconds)}</strong>
            <small>{match.status.toUpperCase()}</small>
          </div>

          <span>{match.away_score}</span>
        </div>

        <div className="hud-team hud-team-dire">
          <div>
            <small>Dire</small>
            <strong>{match.away_team}</strong>
          </div>

          <div className="hud-logo">{getInitials(match.away_team)}</div>
        </div>
      </header>

      <div className="hud-map-strip">
        <span>ИГРА 1</span>
        <strong>DOTA 2 ШОУ-МАТЧ</strong>
        <span>{getStatsModeLabel(settings.selectedStatsMode)}</span>
      </div>

      <Roster
        title="Состав Radiant"
        players={radiantPlayers}
        side="radiant"
        selectedPlayerId={settings.selectedPlayerId}
      />

      <Roster
        title="Состав Dire"
        players={direPlayers}
        side="dire"
        selectedPlayerId={settings.selectedPlayerId}
      />

      {focusedPlayer && (
        <article className="hud-focus-card">
          <div className="hud-focus-header">
            <span>Выбранный игрок</span>
            <strong>{focusedPlayer.team}</strong>
          </div>

          <div className="hud-focus-body">
            <CameraFrame
              cameraUrl={focusedPlayer.cameraUrl}
              label={focusedPlayer.nickname}
              disabled={!settings.showWebcams}
            />

            <div className="hud-focus-info">
              <small>{focusedPlayer.realName}</small>
              <h2>{focusedPlayer.nickname}</h2>
              <p>
                {focusedPlayer.role} · {focusedPlayer.hero}
              </p>

              <FocusStats
                player={focusedPlayer}
                mode={settings.selectedStatsMode}
              />

              {!isCleanOverlayRoute && (
                <Link
                  to={`/matches/${apiMatchId}/players/${focusedPlayer.id}`}
                  className="hud-player-profile-link"
                >
                  Открыть профиль игрока
                </Link>
              )}
            </div>
          </div>
        </article>
      )}

      {settings.showWebcams && (
        <section className="hud-webcam-pair">
          <div>
            <span>Камера Radiant</span>
            <CameraFrame
              cameraUrl={settings.homeCameraUrl}
              label={match.home_team}
            />
          </div>

          <div>
            <span>Камера Dire</span>
            <CameraFrame
              cameraUrl={settings.awayCameraUrl}
              label={match.away_team}
            />
          </div>
        </section>
      )}

      <section className="hud-bottom-panel">
        {allPlayers.slice(0, 6).map((player) => (
          <div
            className={`hud-stat-card ${
              player.id === settings.selectedPlayerId
                ? "hud-stat-card-active"
                : ""
            }`}
            key={`stat-${player.id}`}
          >
            <small>{player.nickname}</small>
            <strong>{formatNetWorth(player.netWorth)}</strong>
            <span>{player.hero}</span>
          </div>
        ))}
      </section>
    </>
  );

  const renderPlayerMode = () => {
    if (!focusedPlayer) {
      return <div className="broadcast-mode-empty">НЕТ ДАННЫХ ИГРОКА</div>;
    }

    return (
      <section className="broadcast-player-mode">
        <ScoreStrip match={match} />

        <article className="broadcast-player-card">
          <div className="broadcast-player-camera">
            <CameraFrame
              cameraUrl={focusedPlayer.cameraUrl}
              label={focusedPlayer.nickname}
              disabled={!settings.showWebcams}
            />
          </div>

          <div className="broadcast-player-info">
            <span>{focusedPlayer.team}</span>
            <h1>{focusedPlayer.nickname}</h1>
            <p>
              {focusedPlayer.role} / {focusedPlayer.hero}
            </p>

            <FocusStats
              player={focusedPlayer}
              mode={settings.selectedStatsMode}
            />
          </div>
        </article>
      </section>
    );
  };

  const renderTeamsMode = () => (
    <section className="broadcast-teams-mode">
      <div className="broadcast-teams-title">
        <h1>{match.home_team}</h1>
        <span>ПРОТИВ</span>
        <h1>{match.away_team}</h1>
      </div>

      <div className="broadcast-teams-grid">
        <BroadcastTeamCard
          teamName={match.home_team}
          players={radiantPlayers}
          side="radiant"
        />

        <BroadcastTeamCard
          teamName={match.away_team}
          players={direPlayers}
          side="dire"
        />
      </div>
    </section>
  );

  const renderPauseMode = () => (
    <section className="broadcast-pause-mode">
      <span className="broadcast-mode-kicker">StreamHUD</span>
      <h1>ПАУЗА</h1>
      <p>{match.home_team} vs {match.away_team}</p>
      <ScoreStrip match={match} />
      <small>{formatTimer(match.timer_seconds)}</small>
    </section>
  );

  const renderOverlayMode = () => {
    if (settings.hudMode === "player") return renderPlayerMode();
    if (settings.hudMode === "teams") return renderTeamsMode();
    if (settings.hudMode === "pause") return renderPauseMode();

    return renderFullHud();
  };

  return (
    <main
      className={`dota-hud-page dota-hud-${settings.theme} ${
        isCleanOverlayRoute ? "dota-hud-clean" : "dota-hud-preview"
      }`}
    >
      {!isCleanOverlayRoute && (
        <div className="hud-admin-bar">
          <Link to={`/match-control/${apiMatchId}`}>← Назад к управлению</Link>
          <span>URL для OBS: /overlay/{apiMatchId}</span>
          {errorMessage && <strong>{errorMessage}</strong>}
        </div>
      )}

      <section className={`dota-hud-stage hud-mode-${settings.hudMode}`}>
        {renderOverlayMode()}
      </section>
    </main>
  );
}

export default OverlayPreview;
