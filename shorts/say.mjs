import {KokoroTTS} from 'kokoro-js';import {env} from '@huggingface/transformers';import fs from 'fs';
env.allowRemoteModels=false;env.allowLocalModels=true;env.localModelPath=import.meta.dirname+'/models/';
const V={N:['am_fenrir',1.18],M:['am_puck',.88],K:['af_kore',1],G:['bm_george',1.02],B:['am_onyx',.95],S:['am_echo',1],W:['am_liam',1],A:['bf_emma',.95],E:['af_bella',1.02],Z:['am_puck',1]};
const ep=process.argv[2],D=import.meta.dirname,L=JSON.parse(fs.readFileSync(D+'/lines.json'))[ep];const t=await KokoroTTS.from_pretrained('kokoro',{dtype:'q8',device:'cpu'});
fs.mkdirSync(D+'/v',{recursive:true});for(let i=0;i<L.length;i++){let j=0;for(const s of L[i][1].split('[b]')){const a=await t.generate(s.trim(),{voice:V[L[i][0]][0],speed:V[L[i][0]][1]});a.save(`${D}/v/${ep}_${i}_${j++}.wav`)}}console.log(ep,'ok')
