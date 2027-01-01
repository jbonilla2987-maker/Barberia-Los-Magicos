// Pure booking helpers. Business hours are Panama local time.
export const BOOKING_OPEN = 9 * 60;
export const BOOKING_CLOSE = 19 * 60;
export const BOOKING_STEP = 30;
const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone:"America/Panama", year:"numeric", month:"2-digit", day:"2-digit"
});
const clockFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone:"America/Panama", hour:"2-digit", minute:"2-digit", hourCycle:"h23"
});
export function panamaDay(value = new Date()) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const parts = Object.fromEntries(dayFormatter.formatToParts(d).map(p => [p.type,p.value]));
  return parts.year + "-" + parts.month + "-" + parts.day;
}
export function timeMinutes(time) {
  if (!/^\d{2}:\d{2}$/.test(String(time))) return NaN;
  const [h,m] = time.split(":").map(Number);
  return h < 24 && m < 60 ? h * 60 + m : NaN;
}
export function panamaMinutes(now = new Date()) {
  return timeMinutes(clockFormatter.format(now));
}
export function serviceMinutes(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.ceil(n) : 30;
}
export function bookingTimes() {
  return Array.from({length:(BOOKING_CLOSE-BOOKING_OPEN)/BOOKING_STEP},(_,i)=>{
    const minutes=BOOKING_OPEN+i*BOOKING_STEP;
    return String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");
  });
}
export function validBookingStart(day,time,duration,now=new Date()) {
  const today = panamaDay(now);
  const start = timeMinutes(time);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= today &&
    bookingTimes().includes(time) && start+serviceMinutes(duration)<=BOOKING_CLOSE &&
    (day!==today || start>=panamaMinutes(now)+30);
}
export function overlaps(time,duration,otherTime,otherDuration) {
  const start=timeMinutes(time), other=timeMinutes(otherTime);
  return Number.isFinite(start) && Number.isFinite(other) &&
    start < other+serviceMinutes(otherDuration) && other < start+serviceMinutes(duration);
}
export function conflictsWithSlot(slot,barberId,day,time,duration,ignoreSlotId="") {
  return slot && slot.id !== ignoreSlotId && slot.barberId===barberId &&
    slot.date===day && slot.status!=="cancelled" &&
    overlaps(time,duration,slot.time,slot.duration);
}
