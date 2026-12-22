import {it,expect} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFile,readdir} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import request from 'supertest';
import {createApp} from '../src/app';
import type {Store} from '../src/db';
it('keeps proof private and requires another verified administrator to approve',async()=>{const db=new PGlite();try{
 for(const f of (await readdir(new URL('../migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort())await db.exec(await readFile(new URL('../migrations/'+f,import.meta.url),'utf8'));
 const owner=randomUUID(),other=randomUUID(),admin=randomUUID();for(const [id,name] of [[owner,'Leader'],[other,'Educator'],[admin,'Admin']])await db.query('INSERT INTO teachers(id,display_name) VALUES($1,$2)',[id,name]);await db.query('INSERT INTO admin_accounts(teacher_id) VALUES($1)',[admin]);
 const store:Store={query:(q,p)=>db.query(q,p),connect:async()=>({query:(q,p)=>db.query(q,p),release(){}})},app=createApp(store,owner),stranger=createApp(store,other),reviewer=createApp(store,admin),png=await sharp({create:{width:2,height:2,channels:3,background:'white'}}).png().toBuffer();
 const profile={name:'Jean Doe',role:'DOS',phone:'0780000000',email:'dos@school.test',system:'TVET',institution:'Example School',campus:'',faculty:'',department:'',code:'ABC123',district:'Huye',sector:'Ngoma',staff:19,students:600};
 expect((await request(app).post('/api/organizations/requests').field('profile',JSON.stringify(profile))).status).toBe(422);
 const submitted=await request(app).post('/api/organizations/requests').field('profile',JSON.stringify(profile)).attach('proof',png,'proof.png').attach('logo',png,'logo.png');expect(submitted.status).toBe(201);const id=submitted.body.id;expect(submitted.body.status).toBe('PENDING');
 expect((await request(stranger).get('/api/organizations/my')).body).toEqual([]);expect((await request(stranger).get(`/api/admin/organizations/${id}/document/proof`)).status).toBe(403);expect((await request(app).get(`/api/organizations/${id}/logo`)).status).toBe(404);expect((await request(reviewer).get(`/api/admin/organizations/${id}/document/proof`)).status).toBe(200);
 await db.query('INSERT INTO admin_accounts(teacher_id) VALUES($1)',[owner]);expect((await request(app).post(`/api/admin/organizations/${id}/decision`).send({revision:0,approve:true,verified:true,reason:'Self approval attempt'})).status).toBe(403);expect((await request(reviewer).post(`/api/admin/organizations/${id}/decision`).send({revision:0,approve:true,verified:false,reason:'Checked document'})).status).toBe(422);expect((await request(reviewer).post(`/api/admin/organizations/${id}/decision`).send({revision:0,approve:true,verified:true,reason:'Confirmed with school'})).status).toBe(200);expect((await request(app).get('/api/organizations/my')).body[0].status).toBe('APPROVED');expect((await request(app).get(`/api/organizations/${id}/logo`)).status).toBe(200);expect((await request(stranger).get(`/api/organizations/${id}/logo`)).status).toBe(404);expect((await request(reviewer).post(`/api/admin/organizations/${id}/decision`).send({revision:0,approve:true,verified:true,reason:'Confirmed with school'})).status).toBe(409);
 }finally{await db.close();}},30000);
