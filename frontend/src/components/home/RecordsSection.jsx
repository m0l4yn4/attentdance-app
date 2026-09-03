import React, { useState } from 'react'
import { ClipboardList, ArrowUp, ChevronLeft, ChevronRight, XCircle } from 'lucide-react'
import { Reveal } from '../Reveal'
import LoadingSpinner from '../LoadingSpinner'
import { SH, SEC, W, card, INP, Badge } from './HomeCommon'
import { formatRelativeDate } from '../../utils/date'

export default function RecordsSection({
  recs,
  recMo,
  recDate,
  setRecMo,
  setRecDate,
}) {
  const [isWeekView, setIsWeekView] = useState(false);

  const getWeekBounds = (dateStr) => {
    if (!dateStr) return { start: '', end: '' };
    const [y, m, d] = dateStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const day = dateObj.getDay();
    const start = new Date(dateObj);
    start.setDate(dateObj.getDate() - (day === 0 ? 6 : day - 1));
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    
    const toStr = (dt) => {
      const yy = dt.getFullYear();
      const mm = String(dt.getMonth() + 1).padStart(2, '0');
      const dd = String(dt.getDate()).padStart(2, '0');
      return `${yy}-${mm}-${dd}`;
    }
    return { start: toStr(start), end: toStr(end) };
  }

  const { start: weekStart, end: weekEnd } = getWeekBounds(recDate);

  const displayedRecs = recDate 
    ? (isWeekView 
        ? recs.filter(r => r.date >= weekStart && r.date <= weekEnd) 
        : recs.filter(r => r.date === recDate)
      ) 
    : [];

  const groupedRecs = Object.values(displayedRecs.reduce((acc, curr) => {
    const memberKey = curr.member?.id || curr.memberId || curr.member?.studentId || curr.member?.name || Math.random();
    const key = `${curr.date}_${memberKey}`;
    if (!acc[key]) {
      acc[key] = {
        id: key,
        date: curr.date,
        member: curr.member,
        morning: null,
        afternoon: null
      };
    }
    if (curr.session === 'morning') acc[key].morning = curr;
    if (curr.session === 'afternoon') acc[key].afternoon = curr;
    return acc;
  }, {})).sort((a, b) => {
    if (a.date !== b.date) return new Date(b.date) - new Date(a.date);
    return a.member?.name?.localeCompare(b.member?.name || '');
  });

  const handleDateChange = (e) => {
    const d = e.target.value;
    if (d) {
      setRecDate(d);
      const m = d.slice(0, 7);
      if (m !== recMo) setRecMo(m);
    } else {
      const today = new Date();
      const yy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      const tStr = `${yy}-${mm}-${dd}`;
      setRecDate(tStr);
      if (`${yy}-${mm}` !== recMo) setRecMo(`${yy}-${mm}`);
    }
  }

  const changeDay = (days) => {
    if (!recDate) return;
    const [y, m, d] = recDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    
    dateObj.setDate(dateObj.getDate() + days);
    
    // Keep skipping if it lands on a weekend
    const step = days > 0 ? 1 : -1;
    while (dateObj.getDay() === 0 || dateObj.getDay() === 6) {
      dateObj.setDate(dateObj.getDate() + step);
    }
    
    const yy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    const newDate = `${yy}-${mm}-${dd}`;
    
    setRecDate(newDate);
    const newMo = newDate.slice(0, 7);
    if (newMo !== recMo) setRecMo(newMo);
  }

  return (
    <section id="records" style={SEC()}>
      <div style={W}>
        <Reveal>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:28,flexWrap:'wrap',gap:12}}>
            <SH icon={<ClipboardList size={20} />} title="ປະຫວັດການບັນທຶກ"/>
            <div style={{display:'flex',gap:10,alignItems:'center'}}>
              <div style={{display:'flex',alignItems:'center',background:'var(--surface-1)',borderRadius:10,border:'1px solid var(--border-soft)',overflow:'hidden'}}>
                <button onClick={()=>changeDay(-1)} style={{padding:'8px 12px',background:'none',border:'none',color:'var(--secondary-text)',cursor:'pointer',display:'flex',alignItems:'center'}} title="ມື້ວານ"><ChevronLeft size={18}/></button>
                <input type="date" value={recDate} onChange={handleDateChange} style={{...INP, border:'none', background:'transparent', borderRadius:0, width:130, padding:'8px 4px'}}/>
                <button onClick={()=>changeDay(1)} style={{padding:'8px 12px',background:'none',border:'none',color:'var(--secondary-text)',cursor:'pointer',display:'flex',alignItems:'center'}} title="ມື້ອື່ນ"><ChevronRight size={18}/></button>
              </div>
              <button 
                onClick={()=>setIsWeekView(!isWeekView)} 
                style={{
                  padding:'8px 12px',
                  borderRadius:10,
                  background: isWeekView ? 'var(--primary-a12)' : 'var(--surface-1)',
                  color: isWeekView ? 'var(--primary)' : 'var(--secondary-text)',
                  border:'1px solid var(--border-soft)',
                  cursor:'pointer',
                  fontWeight: 600
                }}>
                {isWeekView ? 'ເບິ່ງລາຍວັນ' : 'ເບິ່ງທັງອາທິດ'}
              </button>
            </div>
          </div>
        </Reveal>

        <div style={{display:'flex', flexDirection:'column', gap: 8}}>
          {groupedRecs.map((g,i)=>{
            const mAbsent = g.morning?.status === 'absent';
            const aAbsent = g.afternoon?.status === 'absent';
            const mEmpty = !g.morning;
            const aEmpty = !g.afternoon;
            const isAbsentAllDay = (mAbsent || mEmpty) && (aAbsent || aEmpty) && (g.morning || g.afternoon);

            return (
              <Reveal key={g.id} d={0.05 + Math.min(i, 8) * 0.02}>
                <div style={{...card, padding:'12px 16px', display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12, transition:'background .2s', cursor:'default'}} onMouseEnter={e=>e.currentTarget.style.background='var(--surface-2)'} onMouseLeave={e=>e.currentTarget.style.background='var(--surface-1)'}>
                  
                  <div style={{display:'flex', alignItems:'center', gap:12, minWidth: 200}}>
                    {g.member?.avatar ? (
                      <img src={g.member.avatar} style={{width:32, height:32, borderRadius:'50%', objectFit:'cover', flexShrink:0}} alt=""/>
                    ) : (
                      <div style={{width:32, height:32, borderRadius:'50%', background:g.member?.color ? g.member.color + '18' : 'var(--primary-a18)', color:g.member?.color||'var(--primary)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:14, fontWeight:700, flexShrink:0}}>
                        {g.member?.name?.[0]||'?'}
                      </div>
                    )}
                    <div>
                      <div style={{fontWeight:600, color:'var(--text-main)', fontSize:13}}>{g.member?.name}</div>
                      <div style={{fontSize:11, color:'var(--secondary-text)'}}>{g.member?.studentId} • {formatRelativeDate(g.date)}</div>
                    </div>
                  </div>

                  <div style={{display:'flex', alignItems:'center', gap:8}}>
                    {isAbsentAllDay ? (
                      <div style={{display:'inline-flex',alignItems:'center',gap:6,background:'var(--rose-a10)',padding:'6px 12px',borderRadius:8}}>
                        <XCircle size={14} style={{color:'var(--accent-rose)'}} />
                        <span style={{fontSize:11,fontWeight:700,color:'var(--accent-rose)'}}>ຂາດຮຽນໝົດມື້</span>
                      </div>
                    ) : (
                      <>
                        <div style={{display:'inline-flex',alignItems:'center',gap:6,background:'var(--surface-2)',padding:'6px 10px',borderRadius:8, opacity: g.morning ? 1 : 0.6}}>
                          <span style={{fontSize:11,color:'var(--secondary-text)'}}>ເຊົ້າ:</span>
                          {g.morning ? <Badge s={g.morning.status}/> : <span style={{fontSize:11,color:'var(--text-muted)',fontWeight:700}}>–</span>}
                        </div>
                        <div style={{display:'inline-flex',alignItems:'center',gap:6,background:'var(--surface-2)',padding:'6px 10px',borderRadius:8, opacity: g.afternoon ? 1 : 0.6}}>
                          <span style={{fontSize:11,color:'var(--secondary-text)'}}>ສວາຍ:</span>
                          {g.afternoon ? <Badge s={g.afternoon.status}/> : <span style={{fontSize:11,color:'var(--text-muted)',fontWeight:700}}>–</span>}
                        </div>
                      </>
                    )}
                  </div>
                  
                </div>
              </Reveal>
            )
          })}
          {groupedRecs.length===0&&<div style={{padding:60,textAlign:'center',color:'var(--text-muted)'}}><p>{isWeekView ? 'ບໍ່ມີຂໍ້ມູນໃນອາທິດນີ້' : 'ບໍ່ມີຂໍ້ມູນໃນມື້ນີ້'}</p></div>}
        </div>
        
      </div>
    </section>
  )
}
