import test from "node:test";
import assert from "node:assert/strict";
import {panamaDay,panamaMinutes,timeMinutes,bookingTimes,validBookingStart,overlaps,conflictsWithSlot,serviceMinutes,historicalSlotMinutes,bookingIndex,relevantNeighbors,filterAppointmentRows} from "./booking-core.mjs";

test("Panama calendar stays on previous day before UTC 05:00",()=>{
  const now=new Date("2027-01-02T02:15:00Z");
  assert.equal(panamaDay(now),"2027-01-01");
  assert.equal(panamaMinutes(now),21*60+15);
  assert.equal(panamaDay("2027-01-01"),"2027-01-01");
});
test("grid preserves original opening hours",()=>{
  assert.equal(bookingTimes().length,20);
  assert.equal(bookingTimes()[0],"09:00");
  assert.equal(bookingTimes().at(-1),"18:30");
});
test("service must fit closing time and thirty-minute lead",()=>{
  const now=new Date("2027-01-01T15:10:00Z");
  assert.equal(validBookingStart("2027-01-01","10:30",30,now),false);
  assert.equal(validBookingStart("2027-01-01","11:00",30,now),true);
  assert.equal(validBookingStart("2027-01-01","18:30",45,now),false);
  assert.equal(validBookingStart("2027-01-01","18:30",30,now),true);
  assert.equal(validBookingStart("2026-12-31","14:00",30,now),false);
  assert.equal(validBookingStart("2027-01-01","11:15",30,now),false);
});
test("45-minute appointment overlaps the next half hour",()=>{
  assert.equal(overlaps("09:00",45,"09:30",30),true);
  assert.equal(overlaps("09:30",30,"09:00",45),true);
  assert.equal(overlaps("09:00",30,"09:30",30),false);
});
test("availability ignores cancelled slots and separates individual barbers",()=>{
  const slot={id:"x",barberId:"b1",date:"2027-01-01",time:"09:00",duration:60,status:"confirmed"};
  assert.equal(conflictsWithSlot(slot,"b1",slot.date,"09:30",30),true);
  assert.equal(conflictsWithSlot(slot,"b2",slot.date,"09:30",30),false);
  assert.equal(conflictsWithSlot({...slot,status:"cancelled"},"b1",slot.date,"09:30",30),false);
  assert.equal(conflictsWithSlot(slot,"b1",slot.date,"09:30",30,"x"),false);
  assert.equal(conflictsWithSlot(slot,"b1","2027-01-02","09:30",30),false);
});
test("invalid time and missing historical duration have predictable behavior",()=>{
  assert.equal(Number.isNaN(timeMinutes("25:00")),true);
  assert.equal(Number.isNaN(timeMinutes("09:99")),true);
  assert.equal(serviceMinutes(undefined),30);
});

test("historical slots fail safely and grid indexes match the backend rules",()=>{
  assert.equal(historicalSlotMinutes(undefined),90);
  assert.equal(historicalSlotMinutes(45),45);
  assert.equal(bookingIndex("09:00"),0);
  assert.equal(bookingIndex("18:30"),19);
  assert.equal(bookingIndex("09:15"),-1);
  assert.deepEqual(relevantNeighbors(4,90),[2,3,5,6]);
  assert.deepEqual(relevantNeighbors(0,30),[]);
  assert.deepEqual(relevantNeighbors(19,45),[17,18]);
  assert.equal(validBookingStart("2027-01-02","11:00",15,new Date("2027-01-01T12:00:00Z")),false);
});
test("admin search is accent-insensitive and date filters compose",()=>{
  const rows=[{clientName:"Ana Pérez",date:"2027-01-01",status:"pending"},{clientName:"Luis",clientPhone:"6000-1234",date:"2027-01-02",status:"cancelled"}];
  assert.equal(filterAppointmentRows(rows,{search:"perez"}).length,1);
  assert.equal(filterAppointmentRows(rows,{search:"1234",date:"2027-01-02"}).length,1);
  assert.equal(filterAppointmentRows(rows,{search:"perez",status:"cancelled"}).length,0);
});
