// Route changes.
//
// There is deliberately no screen-change animation: the app's own per-screen rise/stagger is the
// look, and a two-screen slide on top of it read as noise. What this module keeps from the
// transition experiment is the part that fixed the actual complaint - the update is applied in one
// synchronous commit, so the destination is laid out before the frame is painted and nothing ever
// paints empty while it catches up. The practice list also stays mounted (see Screen keepHidden),
// so going back to a long list needs no rebuild.
export type Dir='push'|'back'|'lateral';

export function navigate(update:()=>void,_direction:Dir='push'){
 update();
}

const VIEW_DEPTH:Record<string,number>={modes:0,home:0,practice:0,previous:0,settings:0,dashboard:1,history:1,test:1};
const STAGE_DEPTH:Record<string,number>={home:0,mixed:1,slow:1,flags:1,search:1,revision:1,formulas:1,ai:1,chapter:1,quiz:2,skipped:2,result:3};

export function routeDirection(fromView:string,fromStage:string,toView:string,toStage:string):Dir{
 const from=(VIEW_DEPTH[fromView]??0)+(STAGE_DEPTH[fromStage]??0);
 const to=(VIEW_DEPTH[toView]??0)+(STAGE_DEPTH[toStage]??0);
 if(to>from)return 'push';
 if(to<from)return 'back';
 return 'lateral';
}
