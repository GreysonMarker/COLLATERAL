// Effects-only choreography. Never changes character transforms, hit timing or damage.
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
export const IMPACT_PALETTES=Object.freeze([
 [0x28dfff,0x9271ff],[0x9466ff,0x24eaff],[0xff476b,0xffbc46],
 [0x13bbff,0x56fff0],[0x6475ff,0xf88cff],[0x22edcb,0x3f87ff],
 [0xff6b27,0xffd866],[0xc45bff,0x597dff],[0xffbc32,0xff6858],
 [0x43cfff,0xa67cff],[0xff3666,0xff9142],[0x55eaff,0xff85e4]
].map(p=>Object.freeze(p)));
export function impactSequence(age,hold,laser=false){
 age=Math.max(0,age);const t=clamp(age/hold),release=ease((age-hold)/.25);
 // One eased entrance and one exit; all internal changes are spatial motion, not flashing.
 return {t,release,envelope:ease(age/.035)*(1-ease((age-hold)/.32)),
  compression:(1-ease(t/.4)),bloom:ease((t-.08)/.65),
  expansion:.04+.34*ease(t)+.38*release,
  streak:ease((t-.36)/.64)*(1-release),
  travel:laser?age*1.8:t*1.3+release*.9};
}
