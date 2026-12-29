const field=document.querySelector('#query'), category=document.querySelector('#category');
const list=document.querySelector('#results'), status=document.querySelector('#match-count');
const normalize=value=>value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
// Words that carry no search meaning on their own, as in "how big a screen".
const filler=new Set('a an and are can do does for how i in is it me my of on the to what with'.split(' '));
// Plain words match from the start of a word, with or without a plural s.
const plainHas=(terms,word)=>terms.some(term=>term.startsWith(word)||word===term+'s');
function render(records) {
  const typed=normalize(field.value).split(' ').filter(Boolean),meaning=typed.filter(word=>!filler.has(word));
  const words=meaning.length?meaning:typed;
  const rows=records.filter(row=>!category.value||row.category===category.value).map(row=>{
    const title=normalize(row.title), terms=normalize(row.keywords);
    const joined=title+' '+terms;
    const score=words.every(word=>joined.includes(word))?words.reduce((sum,word)=>sum+(title.includes(word)?4:1),1):0;
    if(!words.length)return {row,score};
    const plain=(row.plain||[]).map(group=>{
      const hits=words.filter(word=>plainHas(normalize(group.words).split(' '),word)).length;
      return {note:group.note,hits,matches:hits>0&&words.every(word=>joined.includes(word)||plainHas(normalize(group.words).split(' '),word))};
    }).filter(group=>group.matches).sort((a,b)=>b.hits-a.hits)[0];
    return plain?{row,score:Math.max(score,1+plain.hits*3),note:plain.note}:{row,score};
  }).filter(match=>match.score).sort((a,b)=>b.score-a.score||a.row.title.localeCompare(b.row.title));
  status.textContent=rows.length+' '+(rows.length===1?'result':'results');
  const fragment=document.createDocumentFragment();
  for(const {row,note} of rows){
    const item=document.createElement('li'),link=document.createElement('a'),kind=document.createElement('span');
    link.href=row.href;link.textContent=row.title;kind.textContent=row.category;
    item.append(link,kind);
    if(note){const text=document.createElement('p');text.textContent=note;item.append(text);}
    fragment.append(item);
  }
  list.replaceChildren(fragment);
}
field.value=new URLSearchParams(location.search).get('q')||'';
try {
  const response=await fetch('./catalog.json');if(!response.ok)throw Error('Search unavailable');
  const records=await response.json();
  for(const input of [field,category])input.addEventListener('input',()=>render(records));
  render(records);
}catch {status.textContent='Search could not load. Reconnect and reload the page.';}
