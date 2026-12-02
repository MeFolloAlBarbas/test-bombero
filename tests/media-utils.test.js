import test from 'node:test';
import assert from 'node:assert/strict';
import {sniffMediaBytes,EDITOR_MEDIA_MAX_BYTES} from '../monkey/media-utils.js';

const bytes=(...values)=>Uint8Array.from(values);

test('identifica formatos multimedia mediante firmas binarias',()=>{
  const cases=[
    [bytes(0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a),'image/png','png','image'],
    [bytes(0xff,0xd8,0xff,0x00),'image/jpeg','jpg','image'],
    [new TextEncoder().encode('GIF89a'),'image/gif','gif','image'],
    [new TextEncoder().encode('RIFFxxxxWEBP'),'image/webp','webp','image'],
    [new TextEncoder().encode('ID3xxxx'),'audio/mpeg','mp3','audio'],
    [bytes(0xff,0xfb,0x90),'audio/mpeg','mp3','audio'],
    [new TextEncoder().encode('OggSxxxx'),'audio/ogg','ogg','audio'],
    [new TextEncoder().encode('RIFFxxxxWAVE'),'audio/wav','wav','audio'],
    [new TextEncoder().encode('xxxxftypisom'),'video/mp4','mp4','video'],
    [bytes(0x1a,0x45,0xdf,0xa3),'video/webm','webm','video']
  ];
  for(const [input,mime,ext,tag] of cases)assert.deepEqual(sniffMediaBytes(input),{mime,ext,tag});
});

test('rechaza archivos vacíos, firmas falsas y formatos no admitidos',()=>{
  for(const input of [new Uint8Array(),new TextEncoder().encode('not a picture'),bytes(0x89,0x50,0x4e,0x47,0,0,0,0)])assert.throws(()=>sniffMediaBytes(input),/Formato multimedia no admitido/);
});

test('el límite de adjunto está definido en 64 MiB',()=>assert.equal(EDITOR_MEDIA_MAX_BYTES,64*1024**2));
