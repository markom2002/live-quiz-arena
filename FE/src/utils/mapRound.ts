export type GeoPoint={latitude:number;longitude:number};
export type MapTarget=GeoPoint&{label:string;country:string};
export type MapGuess=GeoPoint&{name:string;distanceKm:number;points:number};
export type MapSnapshot={target:MapTarget|null;guess:GeoPoint|null;distanceKm:number|null;guesses:MapGuess[]|null};
export const projectPoint=(p:GeoPoint)=>({x:(p.longitude+180)*1000/360,y:(90-p.latitude)*500/180});
export const unprojectPoint=(x:number,y:number):GeoPoint=>({longitude:Math.max(-180,Math.min(180,x*360/1000-180)),latitude:Math.max(-90,Math.min(90,90-y*180/500))});
