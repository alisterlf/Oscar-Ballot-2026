/**
 * For every function. One instance answers up to 80 requests at once, which is plenty here, and
 * keeps a mistake or an attack from spending much. Nothing runs, or costs, while nobody calls.
 * Counting the points holds every Ballot in memory at once.
 */
export const DEFAULTS = { region: 'southamerica-east1', maxInstances: 1, memory: '512MiB' } as const;
