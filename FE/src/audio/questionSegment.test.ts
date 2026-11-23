import {chooseQuestionSegment} from './questionSegment';
test('long previews skip their opening and retain a recognisable eighteen-second passage',()=>{
  const samples=new Float32Array(3000).fill(.2);
  const result=chooseQuestionSegment(samples,100);
  expect(result).toEqual({start:8,duration:18});
  expect(result.start+result.duration).toBeLessThanOrEqual(30);
});
test('short previews retain their available audio and skip initial silence',()=>{
  const samples=new Float32Array(1000).fill(.3);samples.fill(0,0,300);
  const result=chooseQuestionSegment(samples,100);
  expect(result.start).toBeCloseTo(2.97);
  expect(result.start+result.duration).toBeCloseTo(10);
  expect(()=>chooseQuestionSegment(new Float32Array(),100)).toThrow();
});
