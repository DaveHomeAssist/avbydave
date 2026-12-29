/* One linked fictional example show for the /av/ console (Q-022).
   Show Ops, Audio and Video share the same title, venue and date. Loading
   writes Q-018's whole-show payload into the live department keys and adopts
   that payload into Q-019's named-shows registry. */

import { parseDoc as parseAudio } from "../../av-audio/src/model";
import { parseDocument as parseVideo } from "../../av-video/src/model";
import { parseDocument as parseShowOps } from "../../show-ops/src/model";
import { adoptLiveShow, ensureNamedShows } from "./namedShows";
import {
  applyShowRestore,
  buildShowBundle,
  parseShowBundle,
  previewShowRestore,
  serializeShowBundle,
  SHOW_STORES,
  type RestorePreview,
  type ShowBundle,
  type ShowPayload,
} from "./showBundle";

export const EXAMPLE_SHOW_NAME = "Northline Recital";
export const EXAMPLE_SHOW_VENUE = "Cedar Hall";
export const EXAMPLE_SHOW_DATE = "2027-03-14";
export const EXAMPLE_SHOW_ACTION = "Load example show";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Reader = Pick<Storage, "getItem">;

const CHANNEL_FIELDS = ["channel", "source", "type", "conn", "location", "console", "stagebox", "input", "phantom", "gain", "destination", "monitor", "status", "inputStatus", "patchStatus", "lineCheckStatus", "tech", "talkback", "problem", "notes"] as const;
const SPEAKER_FIELDS = ["zone", "speaker", "type", "processor", "output", "amp", "cable", "trim", "delay", "coverage", "status", "backup", "notes"] as const;

function channel(id: string, values: Partial<Record<(typeof CHANNEL_FIELDS)[number], string>>) {
  const row: Record<string, unknown> = { id, origin: "", legacy: {} };
  for (const key of CHANNEL_FIELDS) row[key] = values[key] || "";
  return row;
}

function speaker(id: string, values: Partial<Record<(typeof SPEAKER_FIELDS)[number], string>>) {
  const row: Record<string, unknown> = { id, origin: "", legacy: {} };
  for (const key of SPEAKER_FIELDS) row[key] = values[key] || "";
  return row;
}

function route(id: string, values: Record<string, string>) {
  return {
    id,
    route: values.route || "",
    source: values.source || "",
    destination: values.destination || "",
    system: values.system || "video",
    type: values.type || "camera",
    format: values.format || "",
    connector: values.connector || "",
    processor: values.processor || "",
    input: values.input || "",
    output: values.output || "",
    converter: values.converter || "",
    converterOutput: values.converterOutput || "",
    converterConnector: values.converterConnector || "",
    converterFormat: values.converterFormat || "",
    processorOutput: values.processorOutput || "",
    processorConnector: values.processorConnector || "",
    processorFormat: values.processorFormat || "",
    destinationInput: values.destinationInput || "",
    backup: values.backup || "",
    status: values.status || "planned",
    notes: values.notes || "",
    origin: "",
  };
}

function display(id: string, values: Record<string, string>) {
  return {
    id,
    kind: "display" as const,
    routeId: values.routeId || "",
    origin: "",
    display: values.display || "",
    type: values.type || "LED",
    input: values.input || "",
    processor: values.processor || "",
    resolution: values.resolution || "",
    aspect: values.aspect || "",
    refresh: values.refresh || "",
    route: values.route || "",
    backup: values.backup || "",
    status: values.status || "planned",
    notes: values.notes || "",
    screen: "",
    surface: "",
    size: "",
    projector: "",
    lens: "",
    throwDistance: "",
    position: "",
    blend: "",
  };
}

export function exampleShowOps() {
  return {
    schema: "system-by-dave.show-ops.v1",
    show: EXAMPLE_SHOW_NAME,
    date: EXAMPLE_SHOW_DATE,
    notes: `${EXAMPLE_SHOW_VENUE} · spoken word, four-piece band, playback sting, and two camera IMAG screens.`,
    rooms: [
      { id: "example-room-floor", name: "Main floor", detail: "Stage, lectern, band riser and two IMAG screens.", status: "Needs check" },
      { id: "example-room-mix", name: "Mix position", detail: "House mix, playback laptop and record feed.", status: "Needs check" },
      { id: "example-room-camera", name: "Camera booth", detail: "Camera 1, Camera 2 and the production switcher.", status: "Needs check" },
    ],
    crew: [
      { id: "example-crew-a1", name: "Priya Shah", detail: "Lectern, band inputs, playback and room mix.", status: "Called", role: "A1", call: "09:00", release: "22:30", contact: "priya@example.com" },
      { id: "example-crew-v1", name: "Jonah Ellis", detail: "Camera 1, Camera 2, IMAG screens and playback sting.", status: "Called", role: "V1", call: "10:30", release: "22:30", contact: "jonah@example.com" },
      { id: "example-crew-sm", name: "Riley Cho", detail: "Calls, room readiness and show handoff.", status: "Called", role: "Stage manager", call: "08:30", release: "23:00", contact: "riley@example.com" },
    ],
    tasks: [
      { id: "example-task-audio", name: "Line check the lectern and band", detail: "A1 · Host mic, band inputs and playback L/R in the room mix.", status: "Open" },
      { id: "example-task-video", name: "Confirm Camera 1 and Camera 2 on both IMAG screens", detail: "V1 · Shade both cameras and check IMAG left and IMAG right.", status: "Open" },
      { id: "example-task-playback", name: "Cue the opening playback sting", detail: "A1 and V1 · Play the sting to the room mix and both IMAG screens.", status: "Open" },
    ],
    roomCheckSources: [],
    taskBoardSources: [],
    crewCallSources: [],
    schedule: {
      activeDay: "example-day-show",
      turnWindow: 30,
      days: [{
        id: "example-day-show",
        label: "Show day",
        date: EXAMPLE_SHOW_DATE,
        rooms: [
          {
            id: "example-board-floor",
            name: "Main floor",
            group: "Stage",
            note: "Lectern, band and IMAG screens",
            sessions: [
              { id: "example-ses-loadin", start: "09:00", end: "12:00", title: "Load in", cancelled: false, checked: false },
              { id: "example-ses-check", start: "13:00", end: "15:00", title: "Soundcheck and camera shade", cancelled: false, checked: false },
              { id: "example-ses-show", start: "19:00", end: "21:00", title: EXAMPLE_SHOW_NAME, cancelled: false, checked: false },
            ],
          },
          {
            id: "example-board-mix",
            name: "Mix position",
            group: "Audio",
            note: "House mix and playback",
            sessions: [
              { id: "example-ses-patch", start: "10:00", end: "12:30", title: "Audio patch", cancelled: false, checked: false },
              { id: "example-ses-line", start: "13:00", end: "15:00", title: "Line check", cancelled: false, checked: false },
            ],
          },
          {
            id: "example-board-camera",
            name: "Camera booth",
            group: "Video",
            note: "Cameras and switcher",
            sessions: [
              { id: "example-ses-video", start: "11:00", end: "13:00", title: "Camera build", cancelled: false, checked: false },
              { id: "example-ses-imag", start: "13:30", end: "15:00", title: "IMAG rehearsal", cancelled: false, checked: false },
            ],
          },
        ],
      }],
    },
  };
}

export function exampleAudio() {
  return {
    schema: "system-by-dave.av-audio.v1",
    title: EXAMPLE_SHOW_NAME,
    channels: [
      channel("example-ch-host", { channel: "1", source: "Host mic", type: "Vocal", conn: "XLR", location: "Lectern", console: "FOH", stagebox: "Stage left", input: "1", phantom: "48V", destination: "Room mix", monitor: "Host wedge", status: "patched", inputStatus: "patched", patchStatus: "patched", lineCheckStatus: "pending", tech: "Priya Shah", notes: `${EXAMPLE_SHOW_NAME} spoken word at ${EXAMPLE_SHOW_VENUE}.` }),
      channel("example-ch-kick", { channel: "2", source: "Band kick", type: "Drum", conn: "XLR", location: "Band riser", console: "FOH", stagebox: "Stage left", input: "2", destination: "Room mix", status: "patched", inputStatus: "patched", patchStatus: "patched", lineCheckStatus: "pending", tech: "Priya Shah" }),
      channel("example-ch-snare", { channel: "3", source: "Band snare", type: "Drum", conn: "XLR", location: "Band riser", console: "FOH", stagebox: "Stage left", input: "3", destination: "Room mix", status: "patched", inputStatus: "patched", patchStatus: "patched", lineCheckStatus: "pending", tech: "Priya Shah" }),
      channel("example-ch-bass", { channel: "4", source: "Band bass DI", type: "DI", conn: "XLR", location: "Band riser", console: "FOH", stagebox: "Stage left", input: "4", destination: "Room mix", status: "patched", inputStatus: "patched", patchStatus: "patched", lineCheckStatus: "pending", tech: "Priya Shah" }),
      channel("example-ch-keys-l", { channel: "5", source: "Band keys L", type: "Keys", conn: "TRS", location: "Band riser", console: "FOH", stagebox: "Stage left", input: "5", destination: "Room mix", status: "patched", inputStatus: "patched", patchStatus: "patched", lineCheckStatus: "pending", tech: "Priya Shah" }),
      channel("example-ch-keys-r", { channel: "6", source: "Band keys R", type: "Keys", conn: "TRS", location: "Band riser", console: "FOH", stagebox: "Stage left", input: "6", destination: "Room mix", status: "patched", inputStatus: "patched", patchStatus: "patched", lineCheckStatus: "pending", tech: "Priya Shah" }),
      channel("example-ch-play-l", { channel: "7", source: "Playback L", type: "Playback", conn: "XLR", location: "Mix position", console: "FOH", input: "7", destination: "Room mix", status: "patched", inputStatus: "patched", patchStatus: "patched", lineCheckStatus: "pending", tech: "Priya Shah", notes: "Opening playback sting." }),
      channel("example-ch-play-r", { channel: "8", source: "Playback R", type: "Playback", conn: "XLR", location: "Mix position", console: "FOH", input: "8", destination: "Room mix", status: "patched", inputStatus: "patched", patchStatus: "patched", lineCheckStatus: "pending", tech: "Priya Shah", notes: "Opening playback sting." }),
    ],
    speakers: [
      speaker("example-spk-l", { zone: "Main floor left", speaker: "Main left", type: "Powered", processor: "FOH DSP", output: "Out 1", coverage: "Main floor", status: "patched", notes: EXAMPLE_SHOW_VENUE }),
      speaker("example-spk-r", { zone: "Main floor right", speaker: "Main right", type: "Powered", processor: "FOH DSP", output: "Out 2", coverage: "Main floor", status: "patched", notes: EXAMPLE_SHOW_VENUE }),
    ],
    imports: [],
  };
}

export function exampleVideo() {
  return {
    schema: "system-by-dave.av-video.v1",
    id: "example-northline-video",
    title: EXAMPLE_SHOW_NAME,
    meta: { venue: EXAMPLE_SHOW_VENUE, videoLead: "Jonah Ellis", showDate: EXAMPLE_SHOW_DATE },
    routes: [
      route("example-rt-cam1", { route: "CAM 1 → IMAG left", source: "Camera 1", destination: "IMAG left", type: "camera", format: "1080p59.94", connector: "3G SDI", processor: "Production switcher", input: "Switcher input 1", output: "SDI 1", processorOutput: "AUX 1", processorConnector: "3G SDI", processorFormat: "1080p59.94", destinationInput: "SDI 1", backup: "Camera 2 wide", status: "tested", notes: "Host and lectern on Main floor." }),
      route("example-rt-cam2", { route: "CAM 2 → IMAG right", source: "Camera 2", destination: "IMAG right", type: "camera", format: "1080p59.94", connector: "3G SDI", processor: "Production switcher", input: "Switcher input 2", output: "SDI 1", processorOutput: "AUX 2", processorConnector: "3G SDI", processorFormat: "1080p59.94", destinationInput: "SDI 1", backup: "Camera 1 wide", status: "tested", notes: "Band riser coverage." }),
      route("example-rt-playback", { route: "Playback → IMAG", source: "Playback laptop", destination: "IMAG left", type: "playback", format: "1080p59.94", connector: "HDMI", converter: "HDMI to SDI", converterOutput: "SDI", converterConnector: "3G SDI", converterFormat: "1080p59.94", processor: "Production switcher", input: "Switcher input 3", output: "HDMI", processorOutput: "AUX 1", processorConnector: "3G SDI", processorFormat: "1080p59.94", destinationInput: "SDI 1", backup: "Backup laptop · input 4", status: "patched", notes: "Opening playback sting to both IMAG screens." }),
    ],
    modules: { patch: true, checks: true, backups: true, displays: true, cameras: true, playback: true },
    displays: [
      display("example-disp-left", { display: "IMAG left", routeId: "example-rt-cam1", input: "SDI 1", processor: "Production switcher", resolution: "1920x1080", aspect: "16:9", refresh: "59.94", route: "CAM 1 → IMAG left", backup: "Playback laptop", status: "tested", notes: EXAMPLE_SHOW_VENUE }),
      display("example-disp-right", { display: "IMAG right", routeId: "example-rt-cam2", input: "SDI 1", processor: "Production switcher", resolution: "1920x1080", aspect: "16:9", refresh: "59.94", route: "CAM 2 → IMAG right", backup: "Camera 1 wide", status: "tested", notes: EXAMPLE_SHOW_VENUE }),
    ],
    shots: [
      { id: "example-shot-1", origin: "", routeId: "example-rt-cam1", number: "1", cue: "Host", camera: "Camera 1", type: "Live", subject: "Host at lectern", framing: "Medium", movement: "Static", preset: "A", status: "hold", notes: "Main floor lectern." },
      { id: "example-shot-2", origin: "", routeId: "example-rt-cam2", number: "2", cue: "Band", camera: "Camera 2", type: "Live", subject: "Four-piece band", framing: "Wide", movement: "Static", preset: "B", status: "hold", notes: "Band riser." },
    ],
    cues: [
      { id: "example-cue-sting", origin: "", routeId: "example-rt-playback", cue: "1", file: "northline-sting.mov", type: "sting", duration: "00:12", aspect: "16:9", audio: "Playback L/R", destination: "IMAG left", backup: "Backup laptop", status: "pending", notes: "Opening playback sting." },
    ],
    imports: [],
    graphDevices: [],
    graphPositions: {},
  };
}

export function exampleShowPayload(): ShowPayload {
  return {
    departments: {
      "show-ops": exampleShowOps(),
      audio: exampleAudio(),
      video: exampleVideo(),
    },
    issues: null,
  };
}

export function exampleShowBundle(exportedAt = "2027-03-14T12:00:00.000Z"): ShowBundle {
  const bundle = buildShowBundle(exampleShowPayload(), exportedAt);
  bundle.showName = EXAMPLE_SHOW_NAME;
  return parseShowBundle(serializeShowBundle(bundle));
}

export function validateExampleShow() {
  const showOps = parseShowOps(exampleShowOps());
  const audio = parseAudio(exampleAudio());
  const video = parseVideo(JSON.stringify(exampleVideo()));
  return { showOps, audio, video, payload: exampleShowPayload(), bundle: exampleShowBundle() };
}

export function consoleHasSavedWork(storage: Reader): boolean {
  for (const store of SHOW_STORES) {
    try {
      if (storage.getItem(store.key) !== null) return true;
      if (store.draftKey && storage.getItem(store.draftKey) !== null) return true;
    } catch {
      return true;
    }
  }
  return false;
}

export function previewExampleShowLoad(storage: Reader): RestorePreview {
  return previewShowRestore(exampleShowBundle(), storage);
}

export function applyExampleShow(storage: Store, at?: string): void {
  ensureNamedShows(storage, at);
  applyShowRestore(exampleShowBundle(), storage);
  adoptLiveShow(storage, EXAMPLE_SHOW_NAME, at);
}
