// Only used in temporary QA directories. Deliberately put the new client first
// independently of the production sorter, then hide the configured opening.
export function fallbackFixture(data,key){
 const variant=structuredClone(data);
 const entries=Object.values(variant.projects);
 const client=structuredClone(entries.find(p=>p.type==='client'));
 for(const field of ['testimonial','solutionPreview','featuredRank','featuredImage'])delete client[field];
 const rank=Math.min(...entries.map(p=>p.rank))-1;
 variant.projects[key]={...client,rank,enabled:true};
 variant.projects['solucao-nova']={...structuredClone(client),type:'solution',enabled:true,title:'Solução própria OT'};
 variant.projects[variant.initialProject].enabled=false;
 return variant;
}
