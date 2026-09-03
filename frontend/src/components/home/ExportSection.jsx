import React from 'react'
import { Download } from 'lucide-react'
import { Reveal } from '../Reveal'
import LoadingSpinner from '../LoadingSpinner'
import { SH, SEC, W, card, INP } from './HomeCommon'

export default function ExportSection({
  exType,
  exDate,
  exLd,
  setExType,
  setExDate,
  doExport
}) {

  const getWeekString = (dStr) => {
    if (!dStr || dStr.length < 10) return '';
    const [y, m, d] = dStr.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    if (isNaN(dateObj.getTime())) return '';
    dateObj.setDate(dateObj.getDate() + 4 - (dateObj.getDay()||7));
    const yearStart = new Date(dateObj.getFullYear(),0,1);
    const weekNo = Math.ceil(( ( (dateObj - yearStart) / 86400000) + 1)/7);
    return `${dateObj.getFullYear()}-W${weekNo.toString().padStart(2, '0')}`;
  }

  const handleWeekChange = (e) => {
    const val = e.target.value;
    if (!val) {
      const today = new Date();
      const yy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      setExDate(`${yy}-${mm}-${dd}`);
      return;
    }
    const [year, week] = val.split('-W');
    const d = new Date(year, 0, 1 + (week - 1) * 7);
    d.setDate(d.getDate() - d.getDay() + 1);
    const yy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    setExDate(`${yy}-${mm}-${dd}`);
  }

  const handleTypeChange = (t) => {
    setExType(t);
    const today = new Date();
    const yy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    if (t === 'month') {
      setExDate(`${yy}-${mm}`);
    } else {
      setExDate(`${yy}-${mm}-${dd}`);
    }
  }
  return (
    <section id="export" style={SEC()}>
      <div style={W}>
        <Reveal><SH icon={<Download size={20} />} title="Export ຂໍ້ມູນ"/></Reveal>
        <Reveal>
          <div style={{...card,padding:28,maxWidth:500}}>
            <div style={{fontSize:13,color:'var(--secondary-text)',marginBottom:24}}>ເລືອກຊ່ວງເວລາທີ່ຕ້ອງການ Export ເປັນໄຟລ໌ Excel (.xlsx) ເພື່ອລາຍງານ</div>
            <div style={{display:'flex',flexDirection:'column',gap:16}}>
              <div style={{display:'flex',gap:8}}>
                {['month','week'].map(t=>(
                  <button key={t} onClick={()=>handleTypeChange(t)} style={{flex:1,padding:'10px',borderRadius:10,fontSize:13,fontWeight:700,border:'none',cursor:'pointer',fontFamily:'inherit',background:exType===t?'var(--primary)':'var(--surface-2)',color:exType===t?'var(--text-on-primary)':'var(--secondary-text)',boxShadow:exType===t?'var(--shadow-action)':'none',transition:'all .2s'}}>
                    {t==='month'?'ລາຍເດືອນ':'ລາຍອາທິດ'}
                  </button>
                ))}
              </div>
              <div>
                <div style={{fontSize:11,fontWeight:700,color:'var(--secondary-text)',marginBottom:6,textTransform:'uppercase'}}>{exType==='month'?'ເລືອກເດືອນ':'ເລືອກອາທິດ'}</div>
                {exType === 'month' ? (
                  <input type="month" value={exDate.length >= 7 ? exDate.slice(0,7) : exDate} onChange={e=>setExDate(e.target.value)} style={INP}/>
                ) : (
                  <input type="week" value={getWeekString(exDate)} onChange={handleWeekChange} style={INP}/>
                )}
              </div>
              <button onClick={doExport} disabled={exLd} style={{padding:'12px',borderRadius:12,background:'var(--primary)',color:'var(--text-on-primary)',border:'none',fontSize:14,fontWeight:700,cursor:'pointer',marginTop:8,display:'flex',alignItems:'center',justifyContent:'center',gap:8,boxShadow:'var(--shadow-action)'}}>
                {exLd ? <LoadingSpinner size={18} color="var(--text-on-primary)"/> : <><Download size={18}/> ດາວໂຫຼດ Excel</>}
              </button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}
