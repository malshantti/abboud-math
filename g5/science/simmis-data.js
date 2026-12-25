// مهام المحاكاة: التعريفات (انظر simmis.js). مكتوبة آليًا، ولم يراجعها معلم.
window.SIMMIS_DEF=window.SIMMIS_DEF||{};
// ———— g4 ————
// الدارة الكهربائية: في التوالي يقطع تلف مصباح المسار الوحيد، وفي التوازي لكل مصباح مسار مستقلّ
window.SIMMIS_DEF.circuit=[
 {t:'أتلف المصباح الثاني، واجعل المصباح الأول يبقى مضيئًا.',ok:r=>{const c=r.querySelector('#cm .chip.on'),s=r.querySelector('#sw'),b=r.querySelector('#b2');return !!(c&&c.dataset.m==='p'&&s&&s.checked&&b&&!b.checked)},solve:[['click','#cm .chip[data-m="p"]'],['check','#b2',false]]},
 {pick:1,t:'أطفئ المصباحين معًا بإتلاف مصباح واحد، والمفتاح مغلق.',ok:r=>{const c=r.querySelector('#cm .chip.on'),s=r.querySelector('#sw'),b=r.querySelector('#b2');return !!(c&&c.dataset.m==='s'&&s&&s.checked&&b&&!b.checked)},solve:[['check','#b2',false]]}
];
// المغناطيس الكهربائي: تزداد قوّته بزيادة عدد اللفّات وبزيادة شدّة التيار (عدد البطاريات)
window.SIMMIS_DEF.electromagnet=[
 {t:'اجعل المغناطيس الكهربائي يجذب ٢٠ مشبكًا على الأقل.',ok:r=>{const n=r.querySelector('#turns'),c=r.querySelector('#cells');return !!(n&&c&&Math.round(+n.value*+c.value/5)>=20)},solve:[['set','#turns',50],['set','#cells',3]]},
 {t:'زِد قوّة المغناطيس الكهربائي دون أن تغيّر عدد لفّات السلك.',ok:r=>{const n=r.querySelector('#turns'),c=r.querySelector('#cells');return !!(n&&c&&+n.value===15&&+c.value>1)},solve:[['set','#cells',2]]},
 {t:'ببطارية واحدة فقط، اجعل المغناطيس الكهربائي أقوى ما يمكن.',ok:r=>{const n=r.querySelector('#turns'),c=r.querySelector('#cells');return !!(n&&c&&+c.value===1&&+n.value===50)},solve:[['set','#turns',50]]}
];
// المجموعة الشمسية: صفات الكواكب كما في الدرس
window.SIMMIS_DEF.solar=[
 {pick:1,t:'اختر أشدّ الكواكب حرارة، مع أنه ليس الأقرب إلى الشمس.',ok:r=>{const e=r.querySelector('button[data-p="1"]');return !!(e&&e.getAttribute('aria-pressed')==='true')},solve:[['click','button[data-p="1"]']]},
 {pick:1,t:'اختر أكبر كواكب المجموعة الشمسية حجمًا.',ok:r=>{const e=r.querySelector('button[data-p="4"]');return !!(e&&e.getAttribute('aria-pressed')==='true')},solve:[['click','button[data-p="4"]']]},
 {pick:1,t:'اختر الكوكب الذي يُلقّب بالكوكب الأحمر.',ok:r=>{const e=r.querySelector('button[data-p="3"]');return !!(e&&e.getAttribute('aria-pressed')==='true')},solve:[['click','button[data-p="3"]']]}
];
// الليل والنهار: الجهة المقابلة للشمس نهار، والبعيدة عنها ليل، بسبب دوران الأرض حول محورها
window.SIMMIS_DEF.daynight=[
 {t:'اجعل مدينتك مقابلة للشمس تمامًا، في منتصف النهار.',ok:r=>{const h=r.querySelector('#hr');return !!(h&&+h.value===12)},solve:[['set','#hr',12]]},
 {t:'أوقف الساعة عند الغروب، حين تنتقل مدينتك من الجهة المضيئة إلى الجهة المظلمة.',ok:r=>{const h=r.querySelector('#hr');return !!(h&&+h.value===18)},solve:[['set','#hr',18]]},
 {t:'اجعل مدينتك أبعد ما تكون عن الشمس، في منتصف الليل.',ok:r=>{const h=r.querySelector('#hr');return !!(h&&+h.value===0)},solve:[['set','#hr',0]]}
];
// أطوار القمر: يتغيّر الجزء المضيء الذي نراه من القمر خلال الشهر
window.SIMMIS_DEF.moon=[
 {t:'اجعل وجه القمر المقابل لنا مضيئًا كلّه (البدر).',ok:r=>{const m=r.querySelector('#md'),t=m?+m.value:-1;return t===14||t===15},solve:[['set','#md',15]]},
 {t:'اجعل القمر يختفي عن أنظارنا تمامًا (المحاق).',ok:r=>{const m=r.querySelector('#md'),t=m?+m.value:-1;return t===0||t===29},solve:[['set','#md',29]]},
 {t:'اجعل نصف وجه القمر مضيئًا، ولكن بعد البدر لا قبله.',ok:r=>{const m=r.querySelector('#md'),t=m?+m.value:-1;return t===22},solve:[['set','#md',22]]}
];
// الظلّ: المواد المعتمة تكوّن ظلًّا يكبر كلّما اقترب المصباح، والشفافة ينفذ منها الضوء
window.SIMMIS_DEF.shadow=[
 {t:'اجعل ظلّ لوح الخشب أكبر ما يمكن.',ok:r=>{const c=r.querySelector('#shm .chip.on'),p=r.querySelector('#lp');return !!(c&&c.dataset.m==='o'&&p&&+p.value===1)},solve:[['set','#lp',1]]},
 {t:'اجعل ظلّ لوح الخشب أصغر ما يمكن دون أن يختفي.',ok:r=>{const c=r.querySelector('#shm .chip.on'),p=r.querySelector('#lp');return !!(c&&c.dataset.m==='o'&&p&&+p.value===8)},solve:[['set','#lp',8]]},
 {pick:1,t:'اجعل الضوء ينفذ من اللوح فلا يتكوّن ظلّ واضح.',ok:r=>{const c=r.querySelector('#shm .chip.on');return !!(c&&c.dataset.m==='t')},solve:[['click','#shm .chip[data-m="t"]']]}
];
// الجرس في الناقوس: الصوت يحتاج إلى وسط مادي، ولا ينتقل في الفراغ
window.SIMMIS_DEF.bell=[
 {t:'فرّغ الناقوس حتى لا تسمع صوت الجرس أبدًا.',ok:r=>{const a=r.querySelector('#air');return !!(a&&+a.value===0)},solve:[['set','#air',0]]},
 {t:'اجعل صوت الجرس ضعيفًا ولكن ما زال مسموعًا.',ok:r=>{const a=r.querySelector('#air'),v=a?+a.value:-1;return v>0&&v<40},solve:[['set','#air',20]]}
];

// ———— g5 ————
// المجهر: قوّة التّكبير الكلّيّة = تكبير العدسة العينيّة × تكبير العدسة الشّيئيّة، والضّابط الصّغير لتوضيح الصّورة
window.SIMMIS_DEF.microscope=[
 {t:'اجعل قوّة التّكبير الكلّيّة ١٥٠ مرّة.',ok:r=>{const e=r.querySelector('#eye .chip.on'),o=r.querySelector('#obj .chip.on');return !!(e&&o)&&(+e.dataset.v)*(+o.dataset.v)===150},solve:[['click','#eye .chip[data-v="15"]'],['click','#obj .chip[data-v="10"]']]},
 {t:'اجعل قوّة التّكبير الكلّيّة ٢٠٠ مرّة، ثمّ وضّح الصّورة.',ok:r=>{const e=r.querySelector('#eye .chip.on'),o=r.querySelector('#obj .chip.on'),f=r.querySelector('#foc');return !!(e&&o&&f)&&(+e.dataset.v)*(+o.dataset.v)===200&&Math.abs(+f.value-62)/12<1},solve:[['click','#eye .chip[data-v="5"]'],['click','#obj .chip[data-v="40"]'],['set','#foc',62]]},
 {t:'اختر أكبر قوّة تكبير يستطيعها هذا المجهر.',ok:r=>{const e=r.querySelector('#eye .chip.on'),o=r.querySelector('#obj .chip.on');return !!(e&&o)&&(+e.dataset.v)*(+o.dataset.v)===600},solve:[['click','#eye .chip[data-v="15"]'],['click','#obj .chip[data-v="40"]']]}
];
// حالات المادّة: الماء صلب عند الصّفر وما دونه، ويغلي عند ١٠٠ س°، وتتغيّر حركة دقائقه وتباعدها
window.SIMMIS_DEF.states=[
 {t:'اجعل دقائق الماء متقاربة تهتزّ في أماكنها فقط.',ok:r=>{const c=r.querySelector('#tc');return !!c&&+c.value<=0},solve:[['set','#tc',-10]]},
 {t:'اضبط درجة الحرارة على درجة غليان الماء.',ok:r=>{const c=r.querySelector('#tc');return !!c&&+c.value===100},solve:[['set','#tc',100]]},
 {t:'اضبط درجة الحرارة على درجة تجمّد الماء.',ok:r=>{const c=r.querySelector('#tc');return !!c&&+c.value===0},solve:[['set','#tc',0]]}
];
// الطّاقة الميكانيكيّة: طاقة الوضع = الكتلة × ١٠ × الارتفاع، وتبقى الطّاقة الكلّيّة ثابتة أثناء التّأرجح
window.SIMMIS_DEF.energy=[
 {t:'اجعل الطّاقة الميكانيكيّة الكلّيّة ٣٠٠ جول.',ok:r=>{const m=r.querySelector('#m'),h=r.querySelector('#h');return !!(m&&h)&&(+m.value)*(+h.value)===30},solve:[['set','#m',3],['set','#h',10]]},
 {t:'ضاعِف الطّاقة الميكانيكيّة الكلّيّة دون أن تغيّر الارتفاع.',ok:r=>{const m=r.querySelector('#m'),h=r.querySelector('#h');return !!(m&&h)&&+m.value===4&&+h.value===5},solve:[['set','#m',4]]},
 {t:'اجعل الكتلة ١ كغ، وأبقِ الطّاقة الكلّيّة ١٠٠ جول كما هي الآن.',ok:r=>{const m=r.querySelector('#m'),h=r.querySelector('#h');return !!(m&&h)&&+m.value===1&&+h.value===10},solve:[['set','#m',1],['set','#h',10]]}
];
// التّكهرب بالدّلك: الجسم المشحون يجذب الأجسام الخفيفة، والشّحنات المتشابهة تتنافر، والجسم المتعادل لا ينافر
window.SIMMIS_DEF.static=[
 {t:'اجعل البالون يجذب قصاصات الورق.',ok:r=>{const on=r.querySelector('#scm .chip.on'),u=r.querySelector('#rub');return !!(on&&u)&&on.dataset.m==='p'&&+u.value>0},solve:[['set','#rub',5]]},
 {t:'اجعل البالون يتنافر مع البالون الآخر.',ok:r=>{const on=r.querySelector('#scm .chip.on'),u=r.querySelector('#rub');return !!(on&&u)&&on.dataset.m==='b'&&+u.value>0},solve:[['click','#scm .chip[data-m="b"]'],['set','#rub',6]]},
 {t:'اجعل قصاصات الورق تنجذب كلّها إلى البالون بأقلّ عدد من مرّات الدلك.',ok:r=>{const on=r.querySelector('#scm .chip.on'),u=r.querySelector('#rub');return !!(on&&u)&&on.dataset.m==='p'&&+u.value===6},solve:[['set','#rub',6]]}
];
// الكشّاف الكهربائيّ: شحنة الحثّ تزول بزوال المؤثّر، وشحنة اللّمس تبقى
window.SIMMIS_DEF.electroscope=[
 {pick:1,t:'افرج ورقتي الكشّاف دون أن يلمس الجسم المشحون القرص.',ok:r=>{const on=r.querySelector('#esm .chip.on');return !!on&&on.dataset.m==='i'},solve:[['click','#esm .chip[data-m="i"]']]},
 {t:'اجعل الورقتين تبقيان منفرجتين بعد إبعاد الجسم المشحون.',ok:r=>{const on=r.querySelector('#esm .chip.on'),o=r.querySelector('#eso');return !!(on&&o)&&on.dataset.m==='r'&&/شحنة اللمس/.test(o.textContent)},solve:[['click','#esm .chip[data-m="c"]'],['click','#esm .chip[data-m="r"]']]}
];

// ———— g7a ————
// bohr: التوزيع الإلكتروني، عدد المستويات = الدورة، وإلكترونات التكافؤ في المستوى الأخير
window.SIMMIS_DEF.bohr=[{t:'اختر ذرّة لها مستويا طاقة فقط، وفي مستواها الأخير خمسة إلكترونات.',ok:r=>{const e=r.querySelector('#z');return !!e&&+e.value===7},solve:[['set','#z',7]]},{t:'اختر أصغر ذرّة في مستواها الثالث ثمانية إلكترونات.',ok:r=>{const e=r.querySelector('#z');return !!e&&+e.value===18},solve:[['set','#z',18]]},{t:'اختر ذرّة لها عدد إلكترونات التكافؤ الّذي للأكسجين نفسه، ولكن بمستوى طاقة إضافيّ.',ok:r=>{const e=r.querySelector('#z');return !!e&&+e.value===16},solve:[['set','#z',16]]}];
// ptable: موقع العنصر (الدورة والمجموعة) وتشابه خصائص عناصر المجموعة الواحدة
window.SIMMIS_DEF.ptable=[{pick:1,t:'اختر العنصر الذي يقع في الدورة الثالثة والمجموعة الثانية.',ok:r=>{const b=r.querySelector('button[data-z][aria-pressed="true"]');return !!b&&b.dataset.z==='12'},solve:[['click','button[data-z="12"]']]},{pick:1,t:'اختر عنصرًا من الدورة الثانية يشبه الكلور في خصائصه الكيميائيّة.',ok:r=>{const b=r.querySelector('button[data-z][aria-pressed="true"]');return !!b&&b.dataset.z==='9'},solve:[['click','button[data-z="9"]']]},{pick:1,t:'اختر عنصرًا من مجموعة الصوديوم نفسها، لكن في ذرّته مستويات طاقة أكثر.',ok:r=>{const b=r.querySelector('button[data-z][aria-pressed="true"]');return !!b&&b.dataset.z==='19'},solve:[['click','button[data-z="19"]']]}];
// formula: تبادل أعداد الشحنات لتكوين مركّب أيوني متعادل
window.SIMMIS_DEF.formula=[{t:'كوّن مركّبًا أيونيًّا فيه أيونان سالبان مقابل كلّ أيون موجب.',ok:r=>{const c=r.querySelector('#fc .chip.on'),a=r.querySelector('#fa2 .chip.on');return !!c&&!!a&&[1,1,2,2,3][+c.dataset.i]===2&&[1,2,2,1][+a.dataset.i]===1},solve:[['click','#fc .chip[data-i="2"]']]},{t:'كوّن مركّبًا تحتوي وحدة صيغته على خمسة أيونات.',ok:r=>{const c=r.querySelector('#fc .chip.on'),a=r.querySelector('#fa2 .chip.on');return !!c&&!!a&&[1,1,2,2,3][+c.dataset.i]===3&&[1,2,2,1][+a.dataset.i]===2},solve:[['click','#fc .chip[data-i="4"]'],['click','#fa2 .chip[data-i="1"]']]},{t:'كوّن مركّبًا نسبة أيوناته ١ : ١، وأيونه الموجب ثنائيّ الشحنة.',ok:r=>{const c=r.querySelector('#fc .chip.on'),a=r.querySelector('#fa2 .chip.on');return !!c&&!!a&&[1,1,2,2,3][+c.dataset.i]===2&&[1,2,2,1][+a.dataset.i]===2},solve:[['click','#fc .chip[data-i="3"]'],['click','#fa2 .chip[data-i="2"]']]}];
// speed: السرعة = المسافة ÷ الزمن، والزمن = المسافة ÷ السرعة
window.SIMMIS_DEF.speed=[{t:'اجعل السيارتين تقطعان المسار في الزمن نفسه.',ok:r=>{const a=r.querySelector('#v1'),b=r.querySelector('#v2');return !!a&&!!b&&+a.value===+b.value},solve:[['set','#v2',10]]},{t:'اجعل السيارة الخضراء تقطع المسار في نصف زمن السيارة البرتقاليّة.',ok:r=>{const a=r.querySelector('#v1'),b=r.querySelector('#v2');return !!a&&!!b&&+a.value===2*+b.value},solve:[['set','#v2',5]]},{t:'اجعل السيارة الخضراء تقطع المسار (٦٠٠ م) في ٢٤ ثانية.',ok:r=>{const a=r.querySelector('#v1');return !!a&&+a.value===25},solve:[['set','#v1',25]]}];
// accel: التسارع = (ع٢ − ع١) ÷ ز، والتسارع السالب والصفر
window.SIMMIS_DEF.accel=[{t:'اجعل الجسم يتباطأ بتسارع −٢ م/ث².',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return (q('#v2')-q('#v1'))/q('#tt')===-2},solve:[['set','#v1',12],['set','#v2',2]]},{t:'اجعل التسارع صفرًا مع أنّ الجسم يتحرّك.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#v1')===q('#v2')&&q('#v1')>0},solve:[['set','#v2',2]]},{t:'اجعل التسارع نصف قيمته الآن دون أن تغيّر السرعتين.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#v1')===2&&q('#v2')===12&&q('#tt')===10},solve:[['set','#tt',10]]}];
// fma: القانون الثاني لنيوتن، التسارع طرديّ مع القوة وعكسيّ مع الكتلة
window.SIMMIS_DEF.fma=[{t:'اجعل التسارع نصف قيمته الآن بتغيير الكتلة فقط.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#ff')===10&&q('#mm')===10},solve:[['set','#mm',10]]},{t:'ضاعف التسارع بتغيير القوّة المحصّلة فقط.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#ff')===20&&q('#mm')===5},solve:[['set','#ff',20]]},{t:'اجعل جسمًا كتلته ٨ كغم يتسارع بمقدار ٣ م/ث².',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#mm')===8&&q('#ff')===24},solve:[['set','#mm',8],['set','#ff',24]]}];
// force: محصّلة قوّتين متعاكستين والاتّزان
window.SIMMIS_DEF.force=[{t:'اجعل الصندوق متّزنًا دون أن تجعل أيًّا من القوّتين صفرًا.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#fa')===q('#fb')&&q('#fa')>0},solve:[['set','#fb',8]]},{t:'اجعل المحصّلة ٤ نيوتن نحو اليسار.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#fb')-q('#fa')===4},solve:[['set','#fb',12]]},{t:'اجعل المحصّلة ١٠ نيوتن نحو اليمين، مع بقاء القوّة نحو اليسار مؤثّرة.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#fa')-q('#fb')===10&&q('#fb')>0},solve:[['set','#fa',15]]}];
// newton3: الفعل وردّ الفعل متساويان في المقدار ومتعاكسان في الاتجاه
window.SIMMIS_DEF.newton3=[{t:'ردّ الصندوق الثاني على الأوّل بقوّة ٢٥ نيوتن. اضبط قوّة الفعل المناسبة.',ok:r=>{const e=r.querySelector('#fa');return !!e&&+e.value===25},solve:[['set','#fa',25]]},{t:'اجعل قوّة ردّ الفعل ضعف ما هي عليه الآن.',ok:r=>{const e=r.querySelector('#fa');return !!e&&+e.value===20},solve:[['set','#fa',20]]}];
// density: الكثافة = الكتلة ÷ الحجم، والطفو والغوص مقارنةً بكثافة الماء
window.SIMMIS_DEF.density=[{t:'اجعل الجسم يطفو دون أن تغيّر كتلته.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#dm')===120&&q('#dv')>120},solve:[['set','#dv',150]]},{t:'اجعل الجسم يبقى معلّقًا في الماء، لا يطفو ولا يغوص.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#dm')>0&&q('#dm')===q('#dv')},solve:[['set','#dm',100]]},{t:'اجعل كثافة الجسم نصف كثافة الماء.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#dm')>0&&2*q('#dm')===q('#dv')},solve:[['set','#dm',50]]}];
// press: الضغط = القوة العمودية ÷ المساحة
window.SIMMIS_DEF.press=[{t:'اجعل الضغط نصف قيمته الآن دون أن تغيّر القوّة.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#pf')===100&&q('#pa')===4},solve:[['set','#pa',4]]},{t:'اجعل قوّة مقدارها ٣٠٠ نيوتن تُحدث ضغطًا مقداره ١٠٠ باسكال.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#pf')===300&&q('#pa')===3},solve:[['set','#pf',300],['set','#pa',3]]},{t:'ضاعف الضغط دون أن تغيّر مساحة السطح.',ok:r=>{const q=s=>{const e=r.querySelector(s);return e?+e.value:NaN};return q('#pf')===200&&q('#pa')===2},solve:[['set','#pf',200]]}];

// ———— g7b ————
// ضغط السائل ض = ل × ث × ج: الضغط يتناسب طرديًّا مع العمق ومع كثافة السائل
window.SIMMIS_DEF.liquid=[{t:'ضاعف ضغط السائل على النقطة دون أن تغيّر نوع السائل.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('ld')===1000&&v('lh')===10},solve:[['set','#lh',10]]},{t:'في سائل كثافته ٨٠٠ كغم/م³، اجعل الضغط مساويًا لضغط الماء على عمق ١٢ م.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('ld')===800&&v('lh')*v('ld')===12*1000},solve:[['set','#ld',800],['set','#lh',15]]},{t:'اجعل الضغط ٩٦٠٠٠ باسكال على أقلّ عمق ممكن.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('ld')===1200&&v('lh')===8},solve:[['set','#ld',1200],['set','#lh',8]]}];
// مبدأ باسكال: ق١ ÷ م١ = ق٢ ÷ م٢، والفائدة الآلية = م٢ ÷ م١
window.SIMMIS_DEF.hydraulic=[{t:'اجعل القوّة على المكبس الكبير ٤٠٠٠ نيوتن تمامًا، بقوّة ١٠٠ نيوتن فقط على المكبس الصغير.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('h1')===100&&v('h1')*v('a2')===4000*v('a1')},solve:[['set','#h1',100],['set','#a2',200]]},{t:'اجعل القوّة على المكبس الكبير مساوية للقوّة على المكبس الصغير.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('a1')>0&&v('a1')===v('a2')},solve:[['set','#a1',20],['set','#a2',20]]},{t:'اجعل الفائدة الآلية ١٠ والقوّة على المكبس الكبير ١٠٠٠ نيوتن.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('a2')===10*v('a1')&&v('h1')*10===1000},solve:[['set','#h1',100],['set','#a2',50]]}];
// قوة الطفو = الوزن في الهواء − الوزن في الماء = وزن الماء المُزاح
window.SIMMIS_DEF.buoy=[{t:'جسم وزنه في الهواء ٢٥ نيوتن وقوّة الطفو عليه ١٠ نيوتن: اضبط وزنيه.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('wa')===25&&v('wa')-Math.min(v('ww'),v('wa'))===10},solve:[['set','#wa',25],['set','#ww',15]]},{t:'اجعل قوّة الطفو نصف وزن الجسم في الهواء.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('wa')>0&&2*(v('wa')-Math.min(v('ww'),v('wa')))===v('wa')},solve:[['set','#ww',10]]},{t:'اجعل وزن الماء المُزاح ٨ نيوتن دون أن تغيّر وزن الجسم في الهواء.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('wa')===20&&v('wa')-Math.min(v('ww'),v('wa'))===8},solve:[['set','#ww',12]]}];
// التركيز = كتلة المذاب ÷ حجم المحلول، والتخفيف يقلّل التركيز
window.SIMMIS_DEF.conc=[{t:'ضاعف تركيز المحلول بتغيير حجم المحلول فقط.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('cm')===20&&v('cv')===1},solve:[['set','#cv',1]]},{t:'حضّر ٥ لترات من محلول تركيزه ١٠ غم/لتر.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('cv')===5&&v('cm')===50},solve:[['set','#cv',5],['set','#cm',50]]},{t:'خفّف المحلول حتّى يصير تركيزه نصف ما كان، دون أن تغيّر كتلة المذاب.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('cm')===20&&v('cv')===4},solve:[['set','#cv',4]]}];
// الذائبية = أكبر كتلة من المذاب تذوب في ١٠٠ غم ماء، فتزداد الكتلة الذائبة بزيادة كتلة الماء
window.SIMMIS_DEF.solub=[{t:'ذائبية ملح الطعام ٣٦ غم/١٠٠ غم ماء عند درجة حرارة ثابتة: اضبط كتلة الملح الّتي تذوب في ٢٥٠ غم ماء.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('sw')===250&&v('sm')===90},solve:[['set','#sw',250],['set','#sm',90]]},{t:'مادّة ذائبيتها ٢٠ غم/١٠٠ غم ماء عند درجة حرارة ثابتة: اضبط أكبر كتلة منها تذوب في ٥٠٠ غم ماء.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('sw')===500&&v('sm')===100},solve:[['set','#sw',500],['set','#sm',100]]},{t:'أذب ٣٠ غم من مادّة ذائبيتها ٦٠ غم/١٠٠ غم ماء عند درجة حرارة ثابتة في أقلّ كتلة ماء تكفي.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('sm')===30&&v('sw')===50},solve:[['set','#sw',50],['set','#sm',30]]}];
// كمية الحرارة = الكتلة × الحرارة النوعية × التغيّر في درجة الحرارة
window.SIMMIS_DEF.heat=[{pick:1,t:'اختر المادّة الّتي ترتفع درجة حرارتها أكثر من غيرها إذا أخذت كتلٌ متساوية منها كميةَ الحرارة نفسها.',ok:r=>{const c=r.querySelector('#hm .chip.on');return !!c&&c.dataset.i==='4'},solve:[['click','#hm .chip[data-i="4"]']]},{t:'اختر النحاس، واجعل كمية الحرارة اللازمة له ٨٠٠٠٠ جول.',ok:r=>{const c=r.querySelector('#hm .chip.on'),m=r.querySelector('#hmm'),d=r.querySelector('#hdt');return !!(c&&m&&d)&&c.dataset.i==='3'&&(+m.value)*400*(+d.value)===80000},solve:[['click','#hm .chip[data-i="3"]'],['set','#hmm',5],['set','#hdt',40]]},{pick:1,t:'مادّة كتلتها ٢ كغم احتاجت ٩٢٠٠ جول لترتفع درجة حرارتها ١٠ س°: اخترها.',ok:r=>{const c=r.querySelector('#hm .chip.on'),m=r.querySelector('#hmm'),d=r.querySelector('#hdt');return !!(c&&m&&d)&&c.dataset.i==='2'&&+m.value===2&&+d.value===10},solve:[['click','#hm .chip[data-i="2"]']]}];
// الاتزان الحراري: لكتلتين متساويتين من الماء، ما يفقده الساخن من درجات يكسبه البارد
window.SIMMIS_DEF.equil=[{t:'اجعل درجة حرارة الاتزان ٤٥ س° دون أن تغيّر الماء البارد (كتلتا الماء متساويتان).',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('t2')===20&&v('t1')===70},solve:[['set','#t1',70]]},{t:'اجعل درجة حرارة الاتزان ٦٠ س° والماء الساخن ٩٠ س°.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('t1')===90&&v('t2')===30},solve:[['set','#t1',90],['set','#t2',30]]},{t:'اجعل درجة حرارة الماء الساخن تنخفض ٢٠ س° فقط حتّى الاتزان.',ok:r=>{const v=id=>{const e=r.querySelector('#'+id);return e?+e.value:NaN};return v('t1')-v('t2')===40},solve:[['set','#t1',60]]}];
// أطوار الانقسام المتساوي: التمهيدي ← الاستوائي ← الانفصالي ← النهائي
window.SIMMIS_DEF.mitosis=[{pick:1,t:'اعرض الطور الّذي يأتي بعد الطور التمهيديّ مباشرة.',ok:r=>{const b=r.querySelector('#stt b');return !!b&&b.textContent==='الطّور الاستوائيّ'},solve:[['click','#sn']]},{pick:1,t:'اعرض الطور الّذي يأتي بين الطور الاستوائيّ والطور النهائيّ.',ok:r=>{const b=r.querySelector('#stt b');return !!b&&b.textContent==='الطّور الانفصاليّ'},solve:[['click','#sn'],['click','#sn']]},{pick:1,t:'اعرض آخر طور قبل أن تعود الخليّة إلى البداية.',ok:r=>{const b=r.querySelector('#stt b');return !!b&&b.textContent==='الطّور النّهائيّ'},solve:[['click','#sp']]}];
// أجزاء الجهاز البولي ووظائفها
window.SIMMIS_DEF.kidney=[{pick:1,t:'اعرض الجزء الّذي يصل إليه البول من الحالبين.',ok:r=>{const b=r.querySelector('#stt b');return !!b&&b.textContent==='المثانة'},solve:[['click','#sn'],['click','#sn']]},{pick:1,t:'اعرض الجزء الّذي يمرّ به البول بعد الكليتين مباشرة.',ok:r=>{const b=r.querySelector('#stt b');return !!b&&b.textContent==='الحالبان'},solve:[['click','#sn']]},{pick:1,t:'اعرض آخر جزء يمرّ به البول قبل أن يخرج من الجسم.',ok:r=>{const b=r.querySelector('#stt b');return !!b&&b.textContent==='مجرى البول'},solve:[['click','#sp']]}];
// ———— محاكاة بلا مهام، عن قصد (null) ————
// أدوات الفرز والترتيب: البطاقات تظهر بترتيب عشوائي، والأداة نفسها مهمّة تحكم على كل إجابة، فلا حاجة إلى مهمّة فوقها.
window.SIMMIS_DEF.preserve=null;window.SIMMIS_DEF.xylem=null;window.SIMMIS_DEF.plants=null;window.SIMMIS_DEF.weather=null;window.SIMMIS_DEF.relation=null;window.SIMMIS_DEF.lightsrc=null;window.SIMMIS_DEF.soundk=null;window.SIMMIS_DEF.cell5=null;window.SIMMIS_DEF.matter5=null;window.SIMMIS_DEF.separate=null;window.SIMMIS_DEF.change5=null;window.SIMMIS_DEF.renew=null;window.SIMMIS_DEF.bones=null;window.SIMMIS_DEF.joints=null;window.SIMMIS_DEF.rocks=null;window.SIMMIS_DEF.levels=null;window.SIMMIS_DEF.digest=null;window.SIMMIS_DEF.breath=null;window.SIMMIS_DEF.chain=null;window.SIMMIS_DEF.reflex=null;window.SIMMIS_DEF.ear=null;window.SIMMIS_DEF.auto=null;window.SIMMIS_DEF.metab=null;window.SIMMIS_DEF.repro=null;window.SIMMIS_DEF.reaction=null;window.SIMMIS_DEF.soltype=null;window.SIMMIS_DEF.glands=null;window.SIMMIS_DEF.hmove=null;window.SIMMIS_DEF.hcond=null;
// زرّان فقط: لا توجد إلا حالة واحدة تختلف عن البداية، فلا تكفي لمهمّتين مختلفتين.
window.SIMMIS_DEF.magnet=null;window.SIMMIS_DEF.eclipse=null;window.SIMMIS_DEF.motion=null;window.SIMMIS_DEF.inertia=null;window.SIMMIS_DEF.breeze=null;window.SIMMIS_DEF.muscle=null;
