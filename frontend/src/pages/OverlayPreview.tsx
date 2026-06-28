import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  getOverlayRequest,
  getGsiStateRequest,
  getGsiStatusRequest,
  type BackendMatch,
  type BackendPlayerStats,
  type GsiHero,
  type GsiSpectatorHeroTeams,
  type GsiSpectatorPlayerTeams,
  type GsiPlayer,
  type GsiObservedPlayer,
  type GsiState,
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
  casterCameraUrl: string;
  waitingStageLabel: string;
  waitingTimerSeconds: number | null;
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

type GsiUpdatePayload = {
  nickname: string | null;
  connected: boolean;
  observed_player?: GsiObservedPlayer;
  state?: GsiState;
};

const DEFAULT_SETTINGS: HudOverlaySettings = {
  homeCameraUrl: "",
  awayCameraUrl: "",
  playerCameraUrls: {},
  casterCameraUrl: "",
  waitingStageLabel: "",
  waitingTimerSeconds: null,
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
    casterCameraUrl: config.caster_camera_url ?? fallback.casterCameraUrl,
    waitingStageLabel: config.waiting_stage_label ?? fallback.waitingStageLabel,
    waitingTimerSeconds:
      config.waiting_timer_seconds ?? fallback.waitingTimerSeconds,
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

function normalizeGsiHeroName(heroName?: string) {
  if (!heroName) return "Неизвестно";

  return heroName
    .replace(/^npc_dota_hero_/, "")
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function normalizeHeroToken(value?: string | number | null) {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/^npc_dota_hero_/, "")
    .replace(/_/g, " ");
}

function normalizeGsiTeam(value?: string | null) {
  const token = normalizeToken(value);

  if (token.includes("radiant") || token === "home" || token === "2") {
    return "radiant";
  }
  if (token.includes("dire") || token === "away" || token === "3") {
    return "dire";
  }

  return token;
}

function parseGsiPlayerSlotKey(slotKey: string) {
  const match = slotKey.match(/\d+/);
  return match ? Number(match[0]) : null;
}

function isSpectatorHeroStructure(hero?: GsiHero | GsiSpectatorHeroTeams): boolean {
  if (!hero || typeof hero !== "object") return false;
  return "team2" in hero || "team3" in hero;
}

function findSelectedSpectatorPlayer(state?: GsiState | null): GsiPlayer | null {
  if (!state) return null;

  const hero = state.hero;
  if (!isSpectatorHeroStructure(hero)) return null;

  const teams = ["team2", "team3"] as const;
  const playerNode = state.player ?? {};

  for (const team of teams) {
    const teamHeroes = (hero as GsiSpectatorHeroTeams)[team];
    if (!teamHeroes || typeof teamHeroes !== "object") continue;

    for (const [slotKey, slotHero] of Object.entries(teamHeroes)) {
      if (!slotHero || typeof slotHero !== "object") continue;

      if (slotHero.selected_unit === true) {
        // Grab player info at the same team/slot coordinates.
        const teamPlayers = (playerNode as GsiSpectatorPlayerTeams)[team];
        const slotPlayer =
          teamPlayers && typeof teamPlayers === "object"
            ? (teamPlayers[slotKey] ?? {})
            : {};

        const teamLabel = normalizeGsiTeam(team);
        const slotNumber = parseGsiPlayerSlotKey(slotKey);

        return {
          name: slotPlayer.name ?? undefined,
          steamid: slotPlayer.steamid ?? undefined,
          accountid: slotPlayer.accountid ?? undefined,
          team: teamLabel,
          team_name: teamLabel,
          player_slot: slotNumber ?? undefined,
          slot: slotNumber ?? undefined,
          hero_id: slotHero.id ?? undefined,
          hero_name: slotHero.name ?? undefined,
          kills: slotPlayer.kills ?? undefined,
          deaths: slotPlayer.deaths ?? undefined,
          assists: slotPlayer.assists ?? undefined,
          net_worth: slotPlayer.net_worth ?? slotPlayer.gold ?? undefined,
          last_hits: slotPlayer.last_hits ?? undefined,
        };
      }
    }
  }

  return null;
}

function getObservedGsiPlayer(state?: GsiState | null) {
  // Spectator mode: find the selected_unit player in team-based structure.
  const selected = findSelectedSpectatorPlayer(state);
  if (selected) return selected;

  // Player mode or fallback: flat allplayers structure.
  const players = Object.entries(state?.allplayers ?? {});
  const flatHero = isSpectatorHeroStructure(state?.hero) ? undefined : state?.hero as GsiHero | undefined;
  const currentHeroName = normalizeHeroToken(flatHero?.name);
  const currentHeroId = flatHero?.id;
  const flatPlayer = state?.player as GsiPlayer | undefined;
  const currentSlot = flatPlayer?.player_slot ?? flatPlayer?.slot ?? null;

  if (players.length === 0) {
    return flatPlayer ?? null;
  }

  const byHero = players.find(([, player]) => {
    const playerHeroName = normalizeHeroToken(player.hero_name);
    const heroMatches =
      Boolean(currentHeroName && playerHeroName === currentHeroName) ||
      Boolean(currentHeroId && player.hero_id === currentHeroId);

    return heroMatches;
  });

  if (byHero) return byHero[1];

  const bySlot = players.find(([slotKey, player]) => {
    const slot = player.player_slot ?? player.slot;
    const slotKeyNumber = parseGsiPlayerSlotKey(slotKey);
    return (
      slot === currentSlot ||
      slotKeyNumber === currentSlot ||
      normalizeToken(slotKey) === normalizeToken(currentSlot)
    );
  });

  if (bySlot) return bySlot[1];

  return flatPlayer ?? null;
}

function getGsiNicknameFromState(state?: GsiState | null) {
  return getObservedGsiPlayer(state)?.name || null;
}

function getGsiTeamLabel(state?: GsiState | null) {
  const observedPlayer = getObservedGsiPlayer(state);
  const team = normalizeGsiTeam(observedPlayer?.team || observedPlayer?.team_name);

  if (team === "radiant") return "Radiant";
  if (team === "dire") return "Dire";

  return "Observed player";
}

function normalizeToken(value?: string | number | null) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function getGsiObservedSlot(state?: GsiState | null) {
  const observedPlayer = getObservedGsiPlayer(state);
  return observedPlayer?.player_slot ?? observedPlayer?.slot ?? null;
}

function matchesObservedPlayer(
  player: BackendPlayerStats,
  state?: GsiState | null
) {
  const gsiPlayer = getObservedGsiPlayer(state);
  const gsiHero = state?.hero;

  if (!gsiPlayer && !gsiHero) {
    return false;
  }

  const playerName = normalizeToken(player.player_name);
  const gsiName = normalizeToken(gsiPlayer?.name);
  const gsiSteamId = normalizeToken(gsiPlayer?.steamid);
  const gsiAccountId = normalizeToken(gsiPlayer?.accountid);
  const playerHero = normalizeHeroToken(player.hero_name);
  const gsiHeroName = normalizeHeroToken((gsiHero as GsiHero | undefined)?.name || gsiPlayer?.hero_name);
  const playerTeam = normalizeGsiTeam(player.team);
  const gsiTeam = normalizeGsiTeam(gsiPlayer?.team || gsiPlayer?.team_name);
  const gsiSlot = getGsiObservedSlot(state);

  if (playerHero && gsiHeroName && playerHero === gsiHeroName) {
    return !gsiTeam || !playerTeam || playerTeam === gsiTeam;
  }

  if (gsiSteamId && playerName === gsiSteamId) return true;
  if (gsiAccountId && playerName === gsiAccountId) return true;
  if (gsiName && playerName === gsiName) return true;
  if (gsiSlot !== null && player.player_slot === gsiSlot) return true;

  return false;
}

function findObservedBackendPlayer(
  players: BackendPlayerStats[],
  state?: GsiState | null
) {
  return players.find((player) => matchesObservedPlayer(player, state)) ?? null;
}

function applyGsiMapToMatch(match: BackendMatch, state?: GsiState | null) {
  if (!state?.map) return match;

  return {
    ...match,
    home_score: state.map.radiant_score ?? match.home_score,
    away_score: state.map.dire_score ?? match.away_score,
    timer_seconds: Math.max(0, state.map.clock_time ?? match.timer_seconds),
    status:
      state.map.game_state === "DOTA_GAMERULES_STATE_GAME_IN_PROGRESS"
        ? "live"
        : match.status,
  };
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
    (player) =>
      player.team === "home" ||
      player.team === "radiant" ||
      player.team === match.home_team
  );
  const awayStats = stats.filter(
    (player) =>
      player.team === "away" ||
      player.team === "dire" ||
      player.team === match.away_team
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

function PreloadedCameraPool({
  urls,
  activeUrl,
  disabled,
  placeholderTitle = "Player cam",
  emptyLabel = "КАМЕРА ВЫКЛЮЧЕНА",
  hiddenLabel = "КАМЕРА СКРЫТА",
}: {
  urls: string[];
  activeUrl?: string;
  disabled?: boolean;
  placeholderTitle?: string;
  emptyLabel?: string;
  hiddenLabel?: string;
}) {
  if (disabled) {
    return (
      <div className="hud-camera-placeholder">
        <span>{placeholderTitle}</span>
        <strong>{hiddenLabel}</strong>
      </div>
    );
  }

  if (urls.length === 0) {
    return (
      <div className="hud-camera-placeholder">
        <span>{placeholderTitle}</span>
        <strong>{emptyLabel}</strong>
      </div>
    );
  }

  // Include activeUrl even if it's not in the preloaded list (fallback for new URLs)
  const allUrls = activeUrl && !urls.includes(activeUrl)
    ? [...urls, activeUrl]
    : urls;

  return (
    <div className="hud-camera-pool">
      {allUrls.map((url) => {
        const isActive = url === activeUrl;
        const isVideoFile = /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);

        return (
          <div
            key={url}
            className={`hud-camera-pool-layer ${isActive ? "hud-camera-pool-layer--active" : "hud-camera-pool-layer--hidden"}`}
          >
            {isVideoFile ? (
              <video
                className="hud-camera"
                src={url}
                autoPlay
                muted
                loop
                playsInline
              />
            ) : (
              <iframe
                className="hud-camera"
                src={url}
                title={`Камера ${url}`}
                allow="camera; microphone; autoplay; fullscreen"
              />
            )}
          </div>
        );
      })}
    </div>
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
  const [gsiState, setGsiState] = useState<GsiState | null>(null);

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

    const applyGsiUpdate = (payload: GsiUpdatePayload) => {
      const nextState = payload.state ?? null;
      const nextNickname =
        payload.nickname ||
        payload.observed_player?.nickname ||
        getGsiNicknameFromState(nextState);

      setGsiConnected(payload.connected);
      setGsiNickname(nextNickname);

      console.info("[StreamHUD GSI][Overlay] payload received", {
        connected: payload.connected,
        nickname: nextNickname,
        observedPlayer: payload.observed_player,
        topLevelPlayer: nextState?.player,
        topLevelHero: nextState?.hero,
        allplayersCount: Object.keys(nextState?.allplayers ?? {}).length,
      });

      if (nextState) {
        setGsiState(nextState);
        setOverlayData((current) => {
          if (!current) return current;

          return {
            ...current,
            match: applyGsiMapToMatch(current.match, nextState),
          };
        });
      }
    };

    // Initial GSI state check for OBS pages opened after Dota is already running.
    Promise.all([getGsiStatusRequest(), getGsiStateRequest()])
      .then(([status, state]: [GsiStatus, GsiState]) => {
        applyGsiUpdate({
          connected: status.connected,
          nickname: status.nickname,
          observed_player: status.observed_player,
          state,
        });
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
      applyGsiUpdate(msg.data as GsiUpdatePayload);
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

    // OBS browser sources can miss WebSocket updates after reload/cache restore,
    // so keep GSI polling fast enough for observer camera switches.
    const gsiStatusInterval = window.setInterval(() => {
      Promise.all([getGsiStatusRequest(), getGsiStateRequest()])
        .then(([status, state]: [GsiStatus, GsiState]) => {
          applyGsiUpdate({
            connected: status.connected,
            nickname: status.nickname,
            observed_player: status.observed_player,
            state,
          });
        })
        .catch(() => {
          setGsiConnected(false);
        });
    }, 1000);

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

  const match = applyGsiMapToMatch(overlayData?.match ?? FALLBACK_MATCH, gsiState);

  const { radiantPlayers, direPlayers } = useMemo(() => {
    return createHudPlayers(overlayData, match, settings);
  }, [overlayData, match, settings]);

  const observedBackendPlayer = useMemo(() => {
    return findObservedBackendPlayer(overlayData?.player_stats ?? [], gsiState);
  }, [gsiState, overlayData]);

  const allPlayers = useMemo(
    () => [...radiantPlayers, ...direPlayers],
    [radiantPlayers, direPlayers]
  );
  const observedHudPlayer = observedBackendPlayer
    ? mapStatsToHudPlayer(
        observedBackendPlayer,
        getGsiTeamLabel(gsiState),
        settings.playerCameraUrls[observedBackendPlayer.id]
      )
    : null;
  const focusedPlayer =
    allPlayers.find((player) => player.id === settings.selectedPlayerId) ??
    radiantPlayers[0] ??
    direPlayers[0];

  const gsiPlayer: HudPlayer | null = useMemo(() => {
    const nickname = gsiNickname || getGsiNicknameFromState(gsiState);
    const observedPlayer = getObservedGsiPlayer(gsiState);
    const observedTeam = normalizeGsiTeam(
      observedPlayer?.team || observedPlayer?.team_name || (gsiState?.player as GsiPlayer | undefined)?.team
    );

    if (!nickname && !gsiState?.hero) {
      return null;
    }

    return {
      id: "gsi-observed-player",
      nickname: nickname || "Observed player",
      realName: nickname || "Observed player",
      team: getGsiTeamLabel(gsiState),
      role: "Observed",
      hero_name: normalizeGsiHeroName(
        observedPlayer?.hero_name || (gsiState?.hero as GsiHero | undefined)?.name
      ),
      kills: observedPlayer?.kills ?? 0,
      deaths: observedPlayer?.deaths ?? 0,
      assists: observedPlayer?.assists ?? 0,
      netWorth: observedPlayer?.net_worth ?? observedPlayer?.gold ?? 0,
      lastHits: observedPlayer?.last_hits ?? 0,
      cameraUrl:
        observedTeam === "radiant"
          ? settings.homeCameraUrl || undefined
          : observedTeam === "dire"
            ? settings.awayCameraUrl || undefined
            : undefined,
    };
  }, [gsiNickname, gsiState, settings]);

  const activePlayer = observedHudPlayer ?? gsiPlayer ?? focusedPlayer;
  const activeNickname =
    activePlayer?.nickname ||
    gsiNickname ||
    getGsiNicknameFromState(gsiState) ||
    "Player cam";
  const activeCameraUrl =
    observedHudPlayer?.cameraUrl ||
    gsiPlayer?.cameraUrl ||
    (gsiPlayer
      ? undefined
      : focusedPlayer?.cameraUrl ||
        settings.playerCameraUrls[settings.selectedPlayerId]) ||
    undefined;

  const allCameraUrls = useMemo(() => {
    const urls = new Set<string>();
    for (const p of allPlayers) {
      if (p.cameraUrl) urls.add(p.cameraUrl);
    }
    if (gsiPlayer?.cameraUrl) urls.add(gsiPlayer.cameraUrl);
    if (settings.homeCameraUrl) urls.add(settings.homeCameraUrl);
    if (settings.awayCameraUrl) urls.add(settings.awayCameraUrl);
    for (const url of Object.values(settings.playerCameraUrls)) {
      if (url) urls.add(url);
    }
    return [...urls];
  }, [allPlayers, gsiPlayer, settings]);

  const renderFullHud = () => (
    <section className="ingame-player-panel">
      <div className="ingame-player-name">
        <span>{activeNickname}</span>
        <i className={`gsi-status-dot ${gsiConnected ? "gsi-connected" : "gsi-disconnected"}`} />
      </div>
      <PreloadedCameraPool
        urls={allCameraUrls}
        activeUrl={activeCameraUrl}
        disabled={!settings.showWebcams}
      />
    </section>
  );

  const renderPlayerMode = () => {
    const player = activePlayer;

    if (!player) {
      return <div className="broadcast-mode-empty">NO PLAYER DATA</div>;
    }

    return (
      <section className="player-popup-overlay">
        <article className="player-popup-card">
          <div className="player-popup-logo">{getInitials(player.team)}</div>

          <div className="player-popup-identity">
            <h1>{activeNickname}</h1>
            <span>{player.team}</span>
            <small>{player.hero_name || player.role}</small>
          </div>

          <div className="player-popup-stats">
            <div>
              <span>K / D / A</span>
              <strong>
                {player.kills} / {player.deaths} / {player.assists}
              </strong>
            </div>
            <div>
              <span>Net Worth</span>
              <strong>{formatNetWorth(player.netWorth)}</strong>
            </div>
            <div>
              <span>Last Hits</span>
              <strong>{player.lastHits}</strong>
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

  const renderCasterMode = () => {
    const casterCameraUrl = settings.casterCameraUrl.trim();

    return (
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
          <PreloadedCameraPool
            urls={casterCameraUrl ? [casterCameraUrl] : []}
            activeUrl={casterCameraUrl || undefined}
            disabled={!settings.showWebcams}
            placeholderTitle="Caster desk"
            emptyLabel="Camera Feed"
          />
        </div>

        <footer className="studio-lower">
          <span>Dota 2 Broadcast</span>
          <strong>{getMatchFormat(match)}</strong>
          <span>{formatMatchTime(match)}</span>
        </footer>
      </section>
    );
  };

  const renderPauseMode = () => {
    const waitingStageLabel =
      settings.waitingStageLabel.trim() || getStageLabel(match);
    const waitingTimerSeconds =
      settings.waitingTimerSeconds ?? match.timer_seconds;

    return (
      <section className="waiting-screen">
        <div className="waiting-badge">{waitingStageLabel}</div>
        <h1>Next Match</h1>
        <p>
          {match.status === "paused"
            ? "Match is paused"
            : "Next match starts soon"}
        </p>

        <div className="waiting-timer">{formatTimer(waitingTimerSeconds)}</div>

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
  };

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
