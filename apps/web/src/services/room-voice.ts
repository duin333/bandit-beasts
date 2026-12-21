import type {C2S,S2C,VoiceSignal,VoiceIceServer} from '@bb/shared';
type Peer={pc:RTCPeerConnection;audio:HTMLAudioElement;makingOffer:boolean;ignoreOffer:boolean;settingAnswer:boolean;waiting:RTCIceCandidateInit[];chain:Promise<void>};
/** One owner per page; no socket of its own. Capture starts only from the mic action. */
export class RoomVoice{
  pending=false;private stream:MediaStream|null=null;private generation=0;private self='';private ice:VoiceIceServer[]=[];
  private peers=new Map<string,Peer>();
  constructor(private send:(message:C2S)=>void,private changed:()=>void,private error:(message:string)=>void,private canStart:()=>boolean=()=>true,private acquire:()=>Promise<MediaStream>=()=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false})){
    if(typeof window!=='undefined'){
      window.addEventListener('bb:mute',()=>this.syncMute());
      window.addEventListener('beforeunload',()=>this.stop(false));
      window.addEventListener('pointerdown',()=>{for(const peer of this.peers.values())void peer.audio.play().catch(()=>{});});
    }
  }
  get active(){return this.stream!==null;}
  get connected(){return [...this.peers.values()].filter(peer=>peer.pc.connectionState==='connected').length;}
  async start(){
    if(this.active||this.pending){this.stop();return;}
    if(!this.canStart()){this.error('Vào phòng trước khi bật micro.');return;}
    const generation=++this.generation;this.pending=true;this.changed();
    try{
      const stream=await this.acquire();
      if(generation!==this.generation||!this.canStart()){stream.getTracks().forEach(track=>track.stop());return;}
      this.stream=stream;this.send({t:'voiceJoin',on:true});
    }catch{if(generation===this.generation)this.error('Không mở được micro. Kiểm tra quyền trình duyệt.');}
    finally{if(generation===this.generation){this.pending=false;this.changed();}}
  }
  stop(signal=true){
    const wasActive=this.active||this.pending;++this.generation;this.pending=false;
    this.stream?.getTracks().forEach(track=>track.stop());this.stream=null;
    for(const id of [...this.peers.keys()])this.drop(id);
    if(signal&&wasActive)this.send({t:'voiceJoin',on:false});this.changed();
  }
  private syncMute(){for(const peer of this.peers.values())peer.audio.muted=localStorage.getItem('bb.mute')==='1';}
  private drop(id:string){const peer=this.peers.get(id);if(!peer)return;this.peers.delete(id);peer.pc.close();peer.audio.pause();peer.audio.srcObject=null;peer.audio.remove();this.changed();}
  private signal(id:string,peer:Peer,signal:VoiceSignal){if(this.active&&this.peers.get(id)===peer)this.send({t:'voiceSignal',to:id,signal});}
  private peer(id:string){
    const existing=this.peers.get(id);if(existing)return existing;
    const pc=new RTCPeerConnection({iceServers:this.ice}),audio=document.createElement('audio');audio.autoplay=true;audio.hidden=true;audio.setAttribute('playsinline','');document.body.append(audio);
    const peer:Peer={pc,audio,makingOffer:false,ignoreOffer:false,settingAnswer:false,waiting:[],chain:Promise.resolve()};this.peers.set(id,peer);this.syncMute();
    pc.onicecandidate=event=>{if(event.candidate)this.signal(id,peer,{candidate:event.candidate.toJSON() as {candidate:string;sdpMid:string|null;sdpMLineIndex:number|null}});};
    pc.ontrack=event=>{audio.srcObject=event.streams[0]??new MediaStream([event.track]);void audio.play().catch(()=>this.error('Chạm màn hình để nghe voice.'));};
    pc.onconnectionstatechange=()=>{this.changed();if(pc.connectionState==='failed')this.error('Không kết nối được voice. Thử tắt và bật lại micro.');};
    pc.onnegotiationneeded=async()=>{
      try{peer.makingOffer=true;await pc.setLocalDescription();const d=pc.localDescription;if(d&&(d.type==='offer'||d.type==='answer'))this.signal(id,peer,{description:{type:d.type,sdp:d.sdp}});}
      catch{if(this.active&&this.peers.get(id)===peer)this.error('Không kết nối được voice. Thử tắt và bật lại micro.');}
      finally{peer.makingOffer=false;}
    };
    for(const track of this.stream?.getAudioTracks()??[])pc.addTrack(track,this.stream!);
    return peer;
  }
  private async apply(id:string,peer:Peer,signal:VoiceSignal){
    if(!this.active||this.peers.get(id)!==peer)return;
    const pc=peer.pc;
    if('description'in signal){
      const description=signal.description,ready=!peer.makingOffer&&(pc.signalingState==='stable'||peer.settingAnswer),collision=description.type==='offer'&&!ready;
      peer.ignoreOffer=this.self.localeCompare(id)<0&&collision;if(peer.ignoreOffer){peer.waiting=[];return;}
      peer.settingAnswer=description.type==='answer';
      try{await pc.setRemoteDescription(description);}finally{peer.settingAnswer=false;}
      if(this.peers.get(id)!==peer)return;
      for(const candidate of peer.waiting.splice(0))await pc.addIceCandidate(candidate);
      if(description.type==='offer'){await pc.setLocalDescription();const d=pc.localDescription;if(d?.type==='answer')this.signal(id,peer,{description:{type:'answer',sdp:d.sdp}});}
    }else if(!peer.ignoreOffer){
      if(pc.remoteDescription)await pc.addIceCandidate(signal.candidate);
      else if(peer.waiting.length<64)peer.waiting.push(signal.candidate);
      else{this.drop(id);this.error('Không kết nối được voice. Thử tắt và bật lại micro.');}
    }
  }
  receive(message:S2C):boolean{
    if(message.t==='voicePeers'){
      if(!message.room){this.stop(false);return true;}
      if(!this.active)return true;this.self=message.self;this.ice=message.iceServers;
      for(const id of this.peers.keys())if(!message.peers.includes(id))this.drop(id);
      for(const id of message.peers)if(id!==this.self)this.peer(id);this.changed();return true;
    }
    if(message.t==='voiceSignal'){
      const peer=this.peers.get(message.from);if(peer)peer.chain=peer.chain.then(()=>this.apply(message.from,peer,message.signal)).catch(()=>{if(!peer.ignoreOffer&&this.active)this.error('Không kết nối được voice. Thử tắt và bật lại micro.');});return true;
    }
    if(message.t==='error'&&message.code.startsWith('VOICE_')){this.stop(false);this.error(message.code==='VOICE_ROOM_REQUIRED'?'Vào phòng trước khi bật micro.':'Không kết nối được voice. Thử tắt và bật lại micro.');return true;}
    return false;
  }
}
