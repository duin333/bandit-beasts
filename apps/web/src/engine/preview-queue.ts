/** Bounded, target-deduplicated work. The caller owns scheduling and view visibility. */
export class PreviewQueue<T extends object,V>{
  private jobs=new Map<T,V>();
  constructor(private readonly capacity=64){}
  get size(){return this.jobs.size;}
  add(target:T,value:V){
    this.jobs.delete(target);this.jobs.set(target,value);
    while(this.jobs.size>this.capacity)this.jobs.delete(this.jobs.keys().next().value!);
  }
  clear(){this.jobs.clear();}
  drain(visible:(target:T)=>boolean,run:(target:T,value:V)=>void,budget=1){
    for(const [target,value] of this.jobs){
      this.jobs.delete(target);
      if(!visible(target))continue;
      run(target,value);if(--budget<=0)break;
    }
  }
}
