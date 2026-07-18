"use client";

import { useMemo, useState, type ReactNode } from "react";
import type { AvailabilityDay, PortalSession } from "@/lib/v2/domain";

export function MonthlySlotCalendar({sessions,availability,helperText,action,onSlotClick}:{sessions:PortalSession[];availability:AvailabilityDay[];helperText:string;action?:ReactNode;onSlotClick:(date:string,hour:number,session:PortalSession|null)=>void}) {
  const today=todayKey();
  const initialDate=availability.find((day)=>day.date===today)?.date??sessions.find((session)=>session.startsAt.slice(0,10)===today)?.startsAt.slice(0,10)??availability[0]?.date??today;
  const [selectedDate,setSelectedDate]=useState(initialDate);
  const cells=useMemo(()=>monthCells(selectedDate),[selectedDate]);
  const monthLabel=new Date(`${selectedDate.slice(0,7)}-01T00:00:00`).toLocaleDateString("en-US",{month:"long",year:"numeric"});
  const selectedAvailability=availability.find((day)=>day.date===selectedDate)?.availableHours??[];
  const selectedSessions=sessions.filter((item)=>item.startsAt.slice(0,10)===selectedDate);
  const selectedDateObj=new Date(`${selectedDate}T00:00:00`);
  const mobileDays=useMemo(()=>Array.from(new Set([...availability.map((day)=>day.date),...sessions.map((session)=>session.startsAt.slice(0,10))])).sort().slice(0,14).map((date)=>({date,availableHours:availability.find((day)=>day.date===date)?.availableHours??[]})),[availability,sessions]);
  const countsByDate=useMemo(()=>new Map(cells.filter((cell)=>cell.inMonth).map((cell)=>{const booked=sessions.filter((item)=>item.startsAt.slice(0,10)===cell.date).length;const open=availability.find((item)=>item.date===cell.date)?.availableHours.length??0;return [cell.date,{booked,open}];})),[availability,cells,sessions]);
  const statusFor=(date:string,hour:number)=>{const session=sessions.find(item=>item.startsAt.slice(0,10)===date&&Number(item.startsAt.slice(11,13))===hour)??null;const availableHours=availability.find(item=>item.date===date)?.availableHours??[];const status=session?"booked":availableHours.includes(hour)?"available":"unavailable";return {session,status};};
  return <div className="trainer-calendar integrated-calendar unified-calendar portal-panel">
    <div className="integrated-calendar-head"><div><div className="slot-legend"><span className="available">Available</span><span className="unavailable">Unavailable</span><span className="booked">Booked</span></div><small>{helperText}</small></div>{action}</div>
    <div className="mobile-calendar-list">{mobileDays.map((day)=>{const dateObj=new Date(`${day.date}T00:00:00`);const daySessions=sessions.filter(item=>item.startsAt.slice(0,10)===day.date);const visibleHours=Array.from(new Set([...day.availableHours,...daySessions.map(item=>Number(item.startsAt.slice(11,13)))])).sort((a,b)=>a-b);return <section className="mobile-calendar-day" key={day.date}><header><span>{dateObj.toLocaleDateString("en-US",{weekday:"short"}).toUpperCase()}</span><strong>{dateObj.getDate()}</strong><small>{dateObj.toLocaleDateString("en-US",{month:"short"})}</small></header><div>{visibleHours.length?visibleHours.map((hour)=>{const {session,status}=statusFor(day.date,hour);return <button key={hour} className={status} onClick={()=>onSlotClick(day.date,hour,session)} aria-label={`${day.date} ${hour}:00 ${status}`}><time>{String(hour).padStart(2,"0")}:00</time></button>;}):<p>No open hours</p>}</div></section>;})}</div>
    <div className="wide-calendar-shell">
      <section className="wide-month-panel" aria-label={`${monthLabel} month overview`}>
        <div className="wide-calendar-week">{["MON","TUE","WED","THU","FRI","SAT","SUN"].map(day=><span key={day}>{day}</span>)}</div>
        <div className="wide-calendar-month">{cells.map((cell,index)=>{const counts=countsByDate.get(cell.date);return cell.inMonth?<button type="button" className={`${cell.date===selectedDate?"selected":""} ${cell.date===today?"today":""}`} key={cell.date} onClick={()=>setSelectedDate(cell.date)} aria-pressed={cell.date===selectedDate}><b>{cell.day}</b><span>{counts?.open??0} open</span><small>{counts?.booked??0} booked</small></button>:<div className="muted" key={index}><b>{cell.day}</b></div>;})}</div>
      </section>
      <aside className="wide-day-panel" aria-label="Selected day hours">
        <header><div><span>{selectedDateObj.toLocaleDateString("en-US",{weekday:"long"})}</span><strong>{selectedDateObj.toLocaleDateString("en-US",{month:"long",day:"numeric"})}</strong></div><small>{selectedAvailability.length} open · {selectedSessions.length} booked</small></header>
        <div className="wide-hour-grid">{Array.from({length:24},(_,hour)=>{const {session,status}=statusFor(selectedDate,hour);return <button key={hour} className={status} onClick={()=>onSlotClick(selectedDate,hour,session)} aria-label={`${selectedDate} ${hour}:00 ${status}`}><time>{String(hour).padStart(2,"0")}:00</time></button>;})}</div>
      </aside>
    </div>
  </div>;
}

function todayKey(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Jakarta",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());}
function monthCells(selectedDate:string){
  const [year,month]=selectedDate.split("-").map(Number);
  const first=new Date(year,month-1,1);
  const daysInMonth=new Date(year,month,0).getDate();
  const leading=(first.getDay()+6)%7;
  const total=Math.ceil((leading+daysInMonth)/7)*7;
  return Array.from({length:total},(_,index)=>{
    const date=new Date(year,month-1,index-leading+1);
    const inMonth=date.getMonth()===month-1;
    const day=date.getDate();
    const value=inMonth?`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(day).padStart(2,"0")}`:"";
    return {day,inMonth,date:value};
  });
}
