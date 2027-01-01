import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import {doc, setDoc, getDoc, updateDoc, writeBatch, serverTimestamp} from "firebase/firestore";
let env;
const date=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Panama",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(Date.now()+2*86400000));
const grid=Array.from({length:20},(_,i)=>String(9+Math.floor(i/2)).padStart(2,"0")+":"+(i%2?"30":"00"));
const key=(barber,index)=>barber+"_"+date+"_"+grid[index].replace(":","");
const location=(client,index,duration=30,barber="b1")=>{
  const appointmentId=client+"-"+index+"-"+barber;
  const slotId=key(barber,index);
  const base={appointmentId,slotId,ownerUid:client,barberId:barber,date,time:grid[index],startIndex:index,startAt:new Date(date+"T"+grid[index]+":00-05:00"),duration,status:"pending",createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
  const appt={...base,clientName:"Cliente de prueba",clientPhone:"6000-0000",note:"",serviceId:"s"+duration,serviceName:"Servicio "+duration,servicePrice:12,barberName:"Barbero "+barber,reservedBarberId:barber,needsAssignment:false};
  return {base,appt,appointmentId,slotId};
};
const clientDb=uid=>env.authenticatedContext(uid,{firebase:{sign_in_provider:"anonymous"}}).firestore();
function reserve(db, data, batch=writeBatch(db)) {
  batch.set(doc(db,"bookedSlots",data.slotId),data.base);
  batch.set(doc(db,"appointments",data.appointmentId),data.appt);
  return batch;
}
before(async()=>{
  env=await initializeTestEnvironment({projectId:"demo-magicos",firestore:{rules:await readFile(new URL("./firestore.rules",import.meta.url),"utf8")}});
});
after(async()=>env?.cleanup());
beforeEach(async()=>{
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore(),batch=writeBatch(db);
    for(const d of [30,45,60,90]) batch.set(doc(db,"services","s"+d),{active:true,duration:d,price:12,name:"Servicio "+d});
    for(const b of ["b1","b2"]) {
      batch.set(doc(db,"publicBarbers",b),{active:true,name:"Barbero "+b});
      batch.set(doc(db,"users",b),{role:"barber",active:true,chairId:b==="b1"?"c1":"c2"});
    }
    batch.set(doc(db,"users","admin"),{role:"admin",active:true});
    batch.set(doc(db,"chairs","c1"),{active:true,name:"Puesto 1",operationalStatus:"available"});
    batch.set(doc(db,"chairs","c2"),{active:true,name:"Puesto 2",operationalStatus:"available"});
    await batch.commit();
  });
});
test("client creates both records atomically, not either record alone",async()=>{
  const db=clientDb("a"),a=location("a",0,45);
  await assertFails(setDoc(doc(db,"appointments",a.appointmentId),a.appt));
  await assertFails(setDoc(doc(db,"bookedSlots",a.slotId),a.base));
  await assertSucceeds(reserve(db,a).commit());
  assert.equal((await getDoc(doc(db,"appointments",a.appointmentId))).data().duration,45);
});
test("overlapping 45/90 minute reservations rejected in both directions",async()=>{
  await assertSucceeds(reserve(clientDb("a"),location("a",3,45)).commit());
  await assertFails(reserve(clientDb("b"),location("b",4,30)).commit());
  await assertFails(reserve(clientDb("c"),location("c",1,90)).commit());
  await assertFails(reserve(clientDb("d"),location("d",3,30)).commit());
  await assertSucceeds(reserve(clientDb("e"),location("e",5,30)).commit());
  await assertSucceeds(reserve(clientDb("f"),location("f",4,30,"b2")).commit());
});
test("same batch cannot conceal an overlapping pair",async()=>{
  const db=clientDb("a"),batch=writeBatch(db);
  reserve(db,location("a",0,90),batch);
  reserve(db,location("a",2,30),batch);
  await assertFails(batch.commit());
});
test("grid rejects duration, out-of-hours and forged price",async()=>{
  const db=clientDb("a");
  await assertFails(reserve(db,location("a",19,45)).commit());
  const bad=location("a",0,30); bad.appt.servicePrice=1;
  await assertFails(reserve(db,bad).commit());
  const fake=location("a",2,30); fake.base.startIndex=4; fake.appt.startIndex=4;
  await assertFails(reserve(db,fake).commit());
});
test("barber status applies to own appointment and slot atomically; cancelled slot reusable",async()=>{
  const a=location("a",2,60);
  await assertSucceeds(reserve(clientDb("a"),a).commit());
  const other=env.authenticatedContext("b2").firestore();
  await assertFails(updateDoc(doc(other,"appointments",a.appointmentId),{status:"confirmed",updatedAt:serverTimestamp()}));
  const barber=env.authenticatedContext("b1").firestore();
  await assertFails(updateDoc(doc(barber,"appointments",a.appointmentId),{status:"cancelled",updatedAt:serverTimestamp()}));
  const batch=writeBatch(barber);
  batch.update(doc(barber,"appointments",a.appointmentId),{status:"cancelled",updatedAt:serverTimestamp()});
  batch.update(doc(barber,"bookedSlots",a.slotId),{status:"cancelled",updatedAt:serverTimestamp()});
  await assertSucceeds(batch.commit());
  await assertSucceeds(reserve(clientDb("other"),location("other",2,60)).commit());
  assert.equal((await getDoc(doc(clientDb("a"),"appointments",a.appointmentId))).data().status,"cancelled");
});
test("unknown historical durations conservatively occupy ninety minutes",async()=>{
  await env.withSecurityRulesDisabled(async ctx=>{
    const db=ctx.firestore();
    await setDoc(doc(db,"bookedSlots",key("b1",0)),{barberId:"b1",date,time:grid[0],status:"confirmed",ownerUid:"legacy"});
  });
  await assertFails(reserve(clientDb("a"),location("a",2,30)).commit());
  await assertSucceeds(reserve(clientDb("a"),location("a",3,30)).commit());
});
test("appointment details private; barber can change only assigned chair state",async()=>{
  const a=location("a",2);
  await assertSucceeds(reserve(clientDb("a"),a).commit());
  await assertFails(getDoc(doc(clientDb("b"),"appointments",a.appointmentId)));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),"appointments",a.appointmentId)));
  const db=env.authenticatedContext("b1").firestore();
  await assertSucceeds(updateDoc(doc(db,"chairs","c1"),{operationalStatus:"occupied",updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(doc(db,"chairs","c2"),{operationalStatus:"occupied",updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(doc(db,"chairs","c1"),{active:false,updatedAt:serverTimestamp()}));
});
test("concurrent different start writes cannot both overlap",async()=>{
  const results=await Promise.allSettled([
    reserve(clientDb("a"),location("a",3,90)).commit(),
    reserve(clientDb("b"),location("b",4,60)).commit()
  ]);
  assert.equal(results.filter(x=>x.status==="fulfilled").length,1);
});

test("server rejects shifted or past timestamps even with a valid grid",async()=>{
  const db=clientDb("a"), shifted=location("a",0);
  shifted.base.startAt=new Date(date+"T10:00:00-05:00");shifted.appt.startAt=shifted.base.startAt;
  await assertFails(reserve(db,shifted).commit());
  const past=location("a",0);
  past.base.startAt=new Date("2020-01-01T09:00:00-05:00");past.appt.startAt=past.base.startAt;
  await assertFails(reserve(db,past).commit());
});

test("valid longer booking works beside occupied nonoverlapping and cancelled neighbors",async()=>{
  await assertSucceeds(reserve(clientDb("a"),location("a",1,60)).commit());
  await assertSucceeds(reserve(clientDb("b"),location("b",5,30)).commit());
  await assertSucceeds(reserve(clientDb("c"),location("c",6,30)).commit());
  await env.withSecurityRulesDisabled(async ctx=>{
    for(const i of [5,6]) await updateDoc(doc(ctx.firestore(),"bookedSlots",key("b1",i)),{status:"cancelled"});
  });
  await assertSucceeds(reserve(clientDb("d"),location("d",4,90)).commit());
});
test("charge requests belong to the active barber's chair and totals must agree",async()=>{
  const db=env.authenticatedContext("b1").firestore();
  const charge={barberId:"b1",barberName:"Barbero",chairId:"c1",chairName:"Puesto 1",serviceId:"s30",serviceName:"Servicio 30",servicePrice:12,products:[],productTotal:0,price:12,payment:"Efectivo",serviceCommissionPreview:50,productCommissionPreview:0,note:"",status:"pending",requestedAt:serverTimestamp(),createdBy:"b1"};
  await assertSucceeds(setDoc(doc(db,"chargeRequests","ok"),charge));
  await assertFails(setDoc(doc(db,"chargeRequests","wrongchair"),{...charge,chairId:"c2"}));
  await assertFails(setDoc(doc(db,"chargeRequests","wrongtotal"),{...charge,price:1}));
  await assertFails(setDoc(doc(db,"sales","forbidden"),{total:12}));
});
