import type {DatabaseSync} from 'node:sqlite';import bs58 from 'bs58';
import {defaultDb,openDb} from './kvdb.js';
export function validFriendWallet(value:unknown):value is string{
  if(typeof value!=='string'||value.length<32||value.length>44)return false;
  try{return bs58.decode(value).length===32;}catch{return false;}
}
/** One canonical row per pair: acceptance cannot update only one side. */
export class FriendsStore{
  constructor(private db:DatabaseSync=openDb(defaultDb())){
    db.exec("CREATE TABLE IF NOT EXISTS friend_link(a TEXT NOT NULL,b TEXT NOT NULL,requester TEXT NOT NULL,accepted INTEGER NOT NULL DEFAULT 0 CHECK(accepted IN(0,1)),PRIMARY KEY(a,b),CHECK(a<b),CHECK(requester=a OR requester=b));CREATE INDEX IF NOT EXISTS friend_link_b ON friend_link(b)");
  }
  private pair(owner:string,target:string){return validFriendWallet(owner)&&validFriendWallet(target)&&owner!==target?[owner,target].sort():null;}
  snapshot(owner:string):{friends:string[];incoming:string[];outgoing:string[]}{
    const result={friends:[] as string[],incoming:[] as string[],outgoing:[] as string[]};
    for(const row of this.db.prepare('SELECT a,b,requester,accepted FROM friend_link WHERE a=? OR b=? ORDER BY a,b').all(owner,owner) as {a:string;b:string;requester:string;accepted:number}[]){
      const other=row.a===owner?row.b:row.a;
      result[row.accepted?'friends':row.requester===owner?'outgoing':'incoming'].push(other);
    }
    return result;
  }
  request(owner:string,target:string){
    const pair=this.pair(owner,target);if(!pair)return false;
    if(this.db.prepare('SELECT 1 FROM friend_link WHERE a=? AND b=?').get(...pair))return true;
    const count=this.db.prepare('SELECT count(*) AS n FROM friend_link WHERE a=? OR b=?');
    if(Number(count.get(owner,owner)?.n)>=100||Number(count.get(target,target)?.n)>=100)return false;
    this.db.prepare('INSERT INTO friend_link(a,b,requester) VALUES(?,?,?)').run(...pair,owner);return true;
  }
  accept(owner:string,target:string){
    const pair=this.pair(owner,target);if(!pair)return false;
    return this.db.prepare('UPDATE friend_link SET accepted=1 WHERE a=? AND b=? AND requester=? AND accepted=0').run(...pair,target).changes>0;
  }
  remove(owner:string,target:string){
    const pair=this.pair(owner,target);if(!pair)return false;
    return this.db.prepare('DELETE FROM friend_link WHERE a=? AND b=?').run(...pair).changes>0;
  }
}
