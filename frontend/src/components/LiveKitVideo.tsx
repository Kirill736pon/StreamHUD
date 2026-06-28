import { useEffect, useRef, useState } from "react";
import {
  LiveKitRoom,
  useConnectionState,
  useTracks,
} from "@livekit/components-react";
import { Track } from "livekit-client";
import { createLivekitTokenRequest } from "../api/client";
import "./LiveKitVideo.css";

/**
 * Inline camera frame that works INSIDE an existing LiveKitRoom context.
 * Renders the video track for a specific participant identity, or the first available track.
 */
export function LiveKitCameraFrame({
  selectedIdentity,
  disabled,
  label,
}: {
  selectedIdentity?: string;
  disabled?: boolean;
  label?: string;
}) {
  const tracks = useTracks([Track.Source.Camera]);
  const connectionState = useConnectionState();
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const videoElement = videoRef.current;

    if (disabled || connectionState !== "connected") {
      if (videoElement) videoElement.srcObject = null;
      return;
    }

    const videoTracks = tracks.filter(
      (t) => t.source === Track.Source.Camera && t.publication.isSubscribed
    );

    const targetTrack = selectedIdentity
      ? videoTracks.find(
          (t) => t.participant.identity === selectedIdentity
        )
      : videoTracks[0];

    if (targetTrack && videoElement) {
      const track = targetTrack.publication.track;
      if (track && track.kind === "video") {
        track.attach(videoElement);
      }
    }

    return () => {
      if (videoElement) {
        videoElement.srcObject = null;
      }
    };
  }, [tracks, selectedIdentity, disabled, connectionState]);

  if (disabled) {
    return (
      <div className="lk-video-placeholder">
        <span>{label}</span>
        <strong>КАМЕРА СКРЫТА</strong>
      </div>
    );
  }

  const hasVideo = tracks.some(
    (t) => t.source === Track.Source.Camera && t.publication.isSubscribed
  );

  if (!hasVideo || connectionState !== "connected") {
    return (
      <div className="lk-video-placeholder">
        <span>{label}</span>
        <strong>КАМЕРА ВЫКЛЮЧЕНА</strong>
      </div>
    );
  }

  const matchingTrack = selectedIdentity
    ? tracks.find(
        (t) => t.source === Track.Source.Camera &&
               t.publication.isSubscribed &&
               t.participant.identity === selectedIdentity
      )
    : tracks.find(
        (t) => t.source === Track.Source.Camera && t.publication.isSubscribed
      );

  if (!matchingTrack) {
    return (
      <div className="lk-video-placeholder">
        <span>{label}</span>
        <strong>КАМЕРА ВЫКЛЮЧЕНА</strong>
      </div>
    );
  }

  return (
    <div className="lk-video-container">
      <video ref={videoRef} autoPlay playsInline muted className="lk-video-element" />
    </div>
  );
}

/**
 * Standalone LiveKit video component that creates its own room connection.
 * Used for simple cases where you need a single camera feed.
 */
type LiveKitVideoProps = {
  roomName: string;
  livekitUrl: string;
  selectedIdentity?: string;
  disabled?: boolean;
  label?: string;
};

function LiveKitVideoInner(props: LiveKitVideoProps) {
  return (
    <div className="lk-video-wrapper">
      <LiveKitCameraFrame
        selectedIdentity={props.selectedIdentity}
        disabled={props.disabled}
        label={props.label}
      />
    </div>
  );
}

function LiveKitVideo(props: LiveKitVideoProps) {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchToken() {
      try {
        const response = await createLivekitTokenRequest(
          props.roomName,
          `overlay_subscriber_${props.roomName}`,
          false,
          true
        );
        setToken(response.token);
        setError("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to get LiveKit token");
      }
    }

    fetchToken();
  }, [props.roomName]);

  if (error) {
    return (
      <div className="lk-video-placeholder">
        <span>{props.label}</span>
        <strong>LIVEKIT ERROR: {error}</strong>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="lk-video-placeholder">
        <span>{props.label}</span>
        <strong>CONNECTING...</strong>
      </div>
    );
  }

  return (
    <LiveKitRoom
      url={props.livekitUrl}
      token={token}
      connect={true}
      onError={(err) => setError(err.message)}
    >
      <LiveKitVideoInner {...props} />
    </LiveKitRoom>
  );
}

export default LiveKitVideo;
