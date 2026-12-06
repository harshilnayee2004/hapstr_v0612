import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildLocalMediaPayload,
  detectMediaType,
  uploadMessageMedia,
} from '@/lib/messageMedia';

export function useMessageMedia() {
  const [pending, setPending] = useState(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const durationRef = useRef(0);

  const clear = useCallback(() => {
    setPending((current) => {
      if (current?.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(current.previewUrl);
      }
      return null;
    });
  }, []);

  const attachFile = useCallback((file, meta = {}) => {
    if (!file) return;
    clear();
    const previewUrl = URL.createObjectURL(file);
    setPending({
      file,
      previewUrl,
      type: detectMediaType(file),
      name: file.name,
      durationSec: meta.durationSec || 0,
    });
  }, [clear]);

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks?.().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const startRecording = useCallback(async () => {
    if (isRecording || !navigator.mediaDevices?.getUserMedia) return false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };

      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      durationRef.current = 0;
      timerRef.current = window.setInterval(() => {
        durationRef.current += 1;
        setRecordingSeconds((s) => s + 1);
      }, 1000);
      return true;
    } catch {
      stopStream();
      return false;
    }
  }, [isRecording, stopStream]);

  const stopRecording = useCallback(async () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder || recorder.state === 'inactive') return;

    await new Promise((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const file = new File([blob], `voice-message-${Date.now()}.webm`, {
          type: blob.type || 'audio/webm',
        });
        attachFile(file, { durationSec: durationRef.current });
        resolve();
      };
      recorder.stop();
    });

    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
    setRecordingSeconds(0);
    stopStream();
    mediaRecorderRef.current = null;
  }, [attachFile, stopStream]);

  const upload = useCallback(async ({ preferLocal = false } = {}) => {
    if (!pending) return {};
    const durationSec = pending.durationSec || 0;
    if (preferLocal) {
      return buildLocalMediaPayload(pending.file, pending.previewUrl, durationSec);
    }
    try {
      const payload = await uploadMessageMedia(pending.file);
      if (payload.media_type === 'audio' && durationSec > 0 && !payload.media_duration_sec) {
        payload.media_duration_sec = durationSec;
      }
      return payload;
    } catch {
      return buildLocalMediaPayload(pending.file, pending.previewUrl, durationSec);
    }
  }, [pending]);

  useEffect(() => () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    stopStream();
    if (pending?.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(pending.previewUrl);
    }
  }, [pending, stopStream]);

  return {
    pending,
    isRecording,
    recordingSeconds,
    attachFile,
    clear,
    startRecording,
    stopRecording,
    upload,
    hasAttachment: Boolean(pending),
  };
}
