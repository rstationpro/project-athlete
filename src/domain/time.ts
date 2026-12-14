import type {TimerState,UserSettings,WorkoutSession} from '../types/schema';
export const nowISO=()=>new Date().toISOString();
export function localDate(now=new Date(),timezone='America/New_York'):string{return new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function addDays(date:string,days:number){const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);}
export function dayIndex(date:string){return (new Date(date+'T12:00:00Z').getUTCDay()+6)%7;}
export function weekStart(date:string){return addDays(date,-dayIndex(date));}
export function daysBetween(a:string,b:string){return Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/86400000);}
export function cycleWeek(start:string,date:string){return Math.floor(daysBetween(start,date)/7)+1;}
export function displayWeek(date:string,start:'monday'|'sunday'='monday'){const first=start==='sunday'?addDays(date,-((dayIndex(date)+1)%7)):weekStart(date);return Array.from({length:7},(_,i)=>addDays(first,i));}
export function timerRemaining(timer:TimerState|null,now=Date.now()){return !timer?0:timer.endAt?Math.max(0,Date.parse(timer.endAt)-now):timer.remainingMs;}
export function elapsed(s:WorkoutSession,now=Date.now()){return s.activeMs+(s.activeSince?Math.max(0,now-Date.parse(s.activeSince)):0);}
export function clockText(ms:number){const seconds=Math.max(0,Math.ceil(ms/1000));return `${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`;}
export const fromKg=(kg:number,unit:UserSettings['weightUnit'])=>unit==='lb'?kg/0.45359237:kg;
export const toKg=(weight:number,unit:UserSettings['weightUnit'])=>unit==='lb'?weight*0.45359237:weight;
export const fromCm=(cm:number,unit:UserSettings['distanceUnit'])=>unit==='in'?cm/2.54:unit==='m'?cm/100:cm;
export const toCm=(value:number,unit:UserSettings['distanceUnit'])=>unit==='in'?value*2.54:unit==='m'?value*100:value;
export const rounded=(n:number,places=1)=>Number(n.toFixed(places));
