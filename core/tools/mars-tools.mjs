import {createHash} from 'node:crypto';
import {searchMarsTransfer,verifyMarsMission} from '../astronomy/mars-transfer.mjs';
import {assertMarsMissionPrompt,marsLaunchAnchor} from '../../datasets/mars/scenario.mjs';
import {objectSchema,validateArguments} from '../celestial/control-schema.mjs';

const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function createMarsTools(request,{signal,now=()=>new Date().toISOString()}={}){
 assertMarsMissionPrompt(request.prompt);
 const anchorUtc=marsLaunchAnchor(request.marsLaunchDate,now()),state={complete:false,result:null};let phase=0,draft=null,validation=null,searchedHash='';
 const steps=[['read_mars_brief','Read the fixed Earth-to-Mars search, earliest-launch anchor and scientific limits.'],['search_mars_routes','Search bounded departures and flight durations using bundled geometric planetary states.'],['validate_mars_route','Independently repropagate the selected route and verify all playback states and scores.'],['create_report','Publish only the validated, unchanged route with tool-authored explanations and source attribution.']];
 const definitions=steps.map(([name,description])=>({type:'function',function:{name,description,parameters:objectSchema({})}}));
 return {state,mode:'celestial-mars',get definitions(){return state.complete?[]:[definitions[phase]];},async execute(name,args={}){
  signal?.throwIfAborted();if(state.complete||name!==definitions[phase]?.function.name)throw Error('Follow the currently exposed Mars mission tool.');
  validateArguments(args,definitions[phase].function.parameters);let output,detail;
  if(phase===0){output={anchorUtc,departureWindow:'Next three years',flightDays:[150,330],criterion:'Minimum departure plus arrival vector-relative excess speed among sampled, prograde zero-revolution routes.',limits:'Sun-only educational coast; no landing, capture, ascent, multi-revolution transfers or fuel-mass claim. All dates, data, equations and rendering are local. Native sky is preserved.',next:steps[1][0]};detail='Read the chosen earliest departure and fixed mission constraints.';}
  else if(phase===1){draft=await searchMarsTransfer(anchorUtc,{signal});searchedHash=digest(draft);validation=null;output={departureUtc:draft.departureUtc,arrivalUtc:draft.arrivalUtc,days:draft.days,scoreKmS:draft.scoreKmS,c3Km2S2:draft.c3Km2S2,counts:draft.counts,boundaryWinner:draft.boundaryWinner,selection:draft.selection,next:steps[2][0]};detail=`Compared ${draft.counts.attempted.toLocaleString()} branches; ${draft.counts.solved.toLocaleString()} eligible prograde candidates. Selected ${draft.days} days; independent publication checks follow.`;}
  else if(phase===2){if(digest(draft)!==searchedHash)throw Error('Search evidence changed. Start a new mission.');validation=verifyMarsMission(draft);output={...validation,next:steps[3][0],scope:'Numerical consistency within an educational Sun-only model, not real mission accuracy.'};detail='Repropagated the selected route; verified endpoint, convergence, conservation, relative speeds and all playback positions.';}
  else{
   if(!validation||digest(draft)!==searchedHash)throw Error('The mission is not validated or its evidence changed.');validation=verifyMarsMission(draft);draft.validation=validation;
   const sources=[{title:'NASA/JPL · Calculating Mars launch windows',url:'https://www.jpl.nasa.gov/edu/resources/lesson-plan/lets-go-to-mars-calculating-launch-windows/',reviewedOn:'2026-11-02'},{title:'NASA/JPL · Horizons geometric ephemerides',url:'https://ssd.jpl.nasa.gov/horizons/manual.html',reviewedOn:'2026-11-02'}];
   state.result={kind:'celestial',mission:'mars-transfer',readOnly:true,route:draft,context:{utc:anchorUtc,observer:{name:'Sun-centered mission simulation'},site:'mission'},targets:[],changes:[],catalogRecords:[],validation:{valid:true,...validation},answer:{title:'Next Stop: Mars',paragraphs:[`Searching from ${anchorUtc.slice(0,10)}, the best sampled departure is ${draft.departureUtc.slice(0,10)} UTC, arriving ${draft.arrivalUtc.slice(0,10)} UTC after ${draft.days} days. The spacecraft aims for Mars’s position at arrival, while Earth and Mars continue orbiting the Sun.`,`The selection score is ${draft.scoreKmS.toFixed(3)} km/s: departure excess speed plus arrival excess speed. This is not propellant mass or a complete mission burn budget.`,...(draft.boundaryWinner?['The winner touches a search boundary. Earlier departures or different flight-duration limits could change the result.']:[]),'Playback compresses the modeled flight into 45 seconds. Playback and scrubbing add no model tokens; the separate mission viewer follows mission time while your original sky is preserved.'],sources},notice:draft.notice};
   state.complete=true;output={complete:true,validated:true};detail='Published the independently validated local mission. The native sky was not changed.';
  }
  phase++;return {output,trace:[steps[phase-1][0].replaceAll('_',' '),detail]};
 }};
}
