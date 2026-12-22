// Free local TTS helper + own-voice override (demo/slay/voice/<scene-id>.wav|.m4a).
// Uses Windows System.Speech (zero API keys, zero paid spend) when no human clip exists.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { detectSilences, probeMedia } from './media.mjs';

const OWN_VOICE_EXTS = ['.wav', '.m4a', '.mp3', '.flac', '.aac', '.ogg'];

export function findOwnVoiceFile(voiceDir, sceneId) {
  if (!fs.existsSync(voiceDir)) return null;
  for (const ext of OWN_VOICE_EXTS) {
    const candidate = path.join(voiceDir, `${sceneId}${ext}`);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

export function synthesizeSapiWav(text, outWav, { voiceName = 'Microsoft Zira Desktop', rate = 1, timeoutMs = 45_000 } = {}) {
  const txtFile = `${outWav}.txt`;
  const ps1File = `${outWav}.ps1`;
  fs.writeFileSync(txtFile, text, 'utf8');
  const script = [
    'param([string]$TxtPath, [string]$WavPath, [string]$VoiceName, [int]$Rate)',
    '$ErrorActionPreference = "Stop"',
    'Add-Type -AssemblyName System.Speech',
    '$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer',
    'try {',
    '  $voices = $synth.GetInstalledVoices() | Where-Object { $_.Enabled }',
    '  $match = $voices | Where-Object { $_.VoiceInfo.Name -eq $VoiceName } | Select-Object -First 1',
    '  if (-not $match) { $match = $voices | Where-Object { $_.VoiceInfo.Culture.Name -like "en-*" } | Select-Object -First 1 }',
    '  if ($match) { $synth.SelectVoice($match.VoiceInfo.Name) }',
    '  $synth.Rate = $Rate',
    '  $synth.Volume = 100',
    '  $synth.SetOutputToWaveFile($WavPath)',
    '  $body = [System.IO.File]::ReadAllText($TxtPath, [System.Text.Encoding]::UTF8)',
    '  $synth.Speak($body)',
    '  $synth.SetOutputToNull()',
    '} finally {',
    '  $synth.Dispose()',
    '}',
  ].join('\r\n');
  fs.writeFileSync(ps1File, script, 'utf8');
  try {
    const res = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', ps1File, '-TxtPath', txtFile, '-WavPath', outWav, '-VoiceName', voiceName, '-Rate', String(rate)],
      { encoding: 'utf8', timeout: timeoutMs }
    );
    if (res.error) throw res.error;
    if (res.status !== 0) {
      throw new Error(`Windows SAPI TTS failed (exit ${res.status}): ${res.stderr || res.stdout}`);
    }
    if (!fs.existsSync(outWav) || fs.statSync(outWav).size < 1024) {
      throw new Error(`TTS produced empty WAV at ${outWav}`);
    }
  } finally {
    fs.rmSync(txtFile, { force: true });
    fs.rmSync(ps1File, { force: true });
  }
}

/**
 * Prepares normalized 48kHz stereo WAV audio for one scene.
 * If demo/slay/voice/<scene.id>.wav or .m4a exists, uses it and fits scene length to it.
 */
export function prepareSceneAudio(scene, { workDir, voiceDir, voiceConfig = {}, ffmpeg }) {
  fs.mkdirSync(workDir, { recursive: true });
  const ownVoiceFile = findOwnVoiceFile(voiceDir, scene.id);
  const rawAudio = ownVoiceFile ?? path.join(workDir, `${scene.id}.raw.wav`);
  const finalWav = path.join(workDir, `${scene.id}.wav`);

  if (!ownVoiceFile) {
    synthesizeSapiWav(scene.ttsText, rawAudio, {
      voiceName: voiceConfig.defaultSapiVoice ?? 'Microsoft Zira Desktop',
      rate: voiceConfig.rate ?? 1,
    });
  }

  // Trim ONLY leading and trailing silence via forward/reverse pass, normalize loudness, add 0.22s tail breath.
  const af = [
    'silenceremove=start_periods=1:start_duration=0.04:start_threshold=-40dB',
    'areverse',
    'silenceremove=start_periods=1:start_duration=0.04:start_threshold=-40dB',
    'areverse',
    'loudnorm=I=-16:TP=-1.5:LRA=11',
    'apad=pad_dur=0.22',
  ].join(',');

  const conv = spawnSync(
    ffmpeg,
    ['-y', '-i', rawAudio, '-af', af, '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', finalWav],
    { encoding: 'utf8', timeout: 45_000 }
  );
  if (conv.error) throw conv.error;
  if (conv.status !== 0) {
    throw new Error(`ffmpeg audio prep failed for ${scene.id}: ${conv.stderr}`);
  }
  if (!ownVoiceFile) fs.rmSync(rawAudio, { force: true });

  const info = probeMedia(ffmpeg, finalWav);
  const gaps = detectSilences(ffmpeg, finalWav, { noiseDb: -35, minDurSec: 1.2 });
  return {
    audioPath: finalWav,
    source: ownVoiceFile ? 'own-voice' : 'synthetic',
    ownVoiceFile,
    durationSec: info.durationSec,
    internalGaps: gaps,
  };
}
