import type {MapDef} from '@bb/shared';
type Point={x:number;y:number;z:number};
const ROOF_CLEARANCE=1.2;
/** Keep the camera's near plane clear of authored interior walls and roof. */
export function constrainIndoorCamera(point:Point,map:Pick<MapDef,'indoorBounds'|'ceilingY'>,padding=.35){
  const bounds=map.indoorBounds;
  if(bounds)for(const [index,axis] of ['x','y','z'].entries()){
    const component=axis as keyof Point,min=bounds.min[index]+padding,max=bounds.max[index]-padding;
    point[component]=min>max?(bounds.min[index]+bounds.max[index])/2:Math.min(max,Math.max(min,point[component]));
  }
  if(map.ceilingY!==undefined)point.y=Math.min(point.y,map.ceilingY-Math.max(padding,ROOF_CLEARANCE));
}
export function indoorRayLimit(origin:Point,direction:Point,distance:number,map:Pick<MapDef,'indoorBounds'|'ceilingY'>,padding=.35){
  let result=distance;
  if(map.indoorBounds)for(const [index,axis] of ['x','y','z'].entries()){
    const component=axis as keyof Point,delta=direction[component];if(Math.abs(delta)<1e-8)continue;
    const boundary=delta>0?map.indoorBounds.max[index]-padding:map.indoorBounds.min[index]+padding;
    const hit=(boundary-origin[component])/delta;if(hit>=0)result=Math.min(result,hit);
  }
  if(map.ceilingY!==undefined&&direction.y>1e-8)result=Math.min(result,Math.max(0,(map.ceilingY-Math.max(padding,ROOF_CLEARANCE)-origin.y)/direction.y));
  return result;
}
