// Tunables for the Slide arena. The server owns every value here; the client
// only ever receives the world radius and renders what the server sends.

export const TICK_MS = 40; // 25 authoritative ticks per second
export const WORLD_RADIUS = 2800; // one shared circular map
export const FOOD_MAX = 900;
export const VIEW_RADIUS = 2400; // how far away other snakes are broadcast
export const FOOD_VIEW_RADIUS = 1600; // food only matters near the camera

export const START_MASS = 25;
export const BASE_SPEED = 175; // world units per second
export const BOOST_SPEED = 340;
export const BOOST_DRAIN = 10; // mass spent per second while boosting
export const BOOST_MIN_MASS = 12;
export const TURN_RATE = 3.9; // radians per second
export const BOOST_TURN_RATE = 2.9;

export const MAX_NAME = 16;
export const DEFAULT_NAME = 'Anonymous';
