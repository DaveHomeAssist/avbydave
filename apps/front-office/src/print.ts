import type { PrintSheet } from '../../shared/av-console/printSheet';
import type { Plan } from './model';

export function printDoc(plan: Plan): PrintSheet {
  const name = (rows: { id: string; name: string }[], id: string) => rows.find(row => row.id === id)?.name ?? '';
  return { department: 'Front Office', title: 'Jobs, clients and venues', sections: [
    { heading: 'Jobs', columns: ['Job', 'Show date', 'Client', 'Venue', 'Stage', 'Next action'], rows: plan.jobs.map(job => [job.name, job.date, name(plan.clients, job.clientId), name(plan.venues, job.venueId), job.stage, job.nextAction]) },
    { heading: 'Job updates', columns: ['Job', 'Date', 'Update'], rows: plan.jobs.flatMap(job => job.updates.map(update => [job.name, update.date, update.body])) },
    { heading: 'Clients', columns: ['Client', 'Contact', 'Notes'], rows: plan.clients.map(client => [client.name, client.contact, client.notes]) },
    { heading: 'Venues', columns: ['Venue', 'Location', 'Notes'], rows: plan.venues.map(venue => [venue.name, venue.location, venue.notes]) },
  ] };
}
