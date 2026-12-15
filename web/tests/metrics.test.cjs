// Run from web with node --test tests/metrics.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript'), fs=require('node:fs');
function compile(path, env) {
  const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
  const exported={};
  new Function('exports',...Object.keys(env),code)(exported,...Object.values(env));
  return exported;
}
test('only an anonymous allowlisted event reaches the project', async()=>{
  const calls=[];
  const schema=compile('src/lib/measurement.ts',{});
  const {POST}=compile('src/app/api/metrics/route.ts',{
    require:()=>schema,process:{env:{POSTHOG_PROJECT_TOKEN:'test'}},
    fetch:async(url,opts)=>{calls.push(JSON.parse(opts.body));return {ok:true}}
  });
  const base='https://truebulkbill.com.au';
  const post=(fields,headers={})=>{
    const body=JSON.stringify({event:'clinic_action_clicked',page:'clinic',action:'call',
      sid:crypto.randomUUID(),...fields});
    return POST(new Request(base+'/api/metrics',{method:'POST',body,headers:{
      origin:base,'content-type':'application/json','content-length':String(body.length),...headers}}));
  };
  await post({query:'secret',position:'secret',phone:'secret',url:'secret',note:'secret'});
  await post({page:'secret'});
  await post({event:'secret'});
  await post({sid:'secret'});
  await post({},{'sec-gpc':'1'});
  await post({},{origin:'https://other.example'});
  await post({},{'user-agent':'Googlebot'});
  assert.equal(calls.length,1);
  assert(!JSON.stringify(calls).includes('secret'));
  assert.equal(calls[0].properties.action,'call');
  assert.equal(calls[0].properties.$geoip_disable,true);
});
