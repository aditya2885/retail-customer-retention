// Build the editable Power BI project and README heatmap from the published SQL result.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const csv = readFileSync('cohorts.csv', 'utf8').trim().split(/\r?\n/);
const rows = csv.slice(1).map(line => {
  const [month, ...numbers] = line.split(',');
  return [month.slice(0, 7), ...numbers.map(Number)];
});
const project = 'RetailRetention';
const report = project + '.Report';
const model = project + '.SemanticModel';
const page = 'CohortOverview';
const table = 'Cohorts';
const horizons = [30, 60, 90];
const fieldNames = ['Month', 'Buyers', 'Repeat30', 'Repeat60', 'Repeat90', 'NetGBP'];
const percentages = horizons.map(d => 'Day ' + d);
const names = ['Month', 'Customers', ...percentages, 'Net revenue'];
const ramp = ['#e8f5ef','#cce9dd','#a5d8c5','#79c4aa','#52ad91','#2e957d'];
const shade = rate => ramp[Math.max(0, Math.min(5, Math.floor(rate * 10)))];
function save(path, obj) {
  const file = join(project, path);
  mkdirSync(dirname(file), {recursive:true});
  writeFileSync(file, JSON.stringify(obj, null, 2) + '\n');
}

save(project + '.pbip', {version:'1.0', artifacts:[{report:{path:report}}], settings:{enableAutoRecovery:true}});
save(report + '/definition.pbir', {version:'4.0', datasetReference:{byPath:{path:'../' + model}}});
save(model + '/definition.pbism', {version:'1.0',settings:{}});
const measures = [
  {name:'Customers', expression:'SUM(Cohorts[Buyers])', formatString:'#,0'},
  ...horizons.map((d,i) => ({name:percentages[i], expression:'DIVIDE(SUM(Cohorts[Repeat' + d + ']), [Customers])', formatString:'0.0%'})),
  {name:'Net revenue', expression:'SUM(Cohorts[NetGBP])',formatString:'£#,0.00'},
  ...percentages.map(name => ({name:name + ' colour', isHidden:true, expression:
    'SWITCH(TRUE(), ' + ramp.slice(0,-1).map((color,i) => '[' + name + '] < ' + (i+1)/10 + ', "' + color + '"').join(', ') + ', "' + ramp.at(-1) + '")'}))
];
const mRows = rows.map(([month,...values]) => '{"' + month + '",' + values.join(',') + '}');
save(model + '/model.bim', {name:project, compatibilityLevel:1567, model:{culture:'en-GB',
  tables:[{name:table, columns:fieldNames.map((name,i) => ({name,sourceColumn:name,
    dataType:i===0?'string':i===5?'decimal':'int64', summarizeBy:'none'})),
    partitions:[{name:table,mode:'import',source:{type:'m',expression:
      '#table(type table [Month=text, Buyers=Int64.Type, Repeat30=Int64.Type, Repeat60=Int64.Type, Repeat90=Int64.Type, NetGBP=Currency.Type], {' + mRows.join(',') + '})'}}],measures}]}});
const schema = (kind, version) => 'https://developer.microsoft.com/json-schemas/fabric/item/report/definition/' + kind + '/' + version + '/schema.json';
const def = report + '/definition/';
save(def + 'version.json', {$schema:schema('versionMetadata','1.0.0'),version:'2.0.0'});
save(def + 'report.json', {$schema:schema('report','2.0.0'),themeCollection:{baseTheme:{name:'CY24SU06',reportVersionAtImport:'5.55',type:'SharedResources'}}});
save(def + 'pages/pages.json', {$schema:schema('pagesMetadata','1.0.0'),pageOrder:[page],activePageName:page});
save(def + 'pages/' + page + '/page.json', {$schema:schema('page','2.0.0'),name:page,displayName:'90-day retention',displayOption:'FitToPage',width:960,height:480});
const field = name => ({[name==='Month'?'Column':'Measure']:{Expression:{SourceRef:{Entity:table}},Property:name}});
const literal = value => ({expr:{Literal:{Value:"'" + value + "'"}}});
save(def + 'pages/' + page + '/visuals/RetentionTable/visual.json', {
  $schema:schema('visualContainer','2.1.0'),name:'RetentionTable',
  position:{x:20,y:20,z:0,width:920,height:435,tabOrder:0},
  visual:{visualType:'tableEx',query:{queryState:{Values:{projections:names.map(name => ({
    field:field(name),queryRef:table + '.' + name,nativeQueryRef:name
  }))}},sortDefinition:{sort:[{field:field('Month'),direction:'Ascending'}]}},
  objects:{values:percentages.map(name => ({selector:{metadata:table + '.' + name},
    properties:{backColor:{solid:{color:{expr:field(name + ' colour')}}}}}))},
  visualContainerObjects:{title:[{properties:{show:{expr:{Literal:{Value:'true'}}},
    text:literal('Customer retention by first purchase month')}}]}}});

const fmt = new Intl.NumberFormat('en-GB');
const money = new Intl.NumberFormat('en-GB',{style:'currency', currency:'GBP',maximumFractionDigits:0});
const svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 850 475" role="img" aria-labelledby="title"><title id="title">Cumulative repeat purchase rates by cohort</title><rect width="850" height="475" fill="#fafcfb"/><g font-family="Segoe UI,Arial" fill="#173d35">',
  '<text x="24" y="38" font-size="24" font-weight="700">When do retail customers buy again?</text>',
  '<text x="24" y="64" font-size="14">Share of each monthly cohort with a second purchase by each horizon</text>'];
const xs = [25,165,275,404,534,680];
['First purchase','Customers','By day 30','By day 60','By day 90','90-day net revenue'].forEach((s,i) => svg.push('<text x="'+xs[i]+'" y="106" font-size="14" font-weight="600">'+s+'</text>'));
rows.forEach(([month,count,r30,r60,r90,revenue],index) => {
  const y = 134 + index*35;
  const rates = [r30,r60,r90].map(n => n/count);
  rates.forEach((rate,i) => svg.push('<rect x="'+(xs[i+2]-8)+'" y="'+(y-19)+'" width="112" height="30" rx="4" fill="'+shade(rate)+'"/>'));
  [month,fmt.format(count),...rates.map(r=>(r*100).toFixed(1)+'%'),money.format(revenue)].forEach((s,i)=>svg.push('<text x="'+xs[i]+'" y="'+y+'" font-size="15">'+s+'</text>'));
});
svg.push('<text x="24" y="455" font-size="12">UCI Online Retail · Complete acquisition cohorts · Revenue includes signed credits</text></g></svg>');
writeFileSync('retention.svg', svg.join('\n'));

