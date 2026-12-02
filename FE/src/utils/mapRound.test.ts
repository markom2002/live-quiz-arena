import {projectPoint,unprojectPoint} from './mapRound';

test('map projection round trips',()=>{
  for(const p of [{latitude:90,longitude:-180},{latitude:-90,longitude:180},{latitude:44.8,longitude:20.4}]){
    const projected=projectPoint(p),actual=unprojectPoint(projected.x,projected.y);
    expect(actual.latitude).toBeCloseTo(p.latitude);expect(actual.longitude).toBeCloseTo(p.longitude);
  }
});
