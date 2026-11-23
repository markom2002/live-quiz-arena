import {chooseCelebrationSegment,CelebrationSegment} from './celebrationSegment';

// Provider previews can open with an instrumental phrase. Prefer a later,
// sustained passage and loop that passage instead of repeating the opening.
// This is a playback heuristic; preview providers do not mark vocal passages.
export function chooseQuestionSegment(samples:Float32Array,sampleRate:number):CelebrationSegment {
  const duration=samples.length/sampleRate;
  if(!Number.isFinite(duration)||duration<=0||sampleRate<=0)throw new Error('Empty music preview');
  let onset=0;
  const step=Math.max(1,Math.floor(sampleRate*.02));
  for(let i=0;i<samples.length;i+=step){let power=0;const count=Math.min(step,samples.length-i);for(let j=i;j<i+count;j++)power+=samples[j]*samples[j];if(Math.sqrt(power/count)>.015){onset=Math.max(0,i/sampleRate-.03);break;}}
  if(duration-onset<24)return {start:onset,duration:duration-onset};
  const from=Math.max(onset,Math.min(8,duration-18));
  const part=chooseCelebrationSegment(samples.subarray(Math.floor(from*sampleRate)),sampleRate);
  return {start:from+part.start,duration:part.duration};
}
