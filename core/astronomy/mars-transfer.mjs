import {setImmediate} from 'node:timers/promises';
import {loadMarsEphemeris,DAY_SECONDS,AU_KM} from './mars-ephemeris.mjs';
import {solveLambert,norm,dot,cross,subtract} from './lambert.mjs';

export function hohmannReference(mu){
 const r1=AU_KM,r2=1.524*AU_KM,a=(r1+r2)/2,seconds=Math.PI*Math.sqrt(a**3/mu);
 return {days:seconds/DAY_SECONDS,phaseAngleDeg:180-360*seconds/(2*Math.PI*Math.sqrt(r2**3/mu)),description:'Circular coplanar 1 AU → 1.524 AU comparison, not the dated trajectory.'};
}
function derivative(s,mu){const r=Math.hypot(s[0],s[1],s[2]),k=-mu/r**3;return [s[3],s[4],s[5],s[0]*k,s[1]*k,s[2]*k];}
export function propagateCoast(r,v,seconds,mu,steps=1440){
 if(![r,v].every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite))||!Number.isFinite(seconds)||seconds<=0||!Number.isFinite(mu)||mu<=0||!Number.isInteger(steps)||steps<240||steps>10000)throw Error('Invalid bounded coast integration.');
 let state=[...r,...v],minimumRadius=norm(r),energyError=0,momentumError=0;const initialEnergy=dot(v,v)/2-mu/norm(r),initialH=norm(cross(r,v)),dt=seconds/steps,path=[{seconds:0,r:[...r],v:[...v]}],stride=Math.max(1,Math.floor(steps/240));
 if(norm(r)<695700||!initialH||!Number.isFinite(initialEnergy))throw Error('Invalid initial coast orbit.');
 for(let i=0;i<steps;i++){
  const a=derivative(state,mu),b=derivative(state.map((n,k)=>n+dt*a[k]/2),mu),c=derivative(state.map((n,k)=>n+dt*b[k]/2),mu),d=derivative(state.map((n,k)=>n+dt*c[k]),mu);
  state=state.map((n,k)=>n+dt*(a[k]+2*b[k]+2*c[k]+d[k])/6);const position=state.slice(0,3),velocity=state.slice(3),radius=norm(position);
  if(!state.every(Number.isFinite)||radius<695700)throw Error('Coast integration intersects the Sun or diverges.');
  minimumRadius=Math.min(minimumRadius,radius);energyError=Math.max(energyError,Math.abs((dot(velocity,velocity)/2-mu/radius-initialEnergy)/Math.max(1,Math.abs(initialEnergy))));momentumError=Math.max(momentumError,Math.abs(norm(cross(position,velocity))/initialH-1));
  if((i+1)%stride===0||i===steps-1)path.push({seconds:(i+1)*dt,r:position,v:velocity});
 }
 return {r:state.slice(0,3),v:state.slice(3),path,minimumRadiusKm:minimumRadius,relativeEnergyError:energyError,relativeAngularMomentumError:momentumError,steps};
}
export function validateMarsTransfer(candidate,ephemeris=loadMarsEphemeris()){
 const {state,manifest}=ephemeris,earth=state('earth',candidate.departureJd),mars=state('mars',candidate.arrivalJd),mu=manifest.solarMuKm3S2,seconds=(candidate.arrivalJd-candidate.departureJd)*DAY_SECONDS;
 const coarse=propagateCoast(earth.r,candidate.departureVelocity,seconds,mu,720),fine=propagateCoast(earth.r,candidate.departureVelocity,seconds,mu,1440),miss=norm(subtract(fine.r,mars.r)),convergence=norm(subtract(fine.r,coarse.r)),velocityError=norm(subtract(fine.v,candidate.arrivalVelocity));
 const departureExcess=norm(subtract(candidate.departureVelocity,earth.v)),arrivalExcess=norm(subtract(candidate.arrivalVelocity,mars.v));
 const valid=miss<10&&convergence<1&&velocityError<.001
  &&fine.relativeEnergyError<1e-8&&fine.relativeAngularMomentumError<1e-8
  &&candidate.prograde===true&&cross(earth.r,candidate.departureVelocity)[2]>0
  &&Math.abs(candidate.scoreKmS-departureExcess-arrivalExcess)<1e-9
  &&Math.abs(candidate.c3Km2S2-departureExcess**2)<1e-8
  &&Math.abs(candidate.departureExcessKmS-departureExcess)<1e-9
  &&Math.abs(candidate.arrivalExcessKmS-arrivalExcess)<1e-9;
 if(!valid)throw Error('Independent Mars trajectory validation failed; no route is eligible for display.');
 return {validated:true,endpointMissKm:miss,stepHalvingDifferenceKm:convergence,arrivalVelocityResidualKmS:velocityError,relativeEnergyError:fine.relativeEnergyError,relativeAngularMomentumError:fine.relativeAngularMomentumError,integrationSteps:fine.steps,path:fine.path};
}
export async function searchMarsTransfer(anchorUtc,{signal,ephemeris=loadMarsEphemeris(),onProgress=()=>{}}={}){
 const started=performance.now(),{manifest,state,utcToTdb,tdbToUtc}=ephemeris,startJd=utcToTdb(anchorUtc),lastDate=new Date(anchorUtc);lastDate.setUTCFullYear(lastDate.getUTCFullYear()+3);
 if(lastDate.getTime()/86400000+2440587.5+331>manifest.endJd)throw Error('The complete three-year search and arrival dates must fit the bundled 2026–2035 data. No extrapolation or download is performed.');
 const lastJd=utcToTdb(lastDate.toISOString());if(lastJd+330>manifest.endJd)throw Error('The complete three-year search and arrival dates must fit the bundled 2026–2035 data. No extrapolation or download is performed.');
 const first=manifest.startJd+Math.ceil(startJd-manifest.startJd),last=manifest.startJd+Math.floor(lastJd-manifest.startJd),results=[],seen=new Set(),counts={attempted:0,solved:0,rejected:0,retrograde:0,coarse:0,refined:0};
 function consider(departureJd,days,phase){
  if(departureJd<first||departureJd>last||days<150||days>330)return;
  for(const longWay of [false,true]){
   const key=departureJd+':'+days+':'+longWay;if(seen.has(key))continue;seen.add(key);counts.attempted++;counts[phase]++;
   const earth=state('earth',departureJd),mars=state('mars',departureJd+days);let answer;
   try{answer=solveLambert(earth.r,mars.r,days*DAY_SECONDS,manifest.solarMuKm3S2,{longWay});}catch{counts.rejected++;continue;}
   if(!answer.prograde){counts.retrograde++;continue;}if(answer.perihelionKm<695700){counts.rejected++;continue;}
   const departureExcessKmS=norm(subtract(answer.departureVelocity,earth.v)),arrivalExcessKmS=norm(subtract(answer.arrivalVelocity,mars.v));counts.solved++;
   results.push({...answer,departureJd,arrivalJd:departureJd+days,days,departureExcessKmS,arrivalExcessKmS,scoreKmS:departureExcessKmS+arrivalExcessKmS,c3Km2S2:departureExcessKmS**2});
  }
 }
 const sort=(a,b)=>a.scoreKmS-b.scoreKmS||a.departureJd-b.departureJd||a.days-b.days;
 for(let departure=first;departure<=last;departure+=5){
  signal?.throwIfAborted();for(let days=150;days<=330;days+=5)consider(departure,days,'coarse');onProgress({...counts});await setImmediate();
  if(performance.now()-started>15000)throw Error('Local Mars search exceeded its 15-second calculation budget.');
 }
 if((last-first)%5)for(let days=150;days<=330;days+=5)consider(last,days,'coarse');
 const seeds=[];for(const candidate of [...results].sort(sort)){if(seeds.every(s=>Math.abs(s.departureJd-candidate.departureJd)>30))seeds.push(candidate);if(seeds.length===3)break;}
 for(const seed of seeds)for(let departure=seed.departureJd-5;departure<=seed.departureJd+5;departure++){
  signal?.throwIfAborted();for(let days=seed.days-5;days<=seed.days+5;days++)consider(departure,days,'refined');await setImmediate();
 }
 signal?.throwIfAborted();if(performance.now()-started>15000)throw Error('Local Mars search exceeded its 15-second calculation budget.');const best=results.sort(sort)[0];if(!best)throw Error('No valid route was found within the supported search domain.');
 const validation=validateMarsTransfer(best,ephemeris),sample=p=>{
  const jd=best.departureJd+p.seconds/DAY_SECONDS,earth=state('earth',jd),mars=state('mars',jd);
  return {jd,spacecraftKm:p.r,spacecraftVelocityKmS:p.v,earthKm:earth.r,earthVelocityKmS:earth.v,marsKm:mars.r,marsVelocityKmS:mars.v};
 };
 const orbitEpochs={},contextOrbits={};for(const [name,period,points]of [['earth',365.25,121],['mars',686.98,181]]){
  const start=Math.max(manifest.startJd,Math.min(best.departureJd,manifest.endJd-period));orbitEpochs[name]={firstUtc:tdbToUtc(start),lastUtc:tdbToUtc(start+period)};contextOrbits[name]=Array.from({length:points},(_,i)=>state(name,start+period*i/(points-1)).r);
 }
 signal?.throwIfAborted();
 return {
  kind:'mars-transfer-foundation',title:'Next Stop: Mars',anchorUtc,
  departureUtc:tdbToUtc(best.departureJd),arrivalUtc:tdbToUtc(best.arrivalJd),days:best.days,
  departureExcessKmS:best.departureExcessKmS,arrivalExcessKmS:best.arrivalExcessKmS,
  c3Km2S2:best.c3Km2S2,scoreKmS:best.scoreKmS,branch:best.longWay?'long-way prograde':'short-way prograde',
  selection:'Lowest combined departure + arrival excess speed among sampled, direct prograde zero-revolution routes; selected route independently propagated.',
  bounds:{firstDepartureUtc:tdbToUtc(first),lastDepartureUtc:tdbToUtc(last),minimumDays:150,maximumDays:330,coarseStepDays:5,refinementStepDays:1,refinedBasins:seeds.length},
  boundaryWinner:best.departureJd===first||best.departureJd===last||[150,330].includes(best.days),
  counts,validation:{...validation,path:undefined},path:validation.path.map(sample),contextOrbits,orbitEpochs,
  reference:hohmannReference(manifest.solarMuKm3S2),
  ephemeris:{source:manifest.source,frame:manifest.frame,timeScale:manifest.timeScale,hashes:Object.fromEntries(Object.entries(manifest.bodies).map(([name,b])=>[name,b.sha256]))},
  elapsedMs:performance.now()-started,
  notice:'Educational Sun-only ballistic transfer. Planetary symbols are enlarged; the diagram projects full 3D states onto the ecliptic plane. Encounter only: launch ascent, capture, landing and other-body perturbations are excluded. Best sampled route, not a globally optimal or scheduled mission. UTC labels use dated Horizons time-scale predictions. Local CPU calculation; no agent/model tokens used.'
 };
}

// Recompute physical evidence before a local-agent report is eligible for publication.
export function verifyMarsMission(report,ephemeris=loadMarsEphemeris()){
 const {state,manifest}=ephemeris,first=report.path?.[0],last=report.path?.at(-1);
 if(report.kind!=='mars-transfer-foundation'||report.path?.length!==241||!first||!last||!Number.isInteger(report.days)||report.days<150||report.days>330||Math.abs(last.jd-first.jd-report.days)>1e-8)throw Error('Mars mission evidence is incomplete or changed.');
 if(!['short-way prograde','long-way prograde'].includes(report.branch)||Object.entries(manifest.bodies).some(([name,b])=>report.ephemeris?.hashes?.[name]!==b.sha256))throw Error('Mars mission branch or planetary source identity changed.');
 if(report.departureUtc!==ephemeris.tdbToUtc(first.jd)||report.arrivalUtc!==ephemeris.tdbToUtc(last.jd)||Date.parse(report.departureUtc)<Date.parse(report.anchorUtc))throw Error('Mars mission epochs changed.');
 const earth=state('earth',first.jd),mars=state('mars',last.jd),solution=solveLambert(earth.r,mars.r,report.days*DAY_SECONDS,manifest.solarMuKm3S2,{longWay:report.branch==='long-way prograde'});
 if(norm(subtract(first.spacecraftVelocityKmS,solution.departureVelocity))>1e-8)throw Error('Mars departure velocity changed.');
 const validation=validateMarsTransfer({...solution,departureJd:first.jd,arrivalJd:last.jd,scoreKmS:report.scoreKmS,c3Km2S2:report.c3Km2S2,departureExcessKmS:report.departureExcessKmS,arrivalExcessKmS:report.arrivalExcessKmS},ephemeris);
 for(const [i,p]of report.path.entries()){
  if(!Number.isFinite(p.jd)||!['spacecraftKm','spacecraftVelocityKmS','earthKm','earthVelocityKmS','marsKm','marsVelocityKmS'].every(k=>Array.isArray(p[k])&&p[k].length===3&&p[k].every(Number.isFinite)))throw Error('Mars playback states must contain finite three-dimensional vectors.');
  const expected=validation.path[i],jd=first.jd+expected.seconds/DAY_SECONDS,e=state('earth',jd),m=state('mars',jd);
  if(Math.abs(p.jd-jd)>1e-10||norm(subtract(p.spacecraftKm,expected.r))>1e-5||norm(subtract(p.spacecraftVelocityKmS,expected.v))>1e-9||norm(subtract(p.earthKm,e.r))>1e-5||norm(subtract(p.marsKm,m.r))>1e-5||norm(subtract(p.earthVelocityKmS,e.v))>1e-9||norm(subtract(p.marsVelocityKmS,m.v))>1e-9)throw Error('Mars playback positions or velocities changed.');
 }
 const {path,...checks}=validation;return checks;
}
