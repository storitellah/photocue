import type { Minutes, Place, Role, Who } from './library/types';

export interface Shot {
  text: string;
  done: boolean;
  /** Key in the photos store. */
  photo?: string;
}

export type JobStatus = 'saved' | 'active' | 'done';

/** An assignment someone kept or started. The text is copied in, so later edits to the library never change saved work. */
export interface Job {
  id: string;
  /** Library id, or 'v1' for prompts carried over from PhotoCue 1.x. */
  aid: string;
  storyId: string | null;
  title: string;
  text: string;
  tip: string;
  rule?: string;
  place: Place;
  role: Role;
  who: Who;
  minutes: Minutes;
  shots: Shot[];
  notes: string;
  status: JobStatus;
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Story {
  id: string;
  title: string;
  location: string;
  question: string;
  createdAt: string;
  updatedAt: string;
}

export interface Spot {
  label: string;
  lat: number;
  lon: number;
  /** IANA zone for a chosen city. Left out for the device's own location. */
  tz?: string;
}

export interface Prefs {
  place: Place;
  minutes: Minutes;
  who: 'any' | 'p' | 'n';
  textSize: 'normal' | 'large' | 'largest';
  theme: 'auto' | 'light' | 'dark';
  askNotes: boolean;
  spot: Spot | null;
}
