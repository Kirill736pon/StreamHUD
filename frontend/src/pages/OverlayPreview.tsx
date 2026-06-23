import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  getOverlayRequest,
  getGsiStatusRequest,
  type BackendMatch,
  type BackendPlayerStats,
  type GsiStatus,
  type HudMode,
  type HudStatsMode,
  type HudTheme,
  type OverlayConfig,
  type OverlayData,
} from "../api/client";
import { useWebSocket } from "../context/WebSocketContext";
import "./OverlayPreview.css";

type HudOverlaySettings = {
  homeCameraUrl: string;
  awayCameraUrl: string;
  playerCameraUrls: Record<string, string>;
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
  hero_name: string;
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
  playerCameraUrls: {},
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
    playerCameraUrls: config.player_camera_urls ?? fallback.playerCameraUrls,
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

function getStageLabel(match: BackendMatch) {
  return match.round_name || "Grand Final";
}

function getMatchFormat(match: BackendMatch) {
  if (match.round_name?.toLowerCase().includes("final")) {
    return "Best of 5";
  }

  return "Best of 3";
}

function formatMatchDate(match: BackendMatch) {
  const rawDate = match.start_time || match.created_at;

  try {
    return new Intl.DateTimeFormat("en", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date(rawDate));
  } catch {
    return "Match day";
  }
}

function formatMatchTime(match: BackendMatch) {
  const rawDate = match.start_time || match.created_at;

  try {
    return new Intl.DateTimeFormat("en", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(rawDate));
  } catch {
    return "TBA";
  }
}

function getStatusLabel(status: string) {
  if (status === "live") return "LIVE";
  if (status === "paused") return "PAUSED";
  if (status === "finished") return "FINAL";
  return "SCHEDULED";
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
    role: player.role && player.role !== "Unknown" ? player.role : "Player",
    hero_name: player.hero_name && player.hero_name !== "Unknown" ? player.hero_name : "Неизвестно",
    kills: player.kills ?? player.goals ?? 0,
    deaths: player.deaths ?? Math.max(0, player.red_cards ?? 0),
    assists: player.assists ?? 0,
    netWorth: player.net_worth ?? player.shots ?? 0,
    lastHits: player.last_hits ?? player.shots_on_target ?? 0,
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
      hero_name: "Invoker",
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
      hero_name: "Mars",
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
      hero_name: "Crystal Maiden",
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
      hero_name: "Juggernaut",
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
      hero_name: "Rubick",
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
      hero_name: "Mars",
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
      hero_name: "Rubick",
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
      hero_name: "Phantom Assassin",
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
      hero_name: "Lina",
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
      hero_name: "Disruptor",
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
            settings.playerCameraUrls[player.id] ||
              (index === 0 ? settings.homeCameraUrl : undefined)
          )
        )
      : [];

  const direPlayers =
    awayStats.length > 0
      ? awayStats.map((player, index) =>
          mapStatsToHudPlayer(
            player,
            match.away_team,
            settings.playerCameraUrls[player.id] ||
              (index === 0 ? settings.awayCameraUrl : undefined)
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

function OverlayPreview() {
  const { matchId } = useParams();
  const location = useLocation();
  const { subscribe, unsubscribe, addListener, removeListener } = useWebSocket();

  const apiMatchId = matchId || "match-1";
  const isCleanOverlayRoute = location.pathname.startsWith("/overlay/");

  const [overlayData, setOverlayData] = useState<OverlayData | null>(null);
  const [settings, setSettings] = useState<HudOverlaySettings>(
    readHudSettings(apiMatchId)
  );
  const [errorMessage, setErrorMessage] = useState("");
  const [gsiNickname, setGsiNickname] = useState<string | null>(null);
  const [gsiConnected, setGsiConnected] = useState(false);

  // Initial load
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

    return () => {
      isCancelled = true;
    };
  }, [apiMatchId]);

  // WebSocket: subscribe to match channel for real-time overlay updates
  useEffect(() => {
    const matchChannel = `match:${apiMatchId}`;
    const gsiChannel = "gsi";

    subscribe(matchChannel);
    subscribe(gsiChannel);

    // Initial GSI status check
    getGsiStatusRequest()
      .then((status: GsiStatus) => {
        setGsiConnected(status.connected);
        if (status.nickname) {
          setGsiNickname(status.nickname);
        }
      })
      .catch(() => {
        setGsiConnected(false);
      });

    const handleOverlayUpdate = async () => {
      try {
        const data = await getOverlayRequest(apiMatchId);
        const localSettings = readHudSettings(apiMatchId);
        const backendSettings = overlayConfigToSettings(
          data.overlay_config,
          localSettings
        );
        setOverlayData(data);
        setSettings(backendSettings);
        saveHudSettings(apiMatchId, backendSettings);
        setErrorMessage("");
      } catch {
        setErrorMessage("Backend недоступен. Показан демо-HUD с мок-данными.");
      }
    };

    const handleOverlayConfigUpdated = (msg: { data: unknown }) => {
      const newConfig = msg.data as OverlayConfig;
      setOverlayData((current) => {
        if (!current) return current;
        return {
          ...current,
          overlay_config: newConfig,
        };
      });
      const localSettings = readHudSettings(apiMatchId);
      setSettings(overlayConfigToSettings(newConfig, localSettings));
      saveHudSettings(apiMatchId, overlayConfigToSettings(newConfig, localSettings));
    };

    const handleMatchUpdate = (msg: { data: unknown }) => {
      const updatedMatch = msg.data as BackendMatch;
      setOverlayData((current) => {
        if (!current) return current;
        return {
          ...current,
          match: updatedMatch,
        };
      });
    };

    const handlePlayerUpdate = () => {
      handleOverlayUpdate();
    };

    const handleGsiUpdate = (msg: { data: unknown }) => {
      const payload = msg.data as { nickname: string | null; connected: boolean };
      setGsiNickname(payload.nickname);
      setGsiConnected(payload.connected);
    };

    addListener("overlay_config_updated", handleOverlayConfigUpdated);
    addListener("score_updated", handleMatchUpdate);
    addListener("timer_updated", handleMatchUpdate);
    addListener("match_updated", handleMatchUpdate);
    addListener("dota_gsi_update", handleGsiUpdate);
    addListener("player_created", handlePlayerUpdate);
    addListener("player_updated", handlePlayerUpdate);
    addListener("player_deleted", handlePlayerUpdate);

    // Fallback: periodic refresh at slower rate when WS is not connected
    const fallbackInterval = window.setInterval(handleOverlayUpdate, 5000);

    // Periodic GSI status polling
    const gsiStatusInterval = window.setInterval(() => {
      getGsiStatusRequest()
        .then((status: GsiStatus) => {
          setGsiConnected(status.connected);
          if (status.nickname && !gsiNickname) {
            setGsiNickname(status.nickname);
          }
        })
        .catch(() => {
          setGsiConnected(false);
        });
    }, 10000);

    return () => {
      unsubscribe(matchChannel);
      unsubscribe(gsiChannel);
      removeListener("overlay_config_updated", handleOverlayConfigUpdated);
      removeListener("score_updated", handleMatchUpdate);
      removeListener("timer_updated", handleMatchUpdate);
      removeListener("match_updated", handleMatchUpdate);
      removeListener("dota_gsi_update", handleGsiUpdate);
      removeListener("player_created", handlePlayerUpdate);
      removeListener("player_updated", handlePlayerUpdate);
      removeListener("player_deleted", handlePlayerUpdate);
      window.clearInterval(fallbackInterval);
      window.clearInterval(gsiStatusInterval);
    };
  }, [apiMatchId, subscribe, unsubscribe, addListener, removeListener]);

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
          <strong>{match.home_team}</strong>
        </div>

        <div className="hud-score-core">
          <span>{match.home_score}</span>
          <div>
            <strong>{formatTimer(match.timer_seconds)}</strong>
            <small>{getStatusLabel(match.status)}</small>
          </div>
          <span>{match.away_score}</span>
        </div>

        <div className="hud-team hud-team-dire">
          <strong>{match.away_team}</strong>
          <div className="hud-logo">{getInitials(match.away_team)}</div>
        </div>
      </header>

      {focusedPlayer && (
        <section className="ingame-player-panel">
          <div className="ingame-player-name">
            {gsiNickname || focusedPlayer.nickname}
            <span className={`gsi-status-dot ${gsiConnected ? "gsi-connected" : "gsi-disconnected"}`} />
          </div>
          <CameraFrame
            cameraUrl={focusedPlayer.cameraUrl}
            label={gsiNickname || focusedPlayer.nickname}
            disabled={!settings.showWebcams}
          />
        </section>
      )}

      <div className="ingame-team-emblem ingame-team-emblem-home">
        {getInitials(match.home_team)}
      </div>
      <CameraFrame
        cameraUrl={focusedPlayer?.cameraUrl}
        label={focusedPlayer?.nickname ?? "Player cam"}
        disabled={!settings.showWebcams}
      />
    </section>
  );

  const renderPlayerMode = () => {
    if (!focusedPlayer) {
      return <div className="broadcast-mode-empty">NO PLAYER DATA</div>;
    }

    return (
      <section className="player-popup-overlay">
        <article className="player-popup-card">
          <div className="player-popup-logo">{getInitials(focusedPlayer.team)}</div>

          <div className="player-popup-identity">
            <h1>{gsiNickname || focusedPlayer.nickname}</h1>
            <span>{focusedPlayer.team}</span>
            <small>{focusedPlayer.role}</small>
          </div>

          <div className="player-popup-stats">
            <div>
              <span>K / D / A</span>
              <strong>
                {focusedPlayer.kills} / {focusedPlayer.deaths} /{" "}
                {focusedPlayer.assists}
              </strong>
            </div>
            <div>
              <span>Net Worth</span>
              <strong>{formatNetWorth(focusedPlayer.netWorth)}</strong>
            </div>
            <div>
              <span>Last Hits</span>
              <strong>{focusedPlayer.lastHits}</strong>
            </div>
          </div>
        </article>
      </section>
    );
  };

  const renderTeamsMode = () => (
    <section className="intro-screen">
      <div className="intro-topline">
        <span>{getStageLabel(match)}</span>
        <strong>{getMatchFormat(match)}</strong>
      </div>

      <div className="intro-versus">
        <article className="intro-team intro-team-home">
          <div className="intro-logo">{getInitials(match.home_team)}</div>
          <small>Radiant</small>
          <h1>{match.home_team}</h1>
        </article>

        <div className="intro-vs">VS</div>

        <article className="intro-team intro-team-away">
          <div className="intro-logo">{getInitials(match.away_team)}</div>
          <small>Dire</small>
          <h1>{match.away_team}</h1>
        </article>
      </div>

      <footer className="intro-footer">
        <span>{formatMatchDate(match)}</span>
        <strong>StreamHUD Open</strong>
        <span>{formatMatchTime(match)}</span>
      </footer>
    </section>
  );

  const renderCasterMode = () => (
    <section className="caster-screen">
      <header className="studio-header">
        <div>
          <span>{getStageLabel(match)}</span>
          <strong>{match.home_team}</strong>
        </div>
        <div className="studio-score">
          {match.home_score}-{match.away_score}
        </div>
        <div>
          <span>{getStatusLabel(match.status)}</span>
          <strong>{match.away_team}</strong>
        </div>
      </header>

      <div className="caster-frame">
        <div className="caster-camera-placeholder">
          <span>CASTER DESK</span>
          <strong>Camera Feed</strong>
        </div>
      </div>

      <footer className="studio-lower">
        <span>Dota 2 Broadcast</span>
        <strong>{getMatchFormat(match)}</strong>
        <span>{formatMatchTime(match)}</span>
      </footer>
    </section>
  );

  const renderPauseMode = () => (
    <section className="waiting-screen">
      <div className="waiting-badge">{getStageLabel(match)}</div>
      <h1>Next Match</h1>
      <p>
        {match.status === "paused"
          ? "Match is paused"
          : "Next match starts soon"}
      </p>

      <div className="waiting-timer">{formatTimer(match.timer_seconds)}</div>

      <div className="waiting-matchup">
        <div>
          <span>{getInitials(match.home_team)}</span>
          <strong>{match.home_team}</strong>
        </div>
        <b>VS</b>
        <div>
          <strong>{match.away_team}</strong>
          <span>{getInitials(match.away_team)}</span>
        </div>
      </div>
    </section>
  );

  const renderOverlayMode = () => {
    if (settings.hudMode === "player") return renderPlayerMode();
    if (settings.hudMode === "teams") return renderTeamsMode();
    if (settings.hudMode === "caster") return renderCasterMode();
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
