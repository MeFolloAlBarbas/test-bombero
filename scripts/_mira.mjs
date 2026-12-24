// Solo lectura y dos sesiones de pago de prueba que se cierran al momento. No imprime claves ni identificadores.
import fs from 'node:fs';
const k=process.env.STRIPE_SECRET||'';if(!k.startsWith('sk_test_'))throw new Error('solo prueba');
const limpio=t=>String(t).replace(/\b(cus|price|txr|cs|sub|req|acct|prod)_[A-Za-z0-9_]+/g,'$1_…').replace(/sk_\w+/g,'sk_…');
let V,VER;const s=async(r,d,m='POST')=>{const x=await fetch('https://api.stripe.com/v1/'+r+(m==='GET'&&d?'?'+new URLSearchParams(d):''),{method:m,headers:{authorization:'Bearer '+k,...(VER&&{'stripe-version':VER}),'content-type':'application/x-www-form-urlencoded'},...(m!=='GET'&&d?{body:new URLSearchParams(d)}:{})}),j=await x.json();V=x.headers.get('stripe-version');return {ok:x.ok,e:j.error&&limpio(x.status+' '+j.error.code+' '+j.error.param+': '+j.error.message),j}};
const C=JSON.parse(fs.readFileSync(process.argv[2]))[0].results.map(x=>x.cliente);console.log('clientes guardados:',C.length);
const iva=(await s('tax_rates',{active:'true',limit:'100'},'GET')).j.data.find(t=>t.metadata?.app==='test-bombero');console.log('iva',!!iva);
const prueba=async(clave,c)=>{const p=(await s('prices',{'lookup_keys[]':clave,active:'true'},'GET')).j.data[0];if(!p)return 'sin precio';
  const r=await s('checkout/sessions',{mode:'subscription',locale:'es','allowed_payment_method_types[0]':'card','line_items[0][price]':p.id,'line_items[0][quantity]':'1','line_items[0][tax_rates][0]':iva.id,success_url:'https://mefolloalbarbas.es/',cancel_url:'https://mefolloalbarbas.es/','custom_text[submit][message]':'Has pedido empezar ya: al usarlo pierdes el derecho a desistir en 14 días. Puedes darte de baja cuando quieras en Perfil.',...(c&&{customer:c})});
  if(r.ok)await s('checkout/sessions/'+r.j.id+'/expire');return r.ok?'bien, métodos: '+JSON.stringify(r.j.payment_method_types||r.j.allowed_payment_method_types)+' total '+r.j.amount_total:r.e};
console.log('version de la cuenta:',V);
for(const x of ['ambos_mes','bcm_ambos_mes'])console.log(x,'sin cliente:',await prueba(x));
for(const [i,c] of C.entries()){const g=await s('customers/'+c,null,'GET');console.log('cliente',i+1,':',g.ok?(g.j.deleted?'borrado':'existe, reloj '+!!g.j.test_clock):g.e,'| pago:',await prueba('bcm_ambos_mes',c))}

VER=V;for(const x of ['mazos_mes','test_mes','ambos_mes','bcm_mazos_mes','bcm_test_mes','bcm_ambos_mes'])console.log('fijada',V,x,await prueba(x,C[0]));
const w=(await s('webhook_endpoints',{limit:'10'},'GET')).j.data;console.log('avisos:',w.map(x=>[x.api_version,x.status,x.enabled_events.length].join(' ')).join(' | '));
