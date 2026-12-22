import {it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import request from 'supertest';
import {createApp} from '../src/app';
import type {Store} from '../src/db';
it('lists only the educator’s archive and labels missing terms',async()=>{const db=new PGlite();try{
 for(const f of (await readdir(new URL('../migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL('../migrations/'+f,import.meta.url),'utf8'));
 const owner=randomUUID(),other=randomUUID(),assessment=randomUUID(),otherAssessment=randomUUID();await db.query('INSERT INTO teachers(id,display_name) VALUES($1,$2),($3,$4)',[owner,'One',other,'Two']);
 for(const [id,teacher] of [[assessment,owner],[otherAssessment,other]])await db.query('INSERT INTO assessments(id,teacher_id,title,subject,class_name,total_marks) VALUES($1,$2,$3,$4,$5,$6)',[id,teacher,'Paper','English','S2',20]);
 for(const [aid,teacher] of [[assessment,owner],[otherAssessment,other]])await db.query('INSERT INTO correction_sessions(id,teacher_id,assessment_id,name,mode,guide) VALUES($1,$2,$3,$4,$5,$6)',[randomUUID(),teacher,aid,'Exam','INDIVIDUAL',JSON.stringify({className:'S2',subject:'English'})]);
 const store:Store={query:(q,p)=>db.query(q,p),connect:async()=>({query:(q,p)=>db.query(q,p),release(){}})};const app=createApp(store,owner),response=await request(app).get('/api/correction/archive');expect(response.status).toBe(200);expect(response.body).toHaveLength(1);expect(response.body[0]).toMatchObject({className:'S2',term:'Not specified',assignmentId:null});
 const sessions=(await db.query('SELECT id,teacher_id FROM correction_sessions')).rows as {id:string;teacher_id:string}[];for(const session of sessions)await db.query('INSERT INTO correction_publications(id,session_id,version,rows) VALUES($1,$2,1,$3)',[randomUUID(),session.id,JSON.stringify([{studentId:randomUUID(),name:'Student',registration:'1',marks:10,maximum:20}])]);
 const published=await request(app).get('/api/correction/published');expect(published.status).toBe(200);expect(published.body).toHaveLength(1);expect(published.body[0].sessionId).toBe(sessions.find(s=>s.teacher_id===owner)?.id);
 }finally{await db.close();}},30000);
