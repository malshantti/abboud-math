/* أنشطة أصلية داعمة؛ الإحالات إلى صفحات الكتاب المطبوع. النص الظاهر للطفل قصير، وكل خطوة لها صوت. */
(()=>{
  'use strict';
  const symbol=(value,caption='')=>({type:'symbol',value,caption});
  const items=(...icons)=>({type:'items',icons});
  const choice=label=>({label,scene:symbol(label)});
  const books=[
    {id:'p1',title:'لغتنا الجميلة - الجزء الأول',pdfOffset:4,url:'https://elearn.azureedge.net/Books/c1/ar1-p1.pdf'},
    {id:'p2',title:'لغتنا الجميلة - الجزء الثاني',pdfOffset:4,url:'https://elearn.azureedge.net/Books/c1/ar1-p2.pdf'}
  ];
  const letters1=[
    ['ر','الراء',17],['د','الدال',23],['ب','الباء',29],
    ['م','الميم',39],['ن','النون',45],['س','السين',53],
    ['ز','الزاي',65],['ح','الحاء',73],['ل','اللام',81],
    ['ت','التاء',93],['ج','الجيم',103],['ف','الفاء',113],
    ['ع','العين',125],['ش','الشين',133],['ص','الصاد',141],
    ['ق','القاف',153],['ث','الثاء',161],['خ','الخاء',169]
  ];
  const letters2=[['ذ','الذال',5],['غ','الغين',13],['ط','الطاء',21],['ك','الكاف',29],['ض','الضاد',37],['ه','الهاء',49],['و','الواو',57],['أ','الهمزة',65],['ظ','الظاء',73],['ي','الياء',81]];
  const LETTER_ORDER=[...letters1,...letters2].map(row=>row[0]);
  const spokenRaw={'ر':'الرَّاءُ','د':'الدَّالُ','ب':'الْبَاءُ','م':'الْمِيمُ','ن':'النُّونُ','س':'السِّينُ','ز':'الزَّايُ','ح':'الْحَاءُ','ل':'اللَّامُ','ت':'التَّاءُ','ج':'الْجِيمُ','ف':'الْفَاءُ','ع':'الْعَيْنُ','ش':'الشِّينُ','ص':'الصَّادُ','ق':'الْقَافُ','ث':'الثَّاءُ','خ':'الْخَاءُ','ذ':'الذَّالُ','غ':'الْغَيْنُ','ط':'الطَّاءُ','ك':'الْكَافُ','ض':'الضَّادُ','ه':'الْهَاءُ','و':'الْوَاوُ','أ':'الْهَمْزَةُ','ظ':'الظَّاءُ','ي':'الْيَاءُ'};
  const spoken=Object.fromEntries(Object.entries(spokenRaw).map(([k,v])=>[k,v.replace(/\u064f$/,'\u0650')]));
  // حروف متشابهة في الشكل أو الصوت؛ المشتّت دائمًا من مجموعة الحرف نفسه.
  const lookAlike={'ب':['ت','ث'],'ت':['ث','ب'],'ث':['ت','ب'],'ج':['ح','خ'],'ح':['ج','خ'],'خ':['ح','ج'],'ر':['ز','د'],'ز':['ر','ذ'],'د':['ذ','ر'],'ذ':['د','ز'],'س':['ش','ص'],'ش':['س','ص'],'ص':['ض','س'],'ض':['ص','ش'],'ط':['ظ','ص'],'ظ':['ط','ض'],'ع':['غ','ح'],'غ':['ع','خ'],'ف':['ق','غ'],'ق':['ف','غ'],'م':['ن','ب'],'ن':['ب','ت'],'ل':['ك','ن'],'ك':['ل','ق'],'ه':['م','ة'],'و':['ر','ز'],'أ':['إ','ء'],'ي':['ب','ن']};
  // كلمات من حروف تعلّمها الطفل حتى الدرس فقط. الجزء الأول: لا تنوين ولا شدة، والسكون بعد درس الحاء فقط.
  // [الكلمة، الأيقونة، الجملة، مقاطع الإملاء]
  const support={
    'ر':['رَا',null,'',['رَ','ا']],
    'د':['دَار','house','',['دَ','ا','ر']],
    'ب':['بَاب','door','بَاب دَار.',['بَ','ا','ب']],
    'م':['مَامَا','mum','دَار مَامَا.',['مَ','ا','مَ','ا']],
    'ن':['نَامَ',null,'نَامَ بَابَا.',['نَ','ا','مَ']],
    'س':['سَامِر','boy','رَسَمَ سَامِر.',['سَ','ا','مِ','ر']],
    'ز':['زَبِيب',null,'زَارَنَا مَازِن.',['زَ','بِي','ب']],
    'ح':['حَمَام','bird','نَامَ حَامِد.',['حَ','مَ','ا','م']],
    'ل':['لَيْمُون','lemon','نَزَلَ بِلَال.',['لَ','يْ','مُو','ن']],
    'ت':['تُوت',null,'نَزَلَتْ تَالَا.',['تُو','ت']],
    'ج':['جَمَل',null,'جَلَسَ جَمِيل.',['جَ','مَ','ل']],
    'ف':['فِيل','elephant','فَرِحَ فَادِي.',['فِي','ل']],
    'ع':['عَيْن','eye','عَادَ سَعِيد.',['عَ','يْ','ن']],
    'ش':['شَمْس','sun','شَرِبَ شَادِي.',['شَ','مْ','س']],
    'ص':['صُوص','hen','صَعِدَ صَالِح.',['صُو','ص']],
    'ق':['قَلَم','pen','رَسَمَ قَاسِم.',['قَ','لَ','م']],
    'ث':['ثَوْب','shirt','جَلَسَ ثَابِت.',['ثَ','وْ','ب']],
    'خ':['خُبْز','bread','خَرَجَ خَالِد.',['خُ','بْ','ز']],
    'ذ':['ذُرَة',null,'ذَهَبَ مُنْذِر.',['ذُ','رَ','ة']],
    'غ':['غُرَاب','bird','غَابَ غَازِي.',['غُ','رَا','ب']],
    'ط':['طَمَاطِم',null,'طَبَخَ طَارِقٌ طَعَامًا.',['طَ','مَا','طِ','م']],
    'ك':['كِتَاب','book','كَتَبَ كَرِيمٌ.',['كِ','تَا','ب']],
    'ض':['ضِفْدَع',null,'ضَحِكَ ضِرَارٌ.',['ضِ','فْ','دَ','ع']],
    'ه':['هِلَال',null,'هَذِهِ هَالَةُ.',['هِ','لَا','ل']],
    'و':['وَرْدَة','flower','وَقَفَ وَلِيدٌ.',['وَ','رْ','دَ','ة']],
    'أ':['أَرْنَب','rabbit','أَكَلَ أَحْمَدُ.',['أَ','رْ','نَ','ب']],
    'ظ':['ظَرْف',null,'ظَهَرَ الْقَمَرُ.',['ظَ','رْ','ف']],
    'ي':['يَد','hand','يَلْعَبُ يَاسِرٌ.',['يَ','د']]
  };
  /* «رَا» مقطع لا كلمة؛ حيث نحتاج كلمة للراء نستعمل كلمة الكتاب «رَامِي» (ص٢٠). */
  const wordOf=l=>l==='ر'?'رَامِي':support[l][0];
  /* كلمة تنتهي بالحرف، ليرى الطفل الحرف في آخر كلمة حقيقية (أغلبها من كلمات «نقرأ» في الكتاب). */
  const endWord={'ر':'دَار','د':'دُود','ب':'بَاب','م':'قَلَم','ن':'تِين','س':'رَاس','ز':'عَزِيز','ح':'رِيح','ل':'مَال','ت':'تُوت','ج':'تَاج','ف':'مَلْفُوف','ع':'نَبْع','ش':'فَرَاش','ص':'صُوص','ق':'بُوق','ث':'ثَلَاث','خ':'مَطْبَخ','ذ':'مُعَاذ','غ':'دِمَاغ','ط':'خَيْط','ك':'سَمَك','ض':'بَيْض','ه':'وَجْه','و':'دَلْو','أ':'سَمَاء','ظ':'حَافِظ','ي':'كُرْسِي'};
  /* الجملة الخاطئة تختلف بكلمة واحدة؛ الجملة المقلوبة قد تكون صحيحة («بَابَا نَامَ») فلا تصلح مشتّتًا. */
  const sentenceAlt={'ب':'بَاب رَبَاب.','م':'دَار بَابَا.','ن':'نَامَ رَامِي.','س':'رَسَمَ رَامِي.','ز':'زَارَنَا سَامِر.','ح':'نَامَ سَامِر.','ل':'نَزَلَ حَامِد.','ت':'نَزَلَتْ لِينَا.','ج':'جَلَسَ بِلَال.','ف':'فَرِحَ جَمِيل.','ع':'عَادَ فَادِي.','ش':'شَرِبَ سَعِيد.','ص':'صَعِدَ شَادِي.','ق':'رَسَمَ صَالِح.','ث':'جَلَسَ قَاسِم.','خ':'خَرَجَ ثَابِت.','ذ':'ذَهَبَ خَالِد.','غ':'غَابَ مُنْذِر.','ط':'طَبَخَ غَازِي طَعَامًا.','ك':'كَتَبَ طَارِقٌ.','ض':'ضَحِكَ كَرِيمٌ.','ه':'هَذِهِ غَدِيرُ.','و':'وَقَفَ كَرِيمٌ.','أ':'أَكَلَ وَلِيدٌ.','ظ':'ظَهَرَ الْهِلَالُ.','ي':'يَلْعَبُ أَحْمَدُ.'};
  /* «أنتبه إلى النقاط» فقط حين يختلف الحرفان بالنقاط. */
  const sameShape=(a,b)=>{const base={'ب':1,'ت':1,'ث':1,'ن':1,'ج':2,'ح':2,'خ':2,'د':3,'ذ':3,'ر':4,'ز':4,'س':5,'ش':5,'ص':6,'ض':6,'ط':7,'ظ':7,'ع':8,'غ':8,'ف':9,'ق':9};return base[a]&&base[a]===base[b];};
  const forms={'ر':['ر','ـر'],'د':['د','ـد'],'ز':['ز','ـز'],'ذ':['ذ','ـذ'],'و':['و','ـو'],'أ':['أ','إ','ء']};
  const formsOf=l=>forms[l]||[l,l+'ـ','ـ'+l+'ـ','ـ'+l];
  const firstLetter=t=>String(t).normalize('NFC').replace(/[\u064b-\u065f\u0670]/g,'')[0];
  // تنويع موضع الإجابة بثبات؛ لا نعتمد على الترتيب الظاهر.
  let turn=0;
  const ask=(prompt,correct,wrongs,explain,extra={})=>{const list=[].concat(wrongs),at=(turn++)%(list.length+1);list.splice(at,0,correct);return {prompt,choices:list.map(v=>typeof v==='string'?choice(v):v),answer:at,explain,...extra};};
  const listen=(say,correct,wrongs,explain,prompt='أَسْتَمِعُ، وَأَخْتَارُ.')=>ask(prompt,correct,wrongs,explain,{listen:true,say});
  const step=(text,scene,say)=>({text,scene,say:say||text});
  const practice=word=>[
    {title:'أكتب',text:'أنسخ «'+word+'» على ورقة.'},
    {title:'أسمع وأكتب',text:'يملي الكبير الكلمة، فأكتبها، ثم نقارن.'}
  ];
  function letterUnit(row,index,term){
    const [letter,name,page]=row,book=term===1?'p1':'p2',unitId=`ar-${book}-${index+1}`;
    const [like1,like2]=lookAlike[letter],[word,icon,sentence,parts]=support[letter],F=formsOf(letter),sound=letter==='أ'?'أَ':letter+'َ';
    const lessons=[];
    lessons.push({id:`${unitId}-letter-v3`,title:`حرف ${name}`,goal:'أعرف الحرف، وأسمع صوته.',book,page,
      steps:[step(`هذا حرف ${name}.`,symbol(letter),`هَذَا حَرْفُ ${spoken[letter]}. ${sound}`),{...step('أرسمه بإصبعي.',symbol(F.join('  ')),'أَرْسُمُ الْحَرْفَ بِإِصْبَعِي.'),trace:letter}],
      tasks:[
        listen(sound,letter,[like1,like2],`صوت حرف ${name}: ${sound}`,'أَسْتَمِعُ، وَأَخْتَارُ الْحَرْفَ.'),
        ask('أختار الحرف نفسه.',letter,[like1],`الحرف نفسه: ${letter}. ${sameShape(letter,like1)?'أنتبه إلى النقاط.':'أنتبه إلى شكل الحرف.'}`,{scene:symbol(letter),say:'أَخْتَارُ الْحَرْفَ نَفْسَهُ.'}),
        (letter==='أ'?ask(`أختار آخر حرف في «${endWord[letter]}».`,'ء',['أ'],`آخر حرف في ${endWord[letter]}: الهمزة على السطر ء`,{scene:symbol(endWord[letter]),say:`أَخْتَارُ آخِرَ حَرْفٍ فِي كَلِمَةِ ${endWord[letter]}.`}):ask(`أختار آخر حرف في «${endWord[letter]}».`,F.at(-1),[formsOf(like1).at(-1)],`آخر حرف في ${endWord[letter]}: ${F.at(-1)}`,{scene:symbol(endWord[letter]),say:`أَخْتَارُ آخِرَ حَرْفٍ فِي كَلِمَةِ ${endWord[letter]}.`}))
      ]});
    const long=letter==='أ'?[]:letter==='ي'?['يَا','يُو']:letter==='و'?['وَا','وِي']:[`${letter}َا`,`${letter}ُو`,`${letter}ِي`];
    const short=letter==='أ'?['أَ','أُ','إِ']:[`${letter}َ`,`${letter}ُ`,`${letter}ِ`];
    const likeLong=v=>v.replace(letter,like1);
    lessons.push({id:`${unitId}-phonics-v2`,title:letter==='أ'?'الهمزة وحركاتها':'المدود والحركات',goal:'أقرأ الحرف مع الحركات والمدود.',book,page:page+3,phonics:{letter,forms:F,long,short},
      steps:[...(long.length?[step('أمدّ الصوت.',symbol(long.join('  ')),long.join('، '))]:[]),step('حركات قصيرة.',symbol(short.join('  ')),short.join('، '))],
      tasks:[
        ...long.map(v=>listen(v,v,[likeLong(v),...(long.length>1?[long.find(x=>x!==v)]:[])],'نقرأ: '+v,'أَسْتَمِعُ، وَأَخْتَارُ الْمَقْطَعَ.')),
        listen(short[2],short[2],letter==='أ'?[short[0],short[1]]:[long[long.length-1],short[0]],short[2]+' حركة قصيرة.','أَسْتَمِعُ، وَأَخْتَارُ.'),
        ...(letter==='أ'?[listen('ءْ','ء',['أ','إ'],'الهمزة على السطر: ء','أَسْتَمِعُ، وَأَخْتَارُ الْهَمْزَةَ عَلَى السَّطْرِ.')]:[])
      ]});
    if(letter!=='ر'){
      const order=[...letters1,...letters2].map(r=>r[0]),pos=order.indexOf(letter),otherWord=order.slice(0,pos).reverse().map(wordOf).find(w=>firstLetter(w)!==letter)||'رَامِي';
      lessons.push({id:`${unitId}-word-v3`,title:'أقرأ كلمة',goal:'أقرأ كلمة فيها الحرف.',book,page:page+3,guidedPractice:practice(word),
        steps:[step(word,icon?items(icon):symbol(word),word),...(sentence?[step(sentence,symbol(sentence),sentence)]:[])],
        tasks:[
          ask(`أختار كلمة تبدأ بحرف ${name}.`,word,[otherWord],`${word} تبدأ بحرف ${name}.`,{say:`أَخْتَارُ كَلِمَةً تَبْدَأُ بِحَرْفِ ${spoken[letter]}.`}),
          listen(word,word,[otherWord],'سمعت: '+word,'أَسْتَمِعُ، وَأَخْتَارُ الْكَلِمَةَ.'),
          ...(sentence?[listen(sentence,sentence,[sentenceAlt[letter]||sentenceOther(sentence)],'سمعت: '+sentence,'أَسْتَمِعُ، وَأَخْتَارُ الْجُمْلَةَ.')]:[])
        ]});
    }
    // إملاء: أستمع ثم أختار ترتيب الحروف الصحيح.
    // v3: المشتّتات من حروف درسها الطفل قبل هذا الدرس فقط، والترتيب المعكوس يُستبعد إن لم يغيّر الحروف (مثل باب).
    const right=parts.join(' '),swapped=parts.slice().reverse().join(' '),bare=v=>v.normalize('NFC').replace(/[ً-ٰٟ\s]/g,'');
    const learned=LETTER_ORDER.slice(0,LETTER_ORDER.indexOf(letter)).reverse(),subs=[...new Set([[like1,like2].find(l=>learned.includes(l)),...learned].filter(Boolean))];
    const withLetter=other=>parts.map((p,i)=>i===0?p.replace(letter,other):p).join(' ');
    const wrongs=[...new Set([...(bare(swapped)!==bare(right)?[swapped]:[]),...subs.map(withLetter)])].filter(v=>v!==right).slice(0,2);
    lessons.push({id:`${unitId}-dictation-v3`,title:'أستمع وأرتّب',goal:'أسمع، وأرتّب الحروف.',book,page:page+3,guidedPractice:[{title:'أكتب',text:'يملي الكبير، فأكتب على ورقة.'}],
      steps:[step('أسمع، ثم أرتّب.',symbol(right),word)],
      tasks:[listen(word,right,wrongs,'الترتيب: '+right,'أَسْتَمِعُ، وَأَخْتَارُ التَّرْتِيبَ الصَّحِيحَ.')]});
    return {id:unitId,title:`حرف ${name}`,term,book,page,lessons};
  }
  const lessonsWords=[];
  const sentenceOther=s=>{const w=s.replace(/\.$/,'').split(' ');return w.length>1?w.slice().reverse().join(' ')+'.':s.replace(/\.$/,'')+'؟';};
  const prep={id:'ar-prep',title:'التهيئة',term:1,book:'p1',page:2,lessons:[{
    id:'ar-prep-match',title:'أنظر وأطابق',goal:'أختار الصورة نفسها.',book:'p1',page:2,
    steps:[step('هذا كتاب.',items('book'),'هَذَا كِتَابٌ.'),step('هذه حقيبة.',items('bag'),'هَذِهِ حَقِيبَةٌ.')],
    tasks:[{prompt:'أختار الصورة المطابقة.',scene:{type:'items',icons:['book']},choices:[{label:'كتاب',scene:{type:'items',icons:['book']}},{label:'كرة',scene:{type:'items',icons:['ball']}}],answer:0,explain:'كتاب مع كتاب: الصورتان متطابقتان.'},{prompt:'أختار الصورة المطابقة.',scene:{type:'items',icons:['bag']},choices:[{label:'قلم',scene:{type:'items',icons:['pen']}},{label:'حقيبة',scene:{type:'items',icons:['bag']}}],answer:1,explain:'هذه حقيبة، مثل الصورة التي رأيناها.'}]
  }]};
  function revision(id,term,page,letters){
    const book=term===1?'p1':'p2';
    const task=letter=>listen(letter==='أ'?'أَ':letter+'َ',letter,[lookAlike[letter][0]],'هذا حرف '+letter,'أَسْتَمِعُ، وَأَخْتَارُ الْحَرْفَ.');
    return {id,title:'المراجعة',term,book,page,lessons:[
      {id:`${id}-all-v2`,title:'أراجع الحروف',book,page,reviewTargets:letters,goal:'أسمع الحرف، وأختاره.',steps:[step('أراجع.',symbol(letters.join('  ')),letters.map(l=>spoken[l]).join('، '))],tasks:letters.map(task)},
      {id:`${id}-words-${letters.includes('ر')?'v3':'v2'}`,title:'أراجع الكلمات',book,page,goal:'أسمع الكلمة، وأختارها.',steps:[step('أقرأ.',symbol(letters.map(wordOf).join('  ')),letters.map(wordOf).join('، '))],
        tasks:letters.map((l,i)=>listen(wordOf(l),wordOf(l),[wordOf(letters[(i+1)%letters.length])],'سمعت: '+wordOf(l),'أَسْتَمِعُ، وَأَخْتَارُ الْكَلِمَةَ.'))}]};
  }
  const units=[prep];
  for(const [l] of [...letters1,...letters2])lessonsWords.push(support[l][0]);
  const revisions1={2:36,5:61,8:90,11:122,14:150,17:179};
  letters1.forEach((row,i)=>{units.push(letterUnit(row,i,1));if(revisions1[i])units.push(revision(`ar-p1-review-${i}`,1,revisions1[i],letters1.slice(i-2,i+1).map(x=>x[0])));});
  letters2.forEach((row,i)=>{units.push(letterUnit(row,i,2));if(i===4||i===9)units.push(revision(`ar-p2-review-${i}`,2,i===4?45:90,letters2.slice(i-4,i+1).map(x=>x[0])));});
  // إعادة صياغة قصيرة بمستوى الطفل لأحداث نص الكتاب وشخصياته (ليست نقلًا حرفيًا)، مشكولة كاملة، جملة في كل خطوة.
  // v3: الأحداث والشخصيات والأسئلة تطابق نص الكتاب المطبوع (ص٩٦، ١٠٤، ١١٢، ١٢٠، ١٢٨ من الجزء الثاني).
  function storyUnit(id,title,page,sentences,tasks,cause){
    const reading={id:`${id}-reading-${id==='ar-help'?'v4':'v3'}`,title:'أقرأ وأفهم',goal:'أسمع النص جملة جملة، وأقرؤه.',book:'p2',page:page+3,
      guidedPractice:[{title:'أحكي',text:'أحكي ما حدث أولًا، ثم بعد ذلك.'},{title:'أكتب',text:'أنسخ جملة من النص.'}],
      passage:sentences.map(s=>s[0]),steps:sentences.map(([text,icons])=>step(text,items(...icons),text)),tasks};
    return {id,title,term:2,book:'p2',page,lessons:[reading,{id:`${id}-cause-v3`,title:'لماذا؟',goal:'أعرف السبب.',book:'p2',page:page+3,steps:[step(sentences.at(-1)[0],items(...sentences.at(-1)[1]),sentences.at(-1)[0])],tasks:[cause]}]};
  }
  const q=(say,correct,wrongs,explain)=>ask(say,correct,wrongs,explain,{say});
  units.push(
    storyUnit('ar-help','نساعد الكبير',93,[
      ['عَادَ ثَابِتٌ وَخِتَامُ مِنَ الْمَدْرَسَةِ.',['boy','girl']],
      ['رَأَتْ خِتَامُ رَجُلًا كَبِيرَ السِّنِّ يَحْمِلُ سَلَّةَ خُضَارٍ.',['girl','basket']],
      ['قَالَ ثَابِتٌ: هَلْ نُسَاعِدُكَ يَا عَمِّي؟',['boy','girl']],
      ['قَالَ الرَّجُلُ: تَفَضَّلَا.',['boy','girl']],
      ['حَمَلَتْ خِتَامُ السَّلَّةَ، وَأَمْسَكَ ثَابِتٌ بِيَدِ الرَّجُلِ.',['basket','hand']],
      ['قَالَ الرَّجُلُ: بَارَكَ اللَّهُ فِيكُمَا.',['boy','girl']]
    ],[
      q('مَاذَا كَانَ الرَّجُلُ يَحْمِلُ؟',{label:'سَلَّةَ خُضَارٍ',scene:items('basket')},[{label:'كُرَةً',scene:items('ball')}],'كَانَ الرَّجُلُ يَحْمِلُ سَلَّةَ خُضَارٍ.'),
      q('مَاذَا فَعَلَتْ خِتَامُ؟','حَمَلَتِ السَّلَّةَ.',['لَعِبَتْ بِالْكُرَةِ.'],'حَمَلَتْ خِتَامُ السَّلَّةَ.'),
      /* سؤال ثابت الموضع حتى لا يتغيّر تدوير الأجوبة في الدروس التالية. */
      {prompt:'مَاذَا قَالَ ثَابِتٌ لِلرَّجُلِ؟',say:'مَاذَا قَالَ ثَابِتٌ لِلرَّجُلِ؟',choices:[{label:'أَعْطِنَا الْخُضَارَ.'},{label:'هَلْ نُسَاعِدُكَ يَا عَمِّي؟'}],answer:1,explain:'اسْتَأْذَنَ ثَابِتٌ قَبْلَ أَنْ يُسَاعِدَ.'}
    ],q('لِمَاذَا سَاعَدَ ثَابِتٌ وَخِتَامُ الرَّجُلَ؟','لِأَنَّهُ كَبِيرُ السِّنِّ.','لِيَأْخُذَا الْخُضَارَ.','نُسَاعِدُ الْكَبِيرَ.')),
    storyUnit('ar-country','وطني أجمل',101,[
      ['عَاشَ عُصْفُورٌ صَغِيرٌ فِي شَجَرَةِ زَيْتُونٍ.',['bird','tree']],
      ['زَارَهُ عُصْفُورٌ كَبِيرٌ لَهُ عُشٌّ وَاسِعٌ.',['bird','nest']],
      ['قَالَ الْكَبِيرُ: اُتْرُكْ عُشَّكَ، وَتَعَالَ مَعِي.',['bird','bird']],
      ['قَالَ الصَّغِيرُ: عُشُّكَ وَاسِعٌ، لَكِنَّ وَطَنِي أَجْمَلُ.',['bird','tree']]
    ],[
      q('أَيْنَ عَاشَ الْعُصْفُورُ الصَّغِيرُ؟',{label:'فِي شَجَرَةِ زَيْتُونٍ',scene:items('tree')},[{label:'فِي سَيَّارَةٍ',scene:items('car')}],'عَاشَ فِي شَجَرَةِ زَيْتُونٍ.'),
      q('مَنْ زَارَ الْعُصْفُورَ الصَّغِيرَ؟',{label:'عُصْفُورٌ كَبِيرٌ',scene:items('bird')},[{label:'قِطَّةٌ',scene:items('cat')}],'زَارَهُ عُصْفُورٌ كَبِيرٌ.')
    ],q('لِمَاذَا لَمْ يَتْرُكِ الصَّغِيرُ عُشَّهُ؟','لِأَنَّهُ يُحِبُّ وَطَنَهُ.','لِأَنَّ عُشَّهُ وَاسِعٌ.','وَطَنُهُ أَجْمَلُ عِنْدَهُ.')),
    storyUnit('ar-water','الماء',109,[
      ['عَطِشَ ظَافِرٌ، فَذَهَبَ إِلَى الْمَطْبَخِ لِيَشْرَبَ.',['boy','cup']],
      ['لَمْ يَجِدْ ظَافِرٌ مَاءً، فَسَأَلَ غَدِيرَ: لِمَاذَا؟',['boy','girl']],
      ['قَالَتْ غَدِيرُ: لِأَنَّكَ تَرَكْتَ الصُّنْبُورَ مَفْتُوحًا.',['girl','tap']],
      ['قَالَ ظَافِرٌ: لَنْ أُسْرِفَ فِي الْمَاءِ.',['boy','water']]
    ],[
      q('أَيْنَ ذَهَبَ ظَافِرٌ؟',{label:'إِلَى الْمَطْبَخِ',scene:items('cup')},[{label:'إِلَى الْمَدْرَسَةِ',scene:items('school')}],'ذَهَبَ إِلَى الْمَطْبَخِ لِيَشْرَبَ.'),
      q('مَنْ سَأَلَ ظَافِرٌ؟',{label:'غَدِيرَ',scene:items('girl')},[{label:'أَبَاهُ',scene:items('dad')}],'سَأَلَ ظَافِرٌ غَدِيرَ.')
    ],q('لِمَاذَا لَمْ يَجِدْ ظَافِرٌ مَاءً؟','لِأَنَّ الصُّنْبُورَ تُرِكَ مَفْتُوحًا.','لِأَنَّ غَدِيرَ شَرِبَتْ كُلَّ الْمَاءِ.','تَرْكُ الصُّنْبُورِ مَفْتُوحًا إِسْرَافٌ.')),
    storyUnit('ar-butterfly','الفراشة والنحلة',117,[
      ['طَارَتِ الْفَرَاشَاتُ فِي الْحُقُولِ.',['butterfly','flower']],
      ['رَأَتْ فَرَاشَةٌ صَغِيرَةٌ نَحْلَةً بَيْنَ الْأَزْهَارِ.',['bee','flower']],
      ['قَالَتِ الْفَرَاشَةُ: لِمَاذَا تُفْسِدِينَ الْأَزْهَارَ؟',['butterfly','bee']],
      ['قَالَتِ النَّحْلَةُ: لَا أُفْسِدُهَا، أَجْمَعُ الرَّحِيقَ لِأَصْنَعَ الْعَسَلَ.',['bee','flower']]
    ],[
      q('أَيْنَ طَارَتِ الْفَرَاشَاتُ؟',{label:'فِي الْحُقُولِ',scene:items('flower')},[{label:'فِي الْبَيْتِ',scene:items('house')}],'طَارَتْ فِي الْحُقُولِ.'),
      q('مَاذَا رَأَتِ الْفَرَاشَةُ الصَّغِيرَةُ؟',{label:'نَحْلَةً',scene:items('bee')},[{label:'قِطَّةً',scene:items('cat')}],'رَأَتْ نَحْلَةً.')
    ],q('لِمَاذَا تَجْمَعُ النَّحْلَةُ الرَّحِيقَ؟','لِتَصْنَعَ الْعَسَلَ.','لِتُفْسِدَ الْأَزْهَارَ.','تَجْمَعُ النَّحْلَةُ الرَّحِيقَ لِصُنْعِ الْعَسَلِ.')),
    storyUnit('ar-monkey','القرد الطماع',125,[
      ['بَحَثَ قِرْدٌ جَائِعٌ عَنْ طَعَامٍ، فَوَجَدَ خَوْخَةً.',['monkey','peach']],
      ['رَأَى مَوْزَةً، فَتَرَكَ الْخَوْخَةَ وَأَخَذَ الْمَوْزَةَ.',['monkey','banana']],
      ['رَأَى أَرْنَبًا، فَجَرَى وَرَاءَهُ لِيُمْسِكَهُ.',['monkey','rabbit']],
      ['لَمْ يُمْسِكِ الْقِرْدُ الْأَرْنَبَ، وَعَادَ إِلَى الْبَيْتِ جَائِعًا.',['rabbit','house']]
    ],[
      q('مَاذَا وَجَدَ الْقِرْدُ أَوَّلًا؟',{label:'خَوْخَةً',scene:items('peach')},[{label:'مَوْزَةً',scene:items('banana')}],'وَجَدَ خَوْخَةً أَوَّلًا.'),
      q('هَلْ أَمْسَكَ الْقِرْدُ الْأَرْنَبَ؟','لَا، لَمْ يُمْسِكْهُ.',['نَعَمْ، أَمْسَكَهُ.'],'لَمْ يُمْسِكِ الْقِرْدُ الْأَرْنَبَ.')
    ],q('لِمَاذَا عَادَ الْقِرْدُ جَائِعًا؟','لِأَنَّهُ كَانَ طَمَّاعًا.','لِأَنَّهُ أَكَلَ كَثِيرًا.','طَمِعَ الْقِرْدُ، فَعَادَ جَائِعًا.'))
  );
  // مقاطع صفحة الدرس كما يعرضها الكتاب.
  const bookPhonics={
    'ر':[['رَا'],'رَامِي'], 'د':[['دَا','دُو'],'دَار'], 'ب':[['بَا','بُو','بِي'],'بَاب'],
    'م':[['مَا','مُو','مِي'],'دِيمَا'], 'ن':[['نَا','نُو','نِي','نَ'],'نَادِر'], 'س':[['سَا','سُو','سِي','سَ'],'سَامِي'],
    'ز':[['زَا','زُو','زِي','زِ'],'مَازِن'], 'ح':[['حَا','حُو','حِي','حْ'],'حَامِد'], 'ل':[['لَا','لُو','لِي','لِ'],'بِلَال'],
    'ت':[['تَا','تُو','تِي','تُ'],'تُرَاب'], 'ج':[['جَا','جُو','جِي','جْ'],'جَابِر'], 'ف':[['فَا','فُو','فِي'],'فِيل'],
    'ع':[['عَا','عُو','عِي'],'سَعِيد'], 'ش':[['شَا','شُو','شِي'],'شَادِي'], 'ص':[['صَا','صُو','صِي'],'صُوص'],
    'ق':[['قَا','قُو','قِي'],'نُقُود'], 'ث':[['ثَا','ثُو','ثِي'],'ثَابِت'], 'خ':[['خَا','خُو','خِي'],'نَخِيل'],
    'ذ':[['ذَا','ذُو','ذِي'],'جُذُور'], 'غ':[['غَا','غُو','غِي'],'رَغِيف'], 'ط':[['طَا','طُو','طِي'],'طَارِق'],
    'ك':[['كَا','كُو','كِي'],'كَامِل'], 'ض':[['ضَا','ضُو','ضِي'],'رَضِيع'], 'ه':[['هَا','هُو','هِي'],'هَالَة'],
    'و':[['وَا','وِي','وَ'],'وَاصِف'], 'أ':[['أَ','أُ','إِ'],'إِسْرَاء'], 'ظ':[['ظَا','ظُو','ظِي'],'ظَافِر'], 'ي':[['يَا','يُو','يَ'],'يَاسِر']
  };
  units.forEach(unit=>{
    const phonics=unit.lessons.find(l=>l.phonics);if(!phonics)return;
    const letter=phonics.phonics.letter,[targets,word]=bookPhonics[letter],page=unit.page+3,like=lookAlike[letter][0];
    const swap=v=>{if(letter==='أ')return targets[(targets.indexOf(v)+1)%targets.length];const w=v.replace(letter,like);return w!==v?w:targets.find(x=>x!==v);};
    unit.lessons.splice(1,0,{id:unit.id+(letter==='أ'?'-book-practice-v3':'-book-practice-v2'),title:'مقاطع الدرس',book:unit.book,page,
      goal:'أقرأ مقاطع صفحة الدرس.',bookTargets:targets,bookWord:word,
      steps:[step('أقرأ المقاطع.',symbol(targets.join('  ')),targets.join('، ')),step('كلمة من الكتاب.',symbol(word),word)],
      tasks:[...targets.slice(0,3).map(v=>listen(v,v,[swap(v)],'سمعت: '+v,'أَسْتَمِعُ، وَأَخْتَارُ الْمَقْطَعَ.')),ask('أختار الكلمة نفسها.',word,[word==='بَاب'?'دَار':'بَاب'],'الكلمة: '+word,{scene:symbol(word),say:'أَخْتَارُ الْكَلِمَةَ نَفْسَهَا.'})]});
    phonics.optional=true;phonics.title='إثراء: '+phonics.title;
  });
  const languageSkills={
    'ذ':['التاء المبسوطة والمربوطة','بَيْتٌ، زَهْرَةٌ','أي كلمة تنتهي بتاء مربوطة؟','زَهْرَةٌ','بَيْتٌ'],
    'غ':['تنوين الضم','قَلَمٌ','أي كلمة فيها تنوين ضم؟','قَلَمٌ','قَلَمُ'],
    'ط':['تنوين الفتح','قَلَمًا','أي كلمة فيها تنوين فتح؟','قَلَمًا','قَلَمَ'],
    'ك':['تنوين الكسر','قَلَمٍ','أي كلمة فيها تنوين كسر؟','قَلَمٍ','قَلَمِ'],
    'و':['الشدة','جَدِّي','أي كلمة فيها شدة؟','جَدِّي','يَدِي'],
    'أ':['الألف الممدودة','آ  أَ','أختار الألف الممدودة.','آ','أَ'],
    'ظ':['أل التعريف','بَابٌ، الْبَابُ','أي كلمة فيها أل التعريف؟','الْبَابُ','بَابٌ'],
    'ي':['الياء والألف المقصورة','ي  ى','أختار الألف المقصورة.','ى','ي']
  };
  const plainSay={'أي كلمة تنتهي بتاء مربوطة؟':'أَيُّ كَلِمَةٍ تَنْتَهِي بِتَاءٍ مَرْبُوطَةٍ؟','أي كلمة فيها تنوين ضم؟':'أَيُّ كَلِمَةٍ فِيهَا تَنْوِينُ ضَمٍّ؟','أي كلمة فيها تنوين فتح؟':'أَيُّ كَلِمَةٍ فِيهَا تَنْوِينُ فَتْحٍ؟','أي كلمة فيها تنوين كسر؟':'أَيُّ كَلِمَةٍ فِيهَا تَنْوِينُ كَسْرٍ؟','أي كلمة فيها شدة؟':'أَيُّ كَلِمَةٍ فِيهَا شَدَّةٌ؟','أختار الألف الممدودة.':'أَخْتَارُ الْأَلِفَ الْمَمْدُودَةَ.','أي كلمة فيها أل التعريف؟':'أَيُّ كَلِمَةٍ فِيهَا أَلِ التَّعْرِيفِ؟','أختار الألف المقصورة.':'أَخْتَارُ الْأَلِفَ الْمَقْصُورَةَ.'};
  units.forEach(unit=>{const p=unit.lessons.find(l=>l.phonics);if(unit.term!==2||!p||!languageSkills[p.phonics.letter])return;const [title,model,prompt,correct,wrong]=languageSkills[p.phonics.letter];
    unit.lessons.splice(2,0,{id:unit.id+'-book-language-v2',title,goal:'ألاحظ المثال.',book:unit.book,page:unit.page+4,sourceSkills:title,steps:[step(model,symbol(model),model.replace(/  /g,'، '))],tasks:[ask(prompt,correct,[wrong],'الإجابة: '+correct,{say:plainSay[prompt]})]});});
  // معرّفات قديمة استُبدلت بأهداف جديدة؛ لا يُحتسب إنجازها القديم للأهداف الجديدة.
  const retiredLessonIds=[];
  for(const u of units)if(/^ar-p[12]-\d+$/.test(u.id))for(const s of ['letter','book-practice','syllable','phonics','word',...(u.term===2?['book-language']:[])])retiredLessonIds.push(u.id+'-'+s);
  for(const u of units)if(u.id.includes('review'))retiredLessonIds.push(u.id+'-lesson',u.id+'-all');
  for(const id of ['ar-help','ar-country','ar-water','ar-butterfly','ar-monkey'])retiredLessonIds.push(id+'-reading',id+'-cause',id+'-reading-v2',id+'-cause-v2');
  for(const u of units)if(u.lessons.some(l=>l.id===u.id+'-dictation-v3'))retiredLessonIds.push(u.id+'-dictation-v2');
  retiredLessonIds.push('ar-found-dir','ar-found-madd','ar-found-sentence');
  /* مراجعة معلّم الصف الأول (٢٤/١١): تغيّرت أسئلة هذه الدروس، فلا يُحتسب إنجازها القديم. */
  for(const u of units)if(/^ar-p[12]-\d+$/.test(u.id))retiredLessonIds.push(u.id+'-letter-v2',u.id+'-word-v2');
  retiredLessonIds.push('ar-p1-review-2-words-v2','ar-p2-8-book-practice-v2','ar-help-reading-v3');
  for(const l of units.flatMap(u=>u.lessons))l.referenceLabel='كتابي:';
  window.G1_COURSE={id:'arabic',title:'لغتنا الجميلة',key:'bustan_g1_arabic_v1',books,retiredLessonIds,traceGroups:[...letters1,...letters2].map(([letter,name])=>({label:'حرف '+name,forms:[...formsOf(letter),...(letter==='أ'?['أَ','أُ','إِ']:[letter+'َ',letter+'ُ',letter+'ِ'])]})),sourceNote:'أنشطة أصلية قصيرة تتبع ترتيب حروف لغتنا الجميلة للصف الأول بجزأيه. نصوص القراءة قصيرة أصلية بمستوى الطفل.',units,foundations:[{...prep.lessons[0],id:'ar-foundation-match'}]};
})();
