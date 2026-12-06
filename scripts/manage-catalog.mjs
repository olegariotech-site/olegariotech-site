// Small local editor; never commits, merges, changes branch rules or publishes.
import {writeFileSync} from 'node:fs';
import {readCatalog,validateCatalog,catalogPath} from './catalog-lib.mjs';
const [command,kind,id,...args]=process.argv.slice(2);
const data=readCatalog();
if(command==='list'){
 for(const section of ['projects','products'])for(const [key,item]of Object.entries(data[section]))console.log(`${section}/${key}\t${item.enabled?'visível':'oculto'}\t${item.rank}\t${item.title}`);
}else if(command==='clone'){
 if(!['projects','products'].includes(kind)||!id||args.length!==1)throw Error('Use: node scripts/manage-catalog.mjs clone projects|products novo-id id-modelo');
 if(Object.hasOwn(data[kind],id))throw Error('ID already exists');
 const model=data[kind][args[0]];if(!model)throw Error('Model ID not found');
 const copy=structuredClone(model);copy.enabled=false;copy.rank=Math.max(...Object.values(data[kind]).map(p=>p.rank),0)+10;copy.title='Preencher nome do novo item';delete copy.featuredRank;delete copy.featuredImage;delete copy.testimonial;
 data[kind][id]=copy;validateCatalog(data);writeFileSync(catalogPath,JSON.stringify(data,null,2)+'\n');
 console.log(`Created ${kind}/${id}, hidden. Edit its content and media in data/catalog.json, then validate and build.`);
}else if(command==='validate'){
 validateCatalog(data);console.log('Catalog valid: links, image files, dimensions and fields.');
}else{
 console.log('Commands: list | validate | clone projects|products novo-id id-modelo\nThen edit data/catalog.json and run node scripts/build-showroom.mjs');
 process.exitCode=command?1:0;
}
