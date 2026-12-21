import {hasCurrentEvidenceReview,type CorrectionSession} from '@evalot/contracts';

export function EvidenceRepository({session,onOpen,busy}:{session:CorrectionSession;onOpen:(id:string)=>void;busy:boolean}){
 const root='/api/correction/sessions/'+session.id;
 return <details className="panel evidence-repository">
  <summary>Exam archive · student evidence</summary>
  <p>{session.guide.className} · {session.guide.subject} · {session.name}</p>
  <p>Open a student folder to see the original pages, marking guide and marking booklet.</p>
  <p><a href={root+'/evidence'}>Download assessment evidence record</a>{session.files.filter(f=>f.kind!=='PAGE').map(f=><span key={f.id}> · <a href={root+'/files/'+f.id} target="_blank" rel="noreferrer">{f.kind==='QUESTION'?'Question paper':'Marking guide'}</a></span>)}</p>
  {session.students.length===0?<p>No student papers have been added yet.</p>:<div className="marks-table-wrap"><table className="marks-table"><thead><tr><th>Student folder</th><th>Original pages</th><th>Review</th><th>Open or download</th></tr></thead><tbody>{session.students.map((s,i)=><tr key={s.id}><td>📁 {s.name||'Student '+(i+1)}<small>{s.registration}</small></td><td>{session.files.filter(f=>f.studentId===s.id).reduce((n,f)=>n+f.pageCount,0)}</td><td>{hasCurrentEvidenceReview(s)?'Approved':'Review required'}{s.reviewedAt&&<small>{new Date(s.reviewedAt).toLocaleString()}</small>}</td><td><button type="button" className="text-button" disabled={busy} onClick={()=>onOpen(s.id)}>Open corrected paper</button> · <a href={root+'/students/'+s.id+'/evidence'}>Download folder</a></td></tr>)}</tbody></table></div>}
  <p className="hint">The student download includes original files and a printable booklet. Keep a secure backup in line with your institution's evidence requirements.</p>
 </details>;
}
