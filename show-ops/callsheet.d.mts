import type { Document, RecordRow } from "./model.mjs";
export function isTime(value: unknown): boolean;
export function parseTime(value: string): string;
export function callRows(doc: Document): RecordRow[];
export function calendarFile(doc: Document, options?: { id?: string; place?: string; now?: Date }): string;
