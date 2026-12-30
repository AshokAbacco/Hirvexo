import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { Badge, Button, Card, Field, useAction } from '../ui.jsx';

const LIMIT = 60;

/** Records up to 60 seconds. Browsers with speech recognition also write the transcript, which the candidate can correct. */
export default function VideoRecorder({ application, reload }) {
  const url = `/candidates/applications/${application.id}/video`;
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(LIMIT);
  const [transcript, setTranscript] = useState(application.video?.transcript ?? '');
  const [clip, setClip] = useState(null);
  const [run, busy] = useAction();
  const preview = useRef(null);
  const recorder = useRef(null);
  const hasVideo = clip || application.video;

  const stop = () => {
    const current = recorder.current;
    if (!current) return;
    recorder.current = null;
    current.speech?.stop();
    if (current.media.state !== 'inactive') current.media.stop();
    current.stream.getTracks().forEach((track) => track.stop());
  };
  useEffect(() => stop, []);
  useEffect(() => () => clip && URL.revokeObjectURL(clip.url), [clip]);
  useEffect(() => {
    if (recording && preview.current) preview.current.srcObject = recorder.current?.stream ?? null;
  }, [recording]);
  useEffect(() => {
    if (!recording) return;
    if (seconds === 0) return stop();
    const timer = setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [recording, seconds]);

  const start = () => run(async () => {
    if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('This browser cannot record video. Try the latest Chrome, Edge, Firefox or Safari.');
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 }, audio: true }).catch(() => {
      throw new Error('Allow your camera and microphone to record a video.');
    });
    const mimeType = ['video/webm', 'video/mp4'].find((type) => MediaRecorder.isTypeSupported(type));
    const media = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 1000000 });
    const chunks = [];
    media.ondataavailable = (e) => chunks.push(e.data);
    media.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      setClip({ blob, url: URL.createObjectURL(blob) });
      setRecording(false);
    };
    const Speech = window.SpeechRecognition ?? window.webkitSpeechRecognition;
    const speech = Speech && new Speech();
    if (speech) {
      speech.continuous = true;
      speech.onresult = (e) => setTranscript([...e.results].map((r) => r[0].transcript).join(' '));
      speech.onerror = () => {};
      speech.start();
    }
    recorder.current = { media, stream, speech };
    setTranscript('');
    setSeconds(LIMIT);
    media.start();
    setRecording(true);
  });
  const save = () => run(async () => {
    if (clip) await api.post(url, clip.blob, { headers: { 'Content-Type': clip.blob.type } });
    if (transcript.trim()) await api.put(url, { transcript });
  }, 'Your video is saved.', () => {
    setClip(null);
    return reload();
  });
  const remove = () => run(() => api.delete(url), 'Your video was deleted.', () => {
    setTranscript('');
    return reload();
  });

  return (
    <Card title="Video introduction (optional)" action={application.video && <Badge tone="good">Saved</Badge>}>
      <p className="mb-1 text-lg font-semibold">{application.job.videoPrompt}</p>
      <p className="mb-5 text-muted">Up to 60 seconds. The team sees it only after blind screening. Skipping it does not count against you.</p>
      {recording && <video ref={preview} autoPlay muted playsInline className="mb-4 w-full max-w-lg rounded-xl bg-plum" />}
      {!recording && clip && <video src={clip.url} controls className="mb-4 w-full max-w-lg rounded-xl bg-plum" />}
      {!recording && hasVideo && <Field label="Transcript" as="textarea" rows={4} maxLength={3000} className="mb-4 max-w-2xl" hint="Correct any mistakes, or write what you said." value={transcript} onChange={(e) => setTranscript(e.target.value)} />}
      <div className="flex flex-wrap gap-3">
        {recording ? <Button onClick={stop}>Stop, {seconds} seconds left</Button> : <Button kind={hasVideo ? 'secondary' : 'primary'} disabled={busy} onClick={start}>{hasVideo ? 'Record again' : 'Start recording'}</Button>}
        {!recording && hasVideo && <Button disabled={busy || (!clip && !transcript.trim())} onClick={save}>Save</Button>}
        {!recording && !clip && application.video && <Button kind="danger" disabled={busy} onClick={remove}>Delete video</Button>}
      </div>
    </Card>
  );
}
