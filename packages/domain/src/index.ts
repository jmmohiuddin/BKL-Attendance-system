/**
 * @bkl/domain — pure attendance rules shared by the API (authoritative) and the station
 * (provisional offline feedback only, FR-098). See README.md for the rule-by-rule map.
 */
export * from './types.ts';
export * from './time.ts';
export * from './config.ts';
export * from './capture.ts';
export * from './interpret.ts';
export * from './session.ts';
export * from './summary.ts';
export * from './corrections.ts';
export * from './replay.ts';
export * from './wire.ts';
