import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  LiveKitRoom,
  VideoConference,
  type LocalParticipant,
} from "@livekit/components-react";
import "./CameraClient.css";

type ConnectionState = "disconnected" | "connecting" | "connected" | "error";

function CameraClient() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const livekitUrl = searchParams.get("url") || import.meta.env.VITE_LIVEKIT_URL || "ws://localhost:7880";

  const [connectionState, setConnectionState] = useState<ConnectionState>(
    token ? "connecting" : "disconnected"
  );
  const [errorMessage, setErrorMessage] = useState("");
  const [localParticipant, setLocalParticipant] = useState<LocalParticipant | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!token) {
      setConnectionState("disconnected");
      setErrorMessage("No token provided. Open this page via a camera link from Match Control.");
    }
  }, [token]);

  const handleConnected = (participant: LocalParticipant) => {
    setConnectionState("connected");
    setLocalParticipant(participant);
    setErrorMessage("");
  };

  const handleDisconnected = () => {
    setConnectionState("disconnected");
    setLocalParticipant(null);
  };

  const handleError = (error: Error) => {
    setConnectionState("error");
    setErrorMessage(error.message);
  };

  const handleStartCamera = async () => {
    if (!localParticipant) return;

    try {
      await localParticipant.setCameraEnabled(true);
      await localParticipant.setMicrophoneEnabled(true);
    } catch (err) {
      setErrorMessage(
        `Failed to start camera/mic: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const handleStopCamera = async () => {
    if (!localParticipant) return;

    try {
      await localParticipant.setCameraEnabled(false);
      await localParticipant.setMicrophoneEnabled(false);
    } catch (err) {
      setErrorMessage(
        `Failed to stop camera/mic: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  };

  const isCameraOn = localParticipant?.isCameraEnabled ?? false;

  if (!token) {
    return (
      <main className="camera-client-page camera-client-error">
        <h1>StreamHUD Camera Client</h1>
        <p>No connection token found.</p>
        <p>
          Open this page via the camera link provided by the match operator
          in Match Control.
        </p>
      </main>
    );
  }

  return (
    <LiveKitRoom
      url={livekitUrl}
      token={token}
      connect={true}
      onConnected={(room) => handleConnected(room.localParticipant)}
      onDisconnected={handleDisconnected}
      onError={handleError}
      data-lk-theme="default"
    >
      <main className="camera-client-page">
        <header className="camera-client-header">
          <h1>StreamHUD Camera</h1>
          <div className="camera-client-status">
            {connectionState === "connecting" && <span className="status-badge status-connecting">Connecting...</span>}
            {connectionState === "connected" && <span className="status-badge status-connected">Connected</span>}
            {connectionState === "error" && <span className="status-badge status-error">Error</span>}
          </div>
        </header>

        {errorMessage && (
          <div className="camera-client-error-msg">{errorMessage}</div>
        )}

        <section className="camera-client-preview">
          <VideoConference />
        </section>

        <footer className="camera-client-controls">
          {connectionState === "connected" && (
            <>
              <button
                className="camera-btn"
                onClick={isCameraOn ? handleStopCamera : handleStartCamera}
              >
                {isCameraOn ? "⏹ Stop Camera" : "📷 Start Camera"}
              </button>
              <span className="camera-hint">
                {isCameraOn
                  ? "Your camera is live — the overlay can see you"
                  : "Press Start to begin broadcasting"}
              </span>
            </>
          )}

          {connectionState === "connecting" && (
            <span>Connecting to LiveKit room...</span>
          )}
        </footer>
      </main>
    </LiveKitRoom>
  );
}

export default CameraClient;
