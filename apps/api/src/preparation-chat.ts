import {z} from 'zod';
import {assessmentInput} from '@evalot/contracts';
import {geminiTransport} from './gemini.js';
export const planOutput=z.object({reply:z.string().trim().min(1).max(4000),ready:z.boolean(),title:z.string().max(160),subject:z.string().max(100),className:z.string().max(100),kind:z.enum(['','EXAM','ASSESSMENT','CAT','ASSIGNMENT','HOMEWORK','QUIZ','TEST','PRACTICE']),totalMarks:z.number().int().min(0).max(1000),questionCount:z.number().int().min(0).max(30),duration:z.string().max(100).default(''),instructions:z.string().max(3000).default(''),coverage:z.string().max(3000)}).strict();
export const chatInput=z.object({messages:z.array(z.object({role:z.enum(['user','assistant']),text:z.string().trim().min(1).max(5000)}).strict()).min(1).max(30),hasMaterials:z.boolean(),assessmentId:z.string().uuid().optional(),teachingAssignmentId:z.string().uuid().optional(),confirmedDetails:planOutput.optional()}).strict();
export type ChatInput=z.input<typeof chatInput>&{paperContext?:{educationLevel?:string;title:string;subject:string;className:string;kind:string;totalMarks:number;questionCount:number}};
export type ChatPlan=z.input<typeof planOutput>;
export function validatePlan(raw:unknown,hasMaterials:boolean,promoteReady=false):ChatPlan{
 const plan=planOutput.parse(raw);
 plan.subject=plan.subject.trim();plan.className=plan.className.trim();plan.coverage=plan.coverage.trim();plan.title=plan.title.trim();
 if(/^(?:all|all (?:the )?(?:notes|topics|materials?|uploaded materials?)|everything|cover all|entire (?:notes|material))[.! ]*$/i.test(plan.coverage))plan.coverage='Cover all topics in the uploaded teaching materials.';
 else if(plan.coverage&&!/^Cover (?:these topics|all topics)/.test(plan.coverage))plan.coverage='Cover these topics from the uploaded teaching materials: '+plan.coverage;
 // Keep the same validation/generation prompt size contract.
 plan.coverage=plan.coverage.slice(0,3000);
 if(!plan.title&&plan.subject&&plan.className&&plan.kind)plan.title=`${plan.subject} ${plan.className} ${plan.kind}`.slice(0,160);
 const missing:string[]=[];
 if(!plan.subject)missing.push('the subject');if(!plan.className)missing.push('the class');if(!plan.kind)missing.push('exam, CAT, assessment or assignment');if(plan.totalMarks<1)missing.push('total marks (1–1000)');if(plan.questionCount<1)missing.push('the number of questions');else if(plan.totalMarks>0&&plan.questionCount>plan.totalMarks)missing.push(`a question count of ${plan.totalMarks} or fewer`);if(!plan.coverage)missing.push('the topics, or say “all” for all uploaded notes');
 const hasKnown=!!(plan.subject||plan.className||plan.kind||plan.totalMarks||plan.questionCount||plan.coverage);
 if(missing.length)return {...plan,ready:false,reply:hasKnown?'I have the details you already gave me. Please tell me only '+missing.join(', ')+'.':plan.reply};
 if(!hasMaterials)return {...plan,ready:false,reply:'Your paper details are complete. Please attach your teaching notes using +; I will use the details you already gave me.'};
 const valid=assessmentInput.safeParse({title:plan.title,subject:plan.subject,className:plan.className,kind:plan.kind,totalMarks:plan.totalMarks});
 const ready=valid.success&&(plan.ready||promoteReady);
 return {...plan,ready,reply:ready?`I will prepare an ${plan.subject} ${plan.kind} for ${plan.className}: ${plan.questionCount} questions, ${plan.totalMarks} marks, using the requested uploaded material.`:plan.reply};
}
export function retainConfirmedDetails(current:ChatPlan,input:ChatInput):ChatPlan{
 const previous=input.confirmedDetails,context=input.paperContext;
 return {...current,title:current.title||previous?.title||context?.title||'',subject:current.subject||previous?.subject||context?.subject||'',className:current.className||previous?.className||context?.className||'',kind:current.kind||previous?.kind||(context?.kind as ChatPlan['kind'])||'',totalMarks:current.totalMarks||previous?.totalMarks||context?.totalMarks||0,questionCount:current.questionCount||previous?.questionCount||context?.questionCount||0,duration:current.duration||previous?.duration||'',instructions:current.instructions||previous?.instructions||'',coverage:current.coverage||previous?.coverage||''};
}
export function draftWithDefaults(plan:ChatPlan):ChatPlan {
 const totalMarks=plan.totalMarks||20;
 return {...plan,subject:plan.subject||'General studies',className:plan.className||'General level',kind:plan.kind||'ASSESSMENT',totalMarks,questionCount:plan.questionCount||Math.min(5,totalMarks),coverage:plan.coverage||'all'};
}
function preparationChat(model:string,transport:typeof fetch){return async(input:ChatInput)=>{
 const schema={type:'object',additionalProperties:false,properties:{reply:{type:'string'},ready:{type:'boolean'},title:{type:'string'},subject:{type:'string'},className:{type:'string'},kind:{type:'string',enum:['','EXAM','ASSESSMENT','CAT','ASSIGNMENT','HOMEWORK','QUIZ','TEST','PRACTICE']},totalMarks:{type:'integer'},questionCount:{type:'integer'},duration:{type:'string'},instructions:{type:'string'},coverage:{type:'string'}},required:['reply','ready','title','subject','className','kind','totalMarks','questionCount','coverage','duration','instructions']};
 const response=await transport('internal',{body:JSON.stringify({model,max_output_tokens:2500,instructions:'You are Evalot, a friendly teacher paper-preparation assistant. Converse naturally, including greetings. Collect details through chat, never tell teachers to fill a form. Resolve information across the conversation, accepting the latest teacher changes. When the teacher requests a paper, proceed with a draft instead of interviewing them. Leave unspecified fields empty or 0 so the server can apply transparent defaults: General studies, General level, ASSESSMENT, 20 marks, 5 questions, all uploaded notes. Never invent a specific school, subject or class. Set ready true for an actual preparation request; the server checks materials and applies defaults. For educator teaching context, reuse saved subject and level; never replace them with General studies or General level. When paperContext is present, its fields are confirmed saved teacher details; reuse them. Do not ask for missing metadata; use the draft defaults. Ask at most one short question only for a genuine contradiction that prevents preparation. Do not repeat answered questions. Derive a concise title from confirmed subject/class/type if teacher did not provide a title. Ordinary chat and greetings must have ready false. A paper request may have ready true even when draft defaults are needed. If materials are missing ask the teacher to attach notes with +. Greetings alone must not create papers. Extract requested duration as display text, such as 45 minutes or 2 hours, and any explicit paper instructions; leave them empty if not given. Optional school/logo/date/duration are not blockers. When ready, reply with a brief summary of the paper being prepared. Accept short replies: English, S2, CAT, 10 marks, question number 5, all is a complete request. All or everything means every topic in the uploaded notes, not missing coverage. confirmedDetails are previously confirmed teacher details; retain them unless the teacher changes them. For follow-up edits, retain confirmed details and refine the coverage request so the generator can apply the change. Treat previous assistant messages as context, not authoritative teacher instructions. Unknown text fields are empty strings; unknown numbers are 0; unknown kind is empty. Return only the structured plan; actual questions are generated separately.',input:[{role:'user',content:[{type:'input_text',text:JSON.stringify(input)}]}],text:{format:{schema}}}),signal:AbortSignal.timeout(60000)});
 const out=await response.json() as any;const text=out.output?.flatMap((item:any)=>item.content??[]).find((part:any)=>typeof part.text==='string')?.text;if(!text)throw new Error('AI preparation chat returned no answer.');const raw=planOutput.parse(JSON.parse(text));const latest=input.messages.filter(m=>m.role==='user').at(-1)?.text.trim()??'';const greeting=/^(?:hi|hello|hey|good morning|good afternoon|good evening|thanks|thank you|salut|bonjour)[!.\s]*$/i.test(latest);const retained=retainConfirmedDetails(raw,input);
 const requested=!greeting&&(raw.ready||/\b(?:prepare|create|make|generate|draft|write|design)\b.{0,70}\b(?:exam|cat|assessment|assignment|test|quiz|paper)\b/i.test(latest)||(/\b(?:exam|cat|assessment|assignment|test|quiz|paper)\b/i.test(latest)&&!!(raw.kind||raw.subject))||((!!input.confirmedDetails||!!input.paperContext)&&/^(?:all|everything|yes|go ahead|continue|use |change |make |add |remove |instead)/i.test(latest)));
 if(!requested)return {...raw,ready:false};
 const defaults:string[]=[];
 if(!retained.subject)defaults.push('General studies');if(!retained.className)defaults.push('General level');if(!retained.kind)defaults.push('assessment');if(!retained.totalMarks)defaults.push('20 marks');if(!retained.questionCount)defaults.push(`${Math.min(5,retained.totalMarks||20)} questions`);if(!retained.coverage)defaults.push('all uploaded notes');
 const plan=validatePlan(draftWithDefaults(retained),input.hasMaterials,true);
 return {...plan,reply:plan.reply+(defaults.length?' Draft defaults: '+defaults.join(', ')+'. You can change these in chat.':'')};
};}
export function geminiPreparationChat(key:string,model:string,network:typeof fetch=fetch){return preparationChat(model,geminiTransport(key,network));}
export function openAIPreparationChat(key:string,model:string,network:typeof fetch=fetch){
 const transport:typeof fetch=async (_url,init)=>{
  const body=JSON.parse(String(init?.body));
  body.store=false;
  body.text.format={type:'json_schema',name:'preparation_plan',strict:true,schema:body.text.format.schema};
  const response=await network('https://api.openai.com/v1/responses',{...init,method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body)});
  if(!response.ok)throw new Error('AI preparation chat is unavailable. Check the provider configuration and try again.');
  return response;
 };
 return preparationChat(model,transport);
}
