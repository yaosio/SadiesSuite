// Derive local bounds from the shared ordinary coordinate envelope, not
// a second prototype-specific house size. Sparse flex controls occupy
// a finite unique grid with the required three-cell deformation margin.
import {MODEL_LIMITS} from './model-limits.js?v=0.17.20';
const room=2.5,localCell=Math.floor((MODEL_LIMITS.maxPosition-1.72)/room),maxRecords=4000,maxFloors=1+Math.floor((MODEL_LIMITS.maxPosition-3.6)/2);
export const DIRECT_LIMITS=Object.freeze({bound:256,room,roadHalf:.52,localCell,maxRooms:maxRecords,maxFloors,maxRecords,maxFlexNodes:(2*(localCell+3)+1)**2});
