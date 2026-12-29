/** tunesmith: a music and sound engine for AI agents. */
export const VERSION: string;
export const SR: 48000;
/** Version of the .tune language this engine reads. */
export const LANGUAGE: number;
export const SPEC: string;
export class TuneError extends Error { line: number; fix?: string; }
export interface Voice { kind: string; gain: number; pan: number; reverb: number; delay: number; duck: number; file?: string; about?: string; [setting: string]: unknown; }
export const VOICES: Record<string, Voice>;
export const DRUMS: Set<string>;
export const SFX: Record<string, { d: number; about: string }>;
export const MOODS: Record<string, unknown>;
export const FILES: Record<string, [sha256: string, bytes: number]>;
export interface Song { title: string; bpm: number; beats: number; loudness: number; length: number | null; play: string[]; cues: { t: number; name: string }[]; [key: string]: unknown; }
export interface Note { t: number; dur: number; midi: number; vel: number; out?: boolean; src?: [line: number, column: number, length: number]; by?: [number, number, number]; }
export interface Schedule { tracks: Record<string, Note[]>; marks: { name: string; t: number; dur: number }[]; end: number; warnings: string[]; }
export interface Report { title: string; seconds: number; bpm: number; key: string; loudness_lufs: number; peak_db: number; balance_percent: { low: number; mid: number; high: number }; sections: string[]; tracks: Record<string, { notes: number; level_db: number; range?: string }>; check: string[]; }
export interface Rendered { L: Float32Array; R: Float32Array; dur: number; song: Song; sch: Schedule; stems: Record<string, [Float32Array, Float32Array]>; report: Report; }
export function noteToMidi(name: string): number | null;
export function parseChord(name: string): { root: number; bass: number; iv: number[] } | null;
export function parse(text: string): Song;
export function schedule(song: Song): Schedule;
/** Songs with recorded instruments need `await prepare(text)` first. */
export function render(text: string | Song, options?: { stems?: boolean }): Rendered;
/** Fetches, checks and loads the recorded instruments a song uses. */
export function prepare(text: string | Song, say?: (message: string) => void): Promise<void>;
export function needs(text: string | Song): string[];
export function addInstrument(name: string, bytes: Uint8Array): void;
export function lufs(L: Float32Array, R: Float32Array): number;
export function wav(L: Float32Array, R: Float32Array): Uint8Array;
export function midi(song: Song, schedule: Schedule): Uint8Array;
export function formatReport(report: Report): string;
export function painter(out: Rendered, width: number, height: number): (seconds: number) => Uint8Array;
export interface ScoreEvent { t: number; name: string; }
export function compose(options: { seconds: number; cuts?: (number | { t: number; w: number })[]; mood?: string; title?: string; synth?: boolean; events?: ScoreEvent[] }): string;
/** Node only. */
export function watch(file: string): Promise<{ seconds: number; cuts: { t: number; w: number }[]; sound: boolean; voice: number | null }>;
/** Node only. Pass null as file, with seconds and an audio `out`, to get the soundtrack alone. */
export function score(file: string | null, options?: { out?: string; mood?: string; cuts?: number[]; tune?: string; force?: boolean; synth?: boolean; seconds?: number; events?: ScoreEvent[]; stems?: string }): Promise<{ target: string; notes: string; text: string; report: Report; cuts: number[]; seconds: number; sound: boolean; note?: string }>;
/** Node only. */
export function playLink(text: string): Promise<string | null>;
