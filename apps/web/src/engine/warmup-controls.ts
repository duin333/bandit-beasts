/** Scoped to the pre-vote scene. Never feed warm-up actions into the match predictor. */
export class WarmupControls {
  private abort = new AbortController();
  private keys = new Set<string>();
  private stick = document.getElementById('warmStick')!;
  private pointer?: number;
  private dx = 0;
  private dz = 0;
  jump = false;
  grab = false;
  attack = false;
  get x() { return this.dx + Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA')); }
  get z() { return this.dz + Number(this.keys.has('KeyS')) - Number(this.keys.has('KeyW')); }

  constructor() {
    const opts = {signal:this.abort.signal};
    window.addEventListener('keydown', e=>{
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]') ||
          (e.target as HTMLElement).closest('input,textarea,select,[contenteditable],dialog,[role=dialog]')) return;
      if (!['KeyW','KeyA','KeyS','KeyD','KeyE','Space','KeyJ'].includes(e.code)) return;
      if (e.code==='Space' && (e.target as HTMLElement).matches('button:focus-visible')) return;
      e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code==='Space') this.jump=true;
      if (e.code==='KeyE') this.grab=true;
      if (e.code==='KeyJ') this.attack=true;
    },opts);
    window.addEventListener('keyup', e=>this.keys.delete(e.code),opts);
    window.addEventListener('blur', ()=>this.reset(),opts);
    window.addEventListener('pointerdown', e=>{
      const target=e.target as HTMLElement;
      const action=target.closest<HTMLElement>('[data-warm]')?.dataset.warm;
      if (action==='jump' || action==='grab' || action==='attack') this[action]=true;
      else if (e.button===0 && e.pointerType==='mouse' && target.matches('#lobby,#game,#game canvas')) this.attack=true;
    },opts);

    const move=(e:PointerEvent)=>{
      if (this.pointer!==e.pointerId) return;
      const r=this.stick.getBoundingClientRect();
      const x=e.clientX-r.left-r.width/2, z=e.clientY-r.top-r.height/2;
      const radius=r.width*.33, scale=Math.max(1,radius,Math.hypot(x,z));
      this.dx=x/scale; this.dz=z/scale;
      this.stick.firstElementChild!.setAttribute('style',`transform: translate(${radius*this.dx}px,${radius*this.dz}px)`);
    };
    this.stick.addEventListener('pointerdown',e=>{
      this.pointer=e.pointerId;
      this.stick.setPointerCapture(e.pointerId);
      move(e);
    },opts);
    this.stick.addEventListener('pointermove',move,opts);
    this.stick.addEventListener('lostpointercapture',e=>{if(e.pointerId===this.pointer)this.center();},opts);
  }

  private center() {
    this.pointer=undefined;
    this.dx=this.dz=0;
    this.stick.firstElementChild!.removeAttribute('style');
  }
  reset() {
    this.keys.clear();
    this.center();
    this.jump=this.grab=this.attack=false;
  }
  dispose() { this.reset(); this.abort.abort(); }
}
