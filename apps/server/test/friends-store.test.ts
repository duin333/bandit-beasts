import assert from 'node:assert/strict';import {test} from 'node:test';import {DatabaseSync} from 'node:sqlite';import bs58 from 'bs58';
import {FriendsStore} from '../src/storage/friends-store';
const [a,b,c]=[1,2,3].map(value=>bs58.encode(new Uint8Array(32).fill(value)));
test('friendship requires recipient consent, is mutual and cannot be forged with invalid wallets',()=>{
  const db=new DatabaseSync(':memory:');const store=new FriendsStore(db);
  assert.equal(store.request(a,'__proto__'),false);assert.equal(store.request(a,a),false);
  assert.equal(store.request(a,b),true);assert.equal(store.request(a,b),true);
  assert.deepEqual(store.snapshot(a),{friends:[],incoming:[],outgoing:[b]});
  assert.equal(store.accept(a,b),false);assert.equal(store.accept(c,a),false);
  assert.equal(store.accept(b,a),true);assert.deepEqual(store.snapshot(a).friends,[b]);assert.deepEqual(store.snapshot(b).friends,[a]);
  const reopened=new FriendsStore(db);assert.deepEqual(reopened.snapshot(a).friends,[b]);
  assert.equal(store.remove(c,a),false);assert.equal(store.remove(a,b),true);assert.deepEqual(store.snapshot(b).friends,[]);db.close();
});
